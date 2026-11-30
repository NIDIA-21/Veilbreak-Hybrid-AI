// src/game/scenes/MainScene.ts
// Primary game scene: isometric-style medieval settlement with player movement,
// collision, camera follow, and interactive objects.

import Phaser from 'phaser';
import { WORLD_CONFIG, TILE, PLAYER_CONFIG, INTERACTABLES } from '../config';
import type { EncounterEnemySpec, EnemyArchetype } from '../../types';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Keys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
  UP: Phaser.Input.Keyboard.Key;
  DOWN: Phaser.Input.Keyboard.Key;
  LEFT: Phaser.Input.Keyboard.Key;
  RIGHT: Phaser.Input.Keyboard.Key;
  E: Phaser.Input.Keyboard.Key;
  Q: Phaser.Input.Keyboard.Key;
  SPACE: Phaser.Input.Keyboard.Key;
  SHIFT: Phaser.Input.Keyboard.Key;
}

interface EnemyEntity {
  spec: EncounterEnemySpec;
  hp: number;
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Graphics;
  shadow: Phaser.GameObjects.Ellipse;
  hpFill: Phaser.GameObjects.Rectangle;
  hpBg: Phaser.GameObjects.Rectangle;
  nameText: Phaser.GameObjects.Text;
  state: 'idle' | 'chase' | 'attack';
  lastAttackTime: number;
  hitFlashUntil: number;
  knockbackVx: number;
  knockbackVy: number;
  bobPhase: number;
}

interface InteractableEntry {
  obj: Phaser.GameObjects.Container;
  data: {
    id: string;
    name: string;
    type: string;
    x: number;
    y: number;
    description: string;
    lore: string;
  };
  indicator: Phaser.GameObjects.Text;
}

export interface InteractionPayload {
  id: string;
  name: string;
  description: string;
  lore: string;
  type: string;
}

// ─── MainScene ─────────────────────────────────────────────────────────────────

export class MainScene extends Phaser.Scene {
  // Player
  private player!: Phaser.GameObjects.Container;
  private playerBody!: Phaser.GameObjects.Graphics;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerGlow!: Phaser.GameObjects.Arc;

  // Movement
  private keys!: Keys;
  private velocity = { x: 0, y: 0 };
  private isMoving = false;
  private isSprinting = false;
  private facing: 'up' | 'down' | 'left' | 'right' = 'down';
  private walkCycle = 0;
  private stepTimer = 0;

  // World
  private worldGroup!: Phaser.GameObjects.Group;
  private colliders: Phaser.Geom.Rectangle[] = [];
  private interactables: InteractableEntry[] = [];
  private nearbyInteractable: InteractableEntry | null = null;

  // Interaction & combat callbacks (set by React via GameBridge)
  public onInteract?: (payload: InteractionPayload) => void;
  public onPlayerMove?: (x: number, y: number) => void;
  public onAbility?: () => void;
  public onPlayerDamaged?: (damage: number, attackerName: string) => void;
  public onEnemyDefeated?: (enemyId: string, enemyName: string, xpReward: number, remaining: number) => void;
  public onEncounterCompleted?: () => void;

  // Combat & Encounter state
  private enemies: EnemyEntity[] = [];
  private lastAttackTime = 0;
  private attackSwingUntil = 0;
  private altarCrystal?: Phaser.GameObjects.Graphics;

  // Visual
  private particles!: Phaser.GameObjects.Group;
  private fogLayer!: Phaser.GameObjects.Graphics;
  private ambientTimer = 0;

  constructor() {
    super({ key: 'MainScene' });
  }

  create(): void {
    const { worldW, worldH } = WORLD_CONFIG;

    this.worldGroup = this.add.group();
    this.particles = this.add.group();

    this.buildWorld();
    this.createPlayer();
    this.setupInput();
    this.setupCamera();
    this.createFogLayer();
    this.createAmbientParticles();

    // Sort depth every update tick
    this.events.on('postupdate', this.sortDepth, this);
  }

  // ─── World Construction ───────────────────────────────────────────────────────

  private buildWorld(): void {
    const { worldW, worldH } = WORLD_CONFIG;

    // Ground base
    const ground = this.add.graphics();
    this.paintGround(ground, worldW, worldH);

    // Stone paths
    this.paintPaths();

    // Buildings
    this.placeBuildings();

    // Environment decorations
    this.placeDecorations();

    // Interactable: Rift Altar
    INTERACTABLES.forEach((data) => {
      this.createInteractable(data);
    });

    // World boundary colliders
    const margin = 32;
    this.colliders.push(new Phaser.Geom.Rectangle(0, 0, worldW, margin));
    this.colliders.push(new Phaser.Geom.Rectangle(0, worldH - margin, worldW, margin));
    this.colliders.push(new Phaser.Geom.Rectangle(0, 0, margin, worldH));
    this.colliders.push(new Phaser.Geom.Rectangle(worldW - margin, 0, margin, worldH));
  }

  private paintGround(g: Phaser.GameObjects.Graphics, w: number, h: number): void {
    // Dark earth base
    g.fillStyle(0x0d1117, 1);
    g.fillRect(0, 0, w, h);

    // Grass patches
    for (let gx = 0; gx < w; gx += TILE) {
      for (let gy = 0; gy < h; gy += TILE) {
        const r = Phaser.Math.Between(0, 100);
        if (r < 60) {
          const shade = Phaser.Math.Between(0, 15);
          const color = Phaser.Display.Color.GetColor(10 + shade, 18 + shade, 15 + shade);
          g.fillStyle(color, 1);
          g.fillRect(gx, gy, TILE, TILE);
        }
        // Subtle grid lines
        if (r > 80) {
          g.lineStyle(1, 0x1a2030, 0.3);
          g.strokeRect(gx, gy, TILE, TILE);
        }
      }
    }
    g.setDepth(-10);
  }

