// src/firebase/appCheck.ts
// Firebase App Check service module — protects Firebase AI Logic & backend endpoints.
// When AI Logic is "Basic – Enforced" in Firebase Console, App Check tokens are mandatory.

import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getFirebaseApp } from './config';

export type AppCheckStatusState =
  | 'initialized'
  | 'missing_site_key'
  | 'firebase_unconfigured'
  | 'init_failed';

export interface AppCheckState {
  status: AppCheckStatusState;
  provider: 'v3' | 'enterprise';
  debugMode: boolean;
  error: string | null;
}

let _appCheck: AppCheck | null = null;
let _appCheckState: AppCheckState = {
  status: 'firebase_unconfigured',
  provider: 'v3',
  debugMode: false,
  error: null,
};

/**
 * Initialises Firebase App Check if Firebase and VITE_RECAPTCHA_SITE_KEY are configured.
 * In development (localhost), sets self.FIREBASE_APPCHECK_DEBUG_TOKEN before initializeAppCheck
 * using VITE_APPCHECK_DEBUG_TOKEN if provided, or `true` to auto-generate a console debug UUID.
 */
export function initAppCheck(): AppCheck | null {
  const providerType =
    import.meta.env.VITE_APPCHECK_PROVIDER === 'enterprise' ? 'enterprise' : 'v3';
  const isDev = Boolean(import.meta.env.DEV);

  const app = getFirebaseApp();
  if (!app) {
    _appCheckState = {
      status: 'firebase_unconfigured',
      provider: providerType,
      debugMode: isDev,
      error: 'Firebase app is not initialized.',
    };
    return null;
  }

  if (_appCheck) return _appCheck;

  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  const hasValidSiteKey = Boolean(
    siteKey && siteKey.trim().length > 0 && !siteKey.startsWith('your-')
  );

  // In production, a valid reCAPTCHA site key is strictly required.
  if (!isDev && !hasValidSiteKey) {
    _appCheckState = {
      status: 'missing_site_key',
      provider: providerType,
      debugMode: false,
      error:
        'VITE_RECAPTCHA_SITE_KEY is missing. Required when Firebase AI Logic App Check is Basic – Enforced.',
    };
    console.warn(`[AppCheck] ${_appCheckState.error}`);
    return null;
  }

  try {
    if (isDev && typeof self !== 'undefined') {
      const configuredDebugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
      (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
        configuredDebugToken && configuredDebugToken.trim().length > 0
          ? configuredDebugToken.trim()
          : true;
    }

    let provider: CustomProvider | ReCaptchaV3Provider | ReCaptchaEnterpriseProvider;
    if (hasValidSiteKey && siteKey) {
      provider =
        providerType === 'enterprise'
          ? new ReCaptchaEnterpriseProvider(siteKey)
          : new ReCaptchaV3Provider(siteKey);
    } else {
      // Local dev debug mode without a reCAPTCHA site key:
      // CustomProvider avoids loading external reCAPTCHA scripts while Firebase SDK
      // exchanges self.FIREBASE_APPCHECK_DEBUG_TOKEN directly in debug mode.
      provider = new CustomProvider({
        getToken: async () => {
          throw new Error(
            'App Check debug mode is not active and VITE_RECAPTCHA_SITE_KEY is not configured.'
          );
        },
      });
    }

    _appCheck = initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });

    _appCheckState = {
      status: 'initialized',
      provider: providerType,
      debugMode: isDev,
      error: null,
    };

    return _appCheck;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'App Check initialization failed.';
    _appCheckState = {
      status: 'init_failed',
      provider: providerType,
      debugMode: isDev,
      error: message,
    };
    console.error('[AppCheck] initializeAppCheck failed:', err);
    return null;
  }
}

export function getAppCheckInstance(): AppCheck | null {
  return _appCheck;
}

export function getAppCheckStatus(): AppCheckState {
  return { ..._appCheckState };
}
