import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const artifactsDir = path.join(__dirname, 'artifacts');
const cache = new Map();

export function getArtifactPath(name) {
  return path.join(artifactsDir, name);
}

export function loadJsonArtifact(name) {
  if (cache.has(name)) {
    return cache.get(name);
  }

  const targetPath = getArtifactPath(name);
  if (!fs.existsSync(targetPath)) {
    cache.set(name, null);
    return null;
  }

  const raw = fs.readFileSync(targetPath);
  const serialized = name.endsWith('.gz')
    ? zlib.gunzipSync(raw).toString('utf8')
    : raw.toString('utf8');
  const data = JSON.parse(serialized);
  cache.set(name, data);
  return data;
}

export function clearArtifactCache() {
  cache.clear();
}
