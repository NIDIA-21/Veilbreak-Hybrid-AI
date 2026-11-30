// src/components/HUD/GameHUD.tsx
// Full in-game HUD overlay — sits above the Phaser canvas.

import React, { useState, useEffect, useCallback } from 'react';
import {
  Heart, Zap, Shield, Map, Users, ChevronRight,
  Skull, Star, Package, Cpu, Circle
} from 'lucide-react';
import styles from './GameHUD.module.css';
import type { MissionObjective, PartyMember, RiftEncounterStatus } from '../../types';
import type { InferenceStatus } from '../../services/ai/inferenceMonitor';

interface GameHUDProps {
  playerName: string;
  playerClass: string;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  encounterStatus: RiftEncounterStatus | null;
  playerPos: { x: number; y: number };
  inferenceStatus: InferenceStatus;
  objectives: MissionObjective[];
  partyMembers: PartyMember[];
  onInventory: () => void;
  onMap: () => void;
}

const ABILITIES = [
  { key: 'Q', name: 'Veil Strike', icon: '⚡', ready: true, cooldown: 0 },
  { key: '1', name: 'Shadow Dash', icon: '💨', ready: true, cooldown: 0 },
  { key: '2', name: 'Rift Anchor', icon: '🌀', ready: false, cooldown: 65 },
  { key: '3', name: 'Echo Blast', icon: '🔮', ready: false, cooldown: 42 },
  { key: 'R', name: 'Veil Sense', icon: '👁', ready: true, cooldown: 0 },
];

