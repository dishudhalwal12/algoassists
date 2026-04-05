const languageMap = {
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.py': 'python',
  '.java': 'java',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.cxx': 'cpp',
  '.c': 'cpp',
  '.hpp': 'cpp',
  '.hh': 'cpp',
  '.h': 'cpp',
  '.json': 'json',
  '.css': 'css',
  '.html': 'html',
  '.md': 'markdown',
};

export const DEFAULT_FILE_PATH = 'untitled.js';

function getExtension(filename = '') {
  const match = filename.toLowerCase().match(/\.[^.]+$/);
  return match ? match[0] : '';
}

export function inferLanguage(filename = '') {
  return languageMap[getExtension(filename)] || 'javascript';
}

export function getWorkspaceFileName(path = DEFAULT_FILE_PATH) {
  return String(path || DEFAULT_FILE_PATH).split('/').pop() || DEFAULT_FILE_PATH;
}

export function createWorkspaceFile({
  path = DEFAULT_FILE_PATH,
  name = '',
  language = '',
  content = '',
} = {}) {
  const normalizedPath = String(path || DEFAULT_FILE_PATH).trim() || DEFAULT_FILE_PATH;

  return {
    path: normalizedPath,
    name: name || getWorkspaceFileName(normalizedPath),
    language: language || inferLanguage(normalizedPath),
    content: String(content || ''),
  };
}

function normalizeFiles(files = []) {
  return (Array.isArray(files) ? files : [])
    .filter(Boolean)
    .map((file) => createWorkspaceFile(file));
}

export function buildCombinedSource(files = []) {
  return normalizeFiles(files)
    .map(
      (file) =>
        `// FILE: ${file.path}\n${String(file.content || '').trimEnd() || '// Empty file'}\n`,
    )
    .join('\n');
}

export function normalizeWorkspaceState(value) {
  if (!value || typeof value !== 'object') {
    return {
      files: [],
      activeFilePath: '',
      importedAt: '',
    };
  }

  if (!Array.isArray(value.files) && ('code' in value || 'title' in value || 'language' in value)) {
    const path = String(value.title || DEFAULT_FILE_PATH).trim() || DEFAULT_FILE_PATH;
    const language = value.language || inferLanguage(path);
    return {
      files: [
        createWorkspaceFile({
          path,
          language,
          content: value.code || '',
        }),
      ],
      activeFilePath: path,
      importedAt: value.importedAt || '',
    };
  }

  const files = normalizeFiles(value.files);
  return {
    files,
    activeFilePath: String(value.activeFilePath || files[0]?.path || '').trim(),
    importedAt: value.importedAt || '',
  };
}

function getFileIndex(files, path) {
  return files.findIndex((file) => file.path === path);
}

function ensureEditableFile(state) {
  const files = normalizeFiles(state.files);
  const activeFilePath = String(state.activeFilePath || files[0]?.path || DEFAULT_FILE_PATH).trim();
  const activeIndex = getFileIndex(files, activeFilePath);

  if (activeIndex >= 0) {
    return {
      files,
      activeFilePath,
      activeIndex,
    };
  }

  const nextFiles = files.length
    ? files
    : [createWorkspaceFile({ path: activeFilePath })];

  if (!nextFiles.length) {
    nextFiles.push(createWorkspaceFile({ path: activeFilePath }));
  }

  return {
    files: nextFiles,
    activeFilePath: nextFiles[0].path,
    activeIndex: 0,
  };
}

export function patchWorkspaceState(currentState, patch = {}) {
  const baseState = normalizeWorkspaceState(currentState);
  let nextState = {
    ...baseState,
    ...(patch.importedAt !== undefined ? { importedAt: patch.importedAt } : {}),
  };

  if ('files' in patch) {
    nextState.files = normalizeFiles(patch.files);
  }

  if ('activeFilePath' in patch) {
    nextState.activeFilePath = String(patch.activeFilePath || '').trim();
  }

  if ('title' in patch || 'language' in patch || 'code' in patch) {
    const ensured = ensureEditableFile(nextState);
    nextState = {
      ...nextState,
      files: [...ensured.files],
      activeFilePath: ensured.activeFilePath,
    };

    const currentFile = nextState.files[ensured.activeIndex];
    const nextPath =
      patch.title !== undefined
        ? String(patch.title || currentFile.path || DEFAULT_FILE_PATH).trim() || DEFAULT_FILE_PATH
        : currentFile.path;

    nextState.files[ensured.activeIndex] = {
      ...currentFile,
      path: nextPath,
      name: getWorkspaceFileName(nextPath),
      language:
        patch.language !== undefined
          ? patch.language || currentFile.language
          : currentFile.language,
      content:
        patch.code !== undefined
          ? String(patch.code || '')
          : currentFile.content,
    };
    nextState.activeFilePath = nextPath;
  }

  const normalized = normalizeWorkspaceState(nextState);
  if (!normalized.files.length) {
    return normalized;
  }

  if (!normalized.activeFilePath || !normalized.files.some((file) => file.path === normalized.activeFilePath)) {
    normalized.activeFilePath = normalized.files[0].path;
  }

  return normalized;
}

export function deriveWorkspace(state) {
  const normalized = normalizeWorkspaceState(state);
  const files = normalizeFiles(normalized.files);
  const activeFile =
    files.find((file) => file.path === normalized.activeFilePath)
    || files[0]
    || createWorkspaceFile({ path: normalized.activeFilePath || DEFAULT_FILE_PATH });

  const activeFilePath = activeFile.path;

  return {
    ...normalized,
    files,
    activeFilePath,
    activeFile,
    title: activeFile.name,
    path: activeFile.path,
    language: activeFile.language,
    code: activeFile.content,
    combinedCode: buildCombinedSource(files.length ? files : [activeFile]),
    hasImportedFiles: Boolean(normalized.importedAt) && files.length > 0,
    importedFileCount: normalized.importedAt ? files.length : 0,
    hasContent: files.some((file) => String(file.content || '').trim()),
  };
}
