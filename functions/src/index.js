import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { diffLines } from 'diff';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';
import { Octokit } from 'octokit';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { setGlobalOptions } from 'firebase-functions/v2/options';
import { buildDetectErrorsResponse, buildExplainCodeResponse } from './aiFeatures.js';
import {
  createFallbackChat,
  createFallbackDiagram,
  createFallbackErrorDetection,
  createFallbackFix,
  createFallbackReadme,
} from './fallbacks.js';
import { buildUserProfilePayload } from './userProfiles.js';
import {
  buildChatInput,
  buildCommitMessageInput,
  buildDiagramInput,
  buildFixInput,
  buildReadmeInput,
  compactPayload,
} from './promptBudget.js';

initializeApp();
const db = getFirestore();

setGlobalOptions({
  region: 'asia-south1',
  maxInstances: 10,
});

const geminiApiKey = defineSecret('GEMINI_API_KEY');

function isFunctionsEmulator() {
  return String(process.env.FUNCTIONS_EMULATOR || '').trim() === 'true';
}

function requireAuth(request) {
  if (!request.auth?.uid) {
    if (isFunctionsEmulator()) {
      const emulatorUserId = String(request.data?.userId || '').trim();
      if (emulatorUserId) {
        return emulatorUserId;
      }
    }

    throw new HttpsError('unauthenticated', 'You must be signed in to use this action.');
  }

  return request.auth.uid;
}

function getOptionalSecretValue(secretParam) {
  try {
    return String(secretParam.value() || '').trim();
  } catch {
    return '';
  }
}

function getConfiguredGeminiApiKey(apiKeyOverride = '') {
  if (String(apiKeyOverride || '').trim()) {
    return String(apiKeyOverride).trim();
  }

  if (String(process.env.GEMINI_API_KEY || '').trim()) {
    return String(process.env.GEMINI_API_KEY).trim();
  }

  const secretValue = getOptionalSecretValue(geminiApiKey);
  if (secretValue) {
    return secretValue;
  }

  throw new HttpsError(
    'failed-precondition',
    'No Gemini API key is configured. Add one in Algoassists API Settings or set GEMINI_API_KEY for the emulator.',
  );
}

function getGenAI(apiKeyOverride = '') {
  return new GoogleGenAI({
    apiKey: getConfiguredGeminiApiKey(apiKeyOverride),
  });
}

