import test from 'node:test';
import assert from 'node:assert/strict';
import { importWorkspaceFiles } from './workspaceImport.js';

function createFile(name, path, content) {
  return {
    name,
    webkitRelativePath: path,
    text: async () => content,
  };
}

test('importWorkspaceFiles keeps full file contents and selects a code file as active', async () => {
  const result = await importWorkspaceFiles([
    createFile('README.md', 'README.md', '# Docs'),
    createFile('main.js', 'src/main.js', 'console.log("hello");'),
    createFile('helper.py', 'scripts/helper.py', 'print("hi")'),
  ]);

  assert.equal(result.files.length, 3);
  assert.equal(result.activeFilePath, 'src/main.js');
  assert.equal(result.files[0].path, 'README.md');
  assert.equal(result.files[1].content, 'print("hi")');
  assert.ok(result.importedAt);
});
