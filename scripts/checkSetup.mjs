import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const envPath = path.join(cwd, '.env');
const functionsNodeModulesPath = path.join(cwd, 'functions', 'node_modules');
const rootNodeModulesPath = path.join(cwd, 'node_modules');

const requiredFirebaseKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

function stripWrappingQuotes(value) {
  return value.replace(/^['"]|['"]$/g, '');
}

function parseEnvFile(raw) {
  const values = {};

  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = stripWrappingQuotes(trimmed.slice(separatorIndex + 1).trim());
    values[key] = value;
  });

  return values;
}

function isPlaceholderValue(value = '') {
  return (
    /^your[_-]/i.test(value)
    || /your-project/i.test(value)
    || /replace-me/i.test(value)
    || value === '1234567890'
    || /^1:1234567890:web:/i.test(value)
  );
}

function hasDirectory(directoryPath) {
  try {
    return fs.statSync(directoryPath).isDirectory();
  } catch {
    return false;
  }
}

const issues = [];
const warnings = [];
const nodeMajor = Number(process.versions.node.split('.')[0] || 0);

if (nodeMajor < 20) {
  warnings.push(`Node.js ${process.versions.node} detected. Node.js 20 or newer is recommended for this repo.`);
}

if (!hasDirectory(rootNodeModulesPath)) {
  warnings.push('Root dependencies are not installed yet. Run `npm install` before starting the app.');
}

if (!fs.existsSync(envPath)) {
  issues.push('Missing `.env` file in the project root.');
} else {
  const env = parseEnvFile(fs.readFileSync(envPath, 'utf8'));

  requiredFirebaseKeys.forEach((key) => {
    const value = String(env[key] || '').trim();
    if (!value) {
      issues.push(`Missing value for ${key}.`);
      return;
    }

    if (isPlaceholderValue(value)) {
      issues.push(`${key} still contains a placeholder value.`);
    }
  });

  if (String(env.VITE_USE_FUNCTIONS_EMULATOR || '').trim().toLowerCase() === 'true' && !hasDirectory(functionsNodeModulesPath)) {
    issues.push('Functions emulator is enabled, but `functions` dependencies are not installed. Run `npm --prefix functions install`.');
  }
}

if (issues.length) {
  console.error('Algoassists setup check failed.\n');
  issues.forEach((issue) => console.error(`- ${issue}`));
  if (warnings.length) {
    console.error('\nWarnings:');
    warnings.forEach((warning) => console.error(`- ${warning}`));
  }
  console.error('\nNext steps:');
  console.error('- Create or update `.env` using the keys from `.env.example`.');
  console.error('- Paste the real Firebase web app values for this project.');
  console.error('- Keep `VITE_USE_FUNCTIONS_EMULATOR=false` unless you are running the local backend.');
  process.exitCode = 1;
} else {
  console.log('Algoassists setup check passed.');
  if (warnings.length) {
    console.log('\nWarnings:');
    warnings.forEach((warning) => console.log(`- ${warning}`));
  }
}
