// src/game/config.ts
// Shared game configuration constants.

export const WORLD_CONFIG = {
  worldW: 1024,
  worldH: 960,
};

export const TILE = 32;

export const PLAYER_CONFIG = {
  walkSpeed: 180,
  sprintSpeed: 310,
  interactRadius: 80,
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
