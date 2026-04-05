import {
  createWorkspaceFile,
  inferLanguage,
} from './workspaceModel.js';

const supportedExtensions = [
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.java',
  '.cpp',
  '.cc',
  '.cxx',
  '.c',
  '.json',
  '.css',
  '.html',
  '.md',
];
const activeFileLanguagePriority = [
  'javascript',
  'typescript',
  'python',
  'java',
  'cpp',
  'json',
  'html',
  'css',
  'markdown',
];

function getExtension(filename = '') {
  const match = filename.toLowerCase().match(/\.[^.]+$/);
  return match ? match[0] : '';
}

function normalizePath(file) {
  return file.webkitRelativePath || file.name;
}

export async function importWorkspaceFiles(inputFiles) {
  const fileList = Array.from(inputFiles || []);
  const filteredFiles = fileList.filter((file) =>
    supportedExtensions.includes(getExtension(file.name)),
  );

  if (!filteredFiles.length) {
    throw new Error('No supported source files found. Upload files like .js, .ts, .py, .java, .cpp, .json, .html, or .css.');
  }

  const parsedFiles = await Promise.all(
    filteredFiles
      .sort((left, right) => normalizePath(left).localeCompare(normalizePath(right)))
      .slice(0, 40)
      .map(async (file) =>
        createWorkspaceFile({
          name: file.name,
          path: normalizePath(file),
          language: inferLanguage(file.name),
          content: await file.text(),
        }),
      ),
  );

  const primaryFile =
    activeFileLanguagePriority
      .map((language) => parsedFiles.find((file) => file.language === language))
      .find(Boolean)
    || parsedFiles[0];

  return {
    files: parsedFiles,
    activeFilePath: primaryFile.path,
    importedAt: new Date().toISOString(),
  };
}
