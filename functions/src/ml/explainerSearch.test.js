import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { clearArtifactCache } from './artifactLoader.js';
import { searchExplainerExamples } from './explainerSearch.js';

test('artifact build smoke test writes the deployable ML artifacts', () => {
  execFileSync('node', ['scripts/buildMlArtifacts.mjs'], {
    cwd: path.resolve(process.cwd(), '..'),
    stdio: 'pipe',
  });

  const defectArtifactPath = path.resolve(process.cwd(), 'src', 'ml', 'artifacts', 'defect-model.json');
  const explainerArtifactPath = path.resolve(process.cwd(), 'src', 'ml', 'artifacts', 'explainer-index.json.gz');

  assert.equal(fs.existsSync(defectArtifactPath), true);
  assert.equal(fs.existsSync(explainerArtifactPath), true);
});

test('searchExplainerExamples returns language-matched retrieval results from the built artifact', () => {
  clearArtifactCache();
  const result = searchExplainerExamples({
    language: 'javascript',
    code: `
      function twoSum(nums, target) {
        const seen = new Map();
        for (let i = 0; i < nums.length; i += 1) {
          const complement = target - nums[i];
          if (seen.has(complement)) return [seen.get(complement), i];
          seen.set(nums[i], i);
        }
        return [];
      }
    `,
  });

  assert.equal(result.enabled, true);
  assert.ok(result.examples.length > 0);
  assert.equal(result.examples[0].language, 'javascript');
});
