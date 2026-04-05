import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createTokenFrequency, tokenizeText, truncateText } from '../functions/src/ml/shared.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const datasetPath = path.join(repoRoot, 'dataset', 'leetcode-solutions.jsonl');
const artifactPath = path.join(repoRoot, 'functions', 'src', 'ml', 'artifacts', 'explainer-index.json.gz');

const supportedLanguages = {
  javascript: 'javascript',
  python: 'python',
  java: 'java',
  'c++': 'cpp',
};

function readDataset() {
  return fs
    .readFileSync(datasetPath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function createDocument(problem, answerLanguage, languageKey) {
  const solution = problem.answer?.[answerLanguage] || '';
  const explanation = problem.answer?.explanation || '';
  const combined = [
    problem.title,
    problem.difficulty,
    problem.content,
    explanation,
    solution,
  ].join('\n');
  const frequencies = createTokenFrequency(tokenizeText(combined));

  return {
    title: problem.title,
    slug: problem.slug,
    difficulty: problem.difficulty,
    summary: truncateText(problem.content, 420),
    explanation: truncateText(explanation, 520),
    solution: truncateText(solution, 520),
    frequencies,
    language: languageKey,
  };
}

function buildLanguageSection(documents) {
  const documentCount = documents.length;
  const documentFrequency = new Map();

  documents.forEach((document) => {
    for (const token of document.frequencies.keys()) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  });

  const vocabulary = [...documentFrequency.entries()]
    .filter(([, count]) => count >= 2)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 8000)
    .map(([token]) => token);
  const vocabularyLookup = new Map(vocabulary.map((token, index) => [token, index]));
  const idf = vocabulary.map((token) => {
    const count = documentFrequency.get(token) || 0;
    return Number((Math.log((1 + documentCount) / (1 + count)) + 1).toFixed(6));
  });

  const serializedDocuments = documents.map((document) => {
    let norm = 0;
    const weights = [];

    document.frequencies.forEach((count, token) => {
      const tokenIndex = vocabularyLookup.get(token);
      if (tokenIndex === undefined) {
        return;
      }
      const weight = (1 + Math.log(count)) * idf[tokenIndex];
      weights.push([tokenIndex, weight]);
      norm += weight * weight;
    });

    const magnitude = Math.sqrt(norm) || 1;
    const normalizedWeights = weights
      .map(([tokenIndex, weight]) => [tokenIndex, Number((weight / magnitude).toFixed(6))])
      .sort((left, right) => right[1] - left[1])
      .slice(0, 140);

    return {
      title: document.title,
      slug: document.slug,
      difficulty: document.difficulty,
      summary: document.summary,
      explanation: document.explanation,
      solution: document.solution,
      weights: normalizedWeights,
    };
  });

  return {
    documentCount,
    vocabulary,
    idf,
    documents: serializedDocuments,
  };
}

export function buildExplainerIndexArtifact() {
  const problems = readDataset();
  const languageBuckets = Object.values(supportedLanguages).reduce(
    (accumulator, language) => ({ ...accumulator, [language]: [] }),
    {},
  );

  problems.forEach((problem) => {
    Object.entries(supportedLanguages).forEach(([answerLanguage, languageKey]) => {
      if (!problem.answer?.[answerLanguage]) {
        return;
      }
      languageBuckets[languageKey].push(createDocument(problem, answerLanguage, languageKey));
    });
  });

  const languages = Object.fromEntries(
    Object.entries(languageBuckets).map(([language, documents]) => [language, buildLanguageSection(documents)]),
  );

  return {
    modelVersion: 'leetcode-tfidf-v1',
    builtAt: new Date().toISOString(),
    source: {
      dataset: path.relative(repoRoot, datasetPath),
      problems: problems.length,
    },
    languages,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(path.dirname(artifactPath), { recursive: true });
  const artifact = buildExplainerIndexArtifact();
  fs.writeFileSync(artifactPath, zlib.gzipSync(JSON.stringify(artifact)));
  console.log(`Wrote ${path.relative(repoRoot, artifactPath)}`);
}
