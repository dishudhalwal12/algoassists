import { httpsCallable } from 'firebase/functions';
import { functions } from './firebaseServices';
import { getApiSettings } from './apiSettings';
import { auth } from '../firebase/config';
import { getFirebaseSetupMessage } from './runtimeConfig';
import {
  buildChatInput,
  buildCommitMessageInput,
  buildDetectionInput,
  buildDiagramInput,
  buildExplainInput,
  buildFixInput,
  buildReadmeInput,
  compactPayload,
} from '../../functions/src/promptBudget.js';
import {
  createFallbackChat,
  createFallbackDiagram,
  createFallbackErrorDetection,
  createFallbackExplanation,
  createFallbackFix,
  createFallbackReadme,
} from '../../functions/src/fallbacks.js';

const GEMINI_MODEL = 'gemini-2.5-flash';

function isLocalBrowserHost() {
  if (typeof window === 'undefined') {
    return false;
  }

  const host = window.location.hostname;
  return host === '127.0.0.1' || host === 'localhost';
}

function shouldPreferBrowserDirect(requestPayload = {}, fallbackHandler) {
  if (!fallbackHandler) {
    return false;
  }

  if (!isLocalBrowserHost()) {
    return false;
  }

  return Boolean(
    String(requestPayload.apiKey || '').trim()
    || String(requestPayload.githubToken || '').trim(),
  );
}

function getCurrentUser() {
  return auth?.currentUser || null;
}

function getCurrentUserId(payload = {}) {
  return getCurrentUser()?.uid || payload.userId || '';
}

function requireSignedInUser(payload = {}) {
  const userId = getCurrentUserId(payload);
  if (!userId) {
    throw new Error('You must be signed in to use this action.');
  }
  return userId;
}

function asCallableResult(data) {
  return { data };
}

function normalizeErrorMessage(error, fallback = 'Something went wrong.') {
  return String(error?.message || error?.details || error?.code || fallback).trim();
}

function getGeminiApiKey(payload = {}) {
  const settings = getApiSettings();
  const apiKey = String(payload.apiKey || settings.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('Add a Gemini API key in Settings to use AI features locally.');
  }
  return apiKey;
}

function getGitHubToken(payload = {}) {
  const settings = getApiSettings();
  const token = String(payload.githubToken || settings.githubToken || '').trim();
  if (!token) {
    throw new Error('Add a GitHub personal access token in Settings to use repository features.');
  }
  return token;
}

function extractJson(rawText = '') {
  const trimmed = String(rawText)
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/```$/i, '');

  return JSON.parse(trimmed);
}

function extractGeminiText(response) {
  const parts = response?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((part) => part?.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}

async function generateGeminiJson({
  instruction,
  input,
  apiKey,
  maxOutputTokens,
}) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: instruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: JSON.stringify(compactPayload(input)) }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          ...(maxOutputTokens ? { maxOutputTokens } : {}),
        },
      }),
    },
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      body?.error?.message || 'Gemini request failed.',
    );
  }

  return extractJson(extractGeminiText(body));
}

function buildGitHubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function encodeRepoPath(path = '') {
  return String(path)
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function githubRequest(path, { token, method = 'GET', body, query } = {}) {
  const url = new URL(`https://api.github.com${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const response = await fetch(url, {
    method,
    headers: {
      ...buildGitHubHeaders(token),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || 'GitHub request failed.');
  }

  return data;
}

