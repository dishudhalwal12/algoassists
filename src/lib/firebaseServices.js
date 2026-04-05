import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import app from '../firebase/config';

const functionsRegion = 'asia-south1';
const emulatorPort = Number(import.meta.env.VITE_FUNCTIONS_EMULATOR_PORT || 5001);
const emulatorFlag = String(import.meta.env.VITE_USE_FUNCTIONS_EMULATOR || '').toLowerCase();
const localHostnames = new Set(['127.0.0.1', 'localhost']);
const shouldUseFunctionsEmulator = emulatorFlag === 'true'
  || (
    import.meta.env.DEV
    && emulatorFlag !== 'false'
    && typeof window !== 'undefined'
    && localHostnames.has(window.location.hostname)
  );

export const functions = getFunctions(app, functionsRegion);

if (shouldUseFunctionsEmulator) {
  connectFunctionsEmulator(functions, '127.0.0.1', emulatorPort);
}