async function generateJson({
  instruction,
  input,
  model = 'gemini-2.5-flash',
  apiKeyOverride = '',
  maxOutputTokens,
}) {
  const compactInput = compactPayload(input);
  const serializedInput = JSON.stringify(compactInput);
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${model}::${instruction}::${serializedInput}`)
    .digest('hex');

  if (!globalThis.__algoassistsGeminiCache) {
    globalThis.__algoassistsGeminiCache = new Map();
  }

  const cache = globalThis.__algoassistsGeminiCache;
  const cached = cache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const client = getGenAI(apiKeyOverride);
  const response = await client.models.generateContent({
    model,
    contents: serializedInput,
    config: {
      systemInstruction: instruction,
      responseMimeType: 'application/json',
      temperature: 0.3,
      ...(maxOutputTokens ? { maxOutputTokens } : {}),
    },
  });

  try {
    const parsed = extractJson(response.text);
    cache.set(cacheKey, {
      value: parsed,
      expiresAt: now + 10 * 60 * 1000,
    });
    if (cache.size > 100) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    return parsed;
  } catch {
    throw new HttpsError('internal', 'Gemini returned an invalid JSON payload.');
  }
}

function extractJson(rawText = '') {
  const trimmed = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
  return JSON.parse(trimmed);
}

function summarizeDiff(previous = '', next = '') {
  const changes = diffLines(previous, next);
  let additions = 0;
  let deletions = 0;
  const changedChunks = [];

  changes.forEach((part) => {
    const lineCount = part.count || part.value.split('\n').length - 1;
    if (part.added) {
      additions += lineCount;
      changedChunks.push(`Added ${lineCount} line(s)`);
    } else if (part.removed) {
      deletions += lineCount;
      changedChunks.push(`Removed ${lineCount} line(s)`);
    }
  });

  return {
    additions,
    deletions,
    summary: changedChunks.length
      ? changedChunks.join(', ')
      : 'No content changes detected between the remote file and the current draft.',
  };
}

function splitRepo(repoFullName) {
  const [owner, repo] = repoFullName.split('/');
  if (!owner || !repo) {
    throw new HttpsError('invalid-argument', 'Repository must be in owner/repo format.');
  }
  return { owner, repo };
}

async function getAdminAllowlistSnapshot(email = '') {
  if (!email) {
    return { exists: false };
  }

  return db.collection('adminAllowlist').doc(String(email).trim().toLowerCase()).get();
}

function getConfiguredGitHubToken(githubToken = '') {
  const token = String(githubToken || '').trim();
  if (!token) {
    throw new HttpsError(
      'failed-precondition',
      'Add a GitHub personal access token in Settings to use repository features.',
    );
  }

  return token;
}

function getGitHubOctokit(githubToken = '') {
  return new Octokit({
    auth: getConfiguredGitHubToken(githubToken),
  });
}

async function getRemoteFile(octokit, owner, repo, path, ref) {
  try {
    const response = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
      owner,
      repo,
      path,
      ref,
    });

    const data = response.data;
    if (Array.isArray(data)) {
      throw new HttpsError('invalid-argument', 'The requested path is a directory, not a file.');
    }

    const content = data.content
      ? Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8')
      : '';

    return {
      exists: true,
      sha: data.sha,
      content,
    };
  } catch (error) {
    if (error.status === 404) {
      return { exists: false, sha: '', content: '' };
    }
    throw error;
  }
}

async function recordUsage(userId, eventType, meta = {}) {
  await db.collection('usageEvents').add({
    userId,
    eventType,
    count: 1,
    meta,
    createdAt: FieldValue.serverTimestamp(),
  });
}

async function recordUsageBestEffort(userId, eventType, meta = {}) {
  try {
    await recordUsage(userId, eventType, meta);
  } catch (error) {
    console.warn(
      `[Usage] Unable to record ${eventType}: ${error?.message || error?.code || 'unknown error'}`,
    );
  }
}

export const getSystemHealth = onCall({ secrets: [geminiApiKey] }, async () => {
  const warnings = [];
  const geminiConfigured = Boolean(
    String(process.env.GEMINI_API_KEY || '').trim() || getOptionalSecretValue(geminiApiKey),
  );

  if (!geminiConfigured) {
    warnings.push('Project Gemini secret is missing. Add a local Gemini key in Settings or configure GEMINI_API_KEY on the backend.');
  }

  warnings.push('GitHub now uses a personal access token stored in the browser for delivery-day repository actions.');

  return {
    firestore: {
      ready: true,
    },
    functions: {
      ready: true,
      region: 'asia-south1',
    },
    gemini: {
      ready: geminiConfigured,
      byoSupported: true,
    },
    github: {
      ready: true,
      authMode: 'personal-access-token',
      appFlowEnabled: false,
    },
    warnings,
  };
});

export const syncUserProfile = onCall(async (request) => {
  const uid = requireAuth(request);
  const requestedRole = request.data?.requestedRole === 'Admin' ? 'Admin' : 'Student';
  const email = String(request.auth?.token?.email || request.data?.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new HttpsError(
      'failed-precondition',
      'The authenticated account does not include an email address.',
    );
  }

  const profileRef = db.collection('users').doc(uid);
  const [profileSnapshot, allowlistSnapshot] = await Promise.all([
    profileRef.get(),
    getAdminAllowlistSnapshot(email),
  ]);
  const existingProfile = profileSnapshot.exists ? profileSnapshot.data() : {};
  const { profile, requestedAdminDenied } = buildUserProfilePayload({
    uid,
    email,
    name: request.data?.name || request.auth?.token?.name || '',
    existingProfile,
    requestedRole,
    allowlisted: allowlistSnapshot.exists,
  });

  await profileRef.set(
    {
      ...profile,
      updatedAt: FieldValue.serverTimestamp(),
      lastSeenAt: FieldValue.serverTimestamp(),
      ...(profileSnapshot.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    },
    { merge: true },
  );

  return {
    profile,
    requestedAdminDenied,
  };
});

export const detectErrors = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const {
    code = '',
    language = 'javascript',
    fileName = 'main.js',
    apiKey = '',
  } = request.data || {};

  if (!code.trim()) {
    throw new HttpsError('invalid-argument', 'Code is required.');
  }

  let result;
  try {
    result = await buildDetectErrorsResponse({
      code,
      language,
      fileName,
      apiKey,
      generateJsonImpl: generateJson,
    });
  } catch (error) {
    result = {
      errors: createFallbackErrorDetection({ code, language, error }).errors || [],
      ml: {
        enabled: false,
        modelVersion: 'detect-fallback',
        fileRisks: [],
        promptFocus: '',
      },
    };
  }

  await recordUsageBestEffort(uid, 'detectErrors', { fileName, language });
  return result;
});

export const applySuggestedFix = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const { code = '', error, language = 'javascript', apiKey = '' } = request.data || {};

  if (!code.trim() || !error) {
    throw new HttpsError('invalid-argument', 'Code and an error payload are required.');
  }

  let result;
  try {
    result = await generateJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"code":string,"summary":string}. Apply the requested fix carefully and preserve unrelated code.',
      input: buildFixInput({ language, code, error }),
      apiKeyOverride: apiKey,
    });
  } catch {
    result = createFallbackFix({ code, language });
  }

  await recordUsageBestEffort(uid, 'applySuggestedFix', { line: error.line, language });
  return {
    code: result.code || code,
    summary: result.summary || 'Applied the suggested fix.',
  };
});

export const explainCode = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const { code = '', language = 'javascript', apiKey = '' } = request.data || {};

  if (!code.trim()) {
    throw new HttpsError('invalid-argument', 'Code is required.');
  }

  const result = await buildExplainCodeResponse({
    code,
    language,
    apiKey,
    generateJsonImpl: generateJson,
  });

  await recordUsageBestEffort(uid, 'explainCode', { language });
  return result;
});

export const generateReadme = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const {
    projectName = 'Project',
    techStack = [],
    description = '',
    codeContext = '',
    apiKey = '',
  } = request.data || {};

  let result;
  try {
    result = await generateJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"markdown":string}. Write a practical, concise README using the provided project metadata and workspace summary.',
      input: buildReadmeInput({
        projectName,
        techStack,
        description,
        codeContext,
        language: 'javascript',
      }),
      apiKeyOverride: apiKey,
      maxOutputTokens: 1200,
    });
  } catch {
    result = createFallbackReadme({ projectName, techStack, description, codeContext });
  }

  await recordUsageBestEffort(uid, 'generateReadme', { projectName });
  return {
    markdown: result.markdown || `# ${projectName}\n\n${description}`,
  };
});

