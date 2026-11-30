// src/game/config.ts
// Shared game configuration constants.

import type { EncounterEnemySpec, EnemyArchetype, GameMasterDecision } from '../types';

export const WORLD_CONFIG = {
  worldW: 1024,
  worldH: 960,
};

export const TILE = 32;

export const PLAYER_CONFIG = {
  walkSpeed: 180,
  sprintSpeed: 310,
  interactRadius: 80,
  attackDamage: 28,
  attackRange: 68,
  attackCooldownMs: 380,
};

export const INTERACTABLES = [
  {
    id: 'rift-altar-01',
    name: 'Rift Altar',
    type: 'altar',
    x: 500,
    y: 360,
    description:
      'An ancient altar carved from obsidian and rift-stone. Its surface is etched with runes that glow crimson whenever the Veil between worlds grows thin.',
    lore:
      'DISCOVERY — RIFT ALTAR\n\nThe altar predates the settlement by centuries. Scholars theorise it was placed here by a civilization that could traverse the Veil at will. Its runes translate roughly to "Where echoes bleed, the gate remembers."\n\nCurrent status: ACTIVE. Dimensional energy output has increased 340% in the past seven days. The hunters council has classified this as Priority Threat Level: CRIMSON.',
  },
];

const THREAT_COUNT: Record<GameMasterDecision['threatLevel'], number> = {
  low: 2,
  moderate: 3,
  high: 4,
  crimson: 5,
};

const THREAT_HP_MULT: Record<GameMasterDecision['threatLevel'], number> = {
  low: 0.85,
  moderate: 1.0,
  high: 1.2,
  crimson: 1.4,
};

const ARCHETYPES: EnemyArchetype[] = ['stalker', 'warden', 'shade'];

/**
 * Derives a deterministic, themed enemy roster from a validated Gemini GameMasterDecision.
 * Never fabricates AI output; only runs after Gemini returns a valid decision.
 */
export function buildEncounterFromDecision(
  decision: GameMasterDecision
): EncounterEnemySpec[] {
  const count = THREAT_COUNT[decision.threatLevel] ?? 3;
  const hpMult = THREAT_HP_MULT[decision.threatLevel] ?? 1.0;

  // Extract a short thematic prefix from worldEvent/mood
  const eventWords = decision.worldEvent
    .replace(/[^a-zA-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const themeWord = eventWords[0]
    ? eventWords[0].charAt(0).toUpperCase() + eventWords[0].slice(1).toLowerCase()
    : 'Rift';

  const specs: EncounterEnemySpec[] = [];
  for (let i = 0; i < count; i++) {
    const archetype = ARCHETYPES[i % ARCHETYPES.length];
    const isBossUnit = decision.threatLevel === 'crimson' && i === 0;

    const baseName =
      archetype === 'warden'
        ? `${themeWord} Warden`
        : archetype === 'shade'
          ? `${themeWord} Shade`
          : `${themeWord} Stalker`;

    const maxHp = Math.round((archetype === 'warden' ? 95 : archetype === 'shade' ? 60 : 75) * hpMult * (isBossUnit ? 1.25 : 1));
    const speed = archetype === 'shade' ? 115 : archetype === 'stalker' ? 105 : 85;
    const attackDamage = Math.round((archetype === 'warden' ? 14 : 10) * hpMult);

    specs.push({
      id: `rift-enemy-${Date.now()}-${i}`,
      name: isBossUnit ? `Apex ${baseName}` : `${baseName} ${i + 1}`,
      archetype,
      maxHp,
      speed,
      attackDamage,
      attackCooldownMs: archetype === 'shade' ? 1150 : 1400,
      xpReward: Math.round(25 * hpMult),
    });
  }

  return specs;
}
