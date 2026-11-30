// src/pages/Lobby.tsx
// Pre-game Create / Join Room Lobby (Phase 2 Firebase Multiplayer ready).

import React, { useState } from 'react';
import { ArrowLeft, AlertCircle, Zap, Users } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';
import styles from './Lobby.module.css';

interface LobbyProps {
  mode: 'create' | 'join';
  onBack: () => void;
  onLaunchDemo: () => void;
}

const Lobby: React.FC<LobbyProps> = ({ mode, onBack, onLaunchDemo }) => {
  const [hunterName, setHunterName] = useState('HUNTER-01');
  const [hunterClass, setHunterClass] = useState('Void Striker');
  const [roomCode, setRoomCode] = useState('');
  const firebaseReady = isFirebaseConfigured();

  return (
    <div className={styles.root}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>
            {mode === 'create' ? 'CREATE HUNT SESSION' : 'JOIN HUNT SESSION'}
          </h1>
          <button className={styles.backBtn} onClick={onBack}>
            <ArrowLeft size={14} />
            Back
          </button>
        </div>

        <div className={styles.body}>
          {!firebaseReady && (
            <div className={styles.notice}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Firebase Not Configured (Local Mode):</strong> Live multiplayer rooms require{' '}
                <code>.env.local</code> credentials. You can still launch the local prototype world
                below.
              </div>
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="hunter-name">Hunter Callsign</label>
            <input
              id="hunter-name"
              className={styles.input}
              value={hunterName}
              onChange={(e) => setHunterName(e.target.value)}
              maxLength={20}
            />
          </div>

          {mode === 'create' ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="hunter-class">Hunter Class</label>
              <select
                id="hunter-class"
                className={styles.select}
                value={hunterClass}
                onChange={(e) => setHunterClass(e.target.value)}
              >
                <option value="Void Striker">Void Striker</option>
                <option value="Rift Warden">Rift Warden</option>
                <option value="Shadow Blade">Shadow Blade</option>
                <option value="Arcane Sentinel">Arcane Sentinel</option>
              </select>
            </div>
          ) : (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="room-code">Rift Room Code</label>
              <input
                id="room-code"
                className={styles.input}
                placeholder="e.g. A7K9P2"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={8}
              />
            </div>
          )}

          <div className={styles.footer}>
            <button className="btn btn-ghost" onClick={onBack}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={onLaunchDemo}>
              {mode === 'create' ? <Zap size={15} /> : <Users size={15} />}
              {firebaseReady
                ? mode === 'create'
                  ? 'Launch Room'
                  : 'Connect to Room'
                : 'Enter Local World'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Lobby;