  private paintPaths(): void {
    const g = this.add.graphics();
    g.setDepth(-5);

    // Main horizontal road
    g.fillStyle(0x2a2520, 1);
    g.fillRect(100, 320, 800, 80);

    // Main vertical road
    g.fillStyle(0x252320, 1);
    g.fillRect(460, 50, 80, 800);

    // Stone texture on paths
    g.fillStyle(0x302a24, 0.5);
    for (let i = 0; i < 40; i++) {
      const sx = Phaser.Math.Between(100, 900);
      const sy = Phaser.Math.Between(320, 400);
      g.fillRoundedRect(sx, sy, Phaser.Math.Between(12, 28), Phaser.Math.Between(8, 16), 2);
    }
    for (let i = 0; i < 30; i++) {
      const sx = Phaser.Math.Between(460, 540);
      const sy = Phaser.Math.Between(50, 850);
      g.fillRoundedRect(sx, sy, Phaser.Math.Between(10, 20), Phaser.Math.Between(10, 20), 2);
    }

    // Edge highlights
    g.lineStyle(2, 0x3a3028, 0.6);
    g.strokeRect(100, 320, 800, 80);
    g.strokeRect(460, 50, 80, 800);
  }

  private placeBuildings(): void {
    const buildings = [
      { x: 120, y: 100, w: 160, h: 180, type: 'inn' },
      { x: 680, y: 100, w: 180, h: 160, type: 'forge' },
      { x: 120, y: 450, w: 200, h: 160, type: 'temple' },
      { x: 650, y: 450, w: 200, h: 180, type: 'tower' },
      { x: 350, y: 650, w: 150, h: 130, type: 'house' },
      { x: 560, y: 650, w: 150, h: 130, type: 'house' },
    ];

    buildings.forEach((b) => {
      const c = this.add.container(b.x + b.w / 2, b.y + b.h / 2);

      // Shadow
      const shadow = this.add.ellipse(4, 6, b.w * 0.9, 20, 0x000000, 0.4);
      shadow.setDepth(-1);

      // Building body
      const body = this.add.graphics();
      this.drawBuilding(body, b.w, b.h, b.type);

      // Building label
      const label = this.add.text(0, -b.h / 2 - 12, this.getBuildingName(b.type), {
        fontFamily: 'serif',
        fontSize: '10px',
        color: '#94a3b8',
        align: 'center',
      }).setOrigin(0.5);

      c.add([shadow, body, label]);
      c.setDepth(b.y + b.h);

      // Add collider
      this.colliders.push(new Phaser.Geom.Rectangle(b.x + 8, b.y + 8, b.w - 16, b.h - 16));
      this.worldGroup.add(c);
    });
  }

