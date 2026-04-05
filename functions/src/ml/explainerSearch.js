import { loadJsonArtifact } from './artifactLoader.js';
import {
  RETRIEVAL_LANGUAGE_ALIASES,
  createTokenFrequency,
  tokenizeText,
  truncateText,
} from './shared.js';

const EXPLAINER_ARTIFACT = 'explainer-index.json.gz';
const sectionCache = new WeakMap();

function getSectionRuntime(section) {
  if (sectionCache.has(section)) {
    return sectionCache.get(section);
  }

  const vocabularyLookup = new Map(section.vocabulary.map((token, index) => [token, index]));
  const runtime = { vocabularyLookup };
  sectionCache.set(section, runtime);
  return runtime;
}

function createQueryWeights(tokens = [], section) {
  const runtime = getSectionRuntime(section);
  const frequencies = createTokenFrequency(tokens);
  const weights = [];
  let norm = 0;

  frequencies.forEach((count, token) => {
    const tokenIndex = runtime.vocabularyLookup.get(token);
    if (tokenIndex === undefined) {
      return;
    }

    const tf = 1 + Math.log(count);
    const weight = tf * section.idf[tokenIndex];
    weights.push([tokenIndex, weight]);
    norm += weight * weight;
  });

  const magnitude = Math.sqrt(norm) || 1;
  return new Map(weights.map(([index, weight]) => [index, weight / magnitude]));
}

function scoreDocument(queryWeights, document) {
  let score = 0;

  for (const [tokenIndex, weight] of document.weights) {
    if (!queryWeights.has(tokenIndex)) {
      continue;
    }
    score += queryWeights.get(tokenIndex) * weight;
  }

  return score;
}

export function searchExplainerExamples({
  code = '',
  language = 'javascript',
  limit = 3,
  artifact = loadJsonArtifact(EXPLAINER_ARTIFACT),
} = {}) {
  if (!artifact) {
    return {
      enabled: false,
      modelVersion: 'missing-artifact',
      examples: [],
    };
  }

  const normalizedLanguage = RETRIEVAL_LANGUAGE_ALIASES[language];
  const section = normalizedLanguage ? artifact.languages?.[normalizedLanguage] : null;
  if (!section) {
    return {
      enabled: false,
      modelVersion: artifact.modelVersion,
      examples: [],
    };
  }

  const queryTokens = tokenizeText(code).slice(0, 500);
  if (!queryTokens.length) {
    return {
      enabled: false,
      modelVersion: artifact.modelVersion,
      examples: [],
    };
  }

  const queryWeights = createQueryWeights(queryTokens, section);
  const examples = section.documents
    .map((document) => ({
      ...document,
      score: Number(scoreDocument(queryWeights, document).toFixed(4)),
    }))
    .filter((document) => document.score >= 0.025)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((document) => ({
      title: document.title,
      slug: document.slug,
      difficulty: document.difficulty,
      language: normalizedLanguage,
      score: document.score,
      summary: truncateText(document.summary, 220),
      explanation: truncateText(document.explanation, 260),
      solution: truncateText(document.solution, 320),
    }));

  return {
    enabled: examples.length > 0,
    modelVersion: artifact.modelVersion,
    examples,
  };
}
