import { truncateText } from './ml/shared.js';

function getNonEmptyLines(code = '') {
  return String(code)
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, snippet: line.trim() }))
    .filter((item) => item.snippet);
}

export function createFallbackErrorDetection({ code = '', language = 'javascript' }) {
  const lines = getNonEmptyLines(code);
  const errors = [];

  if (language === 'html') {
    const seenIds = new Map();

    for (const item of lines) {
      const { line, snippet } = item;

      for (const match of snippet.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
        const idValue = match[1];
        if (seenIds.has(idValue)) {
          errors.push({
            line,
            severity: 'warning',
            type: 'html',
            message: `Duplicate id "${idValue}" found in the document.`,
            explanation: `Algoassists could not reach Gemini, so this local HTML check is flagging duplicate ids. The first instance appeared on line ${seenIds.get(idValue)}.`,
            fix: 'Use unique id values so labels, scripts, and anchors target the correct element.',
            replacement: snippet,
          });
        } else {
          seenIds.set(idValue, line);
        }
      }

      if (/<img\b/i.test(snippet) && !/\balt\s*=/i.test(snippet)) {
        errors.push({
          line,
          severity: 'warning',
          type: 'accessibility',
          message: 'Image tag is missing alt text.',
          explanation: 'Algoassists could not reach Gemini, so this local HTML fallback is checking for common accessibility gaps.',
          fix: 'Add an alt attribute that describes the image, or use alt="" for decorative images.',
          replacement: snippet.replace('<img', '<img alt="Describe this image"'),
        });
      }

      if (/<button\b/i.test(snippet) && !/\btype\s*=/i.test(snippet)) {
        errors.push({
          line,
          severity: 'warning',
          type: 'html',
          message: 'Button element does not declare a type attribute.',
          explanation: 'Buttons inside forms default to type="submit", which can cause accidental submissions.',
          fix: 'Set type="button" for client-side actions or type="submit" when the form should submit.',
          replacement: snippet.replace('<button', '<button type="button"'),
        });
      }

      if (/\bon[a-z]+\s*=\s*["'][^"']+["']/i.test(snippet)) {
        errors.push({
          line,
          severity: 'warning',
          type: 'maintainability',
          message: 'Inline event handler found in markup.',
          explanation: 'Inline handlers make HTML harder to maintain and can hide missing JavaScript dependencies.',
          fix: 'Move the event binding into a script and attach it with addEventListener.',
          replacement: snippet.replace(/\s+on[a-z]+\s*=\s*["'][^"']+["']/i, ''),
        });
      }
    }

    if (errors.length) {
      return { errors: errors.slice(0, 6) };
    }
  }

  const suspiciousLine = lines.find((item) => /console\.log|print\(|TODO|FIXME|debugger\b/i.test(item.snippet));

  if (suspiciousLine) {
    errors.push({
      line: suspiciousLine.line,
      severity: 'warning',
      type: 'review',
      message: 'This line looks like temporary debug or unfinished code.',
      explanation: `Algoassists could not reach Gemini, so this is a local heuristic check for ${language} code.`,
      fix: 'Review whether this line should stay in the final version.',
      replacement: suspiciousLine.snippet,
    });
  }

  return { errors };
}

export function createFallbackExplanation({ code = '' }) {
  const lines = getNonEmptyLines(code).slice(0, 8);
  return {
    lines: lines.map((item) => ({
      line: item.line,
      snippet: item.snippet,
      explanation: 'This line is part of the current code flow. Gemini was unavailable, so this is a lightweight local explanation.',
    })),
  };
}

export function createFallbackReadme({
  projectName = 'Project',
  techStack = [],
  description = '',
  codeContext = '',
}) {
  const stack = techStack.length ? techStack.join(', ') : 'JavaScript';
  const preview = truncateText(codeContext, 400);

  return {
    markdown: `# ${projectName}

## Overview
${description || 'Project documentation generated from the current workspace.'}

## Tech Stack
${stack}

## Setup
1. Install dependencies.
2. Start the development server.
3. Open the app in your browser.

## Usage
Use the workspace tools to inspect, explain, and improve your code.

## Code Context Preview
\`\`\`
${preview || 'No code context was available.'}
\`\`\`
`,
  };
}

export function createFallbackDiagram() {
  return {
    diagramType: 'flowchart',
    mermaid: `flowchart TD
    A[Import code] --> B[Analyze current workspace]
    B --> C[Generate explanation or fixes]
    C --> D[Review result in Algoassists]`,
  };
}

export function createFallbackChat({ question = '' }) {
  return {
    answer: `I could not reach Gemini right now. Your question was: "${truncateText(question, 160)}". Please add a Gemini API key in API Settings or configure GEMINI_API_KEY for the local emulator.`,
  };
}

export function createFallbackFix({ code = '' }) {
  return {
    code,
    summary: 'No AI repair model was available, so the original code was left unchanged.',
  };
}
