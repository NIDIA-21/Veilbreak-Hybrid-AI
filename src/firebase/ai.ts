// src/firebase/ai.ts
// Firebase AI Logic initialization module.
// Uses GoogleAIBackend (Gemini Developer API) with limited-use App Check token replay protection.

import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { getFirebaseApp } from './config';
import { initAppCheck } from './appCheck';

let _ai: AI | null = null;
let _aiInitError: string | null = null;

/**
 * Returns the Firebase AI Logic instance when Firebase is configured, or null otherwise.
 * Ensures App Check is initialized prior to creating the AI Logic service.
 */
export function getFirebaseAI(): AI | null {
  const app = getFirebaseApp();
  if (!app) {
    _aiInitError = 'Firebase app is not initialized.';
    return null;
  }

  // Ensure App Check is initialized before AI Logic requests (required when Basic – Enforced)
  initAppCheck();

  if (!_ai) {
    try {
      _ai = getAI(app, {
        backend: new GoogleAIBackend(),
        useLimitedUseAppCheckTokens: true,
      });
      _aiInitError = null;
    } catch (err) {
      _aiInitError = err instanceof Error ? err.message : 'Firebase AI Logic initialization failed';
      console.error('[FirebaseAI] getAI failed:', err);
      return null;
    }
  }

  return _ai;
}

export function getFirebaseAIInitError(): string | null {
  return _aiInitError;
}
