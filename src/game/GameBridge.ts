// src/game/GameBridge.ts
// Bridge between Phaser game and React UI layer.
// Provides a clean API for React components to control and observe the game.

import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MainScene, type InteractionPayload } from './scenes/MainScene';
import { WORLD_CONFIG } from './config';

export class GameBridge {
  private game: Phaser.Game | null = null;
  private mainScene: MainScene | null = null;

  // Callbacks registered by React
  public onInteract?: (payload: InteractionPayload) => void;
  public onPlayerMove?: (x: number, y: number) => void;
  public onAbility?: () => void;

  initialize(container: HTMLDivElement): void {
    if (this.game) return; // already running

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
  }

  destroy(): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
      this.mainScene = null;
    }
  }

  activatePlayerGlow(color?: number): void {
    this.mainScene?.activateGlow(color);
  }

  getPlayerPosition(): { x: number; y: number } | null {
    return this.mainScene?.getPlayerPosition() ?? null;
  }
}

export const gameBridge = new GameBridge();