  private drawBuilding(g: Phaser.GameObjects.Graphics, w: number, h: number, type: string): void {
    const hw = w / 2;
    const hh = h / 2;
    const roofH = Math.round(h * 0.42);
    const wallTop = -hh + roofH;

    const colorMap: Record<string, number> = {
      inn: 0x2a1f18,
      forge: 0x1c191d,
      temple: 0x18102e,
      tower: 0x101c24,
      house: 0x1e1915,
    };

    const roofMap: Record<string, number> = {
      inn: 0x4b2416,
      forge: 0x2c1c20,
      temple: 0x2a1650,
      tower: 0x142c38,
      house: 0x38261a,
    };

    const accentMap: Record<string, number> = {
      inn: 0xd97706,
      forge: 0xf97316,
      temple: 0x9333ea,
      tower: 0x06b6d4,
      house: 0xa16207,
    };

    const baseColor = colorMap[type] ?? 0x1a1a1a;
    const roofColor = roofMap[type] ?? 0x2a2a35;
    const accentColor = accentMap[type] ?? 0x888888;

    // 3D-style right-side depth face (extruded side wall)
    g.fillStyle(0x090a10, 0.85);
    g.fillPoints([
      new Phaser.Geom.Point(hw, wallTop),
      new Phaser.Geom.Point(hw + 14, wallTop - 10),
      new Phaser.Geom.Point(hw + 14, hh - 10),
      new Phaser.Geom.Point(hw, hh),
    ], true);

    // Front wall face
    g.fillStyle(baseColor, 1);
    g.fillRect(-hw, wallTop, w, h - roofH);

    // Subtle masonry lines on front wall
    g.fillStyle(0xffffff, 0.03);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const offset = row % 2 === 0 ? 0 : w / 8;
        g.fillRect(-hw + col * (w / 4) + offset, wallTop + row * ((h - roofH) / 4) + 2, w / 4 - 4, (h - roofH) / 4 - 4);
      }
    }

    // 3D-style pitched roof (trapezoid front slope + side overhang)
    g.fillStyle(roofColor, 1);
    g.fillPoints([
      new Phaser.Geom.Point(-hw - 6, wallTop + 2),
      new Phaser.Geom.Point(-hw + 18, -hh - 8),
      new Phaser.Geom.Point(hw - 12, -hh - 8),
      new Phaser.Geom.Point(hw + 6, wallTop + 2),
    ], true);

    // Roof side slope for 3D depth
    g.fillStyle(0x0b0c14, 0.7);
    g.fillPoints([
      new Phaser.Geom.Point(hw - 12, -hh - 8),
      new Phaser.Geom.Point(hw + 14, wallTop - 10),
      new Phaser.Geom.Point(hw + 6, wallTop + 2),
    ], true);

    // Roof ridge highlight
    g.lineStyle(2, accentColor, 0.7);
    g.lineBetween(-hw + 18, -hh - 8, hw - 12, -hh - 8);
    g.lineStyle(2, accentColor, 0.45);
    g.strokeRect(-hw, wallTop, w, h - roofH);

    // Glowing anime-style gothic windows
    const winY = wallTop + 18;
    g.fillStyle(accentColor, 0.45);
    g.fillRect(-hw + 18, winY, 18, 22);
    g.fillRect(hw - 36, winY, 18, 22);
    g.lineStyle(1, accentColor, 0.85);
    g.strokeRect(-hw + 18, winY, 18, 22);
    g.strokeRect(hw - 36, winY, 18, 22);

    // Door
    g.fillStyle(0x05060a, 0.85);
    g.fillRect(-12, hh - 34, 24, 34);
    g.lineStyle(1.5, accentColor, 0.65);
    g.strokeRect(-12, hh - 34, 24, 34);

    // Ambient aura
    if (type === 'temple' || type === 'forge') {
      g.fillStyle(accentColor, 0.06);
      g.fillRect(-hw, wallTop, w, h - roofH);
    }
  }

  private getBuildingName(type: string): string {
    const names: Record<string, string> = {
      inn: "Dusk's Haven Inn",
      forge: 'Ironveil Forge',
      temple: 'Temple of Echoes',
      tower: 'Warden Tower',
      house: 'Hunter Lodge',
    };
    return names[type] ?? 'Structure';
  }

  private placeDecorations(): void {
    const g = this.add.graphics();

    // Lanterns along paths
    const lanternPositions = [
      { x: 180, y: 320 }, { x: 300, y: 320 }, { x: 600, y: 320 }, { x: 750, y: 320 },
      { x: 460, y: 150 }, { x: 460, y: 250 }, { x: 460, y: 600 }, { x: 460, y: 700 },
    ];

    lanternPositions.forEach(({ x, y }) => {
      // Post
      g.fillStyle(0x4a3728, 1);
      g.fillRect(x - 2, y - 30, 4, 32);
      // Lantern body
      g.fillStyle(0x2a1a08, 1);
      g.fillRect(x - 8, y - 44, 16, 16);
      // Light
      g.fillStyle(0xff8c00, 0.8);
      g.fillCircle(x, y - 36, 4);
      // Glow
      g.fillStyle(0xff8c00, 0.08);
      g.fillCircle(x, y - 36, 24);
    });

    // Trees / dark flora
    const treePositions = [
      { x: 50, y: 50 }, { x: 900, y: 60 }, { x: 50, y: 650 }, { x: 920, y: 650 },
      { x: 350, y: 80 }, { x: 650, y: 80 }, { x: 80, y: 400 }, { x: 920, y: 400 },
    ];

    treePositions.forEach(({ x, y }) => {
      // Trunk
      g.fillStyle(0x2d1f0e, 1);
      g.fillRect(x - 4, y, 8, 30);
      // Foliage layers
      g.fillStyle(0x0a1a0a, 1);
      g.fillTriangle(x, y - 40, x - 22, y + 5, x + 22, y + 5);
      g.fillStyle(0x0d200d, 1);
      g.fillTriangle(x, y - 55, x - 18, y - 15, x + 18, y - 15);
      g.fillStyle(0x102210, 1);
      g.fillTriangle(x, y - 68, x - 12, y - 32, x + 12, y - 32);
      // Violet bioluminescence
      g.fillStyle(0x7b2fff, 0.08);
      g.fillCircle(x, y - 30, 25);
    });

    // Rocks
    for (let i = 0; i < 15; i++) {
      const rx = Phaser.Math.Between(60, 940);
      const ry = Phaser.Math.Between(60, 880);
      // Skip road area
      if ((ry > 310 && ry < 410) || (rx > 450 && rx < 550)) continue;
      g.fillStyle(0x1a1a20, 1);
      g.fillEllipse(rx, ry, Phaser.Math.Between(12, 24), Phaser.Math.Between(8, 16));
      g.lineStyle(1, 0x2a2a35, 0.5);
      g.strokeEllipse(rx, ry, Phaser.Math.Between(12, 24), Phaser.Math.Between(8, 16));
    }

    g.setDepth(-3);
  }

  private createInteractable(data: InteractableEntry['data']): void {
    const c = this.add.container(data.x, data.y);

    const g = this.add.graphics();

    if (data.type === 'altar') {
      this.drawRiftAltar(g);
    }

    // Interaction indicator (E key prompt)
    const indicator = this.add.text(0, -60, '[ E ] Examine', {
      fontFamily: 'serif',
      fontSize: '11px',
      color: '#a855f7',
      backgroundColor: 'rgba(0,0,0,0.7)',
      padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setVisible(false).setDepth(200);

    // Name label always visible
    const nameLabel = this.add.text(0, -48, data.name, {
      fontFamily: 'serif',
      fontSize: '10px',
      color: '#94a3b8',
    }).setOrigin(0.5).setDepth(200);

    c.add([g, nameLabel]);
    c.setDepth(data.y);

    this.interactables.push({ obj: c, data, indicator });
    this.worldGroup.add(c);

    // Animate the altar glow & floating 3D crystal
    if (data.type === 'altar') {
      const crystal = this.add.graphics();
      crystal.fillStyle(0xdc143c, 0.9);
      crystal.fillPoints([
        new Phaser.Geom.Point(0, -48),
        new Phaser.Geom.Point(9, -34),
        new Phaser.Geom.Point(0, -20),
        new Phaser.Geom.Point(-9, -34),
      ], true);
      crystal.fillStyle(0xa855f7, 0.7);
      crystal.fillPoints([
        new Phaser.Geom.Point(0, -48),
        new Phaser.Geom.Point(9, -34),
        new Phaser.Geom.Point(0, -20),
      ], true);
      crystal.lineStyle(1.5, 0xf3e8ff, 0.85);
      crystal.strokePoints([
        new Phaser.Geom.Point(0, -48),
        new Phaser.Geom.Point(9, -34),
        new Phaser.Geom.Point(0, -20),
        new Phaser.Geom.Point(-9, -34),
      ], true);
      c.add(crystal);
      this.altarCrystal = crystal;

      this.tweens.add({
        targets: crystal,
        y: -8,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.tweens.add({
        targets: g,
        alpha: 0.72,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Add collider radius around altar
    this.colliders.push(new Phaser.Geom.Rectangle(data.x - 24, data.y - 24, 48, 48));

    // Add indicator to scene (not to container so it stays on top)
    this.add.existing(indicator);
  }

  private drawRiftAltar(g: Phaser.GameObjects.Graphics): void {
    // 3D stepped obsidian base platform (isometric perspective)
    g.fillStyle(0x160928, 1);
    g.fillPoints([
      new Phaser.Geom.Point(-34, 0),
      new Phaser.Geom.Point(0, -12),
      new Phaser.Geom.Point(34, 0),
      new Phaser.Geom.Point(0, 12),
    ], true);
    g.lineStyle(2, 0x7b2fff, 0.75);
    g.strokePoints([
      new Phaser.Geom.Point(-34, 0),
      new Phaser.Geom.Point(0, -12),
      new Phaser.Geom.Point(34, 0),
      new Phaser.Geom.Point(0, 12),
    ], true);

    // Pedestal extrusion
    g.fillStyle(0x0b0518, 1);
    g.fillRect(-16, -26, 32, 26);
    g.fillStyle(0x1e0f3a, 0.9);
    g.fillRect(0, -26, 16, 26); // 3D side shading
    g.lineStyle(1.5, 0xdc143c, 0.65);
    g.strokeRect(-16, -26, 32, 26);

    // Rune carvings
    g.lineStyle(1, 0xa855f7, 0.85);
    g.strokeRect(-10, -21, 20, 16);

    // Ground energy rings
    g.lineStyle(1.5, 0x7b2fff, 0.35);
    g.strokeEllipse(0, 2, 78, 24);
    g.lineStyle(1, 0xdc143c, 0.25);
    g.strokeEllipse(0, 2, 96, 30);
    g.fillStyle(0x7b2fff, 0.08);
    g.fillEllipse(0, 2, 86, 26);
  }

  // ─── Player ───────────────────────────────────────────────────────────────────

  private createPlayer(): void {
    const startX = WORLD_CONFIG.worldW / 2;
    const startY = WORLD_CONFIG.worldH / 2;

    // Shadow
    this.playerShadow = this.add.ellipse(startX, startY + 10, 24, 10, 0x000000, 0.5);

    // Container holds all player graphics
    this.player = this.add.container(startX, startY);

    this.playerBody = this.add.graphics();
    this.drawPlayerSprite('down');

    // Glow aura
    this.playerGlow = this.add.arc(0, 0, 20, 0, 360, false, 0x7b2fff, 0.08);

    this.player.add([this.playerGlow, this.playerBody]);
    this.player.setDepth(startY);

    // Name tag
    const nameTag = this.add.text(startX, startY - 36, 'HUNTER', {
      fontFamily: 'serif',
      fontSize: '11px',
      color: '#a855f7',
    }).setOrigin(0.5).setDepth(999);

    // Keep nametag synced
    this.events.on('update', () => {
      nameTag.setPosition(this.player.x, this.player.y - 36);
    });
  }

  private drawPlayerSprite(direction: string): void {
    const g = this.playerBody;
    g.clear();

    const isSwinging = this.time.now < this.attackSwingUntil;
    const cloakColor = 0x140b24;
    const coatTrim = 0xdc143c;
    const accentColor = 0x9333ea;
    const hairColor = 0xe2e8f0; // stylized silver-white anime hair
    const skinColor = 0xe5baa0;

    if (direction === 'down' || direction === 'up') {
      const legOff = this.isMoving ? Math.sin(this.walkCycle * 0.35) * 3.5 : 0;

      // Boots / legs
      g.fillStyle(0x0b0814, 1);
      g.fillRect(-5, 9, 4, 11 + legOff);
      g.fillRect(1, 9, 4, 11 - legOff);

      // Flowing anime trench coat tails
      g.fillStyle(cloakColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-9, -7),
        new Phaser.Geom.Point(9, -7),
        new Phaser.Geom.Point(12, 14),
        new Phaser.Geom.Point(-12, 14),
      ], true);
      g.lineStyle(1, coatTrim, 0.85);
      g.strokePoints([
        new Phaser.Geom.Point(-9, -7),
        new Phaser.Geom.Point(9, -7),
        new Phaser.Geom.Point(12, 14),
        new Phaser.Geom.Point(-12, 14),
      ], true);

      // High anime collar & chest tie/crest
      g.fillStyle(0x090612, 1);
      g.fillRect(-6, -8, 12, 16);
      g.fillStyle(accentColor, 0.9);
      g.fillRect(-1.5, -7, 3, 12);

      // Anime head (pointed chin silhouette)
      g.fillStyle(skinColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-7, -18),
        new Phaser.Geom.Point(7, -18),
        new Phaser.Geom.Point(6, -11),
        new Phaser.Geom.Point(0, -8),
        new Phaser.Geom.Point(-6, -11),
      ], true);

      // Spiky anime hair
      g.fillStyle(hairColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-10, -15),
        new Phaser.Geom.Point(-11, -22),
        new Phaser.Geom.Point(-5, -24),
        new Phaser.Geom.Point(0, -27),
        new Phaser.Geom.Point(6, -24),
        new Phaser.Geom.Point(11, -22),
        new Phaser.Geom.Point(10, -15),
        new Phaser.Geom.Point(5, -18),
        new Phaser.Geom.Point(0, -16),
        new Phaser.Geom.Point(-5, -18),
      ], true);

      // Glowing anime eyes
      if (direction === 'down') {
        g.fillStyle(0xdc143c, 1);
        g.fillRect(-4.5, -15, 3, 2.5);
        g.fillRect(1.5, -15, 3, 2.5);
        g.fillStyle(0xfef08a, 0.9);
        g.fillRect(-3.5, -15, 1, 1);
        g.fillRect(2.5, -15, 1, 1);
      }

      // Katana (swings forward on attack)
      if (isSwinging) {
        g.lineStyle(3, 0xe2e8f0, 1);
        g.lineBetween(6, -2, 22, -16);
        g.lineStyle(1.5, 0xdc143c, 0.9);
        g.lineBetween(7, -1, 21, -15);
      } else {
        g.fillStyle(0xcbd5e1, 1);
        g.fillRect(10, -14, 2.5, 22);
        g.fillStyle(coatTrim, 1);
        g.fillRect(8, -15, 6, 2.5);
      }
    } else {
      const isLeft = direction === 'left';
      const flip = isLeft ? -1 : 1;
      const legOff = this.isMoving ? Math.sin(this.walkCycle * 0.35) * 4 : 0;

      // Boots
      g.fillStyle(0x0b0814, 1);
      g.fillRect(flip * -4, 9, 4, 11 + legOff);
      g.fillRect(flip * 1, 9, 4, 11 - legOff);

      // Flowing anime coat trail
      g.fillStyle(cloakColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-flip * 5, -7),
        new Phaser.Geom.Point(flip * 7, -7),
        new Phaser.Geom.Point(flip * 6, 13),
        new Phaser.Geom.Point(-flip * 15, 14),
      ], true);
      g.lineStyle(1, coatTrim, 0.8);
      g.lineBetween(-flip * 5, -7, -flip * 15, 14);

      // Head
      g.fillStyle(skinColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-flip * 5, -18),
        new Phaser.Geom.Point(flip * 7, -17),
        new Phaser.Geom.Point(flip * 5, -9),
        new Phaser.Geom.Point(-flip * 4, -10),
      ], true);

      // Spiky side hair
      g.fillStyle(hairColor, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-flip * 9, -15),
        new Phaser.Geom.Point(-flip * 11, -23),
        new Phaser.Geom.Point(0, -26),
        new Phaser.Geom.Point(flip * 8, -21),
        new Phaser.Geom.Point(flip * 3, -17),
      ], true);

      // Single glowing anime eye
      g.fillStyle(0xdc143c, 1);
      g.fillRect(flip * 2, -15, 3.5, 2.5);

      // Katana
      if (isSwinging) {
        g.lineStyle(3, 0xf8fafc, 1);
        g.lineBetween(flip * 5, -2, flip * 24, -10);
      } else {
        g.lineStyle(2.5, 0xcbd5e1, 1);
        g.lineBetween(flip * 4, 2, -flip * 12, -10);
      }
    }
  }

  // ─── Input ────────────────────────────────────────────────────────────────────

  private lastRightClickTime = 0;

  private setupInput(): void {
    if (!this.input.keyboard) return;
    this.input.mouse?.disableContextMenu();
    this.keys = this.input.keyboard.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D,
      UP: Phaser.Input.Keyboard.KeyCodes.UP,
      DOWN: Phaser.Input.Keyboard.KeyCodes.DOWN,
      LEFT: Phaser.Input.Keyboard.KeyCodes.LEFT,
      RIGHT: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      E: Phaser.Input.Keyboard.KeyCodes.E,
      Q: Phaser.Input.Keyboard.KeyCodes.Q,
      SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE,
      SHIFT: Phaser.Input.Keyboard.KeyCodes.SHIFT,
    }) as Keys;

    // E — interact (single press)
    this.input.keyboard.on('keydown-E', () => {
      if (this.nearbyInteractable) {
        this.triggerInteraction(this.nearbyInteractable);
      }
    });

    // Q — ability (Tactical Companion / Veil Strike — preserved)
    this.input.keyboard.on('keydown-Q', () => {
      this.triggerAbility();
    });

    // SPACE — melee attack
    this.input.keyboard.on('keydown-SPACE', () => {
      this.triggerAttack();
    });

    // Left-click = attack, Right-click = interact, double right-click = ability
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (ptr.leftButtonDown()) {
        this.triggerAttack();
        return;
      }
      if (ptr.rightButtonDown()) {
        const now = this.time.now;
        if (now - this.lastRightClickTime < 350) {
          this.triggerAbility();
          this.lastRightClickTime = 0;
        } else {
          this.lastRightClickTime = now;
          if (this.nearbyInteractable) {
            this.triggerInteraction(this.nearbyInteractable);
          }
        }
      }
    });
  }

  // ─── Camera ───────────────────────────────────────────────────────────────────

  private setupCamera(): void {
    const { worldW, worldH } = WORLD_CONFIG;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setZoom(1.2);
    this.cameras.main.setBackgroundColor('#060810');
  }

  // ─── Fog Layer ────────────────────────────────────────────────────────────────

  private createFogLayer(): void {
    const { worldW, worldH } = WORLD_CONFIG;
    this.fogLayer = this.add.graphics();
    this.fogLayer.setDepth(900);
    this.fogLayer.setAlpha(0.12);

    // Static atmospheric fog patches
    for (let i = 0; i < 20; i++) {
      const fx = Phaser.Math.Between(0, worldW);
      const fy = Phaser.Math.Between(0, worldH);
      this.fogLayer.fillStyle(0x1a0a2e, 0.08);
      this.fogLayer.fillEllipse(fx, fy, Phaser.Math.Between(80, 200), Phaser.Math.Between(30, 80));
    }
  }

  private createAmbientParticles(): void {
    // Floating particle effect around the rift altar
    const altar = INTERACTABLES[0];
    for (let i = 0; i < 8; i++) {
      const delay = i * 400;
      this.time.addEvent({
        delay,
        callback: () => this.spawnParticle(altar.x, altar.y),
        callbackScope: this,
        loop: false,
      });
    }

    // Recurring particles
    this.time.addEvent({
      delay: 600,
      callback: () => {
        INTERACTABLES.forEach((data) => this.spawnParticle(data.x, data.y));
      },
      callbackScope: this,
      loop: true,
    });
  }

  private spawnParticle(cx: number, cy: number): void {
    const g = this.add.graphics();
    const angle = Phaser.Math.Between(0, 360);
    const dist = Phaser.Math.Between(10, 30);
    const sx = cx + Math.cos(angle) * dist;
    const sy = cy + Math.sin(angle) * dist;
    const isViolet = Phaser.Math.Between(0, 1) === 0;
    const color = isViolet ? 0x7b2fff : 0xdc143c;

    g.fillStyle(color, 0.8);
    g.fillCircle(0, 0, Phaser.Math.Between(1, 3));
    g.setPosition(sx, sy);
    g.setDepth(500);

    this.tweens.add({
      targets: g,
      y: g.y - Phaser.Math.Between(30, 70),
      x: g.x + Phaser.Math.Between(-15, 15),
      alpha: 0,
      scaleX: 0,
      scaleY: 0,
      duration: Phaser.Math.Between(800, 1600),
      ease: 'Sine.easeOut',
      onComplete: () => g.destroy(),
    });
  }

  // ─── Depth Sort ───────────────────────────────────────────────────────────────

  private sortDepth(): void {
    this.player.setDepth(this.player.y);
    this.playerShadow.setDepth(this.player.y - 1);
    for (const enemy of this.enemies) {
      enemy.container.setDepth(enemy.container.y);
      enemy.shadow.setDepth(enemy.container.y - 1);
    }
  }

  // ─── Update Loop ──────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    this.handleMovement(delta);
    this.checkInteractables();
    this.updateEnemies(time, delta);
    this.updateWalkAnimation(delta);
    this.ambientTimer += delta;
  }

  private handleMovement(delta: number): void {
    const dt = delta / 1000;
    const speed = this.isSprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;

    let dx = 0;
    let dy = 0;

    this.isSprinting = this.keys.SHIFT?.isDown ?? false;

    if (this.keys.W?.isDown || this.keys.UP?.isDown) { dy = -1; this.facing = 'up'; }
    if (this.keys.S?.isDown || this.keys.DOWN?.isDown) { dy = 1; this.facing = 'down'; }
    if (this.keys.A?.isDown || this.keys.LEFT?.isDown) { dx = -1; this.facing = 'left'; }
    if (this.keys.D?.isDown || this.keys.RIGHT?.isDown) { dx = 1; this.facing = 'right'; }

    // Normalise diagonal
    if (dx !== 0 && dy !== 0) {
      dx *= 0.707;
      dy *= 0.707;
    }

    this.isMoving = dx !== 0 || dy !== 0;

    // Apply smooth velocity
    const targetVX = dx * speed;
    const targetVY = dy * speed;
    const lerpFactor = 0.18;
    this.velocity.x += (targetVX - this.velocity.x) * lerpFactor;
    this.velocity.y += (targetVY - this.velocity.y) * lerpFactor;

    // Snap to zero when input released
    if (!this.isMoving) {
      this.velocity.x *= 0.75;
      this.velocity.y *= 0.75;
    }

    const newX = this.player.x + this.velocity.x * dt;
    const newY = this.player.y + this.velocity.y * dt;

    // Collision check
    const playerRect = new Phaser.Geom.Rectangle(newX - 10, newY - 8, 20, 16);
    let blocked = false;
    for (const col of this.colliders) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(playerRect, col)) {
        blocked = true;
        break;
      }
    }

    if (!blocked) {
      this.player.x = newX;
      this.player.y = newY;
      this.playerShadow.x = newX;
      this.playerShadow.y = newY + 10;
    } else {
      // Try sliding
      const slideX = new Phaser.Geom.Rectangle(newX - 10, this.player.y - 8, 20, 16);
      const slideY = new Phaser.Geom.Rectangle(this.player.x - 10, newY - 8, 20, 16);
      let blockedX = false;
      let blockedY = false;

      for (const col of this.colliders) {
        if (Phaser.Geom.Intersects.RectangleToRectangle(slideX, col)) blockedX = true;
        if (Phaser.Geom.Intersects.RectangleToRectangle(slideY, col)) blockedY = true;
      }

      if (!blockedX) {
        this.player.x = newX;
        this.playerShadow.x = newX;
      }
      if (!blockedY) {
        this.player.y = newY;
        this.playerShadow.y = newY + 10;
      }
    }

    // Notify React of position
    if (this.onPlayerMove) {
      this.onPlayerMove(Math.round(this.player.x), Math.round(this.player.y));
    }
  }

  private updateWalkAnimation(delta: number): void {
    if (this.isMoving) {
      this.stepTimer += delta;
      if (this.stepTimer > 60) {
        this.walkCycle++;
        this.stepTimer = 0;
        this.drawPlayerSprite(this.facing);
      }
    } else {
      this.drawPlayerSprite(this.facing);
    }
  }

  private checkInteractables(): void {
    let nearest: InteractableEntry | null = null;
    let nearestDist = PLAYER_CONFIG.interactRadius;

    for (const item of this.interactables) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x, this.player.y,
        item.data.x, item.data.y
      );
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = item;
      }
    }

    // Update indicators
    if (nearest !== this.nearbyInteractable) {
      if (this.nearbyInteractable) {
        this.nearbyInteractable.indicator.setVisible(false);
      }
      this.nearbyInteractable = nearest;
      if (nearest) {
        nearest.indicator.setVisible(true);
        nearest.indicator.setPosition(
          nearest.data.x,
          nearest.data.y - 60
        );
      }
    }
  }

  // ─── Interactions ─────────────────────────────────────────────────────────────

  private triggerInteraction(item: InteractableEntry): void {
    if (this.onInteract) {
      this.onInteract({
        id: item.data.id,
        name: item.data.name,
        description: item.data.description,
        lore: item.data.lore,
        type: item.data.type,
      });
    }

    // Visual effect
    this.cameras.main.shake(200, 0.004);
    this.spawnParticle(item.data.x, item.data.y);
    this.spawnParticle(item.data.x, item.data.y);
    this.spawnParticle(item.data.x, item.data.y);
  }

  private triggerAbility(): void {
    // Ability activation effect
    const g = this.add.graphics();
    g.fillStyle(0x7b2fff, 0.3);
    g.fillCircle(this.player.x, this.player.y, 50);
    g.setDepth(1000);

    this.tweens.add({
      targets: g,
      scaleX: 2,
      scaleY: 2,
      alpha: 0,
      duration: 400,
      ease: 'Power2',
      onComplete: () => g.destroy(),
    });

    if (this.onAbility) this.onAbility();
  }

  // ─── Player Combat ────────────────────────────────────────────────────────────

  private triggerAttack(): void {
    const now = this.time.now;
    if (now - this.lastAttackTime < PLAYER_CONFIG.attackCooldownMs) return;
    this.lastAttackTime = now;
    this.attackSwingUntil = now + 180;
    this.drawPlayerSprite(this.facing);

    const dirVec =
      this.facing === 'up'
        ? { x: 0, y: -1 }
        : this.facing === 'down'
          ? { x: 0, y: 1 }
          : this.facing === 'left'
            ? { x: -1, y: 0 }
            : { x: 1, y: 0 };

    const slashX = this.player.x + dirVec.x * 28;
    const slashY = this.player.y + dirVec.y * 28;

    // Anime-style crimson/violet katana slash arc
    const slash = this.add.graphics();
    slash.setPosition(slashX, slashY);
    slash.setDepth(1001);
    const baseAngle = Math.atan2(dirVec.y, dirVec.x);
    slash.lineStyle(5, 0xf8fafc, 0.95);
    slash.beginPath();
    slash.arc(0, 0, 32, baseAngle - 1.1, baseAngle + 1.1, false);
    slash.strokePath();
    slash.lineStyle(9, 0xdc143c, 0.45);
    slash.beginPath();
    slash.arc(0, 0, 30, baseAngle - 1.0, baseAngle + 1.0, false);
    slash.strokePath();

    this.tweens.add({
      targets: slash,
      scaleX: 1.25,
      scaleY: 1.25,
      alpha: 0,
      duration: 190,
      ease: 'Cubic.easeOut',
      onComplete: () => slash.destroy(),
    });

    // Hit detection against active enemies (once per swing)
    const hitCenterX = this.player.x + dirVec.x * 24;
    const hitCenterY = this.player.y + dirVec.y * 24;
    const targetsToHit = [...this.enemies];

    for (const enemy of targetsToHit) {
      const dist = Phaser.Math.Distance.Between(
        hitCenterX,
        hitCenterY,
        enemy.container.x,
        enemy.container.y
      );
      if (dist <= PLAYER_CONFIG.attackRange) {
        this.damageEnemy(enemy, PLAYER_CONFIG.attackDamage, dirVec.x, dirVec.y);
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    pushX: number,
    pushY: number
  ): void {
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlashUntil = this.time.now + 150;
    enemy.knockbackVx = pushX * 160;
    enemy.knockbackVy = pushY * 160;

    // Update HP bar
    const pct = Math.max(0, enemy.hp / enemy.spec.maxHp);
    enemy.hpFill.setDisplaySize(Math.max(1, 34 * pct), 4);

    // Floating damage number
    this.showFloatingText(enemy.container.x, enemy.container.y - 28, `-${amount}`, '#f43f5e');
    this.cameras.main.shake(90, 0.0025);

    // Hit sparks
    for (let i = 0; i < 4; i++) {
      this.spawnParticle(enemy.container.x, enemy.container.y - 8);
    }

    if (enemy.hp <= 0) {
      this.defeatEnemy(enemy);
    }
  }

  private defeatEnemy(enemy: EnemyEntity): void {
    const ex = enemy.container.x;
    const ey = enemy.container.y;

    this.enemies = this.enemies.filter((e) => e !== enemy);

    // Defeat burst particles
    for (let i = 0; i < 8; i++) {
      this.spawnParticle(ex, ey);
    }
    this.showFloatingText(ex, ey - 36, `+${enemy.spec.xpReward} XP`, '#c084fc');

    enemy.shadow.destroy();
    this.tweens.add({
      targets: enemy.container,
      alpha: 0,
      scaleX: 1.35,
      scaleY: 0.4,
      duration: 240,
      ease: 'Power2',
      onComplete: () => enemy.container.destroy(),
    });

    const remaining = this.enemies.length;
    this.onEnemyDefeated?.(enemy.spec.id, enemy.spec.name, enemy.spec.xpReward, remaining);

    if (remaining === 0) {
      this.onEncounterCompleted?.();
    }
  }

  private showFloatingText(x: number, y: number, text: string, color: string): void {
    const label = this.add.text(x, y, text, {
      fontFamily: 'monospace',
      fontSize: '12px',
      fontStyle: 'bold',
      color,
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(1200);

    this.tweens.add({
      targets: label,
      y: y - 26,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  // ─── Enemy AI & Rendering ─────────────────────────────────────────────────────

  private updateEnemies(time: number, delta: number): void {
    const dt = delta / 1000;
    const detectRadius = 260;
    const attackRadius = 42;

    for (const enemy of this.enemies) {
      enemy.bobPhase += delta * 0.005;

      // Apply knockback decay
      if (Math.abs(enemy.knockbackVx) > 2 || Math.abs(enemy.knockbackVy) > 2) {
        const kx = enemy.container.x + enemy.knockbackVx * dt;
        const ky = enemy.container.y + enemy.knockbackVy * dt;
        if (!this.isBlocked(kx, ky, 10)) {
          enemy.container.x = kx;
          enemy.container.y = ky;
        }
        enemy.knockbackVx *= 0.8;
        enemy.knockbackVy *= 0.8;
      }

      const dist = Phaser.Math.Distance.Between(
        enemy.container.x,
        enemy.container.y,
        this.player.x,
        this.player.y
      );

      if (dist <= attackRadius) {
        enemy.state = 'attack';
        if (time - enemy.lastAttackTime >= enemy.spec.attackCooldownMs) {
          enemy.lastAttackTime = time;
          this.performEnemyAttack(enemy);
        }
      } else if (dist <= detectRadius) {
        enemy.state = 'chase';
        const angle = Phaser.Math.Angle.Between(
          enemy.container.x,
          enemy.container.y,
          this.player.x,
          this.player.y
        );
        const stepX = Math.cos(angle) * enemy.spec.speed * dt;
        const stepY = Math.sin(angle) * enemy.spec.speed * dt;
        const nx = enemy.container.x + stepX;
        const ny = enemy.container.y + stepY;

        if (!this.isBlocked(nx, ny, 10)) {
          enemy.container.x = nx;
          enemy.container.y = ny;
        } else if (!this.isBlocked(nx, enemy.container.y, 10)) {
          enemy.container.x = nx;
        } else if (!this.isBlocked(enemy.container.x, ny, 10)) {
          enemy.container.y = ny;
        }
      } else {
        enemy.state = 'idle';
      }

      enemy.shadow.setPosition(enemy.container.x, enemy.container.y + 13);
      this.drawEnemySprite(
        enemy.body,
        enemy.spec.archetype,
        time < enemy.hitFlashUntil,
        Math.sin(enemy.bobPhase) * 2
      );
    }
  }

  private performEnemyAttack(enemy: EnemyEntity): void {
    // Telegraph lunge
    const angle = Phaser.Math.Angle.Between(
      enemy.container.x,
      enemy.container.y,
      this.player.x,
      this.player.y
    );
    this.tweens.add({
      targets: enemy.container,
      x: enemy.container.x + Math.cos(angle) * 10,
      y: enemy.container.y + Math.sin(angle) * 10,
      duration: 90,
      yoyo: true,
    });

    this.showFloatingText(this.player.x, this.player.y - 26, `-${enemy.spec.attackDamage}`, '#fb923c');
    this.activateGlow(0xdc143c);
    this.cameras.main.shake(110, 0.003);
    this.onPlayerDamaged?.(enemy.spec.attackDamage, enemy.spec.name);
  }

  private drawEnemySprite(
    g: Phaser.GameObjects.Graphics,
    archetype: EnemyArchetype,
    isHit: boolean,
    bobY: number
  ): void {
    g.clear();
    const primary = isHit
      ? 0xffffff
      : archetype === 'warden'
        ? 0x1e1b2e
        : archetype === 'shade'
          ? 0x1a0826
          : 0x161622;
    const accent = isHit
      ? 0xfef08a
      : archetype === 'warden'
        ? 0x9333ea
        : archetype === 'shade'
          ? 0xdc143c
          : 0xf43f5e;

    if (archetype === 'warden') {
      // Towering anime-style armored Rift Knight
      g.fillStyle(primary, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-12, -16 + bobY),
        new Phaser.Geom.Point(12, -16 + bobY),
        new Phaser.Geom.Point(9, 12),
        new Phaser.Geom.Point(-9, 12),
      ], true);
      g.lineStyle(1.5, accent, 0.9);
      g.strokeRect(-10, -14 + bobY, 20, 22);
      // Horned anime helm
      g.fillStyle(0x090710, 1);
      g.fillTriangle(-10, -16 + bobY, -14, -27 + bobY, -4, -18 + bobY);
      g.fillTriangle(10, -16 + bobY, 14, -27 + bobY, 4, -18 + bobY);
      // Glowing core & visor
      g.fillStyle(accent, 1);
      g.fillRect(-5, -18 + bobY, 10, 3);
      g.fillCircle(0, -4 + bobY, 4);
      // Halberd blade
      g.lineStyle(2, 0xcbd5e1, 1);
      g.lineBetween(13, -22 + bobY, 13, 12);
    } else if (archetype === 'shade') {
      // Cloaked anime Rift Wraith with floating rune halo
      g.lineStyle(1.5, accent, 0.7);
      g.strokeCircle(0, -10 + bobY, 15);
      g.fillStyle(primary, 1);
      g.fillPoints([
        new Phaser.Geom.Point(0, -24 + bobY),
        new Phaser.Geom.Point(12, 12 + bobY * 0.4),
        new Phaser.Geom.Point(0, 6 + bobY * 0.4),
        new Phaser.Geom.Point(-12, 12 + bobY * 0.4),
      ], true);
      // Glowing crimson anime eyes
      g.fillStyle(accent, 1);
      g.fillRect(-4, -14 + bobY, 3, 2.5);
      g.fillRect(1, -14 + bobY, 3, 2.5);
    } else {
      // Sleek cyber-anime Rift Stalker
      g.fillStyle(primary, 1);
      g.fillPoints([
        new Phaser.Geom.Point(-10, -12 + bobY),
        new Phaser.Geom.Point(10, -12 + bobY),
        new Phaser.Geom.Point(13, 4),
        new Phaser.Geom.Point(0, 12),
        new Phaser.Geom.Point(-13, 4),
      ], true);
      g.lineStyle(1.5, accent, 0.85);
      g.lineBetween(-13, 2, -18, -10 + bobY);
      g.lineBetween(13, 2, 18, -10 + bobY);
      // Visor eyes
      g.fillStyle(accent, 1);
      g.fillRect(-5, -10 + bobY, 10, 3);
    }
  }

  private isBlocked(x: number, y: number, halfSize: number): boolean {
    const rect = new Phaser.Geom.Rectangle(x - halfSize, y - halfSize, halfSize * 2, halfSize * 2);
    for (const col of this.colliders) {
      if (Phaser.Geom.Intersects.RectangleToRectangle(rect, col)) {
        return true;
      }
    }
    return false;
  }

  // ─── Public API (called by GameBridge) ────────────────────────────────────────

  public spawnEncounter(specs: EncounterEnemySpec[]): void {
    this.clearEncounter();

    const altar = INTERACTABLES[0];
    const total = specs.length;

    specs.forEach((spec, index) => {
      // Distribute around Rift Altar while avoiding player & colliders
      let spawnX = altar.x;
      let spawnY = altar.y + 110;

      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = (Math.PI * 2 * index) / Math.max(1, total) + attempt * 0.45;
        const radius = 100 + (attempt % 3) * 24;
        const cx = Phaser.Math.Clamp(altar.x + Math.cos(angle) * radius, 64, WORLD_CONFIG.worldW - 64);
        const cy = Phaser.Math.Clamp(altar.y + Math.sin(angle) * radius, 64, WORLD_CONFIG.worldH - 64);
        const distToPlayer = Phaser.Math.Distance.Between(cx, cy, this.player.x, this.player.y);

        if (distToPlayer >= 85 && !this.isBlocked(cx, cy, 12)) {
          spawnX = cx;
          spawnY = cy;
          break;
        }
      }

      const shadow = this.add.ellipse(spawnX, spawnY + 13, 24, 9, 0x000000, 0.5);
      const container = this.add.container(spawnX, spawnY);
      const body = this.add.graphics();
      this.drawEnemySprite(body, spec.archetype, false, 0);

      const hpBg = this.add.rectangle(0, -32, 36, 5, 0x090a10, 0.9).setStrokeStyle(1, 0x334155, 0.8);
      const hpFill = this.add.rectangle(-17, -32, 34, 4, 0xdc143c, 1).setOrigin(0, 0.5);
      const nameText = this.add.text(0, -42, spec.name, {
        fontFamily: 'serif',
        fontSize: '9px',
        color: '#fda4af',
        stroke: '#000000',
        strokeThickness: 2,
      }).setOrigin(0.5);

      container.add([body, hpBg, hpFill, nameText]);
      container.setDepth(spawnY);

      // Spawn portal flash
      this.spawnParticle(spawnX, spawnY);
      this.spawnParticle(spawnX, spawnY);

      this.enemies.push({
        spec,
        hp: spec.maxHp,
        container,
        body,
        shadow,
        hpFill,
        hpBg,
        nameText,
        state: 'idle',
        lastAttackTime: 0,
        hitFlashUntil: 0,
        knockbackVx: 0,
        knockbackVy: 0,
        bobPhase: index * 1.1,
      });
    });
  }

  public clearEncounter(): void {
    for (const enemy of this.enemies) {
      enemy.shadow.destroy();
      enemy.container.destroy();
    }
    this.enemies = [];
  }

  public getPlayerPosition(): { x: number; y: number } {
    return { x: this.player.x, y: this.player.y };
  }

  public activateGlow(color: number = 0x7b2fff): void {
    this.playerGlow.fillColor = color;
    this.tweens.add({
      targets: this.playerGlow,
      alpha: 0.4,
      duration: 200,
      yoyo: true,
      repeat: 2,
    });
  }
}
