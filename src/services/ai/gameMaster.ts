// src/services/ai/gameMaster.ts
// CLOUD AI Game Master using Firebase AI Logic (Gemini Developer API, InferenceMode.ONLY_IN_CLOUD).
// Produces validated, structured Game Master decisions and explicit error states.
// NEVER fabricates successful AI responses when unconfigured, offline, or failing.

import {
  getGenerativeModel,
  InferenceMode,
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
  GameMasterDecision,
  GameMasterDecisionResult,
  GameMasterInput,
  NarrativeEvent,
} from '../../types';

const VALID_MOODS = new Set<GameMasterDecision['mood']>([
  'calm',
  'ominous',
  'urgent',
  'intense',
  'combat',
]);

const VALID_THREAT_LEVELS = new Set<GameMasterDecision['threatLevel']>([
  'low',
  'moderate',
  'high',
  'crimson',
]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Runtime validator for structured JSON returned by Gemini.
 */
export function validateGameMasterDecision(raw: unknown): GameMasterDecision | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (
    !isNonEmptyString(obj.title) ||
    !isNonEmptyString(obj.narrative) ||
    !isNonEmptyString(obj.worldEvent) ||
    !isNonEmptyString(obj.objectiveUpdate) ||
    !isNonEmptyString(obj.recommendedAction)
  ) {
    return null;
  }

  if (obj.npcDialogue !== null && obj.npcDialogue !== undefined && typeof obj.npcDialogue !== 'string') {
    return null;
  }

  if (typeof obj.mood !== 'string' || !VALID_MOODS.has(obj.mood as GameMasterDecision['mood'])) {
    return null;
  }

  if (
    typeof obj.threatLevel !== 'string' ||
    !VALID_THREAT_LEVELS.has(obj.threatLevel as GameMasterDecision['threatLevel'])
  ) {
    return null;
  }

  return {
    title: obj.title.trim(),
    narrative: obj.narrative.trim(),
    worldEvent: obj.worldEvent.trim(),
    npcDialogue: typeof obj.npcDialogue === 'string' && obj.npcDialogue.trim().length > 0
      ? obj.npcDialogue.trim()
      : null,
    objectiveUpdate: obj.objectiveUpdate.trim(),
    mood: obj.mood as GameMasterDecision['mood'],
    threatLevel: obj.threatLevel as GameMasterDecision['threatLevel'],
    recommendedAction: obj.recommendedAction.trim(),
  };
}

function classifyAIError(err: unknown): AIServiceError {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline')
  ) {
    return {
      code: 'NETWORK_OFFLINE',
      message: 'Network disconnection prevented reaching Firebase AI Logic.',
      details: message,
      recoverable: true,
    };
  }

  if (lower.includes('app check') || lower.includes('403') || lower.includes('permission_denied')) {
    return {
      code: 'APP_CHECK_NOT_CONFIGURED',
      message:
        'Firebase AI Logic rejected the request (App Check enforcement). Verify VITE_RECAPTCHA_SITE_KEY and register your local debug token in Firebase Console.',
      details: message,
      recoverable: true,
    };
  }

  return {
    code: 'AI_REQUEST_FAILED',
    message: 'Cloud AI Game Master request failed.',
    details: message,
    recoverable: true,
  };
}

const GM_RESPONSE_SCHEMA = Schema.object({
  properties: {
    title: Schema.string(),
    narrative: Schema.string(),
    worldEvent: Schema.string(),
    npcDialogue: Schema.string({ nullable: true }),
    objectiveUpdate: Schema.string(),
    mood: Schema.enumString({ enum: ['calm', 'ominous', 'urgent', 'intense', 'combat'] }),
    threatLevel: Schema.enumString({ enum: ['low', 'moderate', 'high', 'crimson'] }),
    recommendedAction: Schema.string(),
  },
});

export class GameMasterService {
  private model: GenerativeModel | null = null;
  private modelName: string = getRemoteModelName();
  private initError: AIServiceError | null = null;
  private narrativeHistory: NarrativeEvent[] = [];

