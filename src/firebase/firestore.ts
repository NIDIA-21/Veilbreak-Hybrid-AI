// src/firebase/firestore.ts
// Cloud Firestore service module.

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  type Firestore,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseApp } from './config';

let _db: Firestore | null = null;
let _firestoreInitError: string | null = null;

function getDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!_db) {
    try {
      _db = getFirestore(app);
      _firestoreInitError = null;
    } catch (err) {
      _firestoreInitError =
        err instanceof Error ? err.message : 'Firestore initialization failed';
      console.error('[Firestore] getFirestore failed:', err);
      return null;
    }
  }
  return _db;
}

export function getFirestoreInitError(): string | null {
  return _firestoreInitError;
}

// ─── Game Rooms ───────────────────────────────────────────────────────────────

export async function createGameRoom(roomId: string, hostUid: string, roomData: DocumentData) {
  const db = getDb();
  if (!db) return false;
  try {
    await setDoc(doc(db, 'rooms', roomId), {
      ...roomData,
      hostUid,
      createdAt: serverTimestamp(),
      status: 'waiting',
    });
    return true;
  } catch (err) {
    console.error('[Firestore] createGameRoom failed:', err);
    return false;
  }
}

export async function getGameRoom(roomId: string) {
  const db = getDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', roomId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    console.error('[Firestore] getGameRoom failed:', err);
    return null;
  }
}

export function watchGameRoom(
  roomId: string,
  callback: (data: DocumentData | null) => void
): Unsubscribe {
  const db = getDb();
  if (!db) return () => {};
  return onSnapshot(doc(db, 'rooms', roomId), (snap) => {
    callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

// ─── Player Profiles ──────────────────────────────────────────────────────────

export async function savePlayerProfile(uid: string, profile: DocumentData) {
  const db = getDb();
  if (!db) return false;
  try {
    await setDoc(doc(db, 'players', uid), { ...profile, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch (err) {
    console.error('[Firestore] savePlayerProfile failed:', err);
    return false;
  }
}

export async function getPlayerProfile(uid: string) {
  const db = getDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    console.error('[Firestore] getPlayerProfile failed:', err);
    return null;
  }
}

// ─── Narrative Events ─────────────────────────────────────────────────────────

export function watchNarrativeEvents(
  roomId: string,
  callback: (events: DocumentData[]) => void
): Unsubscribe {
  const db = getDb();
  if (!db) return () => {};
  const q = query(
    collection(db, 'rooms', roomId, 'events'),
    orderBy('createdAt', 'desc'),
    limit(20)
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export { serverTimestamp };
export { getDb as getFirestoreInstance };
