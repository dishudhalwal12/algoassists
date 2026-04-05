const extensionLanguageMap = {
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
};

function getExtension(fileName = '') {
  const match = fileName.toLowerCase().match(/\.[^.]+$/);
  return match ? match[0] : '';
}

export function inferLanguageFromPath(filePath = '', fallback = 'javascript') {
  return extensionLanguageMap[getExtension(filePath)] || fallback;
}

function createWorkspaceFile(path, content, fallbackLanguage) {
  const trimmedPath = String(path || '').trim();
  const normalizedPath = trimmedPath || 'main.js';
  const lines = String(content || '').replace(/^\n+/, '');

  return {
    path: normalizedPath,
    name: normalizedPath.split('/').pop() || normalizedPath,
    language: inferLanguageFromPath(normalizedPath, fallbackLanguage),
    content: lines,
  };
}

export function parseWorkspaceFiles({
  code = '',
  language = 'javascript',
  fileName = 'main.js',
}) {
  const source = String(code || '');
  const lines = source.split(/\r?\n/);
  const markerPattern = /^\/\/ FILE:\s+(.+)\s*$/;
  const files = [];
  let currentPath = '';
  let currentLines = [];

  const flush = () => {
    if (!currentPath) {
      return;
    }

    files.push(createWorkspaceFile(currentPath, currentLines.join('\n'), language));
    currentLines = [];
  };

  for (const line of lines) {
    const match = line.match(markerPattern);
    if (match) {
      flush();
      currentPath = match[1].trim();
      continue;
    }

    currentLines.push(line);
  }

  if (currentPath) {
    flush();
  }

  if (files.length) {
    return files.map((file) => ({
      ...file,
      content: file.content.trim() ? file.content : '// Empty file',
    }));
  }

  return [createWorkspaceFile(fileName, source, language)];
}
