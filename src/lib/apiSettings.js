const API_SETTINGS_KEY = 'algoassists_api_settings_v1';
const API_SETTINGS_KEY_SUFFIX = '_api_settings_v1';
export const API_SETTINGS_CHANGED_EVENT = 'algoassists:settings-changed';
const defaultSettings = {
  geminiApiKey: '',
  githubToken: '',
};

function notifySettingsChanged() {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(new Event(API_SETTINGS_CHANGED_EVENT));
}

function getLegacyApiSettingsValue() {
  if (typeof window === 'undefined') {
    return null;
  }

  const legacyKey = Object.keys(window.localStorage).find(
    (key) => key !== API_SETTINGS_KEY && key.endsWith(API_SETTINGS_KEY_SUFFIX),
  );

  return legacyKey ? window.localStorage.getItem(legacyKey) : null;
}

function clearLegacyApiSettingsValues() {
  if (typeof window === 'undefined') {
    return;
  }

  Object.keys(window.localStorage)
    .filter((key) => key !== API_SETTINGS_KEY && key.endsWith(API_SETTINGS_KEY_SUFFIX))
    .forEach((key) => window.localStorage.removeItem(key));
}

export function getApiSettings() {
  if (typeof window === 'undefined') {
    return defaultSettings;
  }

  try {
    const raw = window.localStorage.getItem(API_SETTINGS_KEY) || getLegacyApiSettingsValue();
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      ...defaultSettings,
      ...parsed,
    };
  } catch {
    return defaultSettings;
  }
}

export function saveApiSettings(settings) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(API_SETTINGS_KEY, JSON.stringify(settings));
  clearLegacyApiSettingsValues();
  notifySettingsChanged();
}

export function clearApiSettings() {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(API_SETTINGS_KEY);
  clearLegacyApiSettingsValues();
  notifySettingsChanged();
}
