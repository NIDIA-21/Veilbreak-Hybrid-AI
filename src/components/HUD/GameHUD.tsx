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
                {/* KAEL VOSS — Dark Suit Katana Assassin portrait */}
                {/* Body — slim black suit */}
                <path d="M12 80 L14 46 Q17 40 22 38 L38 38 Q43 40 46 46 L48 80Z" fill="#0d0d14" stroke="#7b2fff" strokeWidth="0.8"/>
                {/* White shirt visible at collar */}
                <rect x="26" y="37" width="8" height="12" rx="1" fill="#dde6f0" opacity="0.9"/>
                {/* Black slim tie */}
                <polygon points="29,38 31,38 30.5,50 29.5,50" fill="#0a0a0a"/>
                {/* Left lapel */}
                <polygon points="22,38 29,37 27,46 20,48" fill="#0d0d14" stroke="#333" strokeWidth="0.4"/>
                {/* Right lapel */}
                <polygon points="38,38 31,37 33,46 40,48" fill="#0d0d14" stroke="#333" strokeWidth="0.4"/>
                {/* Veil Arm (left) — violet-chrome */}
                <rect x="8" y="38" width="6" height="22" rx="3" fill="#2a1055" stroke="#7b2fff" strokeWidth="0.7"/>
                <line x1="11" y1="44" x2="11" y2="58" stroke="#b16fff" strokeWidth="1.0" opacity="0.7"/>
                {/* Normal arm (right) */}
                <rect x="46" y="38" width="6" height="20" rx="3" fill="#0d0d14"/>
                {/* Neck */}
                <rect x="26" y="30" width="8" height="9" rx="2" fill="#d4a98a"/>
                {/* Face — angular */}
                <polygon points="20,14 40,14 38,30 30,34 22,30" fill="#d4a98a"/>
                {/* Angular jaw / sharp chin */}
                <polygon points="23,28 37,28 30,36" fill="#c49878"/>
                {/* Crimson eyes — narrow/sharp */}
                <rect x="22" y="20" width="7" height="2.5" rx="0.5" fill="#ff2222"/>
                <rect x="31" y="20" width="7" height="2.5" rx="0.5" fill="#ff2222"/>
                {/* Eye glow */}
                <rect x="22" y="20" width="7" height="2.5" rx="0.5" fill="#ff0000" opacity="0.4"/>
                <rect x="31" y="20" width="7" height="2.5" rx="0.5" fill="#ff0000" opacity="0.4"/>
                {/* Thin lips */}
                <line x1="26" y1="27.5" x2="34" y2="27.5" stroke="#8b2f2f" strokeWidth="1.2"/>
                {/* Hair — slicked back, blue-black with dramatic widow's peak */}
                <path d="M20,14 Q18,8 22,5 L30,3 L38,5 Q42,8 40,14 L38,13 Q35,9 30,10 Q25,9 22,13Z" fill="#0f0f18"/>
                {/* Widow's peak centre point */}
                <polygon points="29,14 30,10 31,14" fill="#0f0f18"/>
                {/* Side sweeps */}
                <path d="M20,14 Q16,16 15,20 Q18,18 22,16Z" fill="#0f0f18"/>
                <path d="M40,14 Q44,16 45,20 Q42,18 38,16Z" fill="#0f0f18"/>
                {/* Katana — worn at left hip, diagonal */}
                <line x1="6" y1="52" x2="22" y2="66" stroke="#d0e8ff" strokeWidth="1.8"/>
                <rect x="13" y="54" width="6" height="2" rx="0.5" fill="#1a0a2e" transform="rotate(40 16 55)"/>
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