function decodeBase64Utf8(value = '') {
  const binary = atob(String(value).replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64Utf8(value = '') {
  const bytes = new TextEncoder().encode(String(value));
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function summarizeDiff(previous = '', next = '') {
  if (previous === next) {
    return {
      additions: 0,
      deletions: 0,
      summary: 'No content changes detected between the remote file and the current draft.',
    };
  }

  const previousLines = String(previous).split(/\r?\n/);
  const nextLines = String(next).split(/\r?\n/);
  const maxLength = Math.max(previousLines.length, nextLines.length);
  let changedLines = 0;

  for (let index = 0; index < maxLength; index += 1) {
    if ((previousLines[index] || '') !== (nextLines[index] || '')) {
      changedLines += 1;
    }
  }

  return {
    additions: Math.max(0, nextLines.length - previousLines.length),
    deletions: Math.max(0, previousLines.length - nextLines.length),
    summary: `Updated ${changedLines} line(s) in the current draft.`,
  };
}

function splitRepo(repoFullName = '') {
  const [owner, repo] = String(repoFullName).split('/');
  if (!owner || !repo) {
    throw new Error('Repository must be in owner/repo format.');
  }
  return { owner, repo };
}

async function getRemoteFile(token, owner, repo, path, ref) {
  try {
    const data = await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeRepoPath(path)}`,
      {
        token,
        query: { ref },
      },
    );

    if (Array.isArray(data)) {
      throw new Error('The requested path is a directory, not a file.');
    }

    return {
      exists: true,
      sha: data.sha || '',
      content: data.content ? decodeBase64Utf8(data.content) : '',
    };
  } catch (error) {
    if (normalizeErrorMessage(error).toLowerCase().includes('not found')) {
      return { exists: false, sha: '', content: '' };
    }

    throw error;
  }
}

async function detectErrorsDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.code || '').trim()) {
    throw new Error('Code is required.');
  }

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"errors":[{"line":number,"severity":"error"|"warning","type":string,"message":string,"explanation":string,"fix":string,"replacement":string}]}. Be specific, concise, and beginner-friendly. If code lines are numbered, preserve those original line numbers.',
      input: buildDetectionInput({
        code: payload.code,
        language: payload.language || 'javascript',
        fileName: payload.fileName || 'main.js',
        ml: null,
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 1400,
    });

    return {
      errors: result.errors || [],
      ml: {
        enabled: false,
        modelVersion: 'client-gemini-direct',
        fileRisks: [],
        promptFocus: '',
      },
    };
  } catch (error) {
    return {
      errors: createFallbackErrorDetection({
        code: payload.code,
        language: payload.language,
        error,
      }).errors || [],
      ml: {
        enabled: false,
        modelVersion: 'detect-fallback',
        fileRisks: [],
        promptFocus: '',
      },
    };
  }
}

async function applySuggestedFixDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.code || '').trim() || !payload.error) {
    throw new Error('Code and an error payload are required.');
  }

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"code":string,"summary":string}. Apply the requested fix carefully and preserve unrelated code.',
      input: buildFixInput({
        code: payload.code,
        error: payload.error,
        language: payload.language || 'javascript',
      }),
      apiKey: getGeminiApiKey(payload),
    });

    return {
      code: result.code || payload.code,
      summary: result.summary || 'Applied the suggested fix.',
    };
  } catch (error) {
    const fallback = createFallbackFix({
      code: payload.code,
      language: payload.language,
      error,
    });
    return {
      code: fallback.code || payload.code,
      summary: fallback.summary || 'Applied the suggested fix.',
    };
  }
}

async function explainCodeDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.code || '').trim()) {
    throw new Error('Code is required.');
  }

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"lines":[{"line":number,"snippet":string,"explanation":string}]}. Explain the most important code lines clearly and briefly. If code lines are numbered, preserve those original line numbers.',
      input: buildExplainInput({
        code: payload.code,
        language: payload.language || 'javascript',
        retrieval: null,
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 1100,
    });

    return {
      lines: result.lines || [],
      retrieval: {
        enabled: false,
        modelVersion: 'client-gemini-direct',
        examples: [],
      },
    };
  } catch (error) {
    return {
      lines: createFallbackExplanation({
        code: payload.code,
        language: payload.language,
        error,
      }).lines || [],
      retrieval: {
        enabled: false,
        modelVersion: 'retrieval-unavailable',
        examples: [],
      },
    };
  }
}

async function generateReadmeDirect(payload = {}) {
  requireSignedInUser(payload);

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"markdown":string}. Write a practical, concise README using the provided project metadata and workspace summary.',
      input: buildReadmeInput({
        projectName: payload.projectName || 'Project',
        techStack: payload.techStack || [],
        description: payload.description || '',
        codeContext: payload.codeContext || '',
        language: payload.language || 'javascript',
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 1200,
    });

    return {
      markdown: result.markdown || `# ${payload.projectName || 'Project'}`,
    };
  } catch (error) {
    return createFallbackReadme({
      projectName: payload.projectName,
      techStack: payload.techStack,
      description: payload.description,
      codeContext: payload.codeContext,
      error,
    });
  }
}

async function generateDiagramDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.code || '').trim()) {
    throw new Error('Code is required.');
  }

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"diagramType":"flowchart","mermaid":string}. Generate compact, valid Mermaid for the most important flow only.',
      input: buildDiagramInput({
        code: payload.code,
        language: payload.language || 'javascript',
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 700,
    });

    return {
      diagramType: result.diagramType || 'flowchart',
      mermaid: result.mermaid || 'flowchart TD\n    A[Code] --> B[Analysis]',
    };
  } catch (error) {
    return createFallbackDiagram({
      code: payload.code,
      language: payload.language,
      error,
    });
  }
}