export const generateDiagram = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const { code = '', language = 'javascript', apiKey = '' } = request.data || {};

  if (!code.trim()) {
    throw new HttpsError('invalid-argument', 'Code is required.');
  }

  let result;
  try {
    result = await generateJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"diagramType":"flowchart","mermaid":string}. Generate compact, valid Mermaid for the most important flow only.',
      input: buildDiagramInput({ language, code }),
      apiKeyOverride: apiKey,
      maxOutputTokens: 700,
    });
  } catch {
    result = createFallbackDiagram({ code, language });
  }

  await recordUsageBestEffort(uid, 'generateDiagram', { language });
  return {
    diagramType: result.diagramType || 'flowchart',
    mermaid: result.mermaid || 'flowchart TD\n    A[Code] --> B[Analysis]',
  };
});

export const assistantChat = onCall({ secrets: [geminiApiKey] }, async (request) => {
  const uid = requireAuth(request);
  const {
    code = '',
    language = 'javascript',
    question = '',
    history = [],
    apiKey = '',
  } = request.data || {};

  if (!question.trim()) {
    throw new HttpsError('invalid-argument', 'A question is required.');
  }

  let result;
  try {
    result = await generateJson({
      instruction:
        'You are Algoassists. Return only valid JSON: {"answer":string}. Answer briefly, clearly, and only using the provided workspace summary and recent messages.',
      input: buildChatInput({ language, code, question, history }),
      apiKeyOverride: apiKey,
      maxOutputTokens: 700,
    });
  } catch {
    result = createFallbackChat({ code, language, question, history });
  }

  await recordUsageBestEffort(uid, 'assistantChat', { language });
  return { answer: result.answer || 'I could not generate an answer right now.' };
});

