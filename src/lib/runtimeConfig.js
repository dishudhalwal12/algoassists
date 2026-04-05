export const APP_NAME = 'Algoassists';

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

const firebaseEnvEntries = [
  ['VITE_FIREBASE_API_KEY', import.meta.env.VITE_FIREBASE_API_KEY],
  ['VITE_FIREBASE_AUTH_DOMAIN', import.meta.env.VITE_FIREBASE_AUTH_DOMAIN],
  ['VITE_FIREBASE_PROJECT_ID', import.meta.env.VITE_FIREBASE_PROJECT_ID],
  ['VITE_FIREBASE_STORAGE_BUCKET', import.meta.env.VITE_FIREBASE_STORAGE_BUCKET],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID],
  ['VITE_FIREBASE_APP_ID', import.meta.env.VITE_FIREBASE_APP_ID],
];

function normalizeEnvValue(value) {
  return String(value || '').trim();
}

function isPlaceholderValue(value) {
  return (
    /^your[_-]/i.test(value)
    || /your-project/i.test(value)
    || /replace-me/i.test(value)
    || value === '1234567890'
    || /^1:1234567890:web:/i.test(value)
  );
}

export const incompleteFirebaseEnvKeys = firebaseEnvEntries
  .filter(([, rawValue]) => {
    const value = normalizeEnvValue(rawValue);
    return !value || isPlaceholderValue(value);
  })
  .map(([key]) => key);

export const hasFirebaseConfig = incompleteFirebaseEnvKeys.length === 0;

const optionalDatabaseUrl = normalizeEnvValue(import.meta.env.VITE_FIREBASE_DATABASE_URL);

export const firebaseWebConfig = {
  apiKey: normalizeEnvValue(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: normalizeEnvValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: normalizeEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: normalizeEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: normalizeEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: normalizeEnvValue(import.meta.env.VITE_FIREBASE_APP_ID),
  ...(optionalDatabaseUrl ? { databaseURL: optionalDatabaseUrl } : {}),
};

export function getFirebaseSetupMessage() {
  return 'Add the Firebase web app values to the local .env file, then restart the Vite dev server.';
}
