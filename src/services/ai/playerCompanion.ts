// src/services/ai/playerCompanion.ts
// ON-DEVICE Player Companion using Firebase AI Logic (InferenceMode.PREFER_ON_DEVICE).
// Uses single-turn structured JSON inference (no multi-turn chat assumed on-device).
// NEVER fabricates AI responses when Firebase or the model fails.

import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
  type GenerativeModel,
} from 'firebase/ai';
import {
  getFirebaseAI,
  getFirebaseAIInitError,
  getAppCheckStatus,
  getMissingFirebaseEnvVars,
  isFirebaseConfigured,
} from '../../firebase';
import { getRemoteModelName } from '../../firebase/remoteConfig';
import { inferenceMonitor } from './inferenceMonitor';
import type {
  AIServiceError,
  CompanionResponse,
  CompanionResult,
  PlayerAction,
} from '../../types';

const VALID_URGENCY = new Set<CompanionResponse['urgency']>(['low', 'medium', 'high']);

function validateCompanionPayload(
  raw: unknown,
  source: 'on-device' | 'cloud'
): CompanionResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (
    typeof obj.guidance !== 'string' ||
    obj.guidance.trim().length === 0 ||
    typeof obj.suggestedAbility !== 'string' ||
    obj.suggestedAbility.trim().length === 0 ||
    typeof obj.urgency !== 'string' ||
    !VALID_URGENCY.has(obj.urgency as CompanionResponse['urgency'])
  ) {
    return null;
  }

  return {
    guidance: obj.guidance.trim(),
    suggestedAbility: obj.suggestedAbility.trim(),
    urgency: obj.urgency as CompanionResponse['urgency'],
    source,
  };
}

function normalizeInferenceSource(rawSource: unknown): 'on-device' | 'cloud' {
  console.info('[PlayerCompanion] Raw SDK inferenceSource:', rawSource);
  if (
    rawSource === InferenceSource.ON_DEVICE ||
    (typeof rawSource === 'string' && rawSource.trim().toUpperCase() === 'ON_DEVICE')
  ) {
    return 'on-device';
  }
  if (
    rawSource === InferenceSource.IN_CLOUD ||
    (typeof rawSource === 'string' && rawSource.trim().toUpperCase() === 'IN_CLOUD')
  ) {
    return 'cloud';
  }
  return 'cloud';
}

export class PlayerCompanionService {
  private model: GenerativeModel | null = null;
  private modelName: string = getRemoteModelName();
  private deviceModelInitAttempted = false;