export const githubStartConnect = onCall(
  async (request) => {
    requireAuth(request);
    throw new HttpsError(
      'failed-precondition',
      'Legacy GitHub App installation is disabled. Add a GitHub personal access token in Settings instead.',
    );
  },
);

export const githubCallback = onRequest(async (_request, response) => {
  response
    .status(410)
    .send('Legacy GitHub App installation is disabled. Open Algoassists Settings and add a GitHub personal access token instead.');
});

export const githubListRepos = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const octokit = getGitHubOctokit(request.data?.githubToken);

    const [viewerResponse, reposResponse] = await Promise.all([
      octokit.request('GET /user'),
      octokit.request('GET /user/repos', {
        per_page: 100,
        sort: 'updated',
        affiliation: 'owner,collaborator,organization_member',
      }),
    ]);

    const repositories = reposResponse.data.map((repo) => ({
      id: repo.id,
      fullName: repo.full_name,
      defaultBranch: repo.default_branch,
      private: repo.private,
      language: repo.language?.toLowerCase?.() || 'javascript',
      updatedAt: repo.updated_at,
    }));

    await recordUsageBestEffort(uid, 'githubListRepos', { count: repositories.length });

    return {
      accountLogin: viewerResponse.data.login || '',
      repositories,
    };
  },
);

