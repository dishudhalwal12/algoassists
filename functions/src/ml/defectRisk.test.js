import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { clearArtifactCache } from './artifactLoader.js';
import { predictWithArtifact, scoreWorkspaceForDefectRisk } from './defectRisk.js';

const fixtureArtifact = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'src', 'ml', 'fixtures', 'defect-model.fixture.json'),
    'utf8',
  ),
);

test('predictWithArtifact returns stable probability for a frozen fixture', () => {
  const prediction = predictWithArtifact(fixtureArtifact, {
    loc: 4,
    wmc: 2,
    cbo: 1,
  });

  assert.equal(prediction.probability, 0.8022);
  assert.equal(prediction.contributions.length, 3);
});

test('scoreWorkspaceForDefectRisk ranks multiple imported files with a supplied artifact', () => {
  const result = scoreWorkspaceForDefectRisk({
    code: `
// FILE: src/high-risk.js
export function risky(items) {
  if (!items.length) return [];
  return items.map((item) => item.value).filter(Boolean);
}

// FILE: src/low-risk.js
export const value = 1;
    `,
    language: 'javascript',
    fileName: 'bundle.js',
    artifact: fixtureArtifact,
  });

  assert.equal(result.enabled, true);
  assert.equal(result.fileRisks.length, 2);
  assert.ok(result.fileRisks[0].score >= result.fileRisks[1].score);
  assert.ok(result.promptFocus.includes('src/'));
});

test('scoreWorkspaceForDefectRisk falls back cleanly when the artifact is missing', () => {
  clearArtifactCache();
  const result = scoreWorkspaceForDefectRisk({
    code: '{"ok":true}',
    language: 'json',
    fileName: 'data.json',
    artifact: null,
  });

  assert.deepEqual(result, {
    enabled: false,
    modelVersion: 'missing-artifact',
    fileRisks: [],
    promptFocus: '',
  });
});
