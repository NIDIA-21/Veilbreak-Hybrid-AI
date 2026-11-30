// src/firebase/index.ts
// Unified Firebase initialization entry point for VEILBREAK.

import {
  getFirebaseApp,
  getFirebaseInitError,
  getMissingFirebaseEnvVars,
  isFirebaseConfigured,
} from './config';
import { initAppCheck, getAppCheckStatus, type AppCheckState } from './appCheck';
import { getAuthInstance, getAuthInitError } from './auth';
import { getFirestoreInstance, getFirestoreInitError } from './firestore';
import { getFirebaseAI, getFirebaseAIInitError } from './ai';

export interface FirebaseInitializationReport {
  configured: boolean;
  missingEnvVars: string[];
  appReady: boolean;
  authReady: boolean;
  firestoreReady: boolean;
  aiLogicReady: boolean;
  appCheck: AppCheckState;
  errors: string[];
}

/**
 * Initializes Firebase App, App Check, Authentication, Cloud Firestore, and Firebase AI Logic
 * in dependency order and returns an honest status report.
 */
export function initializeFirebaseServices(): FirebaseInitializationReport {
  const missingEnvVars = getMissingFirebaseEnvVars();
  const configured = isFirebaseConfigured();
  const errors: string[] = [];

  if (!configured) {
    errors.push(`Missing Firebase environment variables: ${missingEnvVars.join(', ')}`);
    return {
      configured: false,
      missingEnvVars,
      appReady: false,
      authReady: false,
      firestoreReady: false,
      aiLogicReady: false,
      appCheck: getAppCheckStatus(),
      errors,
    };
  }

  const app = getFirebaseApp();
  if (!app) {
    const err = getFirebaseInitError();
    if (err) errors.push(err);
  }

  // Initialize App Check before other services
  initAppCheck();
  const appCheck = getAppCheckStatus();
  if (appCheck.error) {
    errors.push(appCheck.error);
  }

  const auth = getAuthInstance();
  if (!auth) {
    const err = getAuthInitError();
    if (err) errors.push(err);
  }

  const firestore = getFirestoreInstance();
  if (!firestore) {
    const err = getFirestoreInitError();
    if (err) errors.push(err);
  }

  const aiLogic = getFirebaseAI();
  if (!aiLogic) {
    const err = getFirebaseAIInitError();
    if (err) errors.push(err);
  }

  return {
    configured: true,
    missingEnvVars,
    appReady: Boolean(app),
    authReady: Boolean(auth),
    firestoreReady: Boolean(firestore),
    aiLogicReady: Boolean(aiLogic),
    appCheck,
    errors,
  };
}

export {
  getFirebaseApp,
  isFirebaseConfigured,
  getMissingFirebaseEnvVars,
  getFirebaseInitError,
  initAppCheck,
  getAppCheckStatus,
  getAuthInstance,
  getAuthInitError,
  getFirestoreInstance,
  getFirestoreInitError,
  getFirebaseAI,
  getFirebaseAIInitError,
};
