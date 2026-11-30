// src/types/index.ts
// Shared TypeScript types for VEILBREAK.

// ─── AI / Inference ───────────────────────────────────────────────────────────

export interface PlayerAction {
  type: 'move' | 'interact' | 'ability' | 'combat';
  location: string;
  context: string;
  timestamp?: number;
}

export interface CompanionResponse {
  guidance: string;
  suggestedAbility: string;
  urgency: 'low' | 'medium' | 'high';
  source: 'on-device' | 'cloud';
}

export interface PlayerContext {
  playerId: string;
  location: string;
  health: number;
  energy: number;
  partySize: number;
  recentActions: PlayerAction[];
}

export interface GameSceneContext {
  id: string;
  name: string;
  zone: string;
  timeOfDay: string;
  activeAnomalies: string[];
  nearbyObjects: string[];
}

export interface NPCInfo {
  id: string;
  name: string;
  role: string;
  disposition: 'friendly' | 'neutral' | 'guarded' | 'hostile';
  location: string;
  lastTopic?: string;
}

export interface MultiplayerGameState {
  roomId: string | null;
  isConnected: boolean;
  partySize: number;
  partyMembers: PartyMember[];
  activeObjective: string;
}

export interface GameMasterInput {
  scene: GameSceneContext;
  player: PlayerCharacter;
  actions: PlayerAction[];
  currentNpc: NPCInfo | null;
  previousEvents: NarrativeEvent[];
  multiplayerState: MultiplayerGameState;
}

export interface GameMasterDecision {
  title: string;
  narrative: string;
  worldEvent: string;
  npcDialogue: string | null;
  objectiveUpdate: string;
  mood: 'calm' | 'ominous' | 'urgent' | 'intense' | 'combat';
  threatLevel: 'low' | 'moderate' | 'high' | 'crimson';
  recommendedAction: string;
}

export type AIServiceErrorCode =
  | 'MISSING_ENV_VARS'
  | 'FIREBASE_INIT_FAILED'
  | 'APP_CHECK_NOT_CONFIGURED'
  | 'NETWORK_OFFLINE'
  | 'AI_REQUEST_FAILED'
  | 'INVALID_AI_RESPONSE';

export interface AIServiceError {
  code: AIServiceErrorCode;
  message: string;
  details?: string;
  recoverable: boolean;
}

export type GameMasterDecisionResult =
  | {
      ok: true;
      source: 'cloud';
      model: string;
      decision: GameMasterDecision;
    }
  | {
      ok: false;
      error: AIServiceError;
    };

export type CompanionResult =
  | {
      ok: true;
      source: 'on-device' | 'cloud';
      model: string;
      response: CompanionResponse;
    }
  | {
      ok: false;
      error: AIServiceError;
    };

export interface NarrativeEvent {
  type: string;
  timestamp: number;
  [key: string]: unknown;
}

// ─── Game World ───────────────────────────────────────────────────────────────

export interface Position {
  x: number;
  y: number;
}

export interface CharacterStats {
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
}

export interface PlayerCharacter {
  id: string;
  name: string;
  class: 'Void Striker' | 'Rift Warden' | 'Shadow Blade' | 'Arcane Sentinel';
  stats: CharacterStats;
  position: Position;
  abilities: Ability[];
}

export interface Ability {
  id: string;
  name: string;
  description: string;
  cooldown: number;
  currentCooldown: number;
  energyCost: number;
  icon: string;
  ready: boolean;
}

export interface InteractableObject {
  id: string;
  name: string;
  type: 'altar' | 'npc' | 'chest' | 'portal' | 'artifact';
  x: number;
  y: number;
  radius: number;
  interactionData: Record<string, unknown>;
}

// ─── AI Rift Encounters ───────────────────────────────────────────────────────

export type EnemyArchetype = 'stalker' | 'warden' | 'shade';

export interface EncounterEnemySpec {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackCooldownMs: number;
  xpReward: number;
}

export interface RiftEncounterStatus {
  active: boolean;
  title: string;
  threatLevel: GameMasterDecision['threatLevel'];
  totalEnemies: number;
  remainingEnemies: number;
  completed: boolean;
}

// ─── Multiplayer ──────────────────────────────────────────────────────────────

export interface GameRoom {
  id: string;
  name: string;
  hostUid: string;
  players: string[];
  maxPlayers: number;
  status: 'waiting' | 'active' | 'ended';
  region: string;
}

export interface PartyMember {
  uid: string;
  name: string;
  class: string;
  health: number;
  maxHealth: number;
  online: boolean;
}

// ─── UI ───────────────────────────────────────────────────────────────────────

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'danger' | 'success';
  duration?: number;
}

export interface MissionObjective {
  id: string;
  text: string;
  completed: boolean;
  primary: boolean;
}
