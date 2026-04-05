import { scoreWorkspaceForDefectRisk } from './ml/defectRisk.js';
import { searchExplainerExamples } from './ml/explainerSearch.js';
import { createFallbackErrorDetection, createFallbackExplanation } from './fallbacks.js';
import { buildDetectionInput, buildExplainInput } from './promptBudget.js';

function createUnavailableMlSummary() {
  return {
    enabled: false,
    modelVersion: 'scoring-unavailable',
    fileRisks: [],
    promptFocus: '',
    validationMetrics: {},
  };
}

function createUnavailableRetrievalSummary() {
  return {
    enabled: false,
    modelVersion: 'retrieval-unavailable',
    examples: [],
  };
}

export async function buildDetectErrorsResponse({
  code = '',
  language = 'javascript',
  fileName = 'main.js',
  apiKey = '',
  generateJsonImpl,
  mlScorer = scoreWorkspaceForDefectRisk,
}) {
  let ml = createUnavailableMlSummary();

  try {
    ml = mlScorer({ code, language, fileName }) || createUnavailableMlSummary();
  } catch {
    ml = createUnavailableMlSummary();
  }

  let result;
  try {
    result = await generateJsonImpl({
      instruction:
        'You are Algoassists. Return only valid JSON: {"errors":[{"line":number,"severity":"error"|"warning","type":string,"message":string,"explanation":string,"fix":string,"replacement":string}]}. Be specific, concise, and beginner-friendly. Use mlContext only as a prioritization hint. If code lines are numbered, preserve those original line numbers.',
      input: buildDetectionInput({ code, language, fileName, ml }),
      apiKeyOverride: apiKey,
      maxOutputTokens: 1400,
    });
  } catch (error) {
    result = createFallbackErrorDetection({ code, language, error });
  }

  return {
    errors: result.errors || [],
    ml,
  };
}

export async function buildExplainCodeResponse({
  code = '',
  language = 'javascript',
  apiKey = '',
  generateJsonImpl,
  retrievalSearch = searchExplainerExamples,
}) {
  let retrieval = createUnavailableRetrievalSummary();

  try {
    retrieval = retrievalSearch({ code, language }) || createUnavailableRetrievalSummary();
  } catch {
    retrieval = createUnavailableRetrievalSummary();
  }

  let result;
  try {
    result = await generateJsonImpl({
      instruction:
        'You are Algoassists. Return only valid JSON: {"lines":[{"line":number,"snippet":string,"explanation":string}]}. Explain the most important code lines clearly and briefly. If code lines are numbered, preserve those original line numbers. Use retrievalContext only when it genuinely helps.',
      input: buildExplainInput({ code, language, retrieval }),
      apiKeyOverride: apiKey,
      maxOutputTokens: 1100,
    });
  } catch (error) {
    result = createFallbackExplanation({ code, language, error });
  }

  return {
    lines: result.lines || [],
    retrieval,
  };
}
