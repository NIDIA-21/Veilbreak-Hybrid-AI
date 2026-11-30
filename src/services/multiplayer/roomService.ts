// src/services/multiplayer/roomService.ts
// Game room management — create, join, and leave multiplayer rooms.

import { createGameRoom, getGameRoom, watchGameRoom } from '../../firebase/firestore';
import { publishPlayerState, watchRoomPlayers } from '../../firebase/realtime';
import type { GameRoom } from '../../types';

function generateRoomCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function createRoom(hostUid: string, hostName: string): Promise<string | null> {
  const roomId = generateRoomCode();
  const success = await createGameRoom(roomId, hostUid, {
    name: `${hostName}'s Hunt`,
    players: [hostUid],
    maxPlayers: 4,
    region: 'ashveil-01',
  });
  if (!success) return null;

  await publishPlayerState(roomId, hostUid, {
    uid: hostUid,
    name: hostName,
    x: 500,
    y: 400,
    health: 100,
    energy: 100,
    online: true,
    lastSeen: {},
  });

  return roomId;
}

export async function joinRoom(roomId: string, uid: string, name: string): Promise<boolean> {
  const room = await getGameRoom(roomId);
  if (!room) return false;
  if ((room as Record<string, unknown>).players &&
      ((room as Record<string, unknown>).players as string[]).length >= ((room as unknown) as GameRoom).maxPlayers) return false;

  await publishPlayerState(roomId, uid, {
    uid,
    name,
    x: 500 + Math.random() * 60,
    y: 400 + Math.random() * 60,
    health: 100,
    energy: 100,
    online: true,
    lastSeen: {},
  });

  return true;
}

export { watchGameRoom, watchRoomPlayers };
