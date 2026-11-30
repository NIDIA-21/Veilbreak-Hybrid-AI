// src/pages/GameRoom.tsx
// Main game room: mounts Phaser canvas + React HUD + interaction system + Firebase initialization.

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { gameBridge } from '../game/GameBridge';
import { buildEncounterFromDecision } from '../game/config';
import GameHUD from '../components/HUD/GameHUD';
import InteractionPanel from '../components/UI/InteractionPanel';
import NotificationToast from '../components/UI/NotificationToast';
import type { InteractionPayload } from '../game/scenes/MainScene';
import type {
  AIServiceError,
  GameMasterDecision,
  GameMasterInput,
  MissionObjective,
  Notification,
  PartyMember,
  PlayerAction,
  RiftEncounterStatus,
} from '../types';
import type { InferenceStatus } from '../services/ai/inferenceMonitor';
import { inferenceMonitor } from '../services/ai/inferenceMonitor';
import { gameMaster } from '../services/ai/gameMaster';
import { playerCompanion } from '../services/ai/playerCompanion';
import { initializeFirebaseServices } from '../firebase';
import styles from './GameRoom.module.css';
import { LogOut } from 'lucide-react';

// ─── Demo initial state ───────────────────────────────────────────────────────

const DEMO_OBJECTIVES: MissionObjective[] = [
  { id: 'obj-1', text: 'Investigate the Rift Altar disturbance', completed: false, primary: true },
  { id: 'obj-2', text: 'Speak with the village elder', completed: false, primary: false },
  { id: 'obj-3', text: 'Secure the settlement perimeter', completed: false, primary: false },
];

const DEMO_PARTY: PartyMember[] = [
  { uid: 'demo-1', name: 'Kira Voss', class: 'Shadow Blade', health: 85, maxHealth: 100, online: true },
  { uid: 'demo-2', name: 'Ren Ashfall', class: 'Rift Warden', health: 62, maxHealth: 120, online: false },
];

// ─── Component ─────────────────────────────────────────────────────────────────

interface GameRoomProps {
  onExit: () => void;
}

