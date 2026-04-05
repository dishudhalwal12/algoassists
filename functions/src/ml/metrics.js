import path from 'node:path';
import {
  SUPPORTED_DEFECT_LANGUAGES,
  clampNumber,
  safeNumber,
} from './shared.js';

function stripComments(content = '', language = 'javascript') {
  let stripped = String(content || '').replace(/\/\*[\s\S]*?\*\//g, '');

  if (language === 'python') {
    stripped = stripped.replace(/^\s*#.*$/gm, '');
  } else {
    stripped = stripped.replace(/^\s*\/\/.*$/gm, '');
  }

  return stripped;
}

function countMatches(pattern, value = '') {
  const matches = value.match(pattern);
  return matches ? matches.length : 0;
}

function uniqueArray(values = []) {
  return [...new Set(values.filter(Boolean))];
}

function normalizeModuleName(value = '') {
  return value
    .replace(/\.[^.]+$/g, '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/index$/g, '')
    .trim();
}

function buildModuleAliases(filePath = '') {
  const normalized = normalizeModuleName(filePath);
  const basename = normalizeModuleName(path.basename(filePath));
  return uniqueArray([normalized, basename]);
}

function extractDependencies(content = '', language = 'javascript') {
  const dependencies = [];
  const add = (value = '') => {
    const normalized = normalizeModuleName(value);
    if (normalized) {
      dependencies.push(normalized);
    }
  };

  if (language === 'javascript' || language === 'typescript') {
    const importPattern = /import\s+[^'"]*?from\s+['"]([^'"]+)['"]/g;
    const requirePattern = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const match of content.matchAll(importPattern)) {
      add(match[1]);
    }
    for (const match of content.matchAll(requirePattern)) {
      add(match[1]);
    }
  } else if (language === 'python') {
    const importPattern = /^\s*import\s+([a-zA-Z0-9_., ]+)/gm;
    const fromPattern = /^\s*from\s+([a-zA-Z0-9_.]+)\s+import\s+/gm;
    for (const match of content.matchAll(importPattern)) {
      for (const name of match[1].split(',')) {
        add(name.trim().split(/\s+/)[0]);
      }
    }
    for (const match of content.matchAll(fromPattern)) {
      add(match[1]);
    }
  } else if (language === 'java') {
    const importPattern = /^\s*import\s+([a-zA-Z0-9_.]+);/gm;
    for (const match of content.matchAll(importPattern)) {
      add(match[1]);
    }
  } else if (language === 'cpp') {
    const includePattern = /^\s*#include\s+[<"]([^>"]+)[>"]/gm;
    for (const match of content.matchAll(includePattern)) {
      add(match[1]);
    }
  }

  return uniqueArray(dependencies);
}

function resolveDependencyTargets(files, dependencyMap) {
  const aliasLookup = new Map();

  files.forEach((file) => {
    buildModuleAliases(file.path).forEach((alias) => aliasLookup.set(alias, file.path));
  });

  const outboundByPath = new Map();

  files.forEach((file) => {
    const rawDependencies = dependencyMap.get(file.path) || [];
    const resolved = new Set();

    rawDependencies.forEach((dependency) => {
      if (aliasLookup.has(dependency) && aliasLookup.get(dependency) !== file.path) {
        resolved.add(aliasLookup.get(dependency));
        return;
      }

      const basename = normalizeModuleName(path.basename(dependency));
      if (aliasLookup.has(basename) && aliasLookup.get(basename) !== file.path) {
        resolved.add(aliasLookup.get(basename));
      }
    });

    outboundByPath.set(file.path, [...resolved]);
  });

  return outboundByPath;
}

function getLanguagePatterns(language = 'javascript') {
  if (language === 'python') {
    return {
      functionPattern: /^\s*def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/gm,
      classPattern: /^\s*class\s+[A-Za-z_]\w*/gm,
      publicPattern: /^\s*def\s+[a-zA-Z]\w*/gm,
      privateFieldPattern: /\bself\._[a-zA-Z_]\w*/g,
      fieldPattern: /\bself\.[a-zA-Z_]\w*/g,
    };
  }

  if (language === 'java') {
    return {
      functionPattern: /^\s*(?:public|private|protected|static|final|synchronized|abstract|\s)+[\w<>\[\], ?]+?\s+([A-Za-z_]\w*)\s*\(([^;{}]*)\)\s*\{/gm,
      classPattern: /^\s*(?:public\s+)?(?:abstract\s+)?class\s+[A-Za-z_]\w*/gm,
      publicPattern: /^\s*public\s+[\w<>\[\], ?]+?\s+[A-Za-z_]\w*\s*\(/gm,
      privateFieldPattern: /\bprivate\s+[\w<>\[\], ?]+?\s+[A-Za-z_]\w*\s*(?:=|;)/g,
      fieldPattern: /\b(?:public|private|protected)\s+[\w<>\[\], ?]+?\s+[A-Za-z_]\w*\s*(?:=|;)/g,
    };
  }

  if (language === 'cpp') {
    return {
      functionPattern: /^\s*(?:template\s*<[^>]+>\s*)?(?:inline|virtual|static|constexpr|friend|\s)*[\w:<>\[\],*&~]+?\s+([A-Za-z_]\w*)\s*\(([^;{}]*)\)\s*(?:const\s*)?\{/gm,
      classPattern: /^\s*(?:class|struct)\s+[A-Za-z_]\w*/gm,
      publicPattern: /^\s*public:\s*$/gm,
      privateFieldPattern: /\b(?:private|protected):/g,
      fieldPattern: /\b[A-Za-z_]\w*\s+[A-Za-z_]\w*\s*(?:=|;)/g,
    };
  }

  return {
    functionPattern: /^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)|^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>|^\s*(?:public|private|protected|async|static|get|set|\s)+([A-Za-z_$][\w$]*)\s*\(([^;{}]*)\)\s*\{/gm,
    classPattern: /^\s*(?:export\s+)?class\s+[A-Za-z_$][\w$]*/gm,
    publicPattern: /^\s*(?:export\s+)?(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(|^\s*export\s+const\s+[A-Za-z_$][\w$]*\s*=/gm,
    privateFieldPattern: /\b(?:private\s+[A-Za-z_$][\w$]*|#[_A-Za-z$][\w$]*)/g,
    fieldPattern: /\b(?:public|private|protected)?\s*[A-Za-z_$][\w$]*\s*(?::\s*[\w<>\[\]|]+)?\s*=\s*/g,
  };
}

function extractFunctionStats(content = '', language = 'javascript') {
  const patterns = getLanguagePatterns(language);
  const signatures = [];
  for (const match of content.matchAll(patterns.functionPattern)) {
    const name = match[1] || match[3] || match[5] || 'anonymous';
    const paramsSource = match[2] || match[4] || match[6] || '';
    const params = paramsSource
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    signatures.push({ name, paramsCount: params.length });
  }

  const functionCount = signatures.length;
  const avgParamCount = functionCount
    ? signatures.reduce((sum, item) => sum + item.paramsCount, 0) / functionCount
    : 0;

  return {
    functionCount,
    avgParamCount,
    publicMethodCount: countMatches(patterns.publicPattern, content),
    classCount: countMatches(patterns.classPattern, content),
    privateFieldCount: countMatches(patterns.privateFieldPattern, content),
    fieldDeclCount: countMatches(patterns.fieldPattern, content),
  };
}

function extractComplexityStats(content = '', language = 'javascript') {
  const conditionCount = countMatches(
    /\b(if|else if|elif|for|while|case|catch|except|switch)\b|&&|\|\||\?/g,
    content,
  );
  const callCount = countMatches(/\b[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?\s*\(/g, content);
  const fieldAccessCount = countMatches(/\b(?:this|self)\.[A-Za-z_]\w*|->\s*[A-Za-z_]\w*/g, content);
  const objectCreationCount =
    countMatches(/\bnew\s+[A-Za-z_]\w*/g, content) +
    countMatches(/\b[A-Z][A-Za-z0-9_]*\s*\(/g, language === 'python' ? content : '');
  const inheritanceCount =
    countMatches(/\bextends\b|\bimplements\b|:\s*public\b/g, content);
  const interfaceCount = countMatches(/\binterface\s+[A-Za-z_]\w*/g, content);

  return {
    conditionCount,
    callCount,
    fieldAccessCount,
    objectCreationCount,
    inheritanceCount,
    interfaceCount,
  };
}

function createMetricRecord(file, outboundCount, inboundCount, rawDependencies) {
  const stripped = stripComments(file.content, file.language);
  const lines = stripped.split(/\r?\n/);
  const loc = lines.filter((line) => line.trim()).length;
  const functionStats = extractFunctionStats(stripped, file.language);
  const complexityStats = extractComplexityStats(stripped, file.language);
  const supported = SUPPORTED_DEFECT_LANGUAGES.has(file.language);
  const functionCount = Math.max(functionStats.functionCount, 1);
  const sharedFieldUses = Math.min(complexityStats.fieldAccessCount, functionCount * 2);
  const totalComplexity = Math.max(1, complexityStats.conditionCount + functionCount);
  const avgComplexity = totalComplexity / functionCount;
  const maxComplexity = Math.max(1, Math.ceil(avgComplexity + Math.sqrt(avgComplexity)));
  const objectCoupling = uniqueArray([
    ...rawDependencies,
    ...Array.from(stripped.matchAll(/\bnew\s+([A-Za-z_]\w*)/g)).map((match) => match[1]),
  ]).length;

  const metrics = {
    wmc: safeNumber(functionStats.functionCount + complexityStats.conditionCount),
    dit: safeNumber(complexityStats.inheritanceCount),
    noc: safeNumber(functionStats.classCount),
    cbo: safeNumber(outboundCount + objectCoupling),
    rfc: safeNumber(functionStats.functionCount + Math.max(0, complexityStats.callCount - functionStats.functionCount)),
    lcom: safeNumber(Math.max(0, functionCount * 2 - sharedFieldUses)),
    ca: safeNumber(inboundCount),
    ce: safeNumber(outboundCount),
    npm: safeNumber(functionStats.publicMethodCount),
    lcom3: safeNumber(functionStats.functionCount ? Math.max(0, functionCount * 2 - sharedFieldUses) / functionCount : 0),
    loc: safeNumber(loc),
    dam: safeNumber(functionStats.fieldDeclCount ? functionStats.privateFieldCount / functionStats.fieldDeclCount : 0),
    moa: safeNumber(complexityStats.objectCreationCount),
    mfa: safeNumber(complexityStats.fieldAccessCount / Math.max(1, complexityStats.fieldAccessCount + complexityStats.callCount)),
    cam: safeNumber(functionStats.avgParamCount / Math.max(1, functionStats.avgParamCount + 2)),
    ic: safeNumber(complexityStats.interfaceCount),
    cbm: safeNumber(Math.min(complexityStats.callCount, functionCount * Math.max(1, outboundCount))),
    amc: safeNumber(loc / functionCount),
    max_cc: safeNumber(maxComplexity),
    avg_cc: safeNumber(avgComplexity),
  };

  return {
    path: file.path,
    name: file.name,
    language: file.language,
    supported,
    metrics,
  };
}

export function extractWorkspaceMetrics(files = []) {
  const normalizedFiles = files.map((file) => ({
    ...file,
    path: String(file.path || file.name || 'main.js'),
    language: file.language || 'javascript',
  }));
  const dependencyMap = new Map(
    normalizedFiles.map((file) => [file.path, extractDependencies(file.content, file.language)]),
  );
  const outboundByPath = resolveDependencyTargets(normalizedFiles, dependencyMap);
  const inboundByPath = new Map(normalizedFiles.map((file) => [file.path, 0]));

  outboundByPath.forEach((targets) => {
    targets.forEach((target) => inboundByPath.set(target, (inboundByPath.get(target) || 0) + 1));
  });

  return normalizedFiles.map((file) =>
    createMetricRecord(
      file,
      (outboundByPath.get(file.path) || []).length,
      inboundByPath.get(file.path) || 0,
      dependencyMap.get(file.path) || [],
    ),
  );
}

export function createFeatureVector(featureNames = [], metrics = {}) {
  return featureNames.map((name) => safeNumber(metrics[name], 0));
}

export function summarizeTopMetricContributions(contributions = [], topCount = 3) {
  return [...contributions]
    .sort((left, right) => Math.abs(right.contribution) - Math.abs(left.contribution))
    .slice(0, topCount)
    .map((item) => ({
      name: item.name,
      value: safeNumber(item.value),
      contribution: Number(item.contribution.toFixed(4)),
      direction: item.contribution >= 0 ? 'risk-up' : 'risk-down',
    }));
}

export function clampRiskScore(value) {
  return Number(clampNumber(value, 0, 1).toFixed(4));
}
