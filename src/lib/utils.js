export function formatDateTime(value) {
  if (!value) {
    return 'Just now';
  }

  const date = value?.toDate?.() ?? new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatCompactNumber(value = 0) {
  return new Intl.NumberFormat('en-IN', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number(value || 0));
}

export function countCodeLines(value = '') {
  return String(value)
    .split('\n')
    .filter((line) => line.trim().length > 0).length;
}

export function initials(name = 'CM') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function copyText(value) {
  return navigator.clipboard.writeText(value);
}

export function downloadText(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function statusTone(status) {
  switch (status) {
    case 'success':
    case 'Active':
      return 'text-success bg-success/10';
    case 'warning':
      return 'text-warning bg-warning/10';
    case 'Inactive':
    case 'error':
      return 'text-accent bg-accent-soft';
    default:
      return 'text-muted bg-shell';
  }
}

export function normalizeMarkdown(markdown) {
  return markdown?.trim?.() || '# README\n\nNo content generated yet.';
}

export function getErrorMessage(error, fallback = 'Something went wrong.') {
  const raw = error?.message || error?.details || error?.code || fallback;
  return String(raw)
    .replace(/^Firebase:\s*/i, '')
    .replace(/\s*\(auth\/[^)]+\)\.?$/i, '')
    .replace(/\s*\(firestore\/[^)]+\)\.?$/i, '')
    .trim();
}

export async function runBestEffort(tasks = []) {
  const normalizedTasks = tasks
    .filter(Boolean)
    .map((task) => (typeof task === 'function' ? task() : task));

  if (!normalizedTasks.length) {
    return [];
  }

  return Promise.allSettled(normalizedTasks);
}
