import { parseWorkspaceFiles } from './ml/workspace.js';
import { normalizeWhitespace, truncateText } from './ml/shared.js';

const featureBudgets = {
  detect: {
    maxFiles: 8,
    maxLines: 360,
    maxChars: 16000,
    includeLineNumbers: true,
    dropBlankLines: true,
    dropCommentLines: false,
  },
  explain: {
    maxFiles: 6,
    maxLines: 260,
    maxChars: 12000,
    includeLineNumbers: true,
    dropBlankLines: true,
    dropCommentLines: false,
  },
  docs: {
    maxFiles: 6,
    maxLines: 140,
    maxChars: 7000,
    includeLineNumbers: false,
    dropBlankLines: true,
    dropCommentLines: true,
  },
  diagram: {
    maxFiles: 5,
    maxLines: 120,
    maxChars: 6000,
    includeLineNumbers: false,
    dropBlankLines: true,
    dropCommentLines: true,
  },
  chat: {
    maxFiles: 5,
    maxLines: 120,
    maxChars: 6500,
    includeLineNumbers: false,
    dropBlankLines: true,
    dropCommentLines: true,
  },
  fix: {
    maxChars: 18000,
  },
};

function isCommentOnlyLine(trimmed = '', language = 'javascript') {
  if (!trimmed) {
    return false;
  }

  if (language === 'python') {
    return trimmed.startsWith('#');
  }

  return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('*/');
}

