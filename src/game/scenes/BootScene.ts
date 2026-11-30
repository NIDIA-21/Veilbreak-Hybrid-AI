// src/game/scenes/BootScene.ts
// Minimal boot scene — generates all assets procedurally via canvas.

import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // All assets are procedurally generated — no external files required.
    this.createLoadingUI();
  }

  private createLoadingUI(): void {
    const { width, height } = this.scale;
    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x06080f);
    bg.setDepth(0);

    const title = this.add.text(width / 2, height / 2 - 40, 'VEILBREAK', {
      fontFamily: 'serif',
      fontSize: '36px',
      color: '#a855f7',
    }).setOrigin(0.5).setDepth(1);

    const sub = this.add.text(width / 2, height / 2 + 10, 'Loading World...', {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      color: '#94a3b8',
    }).setOrigin(0.5).setDepth(1);

    // Pulsing effect
    this.tweens.add({
      targets: title,
      alpha: 0.4,
      duration: 800,
      yoyo: true,
      repeat: -1,
    });
  }

  create(): void {
    this.scene.start('MainScene');
  }
}
