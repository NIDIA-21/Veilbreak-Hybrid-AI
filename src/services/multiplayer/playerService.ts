// src/services/multiplayer/playerService.ts
// Player state management and presence.

import { updatePlayerPosition } from '../../firebase/realtime';
import { savePlayerProfile, getPlayerProfile } from '../../firebase/firestore';
import type { PlayerCharacter } from '../../types';

export async function syncPosition(roomId: string, uid: string, x: number, y: number): Promise<void> {
  await updatePlayerPosition(roomId, uid, x, y);
}

export async function loadOrCreateProfile(uid: string): Promise<PlayerCharacter | null> {
  const existing = await getPlayerProfile(uid);
  if (existing) return existing as unknown as PlayerCharacter;

  // Create default profile
  const defaultProfile: PlayerCharacter = {
    id: uid,
    name: 'Hunter',
    class: 'Void Striker',
    stats: {
      health: 100,
      maxHealth: 120,
      energy: 100,
      maxEnergy: 100,
      level: 1,
      xp: 0,
    },
    position: { x: 500, y: 400 },
    abilities: [
      { id: 'veil-strike', name: 'Veil Strike', description: 'Channel Veil energy into a devastating strike.', cooldown: 8, currentCooldown: 0, energyCost: 20, icon: '⚡', ready: true },
      { id: 'shadow-dash', name: 'Shadow Dash', description: 'Dash through the shadow plane.', cooldown: 5, currentCooldown: 0, energyCost: 15, icon: '💨', ready: true },
    ],
  };

  await savePlayerProfile(uid, defaultProfile as unknown as Record<string, unknown>);
  return defaultProfile;
}
