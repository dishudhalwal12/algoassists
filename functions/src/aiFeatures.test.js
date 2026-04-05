import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDetectErrorsResponse, buildExplainCodeResponse } from './aiFeatures.js';

test('buildDetectErrorsResponse preserves errors and includes ML context for supported input', async () => {
  let capturedInput = null;
  const response = await buildDetectErrorsResponse({
    code: `function sum(a, b) { return a + b }`,
    language: 'javascript',
    fileName: 'sum.js',
    mlScorer: () => ({
      enabled: true,
      modelVersion: 'fixture-v1',
      fileRisks: [
        {
          path: 'sum.js',
          language: 'javascript',
          score: 0.88,
          topMetrics: [{ name: 'loc', value: 10 }],
        },
      ],
      promptFocus: 'sum.js risk 0.88 driven by loc=10',
    }),
    generateJsonImpl: async ({ input }) => {
      capturedInput = input;
      return {
        errors: [
          {
            line: 1,
            severity: 'warning',
            type: 'style',
            message: 'Example warning',
          },
        ],
      };
    },
  });

  assert.equal(response.ml.enabled, true);
  assert.equal(response.errors.length, 1);
  assert.equal(capturedInput.mlContext.fileRisks[0].path, 'sum.js');
});

test('buildDetectErrorsResponse falls back to Gemini-only context for unsupported languages', async () => {
  let capturedInput = null;
  const response = await buildDetectErrorsResponse({
    code: '{"ok":true}',
    language: 'json',
    fileName: 'data.json',
    mlScorer: () => ({
      enabled: false,
      modelVersion: 'fixture-v1',
      fileRisks: [],
      promptFocus: '',
    }),
    generateJsonImpl: async ({ input }) => {
      capturedInput = input;
      return { errors: [] };
    },
  });

  assert.equal(response.ml.enabled, false);
  assert.equal(capturedInput.mlContext, null);
});

test('buildExplainCodeResponse returns retrieval examples when the search layer finds matches', async () => {
  let capturedInput = null;
  const response = await buildExplainCodeResponse({
    code: 'function twoSum(nums, target) {}',
    language: 'javascript',
    retrievalSearch: () => ({
      enabled: true,
      modelVersion: 'leetcode-tfidf-v1',
      examples: [
        {
          title: 'Two Sum',
          slug: 'two-sum',
          difficulty: 'Easy',
          language: 'javascript',
          score: 0.91,
          summary: 'summary',
          explanation: 'explanation',
          solution: 'solution',
        },
      ],
    }),
    generateJsonImpl: async ({ input }) => {
      capturedInput = input;
      return {
        lines: [
          {
            line: 1,
            snippet: 'function twoSum(nums, target) {}',
            explanation: 'Defines a function.',
          },
        ],
      };
    },
  });

  assert.equal(response.retrieval.enabled, true);
  assert.equal(response.lines.length, 1);
  assert.equal(capturedInput.retrievalContext[0].title, 'Two Sum');
  assert.equal(capturedInput.retrievalContext[0].difficulty, 'Easy');
});

test('buildExplainCodeResponse still returns lines when retrieval finds no matches', async () => {
  const response = await buildExplainCodeResponse({
    code: 'print("hi")',
    language: 'python',
    retrievalSearch: () => ({
      enabled: false,
      modelVersion: 'leetcode-tfidf-v1',
      examples: [],
    }),
    generateJsonImpl: async () => ({
      lines: [
        {
          line: 1,
          snippet: 'print("hi")',
          explanation: 'Prints text.',
        },
      ],
    }),
  });

  assert.equal(response.retrieval.enabled, false);
  assert.equal(response.lines[0].line, 1);
});

test('buildDetectErrorsResponse degrades gracefully when ML scoring throws', async () => {
  const response = await buildDetectErrorsResponse({
    code: 'console.log("debug");',
    language: 'javascript',
    fileName: 'debug.js',
    mlScorer: () => {
      throw new Error('ML artifact crash');
    },
    generateJsonImpl: async () => {
      throw new Error('Gemini unavailable');
    },
  });

  assert.equal(response.ml.enabled, false);
  assert.equal(response.ml.modelVersion, 'scoring-unavailable');
  assert.equal(response.errors.length, 1);
  assert.equal(response.errors[0].severity, 'warning');
});

test('buildExplainCodeResponse degrades gracefully when retrieval search throws', async () => {
  const response = await buildExplainCodeResponse({
    code: 'const x = 1;',
    language: 'javascript',
    retrievalSearch: () => {
      throw new Error('retrieval unavailable');
    },
    generateJsonImpl: async () => ({
      lines: [
        {
          line: 1,
          snippet: 'const x = 1;',
          explanation: 'Defines a constant.',
        },
      ],
    }),
  });

  assert.equal(response.retrieval.enabled, false);
  assert.equal(response.retrieval.modelVersion, 'retrieval-unavailable');
  assert.equal(response.lines.length, 1);
});
