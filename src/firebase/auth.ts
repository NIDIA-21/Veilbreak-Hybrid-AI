// src/firebase/auth.ts
// Firebase Authentication service module.

import {
  getAuth,
  signInAnonymously,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirebaseApp } from './config';

let _auth: Auth | null = null;
let _authInitError: string | null = null;

export function getAuthInstance(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!_auth) {
    try {
      _auth = getAuth(app);
      _authInitError = null;
    } catch (err) {
      _authInitError = err instanceof Error ? err.message : 'Auth initialization failed';
      console.error('[Auth] getAuth failed:', err);
      return null;
    }
  }
  return _auth;
}

export function getAuthInitError(): string | null {
  return _authInitError;
}

export async function signInAnon(): Promise<User | null> {
  const auth = getAuthInstance();
  if (!auth) return null;
  try {
    const result = await signInAnonymously(auth);
    return result.user;
  } catch (err) {
    console.error('[Auth] signInAnonymously failed:', err);
    return null;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getAuthInstance();
  if (!auth) return null;
  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err) {
    console.error('[Auth] Google sign-in failed:', err);
    return null;
  }
}

export async function logout(): Promise<void> {
  const auth = getAuthInstance();
  if (!auth) return;
  try {
    await signOut(auth);
  } catch (err) {
    console.error('[Auth] sign-out failed:', err);
  }
}

export function onUserChange(callback: (user: User | null) => void): () => void {
  const auth = getAuthInstance();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export function getCurrentUser(): User | null {
  return getAuthInstance()?.currentUser ?? null;
}
