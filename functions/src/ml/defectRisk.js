import { loadJsonArtifact } from './artifactLoader.js';
import { clampRiskScore, createFeatureVector, extractWorkspaceMetrics, summarizeTopMetricContributions } from './metrics.js';
import { SUPPORTED_DEFECT_LANGUAGES, truncateText } from './shared.js';
import { parseWorkspaceFiles } from './workspace.js';

const DEFECT_ARTIFACT = 'defect-model.json';

function sigmoid(value) {
  if (value >= 0) {
    const exponent = Math.exp(-value);
    return 1 / (1 + exponent);
  }

  const exponent = Math.exp(value);
  return exponent / (1 + exponent);
}

export function predictWithArtifact(artifact, metrics = {}) {
  const featureVector = createFeatureVector(artifact.featureNames, metrics);
  let logit = artifact.intercept || 0;
  const contributions = [];

  artifact.featureNames.forEach((name, index) => {
    const value = featureVector[index];
    const mean = artifact.means[index] || 0;
    const stdDev = artifact.stdDevs[index] || 1;
    const normalized = stdDev ? (value - mean) / stdDev : value - mean;
    const contribution = normalized * (artifact.coefficients[index] || 0);
    logit += contribution;
    contributions.push({ name, value, contribution });
  });

  return {
    probability: clampRiskScore(sigmoid(logit)),
    contributions,
  };
}

export function buildPromptFocus(fileRisks = []) {
  if (!fileRisks.length) {
    return '';
  }

  return fileRisks
    .slice(0, 3)
    .map((file) => {
      const metricSummary = file.topMetrics
        .map((metric) => `${metric.name}=${metric.value}`)
        .join(', ');

      return `${file.path} risk ${file.score} driven by ${metricSummary}`;
    })
    .join(' | ');
}

export function scoreWorkspaceForDefectRisk({
  code = '',
  language = 'javascript',
  fileName = 'main.js',
  artifact = loadJsonArtifact(DEFECT_ARTIFACT),
} = {}) {
  if (!artifact) {
    return {
      enabled: false,
      modelVersion: 'missing-artifact',
      fileRisks: [],
      promptFocus: '',
    };
  }

  const workspaceFiles = parseWorkspaceFiles({ code, language, fileName });
  const supportedFiles = workspaceFiles.filter((file) => SUPPORTED_DEFECT_LANGUAGES.has(file.language));

  if (!supportedFiles.length) {
    return {
      enabled: false,
      modelVersion: artifact.modelVersion,
      fileRisks: [],
      promptFocus: '',
    };
  }

  const fileRisks = extractWorkspaceMetrics(workspaceFiles)
    .filter((file) => file.supported)
    .map((file) => {
      const prediction = predictWithArtifact(artifact, file.metrics);
      return {
        path: file.path,
        name: file.name,
        language: file.language,
        score: prediction.probability,
        metrics: file.metrics,
        topMetrics: summarizeTopMetricContributions(prediction.contributions),
      };
    })
    .sort((left, right) => right.score - left.score);

  return {
    enabled: fileRisks.length > 0,
    modelVersion: artifact.modelVersion,
    validationMetrics: artifact.validationMetrics || {},
    fileRisks,
    promptFocus: truncateText(buildPromptFocus(fileRisks), 600),
  };
}
