import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCombinedSource,
  deriveWorkspace,
  normalizeWorkspaceState,
  patchWorkspaceState,
} from './workspaceModel.js';

test('normalizeWorkspaceState migrates a legacy single-file workspace', () => {
  const result = normalizeWorkspaceState({
    title: 'src/main.js',
    language: 'javascript',
    code: 'console.log("hello");',
    importedAt: '2026-04-05T10:00:00.000Z',
  });

  assert.equal(result.activeFilePath, 'src/main.js');
  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].content, 'console.log("hello");');
});

test('patchWorkspaceState updates the active file without touching sibling files', () => {
  const initial = normalizeWorkspaceState({
    files: [
      { path: 'src/main.js', language: 'javascript', content: 'const a = 1;' },
      { path: 'src/util.js', language: 'javascript', content: 'export const b = 2;' },
    ],
    activeFilePath: 'src/main.js',
    importedAt: '2026-04-05T10:00:00.000Z',
  });

  const renamed = patchWorkspaceState(initial, {
    title: 'src/app.js',
    code: 'const answer = 42;',
  });

  assert.equal(renamed.activeFilePath, 'src/app.js');
  assert.equal(renamed.files[0].path, 'src/app.js');
  assert.equal(renamed.files[0].content, 'const answer = 42;');
  assert.equal(renamed.files[1].path, 'src/util.js');
});

test('deriveWorkspace exposes active file details and combined multi-file context', () => {
  const workspace = deriveWorkspace({
    files: [
      { path: 'src/main.js', language: 'javascript', content: 'console.log("main");' },
      { path: 'src/util.js', language: 'javascript', content: 'export const helper = true;' },
    ],
    activeFilePath: 'src/util.js',
    importedAt: '2026-04-05T10:00:00.000Z',
  });

  assert.equal(workspace.path, 'src/util.js');
  assert.equal(workspace.code, 'export const helper = true;');
  assert.equal(workspace.importedFileCount, 2);
  assert.match(buildCombinedSource(workspace.files), /\/\/ FILE: src\/main\.js/);
  assert.match(workspace.combinedCode, /\/\/ FILE: src\/util\.js/);
});