  async initialize(): Promise<{ ok: boolean; error: AIServiceError | null }> {
    if (!isFirebaseConfigured()) {
      const missing = getMissingFirebaseEnvVars();
      this.model = null;
      this.initError = {
        code: 'MISSING_ENV_VARS',
        message: `Missing Firebase environment variables in .env.local: ${missing.join(', ')}`,
        recoverable: true,
      };
      inferenceMonitor.reportUnconfigured(missing);
      return { ok: false, error: this.initError };
    }

    const ai = getFirebaseAI();
    if (!ai) {
      this.model = null;
      this.initError = {
        code: 'FIREBASE_INIT_FAILED',
        message: getFirebaseAIInitError() ?? 'Failed to initialize Firebase AI Logic.',
        recoverable: false,
      };
      inferenceMonitor.reportError(this.initError.message);
      return { ok: false, error: this.initError };
    }

    const appCheckState = getAppCheckStatus();
    if (appCheckState.status !== 'initialized') {
      this.model = null;
      this.initError = {
        code: 'APP_CHECK_NOT_CONFIGURED',
        message:
          appCheckState.error ??
          'Firebase App Check is not initialized. Required because AI Logic is Basic – Enforced.',
        recoverable: true,
      };
      inferenceMonitor.reportError('App Check not configured');
      return { ok: false, error: this.initError };
    }

    try {
      this.modelName = getRemoteModelName();
      this.model = getGenerativeModel(ai, {
        mode: InferenceMode.ONLY_IN_CLOUD,
        inCloudParams: {
          model: this.modelName,
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 700,
            responseMimeType: 'application/json',
            responseSchema: GM_RESPONSE_SCHEMA,
          },
        },
      });
      this.initError = null;
      inferenceMonitor.reportCloudReady();
      return { ok: true, error: null };
    } catch (err) {
      this.model = null;
      this.initError = {
        code: 'FIREBASE_INIT_FAILED',
        message: 'Failed to create Cloud Gemini model instance.',
        details: err instanceof Error ? err.message : String(err),
        recoverable: false,
      };
      inferenceMonitor.reportError(this.initError.message);
      return { ok: false, error: this.initError };
    }
  }

  /**
   * Requests a structured Game Master decision from Gemini via Firebase AI Logic (ONLY_IN_CLOUD).
   * Validates the JSON response at runtime and returns typed errors on any failure.
   */
  async requestDecision(input: GameMasterInput): Promise<GameMasterDecisionResult> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineError: AIServiceError = {
        code: 'NETWORK_OFFLINE',
        message: 'Browser is offline. Cloud AI Game Master requires an internet connection.',
        recoverable: true,
      };
      inferenceMonitor.reportError(offlineError.message);
      return { ok: false, error: offlineError };
    }

    if (!this.model) {
      const initResult = await this.initialize();
      if (!initResult.ok || !this.model) {
        return {
          ok: false,
          error: initResult.error ?? {
            code: 'FIREBASE_INIT_FAILED',
            message: 'Cloud AI Game Master is not initialized.',
            recoverable: true,
          },
        };
      }
    }

    try {
      const prompt = this.buildPrompt(input);
      const result = await this.model.generateContent(prompt);
      const rawText = result.response.text();

      let parsedJson: unknown;
      try {
        const cleaned = rawText.replace(/```json|```/g, '').trim();
        parsedJson = JSON.parse(cleaned);
      } catch (parseErr) {
        console.error('[GameMaster] Failed to parse Gemini JSON:', parseErr, rawText);
        const invalidError: AIServiceError = {
          code: 'INVALID_AI_RESPONSE',
          message: 'Cloud AI returned non-JSON output.',
          details: parseErr instanceof Error ? parseErr.message : rawText.slice(0, 200),
          recoverable: true,
        };
        inferenceMonitor.reportError(invalidError.message);
        return { ok: false, error: invalidError };
      }

      const decision = validateGameMasterDecision(parsedJson);
      if (!decision) {
        console.error('[GameMaster] Schema validation failed for parsed JSON:', parsedJson);
        const schemaError: AIServiceError = {
          code: 'INVALID_AI_RESPONSE',
          message: 'Cloud AI JSON did not match the expected GameMasterDecision schema.',
          details: rawText.slice(0, 250),
          recoverable: true,
        };
        inferenceMonitor.reportError(schemaError.message);
        return { ok: false, error: schemaError };
      }

      inferenceMonitor.recordActivity(decision.title, 'cloud');
      this.narrativeHistory.push({
        type: 'gm_decision',
        timestamp: Date.now(),
        scene: input.scene.name,
        title: decision.title,
        worldEvent: decision.worldEvent,
      });

      return {
        ok: true,
        source: 'cloud',
        model: this.modelName,
        decision,
      };
    } catch (err) {
      console.error('[GameMaster] requestDecision failed:', err);
      const aiError = classifyAIError(err);
      inferenceMonitor.reportError(aiError.message);
      return { ok: false, error: aiError };
    }
  }

  private buildPrompt(input: GameMasterInput): string {
    return [
      'You are the Cloud AI Game Master for VEILBREAK, a dark-fantasy cooperative RPG.',
      'Respond with concise, atmospheric, structured JSON matching the schema.',
      `Current Scene: ${JSON.stringify(input.scene)}`,
      `Player Character: ${JSON.stringify({
        id: input.player.id,
        name: input.player.name,
        class: input.player.class,
        stats: input.player.stats,
        position: input.player.position,
      })}`,
      `Recent Player Actions: ${JSON.stringify(input.actions.slice(-5))}`,
      `Current NPC: ${JSON.stringify(input.currentNpc)}`,
      `Previous Events: ${JSON.stringify(input.previousEvents.slice(-5))}`,
      `Multiplayer State: ${JSON.stringify(input.multiplayerState)}`,
    ].join('\n\n');
  }

  getNarrativeHistory(): NarrativeEvent[] {
    return [...this.narrativeHistory];
  }
}

export const gameMaster = new GameMasterService();

export async function requestGameMasterDecision(
  input: GameMasterInput
): Promise<GameMasterDecisionResult> {
  return gameMaster.requestDecision(input);
}
