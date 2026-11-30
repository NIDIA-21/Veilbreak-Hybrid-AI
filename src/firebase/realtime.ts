// src/firebase/realtime.ts
// Firebase Realtime Database service module — used for low-latency player state sync.

import {
  getDatabase,
  ref,
  set,
  onValue,
  onDisconnect,
  serverTimestamp as rtServerTimestamp,
  update,
  off,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import { getFirebaseApp } from './config';

let _rtdb: Database | null = null;

function getRtdb(): Database | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!_rtdb) _rtdb = getDatabase(app);
  return _rtdb;
}

export interface PlayerState {
  uid: string;
  name: string;
  x: number;
  y: number;
  health: number;
  energy: number;
  online: boolean;
  lastSeen: object;
}

/** Writes this client's player state and sets up presence/on-disconnect cleanup. */
export async function publishPlayerState(roomId: string, uid: string, state: Partial<PlayerState>) {
  const db = getRtdb();
  if (!db) return;
  const playerRef = ref(db, `rooms/${roomId}/players/${uid}`);
  const presenceRef = ref(db, `rooms/${roomId}/players/${uid}/online`);

  try {
    await set(playerRef, { ...state, online: true, lastSeen: rtServerTimestamp() });
    // Auto-mark offline when connection drops
    await onDisconnect(presenceRef).set(false);
  } catch (err) {
    console.error('[RTDB] publishPlayerState failed:', err);
  }
}

export async function updatePlayerPosition(roomId: string, uid: string, x: number, y: number) {
  const db = getRtdb();
  if (!db) return;
  try {
    await update(ref(db, `rooms/${roomId}/players/${uid}`), { x, y });
  } catch (err) {
    console.error('[RTDB] updatePlayerPosition failed:', err);
  }
}

/** Subscribes to all players in a room. Returns an unsubscribe function. */
export function watchRoomPlayers(
  roomId: string,
  callback: (players: Record<string, PlayerState>) => void
): () => void {
  const db = getRtdb();
  if (!db) return () => {};
  const playersRef = ref(db, `rooms/${roomId}/players`);
  onValue(playersRef, (snap) => {
    callback((snap.val() as Record<string, PlayerState>) ?? {});
  });
  return () => off(playersRef);
}
