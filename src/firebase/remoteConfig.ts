// src/firebase/remoteConfig.ts
// Firebase Remote Config service module — dynamic model names and gameplay tuning.

import {
  getRemoteConfig,
  fetchAndActivate,
  getString,
  getBoolean,
  getNumber,
  type RemoteConfig,
} from 'firebase/remote-config';
import { getFirebaseApp } from './config';

let _rc: RemoteConfig | null = null;

export const REMOTE_CONFIG_DEFAULTS = {
  ai_cloud_model: 'gemini-3-flash-preview',
  ai_hybrid_enabled: true,
  rift_event_interval_sec: 45,
  player_walk_speed: 180,
};

export async function initRemoteConfig(): Promise<RemoteConfig | null> {
  const app = getFirebaseApp();
  if (!app) return null;

  if (!_rc) {
    _rc = getRemoteConfig(app);
    _rc.defaultConfig = REMOTE_CONFIG_DEFAULTS;
    _rc.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 60_000 : 3_600_000;
  }

  try {
    await fetchAndActivate(_rc);
  } catch (err) {
    console.warn('[RemoteConfig] fetchAndActivate failed, using defaults:', err);
  }
  return _rc;
}

export function getRemoteModelName(): string {
  if (!_rc) return REMOTE_CONFIG_DEFAULTS.ai_cloud_model;
  return getString(_rc, 'ai_cloud_model') || REMOTE_CONFIG_DEFAULTS.ai_cloud_model;
}

export function isHybridAIEnabledRemote(): boolean {
  if (!_rc) return REMOTE_CONFIG_DEFAULTS.ai_hybrid_enabled;
  return getBoolean(_rc, 'ai_hybrid_enabled');
}

export function getRiftEventInterval(): number {
  if (!_rc) return REMOTE_CONFIG_DEFAULTS.rift_event_interval_sec;
  return getNumber(_rc, 'rift_event_interval_sec');
}
