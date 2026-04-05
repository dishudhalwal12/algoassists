import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildDefectModelArtifact } from './buildDefectModel.mjs';
import { buildExplainerIndexArtifact } from './buildExplainerIndex.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const artifactsDir = path.join(repoRoot, 'functions', 'src', 'ml', 'artifacts');

fs.mkdirSync(artifactsDir, { recursive: true });

const defectArtifact = buildDefectModelArtifact();
fs.writeFileSync(
  path.join(artifactsDir, 'defect-model.json'),
  `${JSON.stringify(defectArtifact, null, 2)}\n`,
);

const explainerArtifact = buildExplainerIndexArtifact();
fs.writeFileSync(
  path.join(artifactsDir, 'explainer-index.json.gz'),
  zlib.gzipSync(JSON.stringify(explainerArtifact), { mtime: 0 }),
);

console.log('Wrote functions/src/ml/artifacts/defect-model.json');
console.log('Wrote functions/src/ml/artifacts/explainer-index.json.gz');
