import test from 'node:test';
import assert from 'node:assert/strict';
import { extractWorkspaceMetrics } from './metrics.js';

test('extractWorkspaceMetrics returns numeric heuristic metrics across supported languages', () => {
  const files = [
    {
      path: 'src/app.js',
      language: 'javascript',
      content: `
        import helper from './helper.js';
        export function run(items) {
          if (!items.length) return [];
          return items.map((item) => helper(item));
        }
      `,
    },
    {
      path: 'src/app.ts',
      language: 'typescript',
      content: `
        export class RepoService {
          private count = 0;
          public fetch(id: string) {
            return id ?? '';
          }
        }
      `,
    },
    {
      path: 'worker/main.py',
      language: 'python',
      content: `
class Runner:
    def __init__(self):
        self.total = 0

    def work(self, values):
        for value in values:
            if value > 0:
                self.total += value
        return self.total
      `,
    },
    {
      path: 'Main.java',
      language: 'java',
      content: `
        public class Main {
          private int total = 0;
          public int add(int value) {
            if (value > 0) {
              total += value;
            }
            return total;
          }
        }
      `,
    },
    {
      path: 'math.cpp',
      language: 'cpp',
      content: `
        #include "util.h"
        class Calculator {
        public:
          int sum(int a, int b) {
            if (a > b) {
              return a + b;
            }
            return b + a;
          }
        };
      `,
    },
  ];

  const metrics = extractWorkspaceMetrics(files);
  assert.equal(metrics.length, files.length);

  for (const item of metrics) {
    assert.equal(item.supported, true);
    assert.ok(item.metrics.loc > 0, `${item.path} should have loc`);
    assert.ok(item.metrics.wmc >= 1, `${item.path} should have wmc`);
    assert.ok(item.metrics.avg_cc >= 1, `${item.path} should have avg_cc`);
  }
});

test('extractWorkspaceMetrics tracks simple workspace coupling via inbound and outbound counts', () => {
  const metrics = extractWorkspaceMetrics([
    {
      path: 'src/index.js',
      language: 'javascript',
      content: `import service from './service.js'; export function run() { return service(); }`,
    },
    {
      path: 'src/service.js',
      language: 'javascript',
      content: `export default function service() { return true; }`,
    },
  ]);

  const byPath = Object.fromEntries(metrics.map((item) => [item.path, item.metrics]));
  assert.equal(byPath['src/index.js'].ce, 1);
  assert.equal(byPath['src/service.js'].ca, 1);
});
