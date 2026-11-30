// src/game/GameBridge.ts
// Bridge between Phaser game and React UI layer.
// Provides a clean API for React components to control and observe the game.

import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MainScene, type InteractionPayload } from './scenes/MainScene';
import { Veilbreak3DEngine } from './three/Veilbreak3DEngine';
import type { EncounterEnemySpec } from '../types';

export class GameBridge {
  private engine3D: Veilbreak3DEngine | null = null;
  private game: Phaser.Game | null = null;
  private mainScene: MainScene | null = null;

  // Callbacks registered by React
  public onInteract?: (payload: InteractionPayload) => void;
  public onPlayerMove?: (x: number, y: number) => void;
  public onAbility?: () => void;
  public onPlayerDamaged?: (damage: number, attackerName: string) => void;
  public onEnemyDefeated?: (enemyId: string, enemyName: string, xpReward: number, remaining: number) => void;
  public onEncounterCompleted?: () => void;

  initialize(container: HTMLDivElement): void {
    if (this.engine3D || this.game) return; // already running

    try {
      const engine = new Veilbreak3DEngine(container);
      engine.onInteract = (payload) => this.onInteract?.(payload);
      engine.onPlayerMove = (x, y) => this.onPlayerMove?.(x, y);
      engine.onAbility = () => this.onAbility?.();
      engine.onPlayerDamaged = (dmg, attacker) => this.onPlayerDamaged?.(dmg, attacker);
      engine.onEnemyDefeated = (id, name, xp, remaining) =>
        this.onEnemyDefeated?.(id, name, xp, remaining);
      engine.onEncounterCompleted = () => this.onEncounterCompleted?.();
      this.engine3D = engine;
      return;
    } catch (err) {
      console.warn('[GameBridge] Three.js WebGL init failed, falling back to Phaser 2.5D:', err);
    }

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: container,
      width: '100%',
      height: '100%',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      backgroundColor: '#060810',
      scene: [BootScene, MainScene],
      physics: {
        default: 'arcade',
        arcade: { debug: false },
      },
      render: {
        antialias: true,
        pixelArt: false,
      },
      audio: {
        disableWebAudio: true,
      },
    };

    this.game = new Phaser.Game(config);

    // Wire up scene callbacks once MainScene is ready
    this.game.events.on('ready', () => {
      this.connectMainScene();
    });

    // Also try after a short delay (scene may not exist at 'ready')
    setTimeout(() => this.connectMainScene(), 500);
  }

  private connectMainScene(): void {
    if (!this.game || this.mainScene) return;
    const scene = this.game.scene.getScene('MainScene') as MainScene;
    if (!scene) return;
    this.mainScene = scene;

    scene.onInteract = (payload) => this.onInteract?.(payload);
    scene.onPlayerMove = (x, y) => this.onPlayerMove?.(x, y);
    scene.onAbility = () => this.onAbility?.();
    scene.onPlayerDamaged = (dmg, attacker) => this.onPlayerDamaged?.(dmg, attacker);
    scene.onEnemyDefeated = (id, name, xp, remaining) =>
      this.onEnemyDefeated?.(id, name, xp, remaining);
    scene.onEncounterCompleted = () => this.onEncounterCompleted?.();
  }

  destroy(): void {
    if (this.engine3D) {
      this.engine3D.destroy();
      this.engine3D = null;
    }
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
      this.mainScene = null;
    }
  }

  spawnEncounter(specs: EncounterEnemySpec[]): void {
    this.engine3D?.spawnEncounter(specs);
    this.mainScene?.spawnEncounter(specs);
  }

  clearEncounter(): void {
    this.engine3D?.clearEncounter();
    this.mainScene?.clearEncounter();
  }

  activatePlayerGlow(color?: number): void {
    this.engine3D?.activateGlow(color);
    this.mainScene?.activateGlow(color);
  }

  getPlayerPosition(): { x: number; y: number } | null {
    return this.engine3D?.getPlayerPosition() ?? this.mainScene?.getPlayerPosition() ?? null;
  }
}

export const gameBridge = new GameBridge();
