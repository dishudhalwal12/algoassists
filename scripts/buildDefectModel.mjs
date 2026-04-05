import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const datasetDir = path.join(repoRoot, 'dataset', 'datasets-software defect prediction');
const artifactPath = path.join(repoRoot, 'functions', 'src', 'ml', 'artifacts', 'defect-model.json');

function parseCsvLine(line) {
  return line.split(',').map((value) => Number(value.trim()));
}

function loadRows() {
  const rows = [];
  const files = fs.readdirSync(datasetDir).filter((file) => file.endsWith('.csv')).sort();

  for (const file of files) {
    const contents = fs.readFileSync(path.join(datasetDir, file), 'utf8').trim().split(/\r?\n/);
    const header = contents[0].split(',');
    for (const line of contents.slice(1)) {
      if (!line.trim()) {
        continue;
      }

      const values = parseCsvLine(line);
      const metrics = header.slice(0, -1).map((name, index) => [name, values[index]]);
      rows.push({
        source: file,
        features: Object.fromEntries(metrics),
        label: values[values.length - 1],
      });
    }
  }

  return rows;
}

function createDataset(rows) {
  const featureNames = Object.keys(rows[0].features);
  const training = [];
  const validation = [];

  rows.forEach((row, index) => {
    const target = index % 5 === 0 ? validation : training;
    target.push({
      x: featureNames.map((name) => row.features[name]),
      y: row.label,
    });
  });

  return { featureNames, training, validation };
}

function computeStandardization(samples) {
  const means = new Array(samples[0].x.length).fill(0);
  const stdDevs = new Array(samples[0].x.length).fill(0);

  samples.forEach((sample) => {
    sample.x.forEach((value, index) => {
      means[index] += value;
    });
  });
  means.forEach((sum, index) => {
    means[index] = sum / samples.length;
  });

  samples.forEach((sample) => {
    sample.x.forEach((value, index) => {
      const diff = value - means[index];
      stdDevs[index] += diff * diff;
    });
  });
  stdDevs.forEach((sum, index) => {
    stdDevs[index] = Math.sqrt(sum / samples.length) || 1;
  });

  return { means, stdDevs };
}

function standardizeSample(sample, means, stdDevs) {
  return sample.map((value, index) => (value - means[index]) / stdDevs[index]);
}

function sigmoid(value) {
  if (value >= 0) {
    const exponent = Math.exp(-value);
    return 1 / (1 + exponent);
  }

  const exponent = Math.exp(value);
  return exponent / (1 + exponent);
}

function trainLogisticRegression(samples, labels, featureCount) {
  const coefficients = new Array(featureCount).fill(0);
  let intercept = 0;
  const learningRate = 0.08;
  const l2 = 0.0025;
  const positiveCount = labels.reduce((sum, value) => sum + value, 0);
  const negativeCount = labels.length - positiveCount;
  const positiveWeight = negativeCount / Math.max(1, positiveCount);

  for (let iteration = 0; iteration < 500; iteration += 1) {
    const coefficientGradients = new Array(featureCount).fill(0);
    let interceptGradient = 0;

    for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex += 1) {
      const sample = samples[sampleIndex];
      const label = labels[sampleIndex];
      let logit = intercept;

      for (let featureIndex = 0; featureIndex < featureCount; featureIndex += 1) {
        logit += sample[featureIndex] * coefficients[featureIndex];
      }

      const probability = sigmoid(logit);
      const sampleWeight = label === 1 ? positiveWeight : 1;
      const error = (probability - label) * sampleWeight;
      interceptGradient += error;

      for (let featureIndex = 0; featureIndex < featureCount; featureIndex += 1) {
        coefficientGradients[featureIndex] += error * sample[featureIndex];
      }
    }

    intercept -= learningRate * (interceptGradient / samples.length);

    for (let featureIndex = 0; featureIndex < featureCount; featureIndex += 1) {
      const penalty = l2 * coefficients[featureIndex];
      coefficients[featureIndex] -= learningRate * ((coefficientGradients[featureIndex] / samples.length) + penalty);
    }
  }

  return { coefficients, intercept };
}

function predictProbability(sample, model) {
  let logit = model.intercept;
  for (let index = 0; index < sample.length; index += 1) {
    logit += sample[index] * model.coefficients[index];
  }
  return sigmoid(logit);
}

function computeValidationMetrics(samples, labels, model) {
  let truePositive = 0;
  let falsePositive = 0;
  let trueNegative = 0;
  let falseNegative = 0;

  samples.forEach((sample, index) => {
    const prediction = predictProbability(sample, model) >= 0.5 ? 1 : 0;
    const label = labels[index];
    if (prediction === 1 && label === 1) truePositive += 1;
    if (prediction === 1 && label === 0) falsePositive += 1;
    if (prediction === 0 && label === 0) trueNegative += 1;
    if (prediction === 0 && label === 1) falseNegative += 1;
  });

  const accuracy = (truePositive + trueNegative) / Math.max(1, samples.length);
  const precision = truePositive / Math.max(1, truePositive + falsePositive);
  const recall = truePositive / Math.max(1, truePositive + falseNegative);
  const f1 = (2 * precision * recall) / Math.max(1e-9, precision + recall);

  return {
    accuracy: Number(accuracy.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
    validationSamples: samples.length,
  };
}

export function buildDefectModelArtifact() {
  const rows = loadRows();
  const { featureNames, training, validation } = createDataset(rows);
  const standardization = computeStandardization(training);
  const trainingSamples = training.map((sample) => standardizeSample(sample.x, standardization.means, standardization.stdDevs));
  const validationSamples = validation.map((sample) => standardizeSample(sample.x, standardization.means, standardization.stdDevs));
  const trainingLabels = training.map((sample) => sample.y);
  const validationLabels = validation.map((sample) => sample.y);
  const model = trainLogisticRegression(trainingSamples, trainingLabels, featureNames.length);
  const validationMetrics = computeValidationMetrics(validationSamples, validationLabels, model);

  return {
    modelVersion: 'defect-logreg-v1',
    builtAt: new Date().toISOString(),
    featureNames,
    means: standardization.means.map((value) => Number(value.toFixed(6))),
    stdDevs: standardization.stdDevs.map((value) => Number(value.toFixed(6))),
    coefficients: model.coefficients.map((value) => Number(value.toFixed(6))),
    intercept: Number(model.intercept.toFixed(6)),
    validationMetrics,
    source: {
      dataset: path.relative(repoRoot, datasetDir),
      rows: rows.length,
      files: fs.readdirSync(datasetDir).filter((file) => file.endsWith('.csv')).length,
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(path.dirname(artifactPath), { recursive: true });
  const artifact = buildDefectModelArtifact();
  fs.writeFileSync(artifactPath, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log(`Wrote ${path.relative(repoRoot, artifactPath)}`);
}