function scoreLine(trimmed = '') {
  let score = 0;

  if (/^\/\/ FILE:/.test(trimmed)) score += 8;
  if (/\b(function|class|def|public|private|export|import|return|const|let|var|interface|template)\b/.test(trimmed)) score += 4;
  if (/\b(if|else|for|while|switch|case|catch|throw|try|await|async)\b/.test(trimmed)) score += 3;
  if (/\b(TODO|FIXME|error|warning|debugger|console\.log|print\(|Exception)\b/i.test(trimmed)) score += 5;
  if (/[{}()[\]=>]/.test(trimmed)) score += 1;

  return score;
}

function truncateMiddle(value = '', maxChars = 4000) {
  if (value.length <= maxChars) {
    return value;
  }

  const keep = Math.max(200, Math.floor((maxChars - 80) / 2));
  return `${value.slice(0, keep)}\n... omitted for token budget ...\n${value.slice(-keep)}`;
}

export function compactHistory(history = [], maxMessages = 6, maxCharsPerMessage = 220) {
  return history
    .slice(-maxMessages)
    .map((item) => ({
      role: item.role,
      content: truncateText(item.content || '', maxCharsPerMessage),
    }));
}

export function compactErrorPayload(error = {}) {
  return {
    line: Number(error.line || 0),
    severity: error.severity || 'issue',
    type: truncateText(error.type || '', 40),
    message: truncateText(error.message || '', 180),
    explanation: truncateText(error.explanation || '', 240),
    fix: truncateText(error.fix || error.replacement || '', 240),
  };
}

export function compactRetrievalExamples(examples = [], maxExamples = 2) {
  return examples.slice(0, maxExamples).map((example) => ({
    title: truncateText(example.title || '', 80),
    difficulty: example.difficulty || '',
    score: example.score || 0,
    summary: truncateText(example.summary || '', 140),
    explanation: truncateText(example.explanation || '', 180),
    solution: truncateMiddle(example.solution || '', 220),
  }));
}

function selectFiles(files, maxFiles) {
  if (files.length <= maxFiles) {
    return files;
  }

  const [first, ...rest] = files;
  return [first, ...rest.slice(0, Math.max(0, maxFiles - 1))];
}

export function compactCodeForModel(code = '', language = 'javascript', options = {}) {
  const {
    maxLines = 200,
    maxChars = 8000,
    includeLineNumbers = false,
    dropBlankLines = true,
    dropCommentLines = false,
  } = options;

  const sourceLines = String(code || '').split(/\r?\n/);
  const normalized = sourceLines
    .map((line, index) => {
      const trimmed = line.trim();
      return {
        number: index + 1,
        raw: line.replace(/\s+$/g, ''),
        trimmed,
        score: scoreLine(trimmed),
      };
    })
    .filter((line) => {
      if (!line.trimmed && dropBlankLines) {
        return false;
      }
      if (dropCommentLines && isCommentOnlyLine(line.trimmed, language)) {
        return false;
      }
      return true;
    });

  let chosen = normalized;

  if (chosen.length > maxLines) {
    const mustKeep = new Set();
    chosen.slice(0, Math.min(40, chosen.length)).forEach((line) => mustKeep.add(line.number));
    chosen.slice(-Math.min(30, chosen.length)).forEach((line) => mustKeep.add(line.number));
    chosen.filter((line) => line.score >= 4).forEach((line) => mustKeep.add(line.number));

    const important = chosen.filter((line) => mustKeep.has(line.number));
    const remaining = chosen
      .filter((line) => !mustKeep.has(line.number))
      .sort((left, right) => right.score - left.score || left.number - right.number);

    chosen = [...important, ...remaining.slice(0, Math.max(0, maxLines - important.length))]
      .sort((left, right) => left.number - right.number);
  }

  const formatted = chosen.map((line) => (
    includeLineNumbers
      ? `${String(line.number).padStart(4, '0')}: ${line.raw || line.trimmed}`
      : (line.raw || line.trimmed)
  )).join('\n');

  return truncateMiddle(formatted, maxChars);
}

export function summarizeWorkspace({
  code = '',
  language = 'javascript',
  fileName = 'main.js',
  feature = 'docs',
}) {
  const budget = featureBudgets[feature] || featureBudgets.docs;
  const files = selectFiles(parseWorkspaceFiles({ code, language, fileName }), budget.maxFiles);

  return {
    fileCount: files.length,
    primaryFile: files[0]?.path || fileName,
    files: files.map((file) => ({
      path: file.path,
      language: file.language,
      preview: compactCodeForModel(file.content, file.language, budget),
    })),
  };
}

export function buildDetectionInput({ code = '', language = 'javascript', fileName = 'main.js', ml = null }) {
  return {
    language,
    fileName,
    code: compactCodeForModel(code, language, featureBudgets.detect),
    mlContext: ml?.enabled
      ? {
          promptFocus: truncateText(ml.promptFocus || '', 220),
          fileRisks: ml.fileRisks.slice(0, 3).map((file) => ({
            path: file.path,
            language: file.language,
            score: file.score,
            topMetrics: file.topMetrics.slice(0, 2),
          })),
        }
      : null,
  };
}

export function buildExplainInput({ code = '', language = 'javascript', retrieval = null }) {
  return {
    language,
    code: compactCodeForModel(code, language, featureBudgets.explain),
    retrievalContext: retrieval?.enabled ? compactRetrievalExamples(retrieval.examples) : [],
  };
}

export function buildReadmeInput({
  projectName = 'Project',
  techStack = [],
  description = '',
  codeContext = '',
  language = 'javascript',
}) {
  return {
    projectName: truncateText(projectName, 80),
    techStack: techStack.slice(0, 8),
    description: truncateText(description, 320),
    workspaceSummary: summarizeWorkspace({
      code: codeContext,
      language,
      fileName: `${projectName || 'project'}.txt`,
      feature: 'docs',
    }),
  };
}

export function buildDiagramInput({ code = '', language = 'javascript', fileName = 'main.js' }) {
  return {
    language,
    workspaceSummary: summarizeWorkspace({ code, language, fileName, feature: 'diagram' }),
  };
}

export function buildChatInput({
  code = '',
  language = 'javascript',
  question = '',
  history = [],
  fileName = 'main.js',
}) {
  return {
    language,
    question: truncateText(question, 220),
    history: compactHistory(history),
    workspaceSummary: summarizeWorkspace({ code, language, fileName, feature: 'chat' }),
  };
}

export function buildFixInput({ code = '', error = {}, language = 'javascript' }) {
  return {
    language,
    code: truncateMiddle(String(code || ''), featureBudgets.fix.maxChars),
    error: compactErrorPayload(error),
  };
}

export function buildCommitMessageInput({
  repoFullName = '',
  branch = 'main',
  filePath = '',
  diffSummary = '',
  draftContent = '',
}) {
  return {
    repoFullName: truncateText(repoFullName, 120),
    branch: truncateText(branch, 40),
    filePath: truncateText(filePath, 180),
    diffSummary: truncateText(diffSummary, 220),
    draftPreview: compactCodeForModel(draftContent, 'javascript', {
      maxLines: 80,
      maxChars: 2500,
      includeLineNumbers: false,
      dropBlankLines: true,
      dropCommentLines: false,
    }),
  };
}

export function compactPayload(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => compactPayload(item))
      .filter((item) => item !== undefined);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, compactPayload(item)])
        .filter(([, item]) => item !== undefined && item !== null && item !== ''),
    );
  }

  if (typeof value === 'string') {
    return value.includes('\n') ? value.trim() : normalizeWhitespace(value);
  }

  return value;
}
