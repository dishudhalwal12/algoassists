import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatInput,
  buildDetectionInput,
  buildReadmeInput,
  compactCodeForModel,
  compactPayload,
} from './promptBudget.js';

test('compactCodeForModel preserves original line numbers while shrinking verbose code', () => {
  const code = Array.from({ length: 80 }, (_, index) => `const value${index} = ${index};`).join('\n');
  const compacted = compactCodeForModel(code, 'javascript', {
    maxLines: 20,
    maxChars: 600,
    includeLineNumbers: true,
    dropBlankLines: true,
  });

  assert.match(compacted, /0001:/);
  assert.ok(compacted.length <= 650);
});

test('buildDetectionInput returns a compact code payload and trimmed ML context', () => {
  const input = buildDetectionInput({
    code: 'function test() {\n  return true;\n}',
    language: 'javascript',
    fileName: 'test.js',
    ml: {
      enabled: true,
      promptFocus: 'Very long focus '.repeat(40),
      fileRisks: [
        {
          path: 'test.js',
          language: 'javascript',
          score: 0.9,
          topMetrics: [{ name: 'loc', value: 12 }, { name: 'wmc', value: 5 }, { name: 'cbo', value: 2 }],
        },
      ],
    },
  });

  assert.ok(input.code.includes('0001:'));
  assert.equal(input.mlContext.fileRisks[0].topMetrics.length, 2);
  assert.ok(input.mlContext.promptFocus.length <= 220);
});

test('buildReadmeInput and buildChatInput shrink workspace context aggressively', () => {
  const multiFileCode = `// FILE: src/a.js\nexport function alpha() {\n  return 1;\n}\n\n// FILE: src/b.js\nexport function beta() {\n  return 2;\n}\n`;
  const readmeInput = buildReadmeInput({
    projectName: 'Algoassists',
    techStack: ['React', 'Firebase', 'Gemini', 'Tailwind CSS'],
    description: 'A very long description '.repeat(30),
    codeContext: multiFileCode,
    language: 'javascript',
  });
  const chatInput = buildChatInput({
    code: multiFileCode,
    language: 'javascript',
    question: 'Explain both files and what they return',
    history: [
      { role: 'user', content: 'First question' },
      { role: 'assistant', content: 'First answer' },
    ],
  });

  assert.equal(readmeInput.workspaceSummary.files.length, 2);
  assert.equal(chatInput.history.length, 2);
  assert.ok(chatInput.workspaceSummary.files[0].preview.length < multiFileCode.length);
});

test('compactPayload removes nullish values and extra whitespace', () => {
  const payload = compactPayload({
    title: '  Hello   world  ',
    empty: '',
    nested: {
      keep: ' value ',
      drop: null,
    },
  });

  assert.deepEqual(payload, {
    title: 'Hello world',
    nested: {
      keep: 'value',
    },
  });
});
