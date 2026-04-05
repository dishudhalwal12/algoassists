import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseWebConfig, hasFirebaseConfig } from '../lib/runtimeConfig';

const app = hasFirebaseConfig ? initializeApp(firebaseWebConfig) : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export default app;
