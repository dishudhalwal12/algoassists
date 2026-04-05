import test from 'node:test';
import assert from 'node:assert/strict';

test('functions index exports delivery callables', async () => {
  const module = await import('./index.js');

  assert.equal(typeof module.getSystemHealth, 'function');
  assert.equal(typeof module.detectErrors, 'function');
  assert.equal(typeof module.githubListRepos, 'function');
  assert.equal(typeof module.githubRepoStatus, 'function');
  assert.equal(typeof module.githubPushChanges, 'function');
});