const GameRoom: React.FC<GameRoomProps> = ({ onExit }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [interactionPayload, setInteractionPayload] = useState<InteractionPayload | null>(null);
  const [gmLoading, setGmLoading] = useState(false);
  const [gmDecision, setGmDecision] = useState<GameMasterDecision | null>(null);
  const [gmError, setGmError] = useState<AIServiceError | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [inferenceStatus, setInferenceStatus] = useState<InferenceStatus>(inferenceMonitor.getStatus());
  const [health, setHealth] = useState(120);
  const [energy, setEnergy] = useState(75);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [encounterStatus, setEncounterStatus] = useState<RiftEncounterStatus | null>(null);
  const [playerPos, setPlayerPos] = useState({ x: 512, y: 480 });
  const [objectives, setObjectives] = useState<MissionObjective[]>(DEMO_OBJECTIVES);
  const notifIdRef = useRef(0);
  const gmRequestIdRef = useRef(0);
  const companionInFlightRef = useRef(false);
  const recentActionsRef = useRef<PlayerAction[]>([]);
  const playerPosRef = useRef(playerPos);
  const healthRef = useRef(health);
  const energyRef = useRef(energy);
  const levelRef = useRef(level);
  const objectivesRef = useRef(objectives);

  playerPosRef.current = playerPos;
  healthRef.current = health;
  energyRef.current = energy;
  levelRef.current = level;
  objectivesRef.current = objectives;

  // ─── Notifications helper ────────────────────────────────────────────────────

  const addNotification = useCallback((n: Omit<Notification, 'id'>) => {
    const id = `notif-${notifIdRef.current++}`;
    setNotifications((prev) => [...prev.slice(-4), { ...n, id }]);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // ─── Bootstrap ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize Firebase & Hybrid AI services cleanly
    const fbReport = initializeFirebaseServices();
    if (!fbReport.configured) {
      inferenceMonitor.reportUnconfigured(fbReport.missingEnvVars);
    } else {
      void gameMaster.initialize();
      void playerCompanion.initialize();
    }

    // Wire GameBridge callbacks before initialising Phaser
    gameBridge.onInteract = (payload) => {
      const requestId = ++gmRequestIdRef.current;
      setInteractionPayload(payload);
      setGmLoading(true);
      setGmDecision(null);
      setGmError(null);

      const action: PlayerAction = {
        type: 'interact',
        location: payload.name,
        context: payload.type,
        timestamp: Date.now(),
      };
      recentActionsRef.current = [...recentActionsRef.current.slice(-9), action];

      const gmInput: GameMasterInput = {
        scene: {
          id: 'ashveil-settlement',
          name: 'Ashveil Settlement',
          zone: 'Zone 1',
          timeOfDay: 'Dusk',
          activeAnomalies: ['Rift Altar Resonance'],
          nearbyObjects: [payload.name],
        },
        player: {
          id: 'player-1',
          name: 'KAEL VOSS',
          class: 'Void Striker',
          stats: {
            health: healthRef.current,
            maxHealth: 120,
            energy: energyRef.current,
            maxEnergy: 100,
            level: levelRef.current,
            xp,
          },
          position: playerPosRef.current,
          abilities: [],
        },
        actions: recentActionsRef.current,
        currentNpc: null,
        previousEvents: gameMaster.getNarrativeHistory(),
        multiplayerState: {
          roomId: null,
          isConnected: false,
          partySize: DEMO_PARTY.filter((p) => p.online).length + 1,
          partyMembers: DEMO_PARTY,
          activeObjective: objectivesRef.current[0]?.text ?? '',
        },
      };

      void gameMaster.requestDecision(gmInput).then((result) => {
        if (gmRequestIdRef.current !== requestId) return;
        setGmLoading(false);

        if (result.ok) {
          setGmDecision(result.decision);
          setGmError(null);

          const enemies = buildEncounterFromDecision(result.decision);
          gameBridge.spawnEncounter(enemies);
          setEncounterStatus({
            active: true,
            title: result.decision.title,
            threatLevel: result.decision.threatLevel,
            totalEnemies: enemies.length,
            remainingEnemies: enemies.length,
            completed: false,
          });

          addNotification({
            title: result.decision.title,
            message: `${result.decision.narrative} (${enemies.length} Rift hostiles manifested!)`,
            type: result.decision.threatLevel === 'crimson' ? 'danger' : 'info',
            duration: 7000,
          });
          setObjectives((prev) => {
            const withoutOldEncounter = prev.filter((o) => o.id !== 'obj-encounter');
            return [
              {
                id: 'obj-encounter',
                text: `${result.decision.objectiveUpdate} (${enemies.length}/${enemies.length} hostiles left)`,
                completed: false,
                primary: true,
              },
              ...withoutOldEncounter.map((o) =>
                o.id === 'obj-1' ? { ...o, completed: true, primary: false } : { ...o, primary: false }
              ),
            ];
          });
        } else {
          setGmDecision(null);
          setGmError(result.error);
          console.error('[GameRoom] Cloud AI request failed:', {
            code: result.error.code,
            message: result.error.message,
            details: result.error.details,
            recoverable: result.error.recoverable,
          });
          addNotification({
            title: 'Cloud AI Unavailable',
            message: result.error.message,
            type: 'warning',
            duration: 5000,
          });
        }
      });
    };

    gameBridge.onPlayerMove = (x, y) => {
      setPlayerPos((prev) => (prev.x === x && prev.y === y ? prev : { x, y }));
    };

    gameBridge.onAbility = () => {
      setEnergy((prev) => Math.max(0, prev - 15));
      const abilityAction: PlayerAction = {
        type: 'ability',
        location: 'Ashveil Settlement',
        context: `Veil Strike at (${playerPosRef.current.x}, ${playerPosRef.current.y})`,
        timestamp: Date.now(),
      };
      recentActionsRef.current = [...recentActionsRef.current.slice(-9), abilityAction];
      gameBridge.activatePlayerGlow(0x7b2fff);
      addNotification({
        title: 'Ability Activated',
        message: 'Veil Strike energy channelled. Consulting Tactical Companion...',
        type: 'info',
        duration: 2500,
      });

      if (companionInFlightRef.current) return;
      companionInFlightRef.current = true;

      void playerCompanion
        .interpretAction(abilityAction)
        .then((result) => {
          if (result.ok) {
            const sourceTag = result.source === 'on-device' ? 'ON-DEVICE' : 'CLOUD FALLBACK';
            addNotification({
              title: `Tactical Companion [${sourceTag}]`,
              message: `${result.response.guidance} (Suggested: ${result.response.suggestedAbility} · Urgency: ${result.response.urgency.toUpperCase()})`,
              type: result.response.urgency === 'high' ? 'danger' : 'info',
              duration: 5500,
            });
          } else {
            console.error('[GameRoom] Player Companion failed:', result.error);
            addNotification({
              title: 'Tactical Companion Unavailable',
              message: result.error.message,
              type: 'warning',
              duration: 4000,
            });
          }
        })
        .finally(() => {
          companionInFlightRef.current = false;
        });
    };

    gameBridge.onPlayerDamaged = (damage, attackerName) => {
      setHealth((prev) => {
        const next = Math.max(0, prev - damage);
        if (next === 0) {
          gameBridge.clearEncounter();
          setEncounterStatus(null);
          addNotification({
            title: 'Hunter Overwhelmed',
            message: `Fallen to ${attackerName}. Restored at Ashveil Sanctuary.`,
            type: 'danger',
            duration: 5000,
          });
          return 120;
        }
        return next;
      });
    };

    gameBridge.onEnemyDefeated = (_enemyId, enemyName, xpReward, remaining) => {
      setXp((prevXp) => {
        const total = prevXp + xpReward;
        const needed = levelRef.current * 100;
        if (total >= needed) {
          setLevel((lvl) => lvl + 1);
          addNotification({
            title: 'Level Up!',
            message: `Reached Hunter Level ${levelRef.current + 1}.`,
            type: 'success',
            duration: 4000,
          });
          return total - needed;
        }
        return total;
      });

      setEncounterStatus((prev) =>
        prev ? { ...prev, remainingEnemies: remaining } : null
      );

      setObjectives((prev) =>
        prev.map((o) =>
          o.id === 'obj-encounter'
            ? {
                ...o,
                text: o.text.replace(/\(\d+\/\d+ hostiles left\)/, `(${remaining}/${o.text.match(/\/(\d+) hostiles left/)?.[1] ?? remaining} hostiles left)`),
              }
            : o
        )
      );

      addNotification({
        title: `${enemyName} Defeated`,
        message: `+${xpReward} XP · ${remaining} hostile${remaining === 1 ? '' : 's'} remaining`,
        type: 'info',
        duration: 2400,
      });
    };

    gameBridge.onEncounterCompleted = () => {
      const bonusXp = 50;
      setXp((prevXp) => {
        const total = prevXp + bonusXp;
        const needed = levelRef.current * 100;
        if (total >= needed) {
          setLevel((lvl) => lvl + 1);
          return total - needed;
        }
        return total;
      });
      setEncounterStatus((prev) =>
        prev ? { ...prev, active: false, remainingEnemies: 0, completed: true } : null
      );
      setObjectives((prev) =>
        prev.map((o) =>
          o.id === 'obj-encounter'
            ? { ...o, text: 'Rift Encounter Cleared!', completed: true, primary: false }
            : o
        )
      );
      addNotification({
        title: 'Victory — Rift Stabilized',
        message: `All Rift hostiles defeated! Earned +${bonusXp} bonus XP.`,
        type: 'success',
        duration: 6000,
      });
    };

    gameBridge.initialize(containerRef.current);

    const unsub = inferenceMonitor.subscribe(setInferenceStatus);

    const welcomeTimer = window.setTimeout(() => {
      addNotification({
        title: 'VEILBREAK — World Loaded',
        message: 'WASD / Arrows to move · Space / Click to attack · E to interact · Q for ability',
        type: 'info',
        duration: 6000,
      });
    }, 1000);

    return () => {
      window.clearTimeout(welcomeTimer);
      unsub();
      gameBridge.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={styles.root}>
      {/* Phaser canvas container */}
      <div ref={containerRef} className={styles.gameCanvas} />

      {/* React HUD overlay */}
      <GameHUD
        playerName="KAEL VOSS"
        playerClass="Veil Assassin"
        health={health}
        maxHealth={120}
        energy={energy}
        maxEnergy={100}
        level={level}
        xp={xp}
        encounterStatus={encounterStatus}
        playerPos={playerPos}
        inferenceStatus={inferenceStatus}
        objectives={objectives}
        partyMembers={DEMO_PARTY}
        onInventory={() => addNotification({ title: 'Inventory', message: 'Inventory system coming in Phase 2.', type: 'info', duration: 3000 })}
        onMap={() => addNotification({ title: 'World Map', message: 'Full map reveals as you explore.', type: 'info', duration: 3000 })}
      />

      {/* Interaction Panel */}
      {interactionPayload && (
        <InteractionPanel
          payload={interactionPayload}
          aiLoading={gmLoading}
          aiDecision={gmDecision}
          aiError={gmError}
          onClose={() => {
            gmRequestIdRef.current += 1;
            setInteractionPayload(null);
            setGmLoading(false);
            setGmDecision(null);
            setGmError(null);
          }}
        />
      )}

      {/* Notification system */}
      <NotificationToast
        notifications={notifications}
        onDismiss={dismissNotification}
      />

      {/* Exit button */}
      <button className={styles.exitBtn} onClick={onExit} title="Return to Main Menu">
        <LogOut size={16} />
        <span>Menu</span>
      </button>
    </div>
  );
};

export default GameRoom;
