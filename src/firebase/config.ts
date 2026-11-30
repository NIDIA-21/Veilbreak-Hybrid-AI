// src/firebase/config.ts
// Firebase configuration & App initialization — reads credentials from .env.local via Vite env vars.
// Never hardcode credentials or commit .env.local.

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
};

const REQUIRED_ENV_ENTRIES: Array<[string, string | undefined]> = [
  ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
  ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
  ['VITE_FIREBASE_STORAGE_BUCKET', firebaseConfig.storageBucket],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseConfig.messagingSenderId],
  ['VITE_FIREBASE_APP_ID', firebaseConfig.appId],
];

function isRealValue(val: string | undefined): boolean {
  return Boolean(val && val.trim().length > 0 && !val.startsWith('your-'));
}

/** Lists any required Firebase environment variables that are missing or placeholder. */
export function getMissingFirebaseEnvVars(): string[] {
  return REQUIRED_ENV_ENTRIES.filter(([, val]) => !isRealValue(val)).map(([key]) => key);
}

/** Returns true only when all required environment variables are present and non-placeholder. */
export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvVars().length === 0;
}

let app: FirebaseApp | null = null;
let lastInitError: string | null = null;

export function getFirebaseInitError(): string | null {
  return lastInitError;
}

/**
 * Returns the Firebase app instance.
 * Gracefully returns null when credentials are missing or initialization fails.
 */
export function getFirebaseApp(): FirebaseApp | null {
  const missing = getMissingFirebaseEnvVars();
  if (missing.length > 0) {
    lastInitError = `Missing required Firebase environment variables: ${missing.join(', ')}`;
    console.warn(
      `[VEILBREAK] Firebase is not configured (${missing.join(', ')}). ` +
        'Copy .env.example to .env.local and add your Firebase credentials.'
    );
    return null;
  }

  if (app) return app;

  try {
    const existing = getApps();
    if (existing.length > 0) {
      app = existing[0];
      lastInitError = null;
      return app;
    }

    app = initializeApp(firebaseConfig);
    lastInitError = null;
    console.info('[VEILBREAK] Firebase app initialised.');
    return app;
  } catch (err) {
    lastInitError = err instanceof Error ? err.message : 'Unknown Firebase initialization error';
    console.error('[VEILBREAK] Firebase initialization failed:', err);
    return null;
  }
}

export { firebaseConfig };
