// src/game/scenes/MainScene.ts
// Primary game scene: isometric-style medieval settlement with player movement,
// collision, camera follow, and interactive objects.

import Phaser from 'phaser';
import { WORLD_CONFIG, TILE, PLAYER_CONFIG, INTERACTABLES } from '../config';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Keys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
  E: Phaser.Input.Keyboard.Key;
  Q: Phaser.Input.Keyboard.Key;
  SHIFT: Phaser.Input.Keyboard.Key;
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

  // Interaction callbacks (set by React via GameBridge)
  public onInteract?: (payload: InteractionPayload) => void;
  public onPlayerMove?: (x: number, y: number) => void;
  public onAbility?: () => void;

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

    const colorMap: Record<string, number> = {
      inn: 0x2d2016,
      forge: 0x1a1a1a,
      temple: 0x1a1030,
      tower: 0x0d1a1a,
      house: 0x1a1612,
    };

    const accentMap: Record<string, number> = {
      inn: 0x8b4513,
      forge: 0xff4500,
      temple: 0x7b2fff,
      tower: 0x00ced1,
      house: 0x654321,
    };

    const baseColor = colorMap[type] ?? 0x1a1a1a;
    const accentColor = accentMap[type] ?? 0x888888;

    // Walls
    g.fillStyle(baseColor, 1);
    g.fillRect(-hw, -hh, w, h);

    // Stone texture
    g.fillStyle(0xffffff, 0.03);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const offset = row % 2 === 0 ? 0 : w / 8;
        g.fillRect(-hw + col * (w / 4) + offset, -hh + row * (h / 5) + 2, w / 4 - 4, h / 5 - 4);
      }
    }

    // Roof (simple triangle-ish top)
    g.fillStyle(accentColor, 0.15);
    g.fillRect(-hw, -hh, w, h * 0.3);

    // Accent border
    g.lineStyle(2, accentColor, 0.5);
    g.strokeRect(-hw, -hh, w, h);

    // Windows
    g.fillStyle(accentColor, 0.3);
    g.fillRect(-hw + 15, -hh + 30, 20, 20);
    g.fillRect(hw - 35, -hh + 30, 20, 20);

    // Door
    g.fillStyle(0x000000, 0.6);
    g.fillRect(-10, hh - 30, 20, 30);
    g.lineStyle(1, accentColor, 0.4);
    g.strokeRect(-10, hh - 30, 20, 30);

    // Glow emanating from building
    if (type === 'temple') {
      g.fillStyle(0x7b2fff, 0.05);
      g.fillRect(-hw, -hh, w, h);
    }
    if (type === 'forge') {
      g.fillStyle(0xff4500, 0.05);
      g.fillRect(-hw, -hh, w, h);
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

    // Animate the altar glow
    if (data.type === 'altar') {
      this.tweens.add({
        targets: g,
        alpha: 0.6,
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
    // Base platform
    g.fillStyle(0x1a0a2e, 1);
    g.fillRect(-28, -8, 56, 16);
    g.lineStyle(2, 0x7b2fff, 0.6);
    g.strokeRect(-28, -8, 56, 16);

    // Central stone
    g.fillStyle(0x0d0520, 1);
    g.fillRect(-16, -32, 32, 32);
    g.lineStyle(2, 0xdc143c, 0.5);
    g.strokeRect(-16, -32, 32, 32);

    // Rune carvings
    g.lineStyle(1, 0x7b2fff, 0.7);
    g.strokeRect(-10, -26, 20, 20);

    // Energy core
    g.fillStyle(0xdc143c, 0.8);
    g.fillCircle(0, -20, 6);
    g.fillStyle(0xa855f7, 0.4);
    g.fillCircle(0, -20, 10);

    // Orbiting rings (static art)
    g.lineStyle(1, 0x7b2fff, 0.3);
    g.strokeCircle(0, -20, 18);
    g.lineStyle(1, 0xdc143c, 0.2);
    g.strokeCircle(0, -20, 24);

    // Ground glow
    g.fillStyle(0x7b2fff, 0.06);
    g.fillEllipse(0, 2, 80, 20);
    g.fillStyle(0xdc143c, 0.04);
    g.fillEllipse(0, 2, 60, 14);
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

    // Body shadow
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(1, 2, 18, 8);

    // Cloak / coat based on direction
    const cloakColor = 0x1a0a2e;
    const bodyColor = 0x0d0a1a;
    const accentColor = 0x7b2fff;
    const skinColor = 0xc8956c;

    if (direction === 'down' || direction === 'up') {
      // Legs (simple)
      const legOff = this.isMoving ? Math.sin(this.walkCycle * 0.3) * 3 : 0;
      g.fillStyle(0x1a1030, 1);
      g.fillRect(-5, 10, 8, 10 + legOff);
      g.fillRect(1, 10, 8, 10 - legOff);

      // Coat body
      g.fillStyle(cloakColor, 1);
      g.fillRoundedRect(-8, -8, 16, 20, 3);

      // Inner body
      g.fillStyle(bodyColor, 1);
      g.fillRoundedRect(-5, -6, 10, 14, 2);

      // Accent stripe
      g.fillStyle(accentColor, 0.5);
      g.fillRect(-2, -6, 4, 14);

      // Head
      g.fillStyle(skinColor, 1);
      g.fillCircle(0, -14, 8);

      // Hair
      g.fillStyle(0x1a0a0a, 1);
      if (direction === 'down') {
        g.fillRect(-8, -20, 16, 10);
        g.fillTriangle(-8, -14, -12, -8, -8, -8);
        g.fillTriangle(8, -14, 12, -8, 8, -8);
      } else {
        g.fillRect(-8, -22, 16, 8);
      }

      // Eyes
      if (direction === 'down') {
        g.fillStyle(0x7b2fff, 0.9);
        g.fillRect(-4, -15, 3, 3);
        g.fillRect(1, -15, 3, 3);
      }

      // Weapon (sword) on side
      g.fillStyle(0x888899, 1);
      g.fillRect(10, -12, 2, 20);
      g.fillStyle(0xccccdd, 1);
      g.fillRect(8, -14, 6, 3);

    } else {
      // Side view
      const isLeft = direction === 'left';
      const flip = isLeft ? -1 : 1;

      const legOff = this.isMoving ? Math.sin(this.walkCycle * 0.3) * 4 : 0;
      g.fillStyle(0x1a1030, 1);
      g.fillRect(flip * -4, 10, 6, 10 + legOff);
      g.fillRect(flip * 2, 10, 6, 10 - legOff);

      g.fillStyle(cloakColor, 1);
      g.fillRoundedRect(-7, -8, 14, 20, 3);

      g.fillStyle(skinColor, 1);
      g.fillCircle(flip * 2, -14, 7);

      g.fillStyle(0x1a0a0a, 1);
      g.fillRect(-6, -20, 12, 8);

      // Eye (single side)
      g.fillStyle(0x7b2fff, 0.9);
      g.fillRect(flip * 2, -16, 3, 3);

      // Cloak trail
      g.fillStyle(0x120820, 1);
      g.fillTriangle(-flip * 6, 0, -flip * 6, 20, -flip * 16, 12);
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
      E: Phaser.Input.Keyboard.KeyCodes.E,
      Q: Phaser.Input.Keyboard.KeyCodes.Q,
      SHIFT: Phaser.Input.Keyboard.KeyCodes.SHIFT,
    }) as Keys;

    // E — interact (single press)
    this.input.keyboard.on('keydown-E', () => {
      if (this.nearbyInteractable) {
        this.triggerInteraction(this.nearbyInteractable);
      }
    });

    // Q — ability
    this.input.keyboard.on('keydown-Q', () => {
      this.triggerAbility();
    });

    // Right-click = interact, double right-click = ability
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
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
  }

  // ─── Update Loop ──────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    this.handleMovement(delta);
    this.checkInteractables();
    this.updateWalkAnimation(delta);
    this.ambientTimer += delta;
  }

  private handleMovement(delta: number): void {
    const dt = delta / 1000;
    const speed = this.isSprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;

    let dx = 0;
    let dy = 0;

    this.isSprinting = this.keys.SHIFT?.isDown ?? false;

    if (this.keys.W?.isDown) { dy = -1; this.facing = 'up'; }
    if (this.keys.S?.isDown) { dy = 1; this.facing = 'down'; }
    if (this.keys.A?.isDown) { dx = -1; this.facing = 'left'; }
    if (this.keys.D?.isDown) { dx = 1; this.facing = 'right'; }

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

  // ─── Public API (called by GameBridge) ────────────────────────────────────────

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