  async initialize(): Promise<{ ok: boolean; error: AIServiceError | null }> {
    if (!isFirebaseConfigured()) {
      const missing = getMissingFirebaseEnvVars();
      this.model = null;
      return {
        ok: false,
        error: {
          code: 'MISSING_ENV_VARS',
          message: `Missing Firebase environment variables: ${missing.join(', ')}`,
          recoverable: true,
        },
      };
    }

    const ai = getFirebaseAI();
    if (!ai) {
      this.model = null;
      return {
        ok: false,
        error: {
          code: 'FIREBASE_INIT_FAILED',
          message: getFirebaseAIInitError() ?? 'Failed to initialize Firebase AI Logic.',
          recoverable: false,
        },
      };
    }

    const appCheckState = getAppCheckStatus();
    if (appCheckState.status !== 'initialized') {
      this.model = null;
      return {
        ok: false,
        error: {
          code: 'APP_CHECK_NOT_CONFIGURED',
          message:
            appCheckState.error ??
            'App Check is not configured (required when AI Logic is Basic – Enforced).',
          recoverable: true,
        },
      };
    }

    try {
      this.modelName = getRemoteModelName();
      this.model = getGenerativeModel(ai, {
        mode: InferenceMode.PREFER_ON_DEVICE,
        inCloudParams: {
          model: this.modelName,
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: Schema.object({
              properties: {
                guidance: Schema.string(),
                suggestedAbility: Schema.string(),
                urgency: Schema.enumString({ enum: ['low', 'medium', 'high'] }),
              },
            }),
          },
        },
      });
      // Do NOT mark onDeviceReady here; on-device readiness is only confirmed
      // after initializeDeviceModel() + actual ON_DEVICE inference.
      return { ok: true, error: null };
    } catch (err) {
      this.model = null;
      return {
        ok: false,
        error: {
          code: 'FIREBASE_INIT_FAILED',
          message: 'Failed to create Player Companion hybrid model.',
          details: err instanceof Error ? err.message : String(err),
          recoverable: false,
        },
      };
    }
  }

  /**
   * Interprets a single player action using PREFER_ON_DEVICE (with cloud fallback).
   * Must be invoked after a genuine user interaction so initializeDeviceModel()
   * satisfies Chrome Built-in AI user-activation requirements.
   */
  async interpretAction(action: PlayerAction): Promise<CompanionResult> {
    if (!this.model) {
      const initResult = await this.initialize();
      if (!initResult.ok || !this.model) {
        return {
          ok: false,
          error: initResult.error ?? {
            code: 'FIREBASE_INIT_FAILED',
            message: 'Player Companion is not initialized.',
            recoverable: true,
          },
        };
      }
    }

    inferenceMonitor.reportCompanionLoading(`Companion: checking on-device model...`);

    if (!this.deviceModelInitAttempted) {
      this.deviceModelInitAttempted = true;
      try {
        await this.model.initializeDeviceModel((progress) => {
          console.info(`[PlayerCompanion] On-device model download: ${Math.round(progress * 100)}%`);
          inferenceMonitor.reportDeviceDownloadProgress(progress);
        });
        console.info('[PlayerCompanion] initializeDeviceModel() completed.');
      } catch (deviceErr) {
        // Cloud fallback remains active under InferenceMode.PREFER_ON_DEVICE
        console.warn(
          '[PlayerCompanion] initializeDeviceModel() unavailable, falling back to cloud:',
          deviceErr
        );
      }
    }

    inferenceMonitor.reportCompanionLoading(`Companion: interpreting ${action.type}...`);

    try {
      const result = await this.model.generateContent(this.buildPrompt(action));
      const text = result.response.text();
      const source = normalizeInferenceSource(result.response.inferenceSource);
      const isCloudFallback = source === 'cloud';

      console.info(
        `[PlayerCompanion] Inference completed via ${source === 'on-device' ? 'ON-DEVICE' : 'CLOUD FALLBACK'}`
      );

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(text.replace(/```json|```/g, '').trim());
      } catch (err) {
        console.error('[PlayerCompanion] Failed to parse JSON:', err, text);
        inferenceMonitor.reportError('Player Companion returned non-JSON output.');
        return {
          ok: false,
          error: {
            code: 'INVALID_AI_RESPONSE',
            message: 'Player Companion returned non-JSON output.',
            details: err instanceof Error ? err.message : text.slice(0, 150),
            recoverable: true,
          },
        };
      }

      const validated = validateCompanionPayload(parsedJson, source);
      if (!validated) {
        console.error('[PlayerCompanion] Schema validation failed:', parsedJson);
        inferenceMonitor.reportError('Player Companion output failed schema validation.');
        return {
          ok: false,
          error: {
            code: 'INVALID_AI_RESPONSE',
            message: 'Player Companion output failed runtime schema validation.',
            details: text.slice(0, 150),
            recoverable: true,
          },
        };
      }

      inferenceMonitor.recordActivity(`Companion (${action.type})`, source, isCloudFallback);
      return {
        ok: true,
        source,
        model: source === 'on-device' ? 'gemini-nano' : this.modelName,
        response: validated,
      };
    } catch (err) {
      console.error('[PlayerCompanion] interpretAction failed:', err);
      const msg = err instanceof Error ? err.message : String(err);
      inferenceMonitor.reportError(msg);
      return {
        ok: false,
        error: {
          code: 'AI_REQUEST_FAILED',
          message: 'Player Companion inference failed.',
          details: msg,
          recoverable: true,
        },
      };
    }
  }

  private buildPrompt(action: PlayerAction): string {
    return `You are a compact RPG tactical companion for VEILBREAK. Analyse this single action and return ONLY valid JSON:
Action: ${action.type}
Location: ${action.location}
Context: ${action.context}
Schema: { "guidance": string, "suggestedAbility": string, "urgency": "low" | "medium" | "high" }`;
  }
}

export const playerCompanion = new PlayerCompanionService();