async function assistantChatDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.question || '').trim()) {
    throw new Error('A question is required.');
  }

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"answer":string}. Answer briefly, clearly, and only using the provided workspace summary and recent messages.',
      input: buildChatInput({
        code: payload.code || '',
        language: payload.language || 'javascript',
        question: payload.question || '',
        history: payload.history || [],
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 700,
    });

    return {
      answer: result.answer || 'I could not generate an answer right now.',
    };
  } catch (error) {
    return createFallbackChat({
      code: payload.code,
      language: payload.language,
      question: payload.question,
      history: payload.history,
      error,
    });
  }
}

async function githubListReposDirect(payload = {}) {
  requireSignedInUser(payload);
  const token = getGitHubToken(payload);
  const [viewer, repositoriesResponse] = await Promise.all([
    githubRequest('/user', { token }),
    githubRequest('/user/repos', {
      token,
      query: {
        per_page: 100,
        sort: 'updated',
        affiliation: 'owner,collaborator,organization_member',
      },
    }),
  ]);

  return {
    accountLogin: viewer.login || '',
    repositories: (repositoriesResponse || []).map((repo) => ({
      id: repo.id,
      fullName: repo.full_name,
      defaultBranch: repo.default_branch,
      private: repo.private,
      language: repo.language?.toLowerCase?.() || 'javascript',
      updatedAt: repo.updated_at,
    })),
  };
}

async function githubRepoStatusDirect(payload = {}) {
  requireSignedInUser(payload);
  const token = getGitHubToken(payload);
  const { owner, repo } = splitRepo(payload.repoFullName || '');
  const branch = payload.branch || 'main';
  const filePath = payload.filePath || 'src/main.js';
  const draftContent = payload.draftContent || '';

  const [repoResponse, branchResponse, commitsResponse, remoteFile] = await Promise.all([
    githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { token }),
    githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches/${encodeURIComponent(branch)}`, { token }),
    githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`, {
      token,
      query: { sha: branch, per_page: 5 },
    }),
    getRemoteFile(token, owner, repo, filePath, branch),
  ]);

  const diffSummary = summarizeDiff(remoteFile.content, draftContent);
  const changedFiles = draftContent !== remoteFile.content
    ? [
        {
          path: filePath,
          additions: diffSummary.additions,
          deletions: diffSummary.deletions,
          summary: diffSummary.summary,
        },
      ]
    : [];

  return {
    repoName: repoResponse.full_name,
    branch,
    latestCommitSha: branchResponse.commit?.sha || '',
    lastCommit: {
      sha: commitsResponse[0]?.sha || '',
      message: commitsResponse[0]?.commit?.message || 'No commit found',
    },
    changedFiles,
    diffSummary: diffSummary.summary,
    remoteFileExists: remoteFile.exists,
    remoteContent: remoteFile.content,
    commits: (commitsResponse || []).map((commit) => ({
      hash: commit.sha?.slice(0, 7) || '',
      message: commit.commit?.message || '',
      time: commit.commit?.author?.date || '',
      author: commit.commit?.author?.name || '',
    })),
  };
}

async function githubGenerateCommitMessageDirect(payload = {}) {
  requireSignedInUser(payload);

  try {
    const result = await generateGeminiJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"message":string}. Produce one short Conventional Commit message.',
      input: buildCommitMessageInput({
        repoFullName: payload.repoFullName || '',
        branch: payload.branch || 'main',
        filePath: payload.filePath || '',
        diffSummary: payload.diffSummary || '',
        draftContent: payload.draftContent || '',
      }),
      apiKey: getGeminiApiKey(payload),
      maxOutputTokens: 80,
    });

    return {
      message: result.message || 'chore: update project file',
    };
  } catch {
    const scope = String(payload.filePath || 'project')
      .split('/')
      .pop()
      ?.replace(/\.[^.]+$/, '') || 'project';

    return {
      message: `chore(${scope}): update ${scope}`,
    };
  }
}