export const githubRepoStatus = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const {
      repoFullName = '',
      branch = 'main',
      filePath = 'src/main.js',
      draftContent = '',
      githubToken = '',
    } = request.data || {};

    const { owner, repo } = splitRepo(repoFullName);
    const octokit = getGitHubOctokit(githubToken);

    const [repoResponse, branchResponse, commitsResponse, remoteFile] = await Promise.all([
      octokit.request('GET /repos/{owner}/{repo}', { owner, repo }),
      octokit.request('GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch }),
      octokit.request('GET /repos/{owner}/{repo}/commits', {
        owner,
        repo,
        sha: branch,
        per_page: 5,
      }),
      getRemoteFile(octokit, owner, repo, filePath, branch),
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

    await recordUsageBestEffort(uid, 'githubRepoStatus', { repoFullName, branch, filePath });

    return {
      repoName: repoResponse.data.full_name,
      branch,
      latestCommitSha: branchResponse.data.commit.sha,
      lastCommit: {
        sha: commitsResponse.data[0]?.sha || '',
        message: commitsResponse.data[0]?.commit?.message || 'No commit found',
      },
      changedFiles,
      diffSummary: diffSummary.summary,
      remoteFileExists: remoteFile.exists,
      remoteContent: remoteFile.content,
      commits: commitsResponse.data.map((commit) => ({
        hash: commit.sha.slice(0, 7),
        message: commit.commit.message,
        time: commit.commit.author?.date,
        author: commit.commit.author?.name,
      })),
    };
  },
);

export const githubGenerateCommitMessage = onCall(
  { secrets: [geminiApiKey] },
  async (request) => {
    const uid = requireAuth(request);
    const {
      repoFullName = '',
      branch = 'main',
      filePath = '',
      draftContent = '',
      diffSummary = '',
      apiKey = '',
    } = request.data || {};

    let result;
    try {
      result = await generateJson({
        instruction:
          'You are Algoassists. Return only valid JSON: {"message":string}. Produce one short Conventional Commit message.',
        input: buildCommitMessageInput({
          repoFullName,
          branch,
          filePath,
          diffSummary,
          draftContent,
        }),
        apiKeyOverride: apiKey,
        maxOutputTokens: 80,
      });
    } catch {
      const scope = filePath.split('/').pop()?.replace(/\.[^.]+$/, '') || 'project';
      result = { message: `chore(${scope}): update ${scope}` };
    }

    await recordUsageBestEffort(uid, 'githubGenerateCommitMessage', { repoFullName, branch, filePath });
    return {
      message: result.message || 'chore: update project file',
    };
  },
);

export const githubPushChanges = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const {
      repoFullName = '',
      branch = 'main',
      filePath = '',
      content = '',
      message = 'chore: update file',
      githubToken = '',
    } = request.data || {};

    if (!content.trim()) {
      throw new HttpsError('invalid-argument', 'Content cannot be empty.');
    }

    const { owner, repo } = splitRepo(repoFullName);
    const octokit = getGitHubOctokit(githubToken);
    const remoteFile = await getRemoteFile(octokit, owner, repo, filePath, branch);

    const response = await octokit.request('PUT /repos/{owner}/{repo}/contents/{path}', {
      owner,
      repo,
      path: filePath,
      message,
      content: Buffer.from(content).toString('base64'),
      branch,
      sha: remoteFile.exists ? remoteFile.sha : undefined,
    });

    await recordUsageBestEffort(uid, 'githubPushChanges', { repoFullName, branch, filePath });

    return {
      commitSha: response.data.commit.sha,
      htmlUrl: response.data.commit.html_url,
    };
  },
);

export const githubListBranches = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const { repoFullName = '', githubToken = '' } = request.data || {};
    const { owner, repo } = splitRepo(repoFullName);
    const octokit = getGitHubOctokit(githubToken);

    const response = await octokit.request('GET /repos/{owner}/{repo}/branches', {
      owner,
      repo,
      per_page: 100,
    });

    const branches = response.data.map((branch) => ({
      name: branch.name,
      protected: branch.protected,
    }));

    await recordUsageBestEffort(uid, 'githubListBranches', { repoFullName, count: branches.length });

    return { branches };
  },
);

export const githubCreateRef = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const {
      repoFullName = '',
      branch = '',
      sha = '',
      githubToken = '',
    } = request.data || {};

    const { owner, repo } = splitRepo(repoFullName);
    const octokit = getGitHubOctokit(githubToken);

    const response = await octokit.request('POST /repos/{owner}/{repo}/git/refs', {
      owner,
      repo,
      ref: `refs/heads/${branch}`,
      sha,
    });

    await recordUsageBestEffort(uid, 'githubCreateRef', { repoFullName, branch });

    return {
      ref: response.data.ref,
      url: response.data.url,
    };
  },
);

export const githubCreatePullRequest = onCall(
  async (request) => {
    const uid = requireAuth(request);
    const {
      repoFullName = '',
      title = 'Update file',
      head = '',
      base = '',
      body = 'Automatically created by Algoassists.',
      githubToken = '',
    } = request.data || {};

    const { owner, repo } = splitRepo(repoFullName);
    const octokit = getGitHubOctokit(githubToken);

    const response = await octokit.request('POST /repos/{owner}/{repo}/pulls', {
      owner,
      repo,
      title,
      head,
      base,
      body,
    });

    await recordUsageBestEffort(uid, 'githubCreatePullRequest', { repoFullName, head, base });

    return {
      number: response.data.number,
      htmlUrl: response.data.html_url,
      state: response.data.state,
    };
  },
);