const GameHUD: React.FC<GameHUDProps> = ({
  playerName,
  playerClass,
  health,
  maxHealth,
  energy,
  maxEnergy,
  level,
  xp,
  encounterStatus,
  playerPos,
  inferenceStatus,
  objectives,
  partyMembers,
  onInventory,
  onMap,
}) => {
  const [abilityFlash, setAbilityFlash] = useState(false);
  const healthPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
  const energyPct = Math.max(0, Math.min(100, (energy / maxEnergy) * 100));

  const triggerAbilityFlash = useCallback(() => {
    setAbilityFlash(true);
    setTimeout(() => setAbilityFlash(false), 300);
  }, []);

  useEffect(() => {
    const handleQ = (e: KeyboardEvent) => {
      if (e.key === 'q' || e.key === 'Q') triggerAbilityFlash();
    };
    window.addEventListener('keydown', handleQ);
    return () => window.removeEventListener('keydown', handleQ);
  }, [triggerAbilityFlash]);

  return (
    <div className={styles.hudRoot}>

      {/* ── Top Bar ─────────────────────────────────────────────────────── */}
      <div className={styles.topBar}>
        <div className={styles.regionTag}>
          <Circle size={6} fill="currentColor" className={styles.regionDot} />
          Ashveil Settlement · Zone 1
        </div>
        <div className={styles.timeTag}>⏱ Day 1 — Dusk Approaching</div>
      </div>

      {/* ── Character Panel (bottom-left) ───────────────────────────────── */}
      <div className={styles.characterPanel}>
        {/* Portrait */}
        <div className={styles.portrait}>
          <div className={styles.portraitInner}>
            <div className={styles.portraitSilhouette}>
              <svg viewBox="0 0 60 80" width="60" height="80">
                {/* Anime Hunter Silhouette */}
                <path d="M10 48 Q12 34 30 32 Q48 34 50 48 L52 80 L8 80Z" fill="#140b24" stroke="#dc143c" strokeWidth="1.2"/>
                <path d="M26 33 L30 56 L34 33" fill="#9333ea" opacity="0.85"/>
                {/* Neck & Chin */}
                <polygon points="21,18 39,18 37,29 30,34 23,29" fill="#e5baa0"/>
                {/* Spiky Silver-White Anime Hair */}
                <polygon points="15,20 13,9 22,12 30,4 38,12 47,9 45,20 38,15 30,18 22,15" fill="#e2e8f0"/>
                {/* Glowing Crimson Anime Eyes */}
                <polygon points="22,21 27,22 26,24 22,23" fill="#dc143c"/>
                <polygon points="38,21 33,22 34,24 38,23" fill="#dc143c"/>
                {/* Katana behind shoulder */}
                <line x1="47" y1="10" x2="49" y2="54" stroke="#cbd5e1" strokeWidth="2.4"/>
                <rect x="44" y="25" width="7" height="2.5" rx="1" fill="#dc143c"/>
              </svg>
            </div>
            <div className={styles.levelBadge}>{level}</div>
          </div>
        </div>

        {/* Stats */}
        <div className={styles.statBlock}>
          <div className={styles.playerName}>{playerName}</div>
          <div className={styles.playerClass}>{playerClass} · {xp}/{level * 100} XP</div>

          <div className={styles.barGroup}>
            <div className={styles.barLabel}>
              <Heart size={10} /> <span>{health}/{maxHealth}</span>
            </div>
            <div className="bar-track">
              <div
                className={`bar-fill bar-health ${styles.healthBar}`}
                style={{ width: `${healthPct}%` }}
              />
            </div>
          </div>

          <div className={styles.barGroup}>
            <div className={styles.barLabel}>
              <Zap size={10} /> <span>{energy}/{maxEnergy}</span>
            </div>
            <div className="bar-track">
              <div
                className={`bar-fill bar-energy`}
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Ability Bar (bottom-centre) ──────────────────────────────────── */}
      <div className={styles.abilityBar}>
        {ABILITIES.map((ab) => (
          <div
            key={ab.key}
            className={`${styles.abilitySlot} ${!ab.ready ? styles.abilityOnCooldown : ''} ${ab.key === 'Q' && abilityFlash ? styles.abilityFlash : ''}`}
          >
            <span className={styles.abilityIcon}>{ab.icon}</span>
            <span className={styles.abilityKey}>{ab.key}</span>
            {!ab.ready && (
              <div className={styles.cooldownOverlay}>
                <span>{ab.cooldown}%</span>
              </div>
            )}
            <div className={styles.abilityTooltip}>{ab.name}</div>
          </div>
        ))}

        {/* Inventory / Map quick actions */}
        <div className={styles.quickActions}>
          <button className={styles.quickBtn} onClick={onInventory} title="Inventory">
            <Package size={16} />
          </button>
          <button className={styles.quickBtn} onClick={onMap} title="Map">
            <Map size={16} />
          </button>
        </div>
      </div>

      {/* ── Party Panel (left side) ──────────────────────────────────────── */}
      <div className={styles.partyPanel}>
        <div className={styles.panelHeader}>
          <Users size={12} />
          <span>Party</span>
          <span className={styles.demoTag}>DEMO</span>
        </div>
        {partyMembers.map((member) => (
          <div key={member.uid} className={styles.partyMember}>
            <div className={`${styles.memberStatus} ${member.online ? styles.memberOnline : styles.memberOffline}`} />
            <div className={styles.memberInfo}>
              <span className={styles.memberName}>{member.name}</span>
              <span className={styles.memberClass}>{member.class}</span>
              <div className="bar-track" style={{ marginTop: 2 }}>
                <div
                  className="bar-fill bar-health"
                  style={{ width: `${(member.health / member.maxHealth) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ))}
        {partyMembers.length === 0 && (
          <p className={styles.partyEmpty}>No party members<br/><span>Use Join Game to recruit</span></p>
        )}
      </div>

      {/* ── Objectives Panel (right side) ───────────────────────────────── */}
      <div className={styles.objectivesPanel}>
        <div className={styles.panelHeader}>
          <Skull size={12} />
          <span>Objectives</span>
          <span className={styles.demoTag}>
            {encounterStatus?.active
              ? `${encounterStatus.threatLevel.toUpperCase()} · ${encounterStatus.remainingEnemies}/${encounterStatus.totalEnemies}`
              : encounterStatus?.completed
                ? 'CLEARED'
                : 'ACTIVE'}
          </span>
        </div>
        {objectives.map((obj) => (
          <div key={obj.id} className={`${styles.objective} ${obj.completed ? styles.objectiveDone : ''} ${obj.primary ? styles.objectivePrimary : ''}`}>
            <ChevronRight size={10} className={styles.objectiveArrow} />
            <span>{obj.text}</span>
          </div>
        ))}
      </div>

      {/* ── Mini-map (top-right) ─────────────────────────────────────────── */}
      <div className={styles.minimap}>
        <div className={styles.minimapInner}>
          <div className={styles.minimapGrid} />
          <div
            className={styles.minimapDot}
            style={{
              left: `${Math.max(4, Math.min(96, (playerPos.x / 1024) * 100))}%`,
              top: `${Math.max(4, Math.min(96, (playerPos.y / 960) * 100))}%`,
            }}
          />
        </div>
        <div className={styles.minimapLabel}>MAP [DEMO]</div>
      </div>

      {/* ── AI Activity Panel ────────────────────────────────────────────── */}
      <div className={styles.aiPanel}>
        <div className={styles.panelHeader}>
          <Cpu size={12} />
          <span>AI Engine</span>
          <span className={styles.demoTag}>{inferenceStatus.mode.toUpperCase()}</span>
        </div>
        <div className={styles.aiStatus}>
          <div
            className={`${styles.aiIndicator} ${
              inferenceStatus.mode === 'unconfigured' || inferenceStatus.mode === 'error'
                ? styles.aiUnconfigured
                : styles.aiActive
            }`}
          />
          <span className={styles.aiLabel}>{inferenceStatus.activityLabel}</span>
        </div>
        <div className={styles.aiModes}>
          <div className={`${styles.aiMode} ${inferenceStatus.onDeviceReady ? styles.aiModeActive : ''}`}>
            <span>🔵</span> On-Device
          </div>
          <div className={`${styles.aiMode} ${inferenceStatus.cloudReady ? styles.aiModeActive : ''}`}>
            <span>☁️</span> Cloud
          </div>
        </div>
        <p className={styles.aiNote}>
          {inferenceStatus.mode === 'unconfigured'
            ? 'Configure .env.local to enable Firebase AI Logic'
            : inferenceStatus.mode === 'error'
              ? 'Check App Check / network / Firebase setup'
              : inferenceStatus.deviceDownloadProgress !== null
                ? `Downloading on-device model: ${inferenceStatus.deviceDownloadProgress}%`
                : inferenceStatus.isCompanionLoading
                  ? 'Running hybrid companion inference...'
                  : inferenceStatus.lastInferenceSource
                    ? `Last source: ${inferenceStatus.lastInferenceSource}`
                    : 'Press Q (Hybrid) or E at Altar (Cloud)'}
        </p>
      </div>

      {/* ── Controls Reminder ───────────────────────────────────────────── */}
      <div className={styles.controlsHint}>
        <span><kbd>WASD</kbd>/<kbd>Arrows</kbd> Move</span>
        <span><kbd>Space</kbd>/<kbd>Click</kbd> Attack</span>
        <span><kbd>Shift</kbd> Sprint</span>
        <span><kbd>E</kbd> Interact</span>
        <span><kbd>Q</kbd> Ability</span>
      </div>

    </div>
  );
};

export default GameHUD;