async function githubPushChangesDirect(payload = {}) {
  requireSignedInUser(payload);
  if (!String(payload.content || '').trim()) {
    throw new Error('Content cannot be empty.');
  }

  const token = getGitHubToken(payload);
  const { owner, repo } = splitRepo(payload.repoFullName || '');
  const branch = payload.branch || 'main';
  const filePath = payload.filePath || '';
  const remoteFile = await getRemoteFile(token, owner, repo, filePath, branch);

  const response = await githubRequest(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeRepoPath(filePath)}`,
    {
      token,
      method: 'PUT',
      body: {
        message: payload.message || 'chore: update file',
        content: encodeBase64Utf8(payload.content),
        branch,
        ...(remoteFile.exists ? { sha: remoteFile.sha } : {}),
      },
    },
  );

  return {
    commitSha: response.commit?.sha || '',
    htmlUrl: response.commit?.html_url || '',
  };
}

async function githubListBranchesDirect(payload = {}) {
  requireSignedInUser(payload);
  const token = getGitHubToken(payload);
  const { owner, repo } = splitRepo(payload.repoFullName || '');

  const response = await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`, {
    token,
    query: { per_page: 100 },
  });

  return {
    branches: (response || []).map((branch) => ({
      name: branch.name,
      protected: branch.protected,
    })),
  };
}

async function githubCreateRefDirect(payload = {}) {
  requireSignedInUser(payload);
  const token = getGitHubToken(payload);
  const { owner, repo } = splitRepo(payload.repoFullName || '');

  const response = await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`, {
    token,
    method: 'POST',
    body: {
      ref: `refs/heads/${payload.branch}`,
      sha: payload.sha,
    },
  });

  return {
    ref: response.ref,
    url: response.url,
  };
}

async function githubCreatePullRequestDirect(payload = {}) {
  requireSignedInUser(payload);
  const token = getGitHubToken(payload);
  const { owner, repo } = splitRepo(payload.repoFullName || '');

  const response = await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`, {
    token,
    method: 'POST',
    body: {
      title: payload.title || 'Update file',
      head: payload.head,
      base: payload.base,
      body: payload.body || 'Automatically created by Algoassists.',
      draft: false,
    },
  });

  return {
    number: response.number,
    htmlUrl: response.html_url,
    state: response.state,
  };
}

async function invokeWithFallback(name, payload = {}, fallbackHandler) {
  const currentUser = getCurrentUser();
  const settings = getApiSettings();
  const requestPayload = {
    ...payload,
    apiKey: settings.geminiApiKey || payload.apiKey || '',
    githubToken: settings.githubToken || payload.githubToken || '',
    userId: currentUser?.uid || payload.userId || '',
  };

  if (shouldPreferBrowserDirect(requestPayload, fallbackHandler)) {
    return asCallableResult(await fallbackHandler(requestPayload));
  }

  if (functions) {
    try {
      const callable = httpsCallable(functions, name);
      return await callable(requestPayload);
    } catch (error) {
      if (!fallbackHandler) {
        throw error;
      }
    }
  } else if (!fallbackHandler) {
    throw new Error(getFirebaseSetupMessage());
  }

  if (!fallbackHandler) {
    throw new Error(getFirebaseSetupMessage());
  }

  return asCallableResult(await fallbackHandler(requestPayload));
}

export const detectErrors = (payload) =>
  invokeWithFallback('detectErrors', payload, detectErrorsDirect);
export const applySuggestedFix = (payload) =>
  invokeWithFallback('applySuggestedFix', payload, applySuggestedFixDirect);
export const explainCode = (payload) =>
  invokeWithFallback('explainCode', payload, explainCodeDirect);
export const generateReadme = (payload) =>
  invokeWithFallback('generateReadme', payload, generateReadmeDirect);
export const generateDiagram = (payload) =>
  invokeWithFallback('generateDiagram', payload, generateDiagramDirect);
export const assistantChat = (payload) =>
  invokeWithFallback('assistantChat', payload, assistantChatDirect);
export const githubListRepos = (payload) =>
  invokeWithFallback('githubListRepos', payload, githubListReposDirect);
export const githubRepoStatus = (payload) =>
  invokeWithFallback('githubRepoStatus', payload, githubRepoStatusDirect);
export const githubGenerateCommitMessage = (payload) =>
  invokeWithFallback('githubGenerateCommitMessage', payload, githubGenerateCommitMessageDirect);
export const githubPushChanges = (payload) =>
  invokeWithFallback('githubPushChanges', payload, githubPushChangesDirect);
export const githubListBranches = (payload) =>
  invokeWithFallback('githubListBranches', payload, githubListBranchesDirect);
export const githubCreateRef = (payload) =>
  invokeWithFallback('githubCreateRef', payload, githubCreateRefDirect);
export const githubCreatePullRequest = (payload) =>
  invokeWithFallback('githubCreatePullRequest', payload, githubCreatePullRequestDirect);
export const githubStartConnect = (payload) =>
  invokeWithFallback('githubStartConnect', payload);
export const syncUserProfile = (payload) =>
  invokeWithFallback('syncUserProfile', payload);
export const getSystemHealth = (payload) =>
  invokeWithFallback('getSystemHealth', payload);
