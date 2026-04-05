import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import app from '../firebase/config';

const functionsRegion = 'asia-south1';
const emulatorPort = Number(import.meta.env.VITE_FUNCTIONS_EMULATOR_PORT || 5001);
const emulatorFlag = String(import.meta.env.VITE_USE_FUNCTIONS_EMULATOR || '').toLowerCase();
const shouldUseFunctionsEmulator = emulatorFlag === 'true';

export const functions = app ? getFunctions(app, functionsRegion) : null;

if (functions && shouldUseFunctionsEmulator) {
  connectFunctionsEmulator(functions, '127.0.0.1', emulatorPort);
}
