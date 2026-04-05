export const SUPPORTED_DEFECT_LANGUAGES = new Set([
  'javascript',
  'typescript',
  'python',
  'java',
  'cpp',
]);

export const RETRIEVAL_LANGUAGE_ALIASES = {
  javascript: 'javascript',
  typescript: 'javascript',
  python: 'python',
  java: 'java',
  cpp: 'cpp',
};

export function normalizeWhitespace(value = '') {
  return String(value).replace(/\s+/g, ' ').trim();
}

export function truncateText(value = '', maxLength = 280) {
  const normalized = normalizeWhitespace(value);
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

export function safeNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

export function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function splitIdentifierTokens(value = '') {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_./\\-]+/g, ' ');
}

export function tokenizeText(value = '') {
  return splitIdentifierTokens(String(value).toLowerCase())
    .replace(/[^a-z0-9+#]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && token.length < 40);
}

export function createTokenFrequency(tokens = []) {
  const counts = new Map();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  return counts;
}
