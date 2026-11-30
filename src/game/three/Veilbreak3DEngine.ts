// src/game/three/Veilbreak3DEngine.ts
// Genuine Three.js 3D third-person engine for VEILBREAK.
// Preserves the GameBridge callback contract while rendering a full 3D Ashveil Settlement,
// animated anime-inspired Hunter, third-person camera, and 3D Rift Encounter combat.

import * as THREE from 'three';
import { PLAYER_CONFIG } from '../config';
import type { EncounterEnemySpec } from '../../types';
import type { InteractionPayload } from '../scenes/MainScene';
import { buildAshveilWorld, type ColliderBox, type WorldInteractable3D } from './worldBuilder';
import { createHunter3D, type HunterRig } from './hunterModel';
import { EnemyManager3D } from './enemyManager3d';

function createInteractPromptSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(6, 8, 16, 0.85)';
  ctx.fillRect(16, 12, 224, 40);
  ctx.strokeStyle = '#9333ea';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 12, 224, 40);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('[ E ] Examine', 128, 39);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(3.4, 0.85, 1);
  sprite.visible = false;
  return sprite;
}

export class Veilbreak3DEngine {
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;

  private hunter: HunterRig;
  private world: ReturnType<typeof buildAshveilWorld>;
  private enemyManager: EnemyManager3D;
  private promptSprite: THREE.Sprite;

  private keysDown = new Set<string>();
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private startTimeMs = 0;
  private lastAttackMs = 0;
  private lastRightClickMs = 0;
  private nearbyInteractable: WorldInteractable3D | null = null;
  private facingYaw = Math.PI; // start facing -Z toward Rift Altar
  private cameraPos = new THREE.Vector3(0, 9.5, 13.5);
  private cameraLookAt = new THREE.Vector3(0, 1.5, 0);
  private disposed = false;

  // Callbacks wired by GameBridge
  public onInteract?: (payload: InteractionPayload) => void;
  public onPlayerMove?: (x: number, y: number) => void;
  public onAbility?: () => void;
  public onPlayerDamaged?: (damage: number, attackerName: string) => void;
  public onEnemyDefeated?: (
    enemyId: string,
    enemyName: string,
    xpReward: number,
    remaining: number
  ) => void;
  public onEncounterCompleted?: () => void;

  constructor(container: HTMLDivElement) {
    this.container = container;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060812);
    this.scene.fog = new THREE.FogExp2(0x060812, 0.0165);

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 180);
    this.camera.position.copy(this.cameraPos);

    // Cinematic lighting
    const hemi = new THREE.HemisphereLight(0x7c3aed, 0x0f172a, 0.75);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xc4b5fd, 1.45);
    moonDir.position.set(22, 34, 18);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 1;
    moonDir.shadow.camera.far = 110;
    const d = 48;
    moonDir.shadow.camera.left = -d;
    moonDir.shadow.camera.right = d;
    moonDir.shadow.camera.top = d;
    moonDir.shadow.camera.bottom = -d;
    this.scene.add(moonDir);

    const rimLight = new THREE.DirectionalLight(0xdc143c, 0.45);
    rimLight.position.set(-24, 16, -24);
    this.scene.add(rimLight);

    // Build 3D World
    this.world = buildAshveilWorld();
    this.scene.add(this.world.group);

    // Build 3D Hunter
    this.hunter = createHunter3D();
    this.hunter.root.position.set(0, 0, 0);
    this.hunter.root.rotation.y = this.facingYaw;
    this.scene.add(this.hunter.root);

    // Prompt sprite above altar
    this.promptSprite = createInteractPromptSprite();
    this.scene.add(this.promptSprite);

    // Enemy Manager
    this.enemyManager = new EnemyManager3D(this.scene, this.world.colliders);
    this.enemyManager.onPlayerDamaged = (dmg, name) => this.onPlayerDamaged?.(dmg, name);
    this.enemyManager.onEnemyDefeated = (id, name, xp, rem) =>
      this.onEnemyDefeated?.(id, name, xp, rem);
    this.enemyManager.onEncounterCompleted = () => this.onEncounterCompleted?.();

    // Listeners
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startTimeMs = performance.now();
    this.lastTimeMs = this.startTimeMs;
    this.loop(this.startTimeMs);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysDown.add(code);

    if (code === 'KeyE') {
      if (this.nearbyInteractable) {
        this.triggerInteract(this.nearbyInteractable);
      }
    } else if (code === 'KeyQ') {
      this.triggerAbility();
    } else if (code === 'Space') {
      e.preventDefault();
      this.triggerAttack();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button === 0) {
      this.triggerAttack();
    } else if (e.button === 2) {
      const now = performance.now();
      if (now - this.lastRightClickMs < 350) {
        this.lastRightClickMs = 0;
        this.triggerAbility();
      } else {
        this.lastRightClickMs = now;
        if (this.nearbyInteractable) {
          this.triggerInteract(this.nearbyInteractable);
        }
      }
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private triggerInteract(item: WorldInteractable3D): void {
    this.hunter.activateAura(0x9333ea);
    this.onInteract?.({
      id: item.id,
      name: item.name,
      description: item.description,
      lore: item.lore,
      type: item.type,
    });
  }

  private triggerAbility(): void {
    this.hunter.activateAura(0x7b2fff);
    this.onAbility?.();
  }

  private triggerAttack(): void {
    const now = performance.now();
    if (now - this.lastAttackMs < PLAYER_CONFIG.attackCooldownMs) return;
    this.lastAttackMs = now;
    this.hunter.triggerAttackAnim();

    const forward = new THREE.Vector3(
      Math.sin(this.facingYaw),
      0,
      Math.cos(this.facingYaw)
    ).normalize();

    this.enemyManager.applyPlayerAttack(
      this.hunter.root.position,
      forward,
      4.2,
      PLAYER_CONFIG.attackDamage,
      now
    );
  }

  private isBlocked(x: number, z: number, colliders: ColliderBox[]): boolean {
    const r = 0.55;
    if (x < -46 || x > 46 || z < -44 || z > 44) return true;
    for (const c of colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const elapsed = (nowMs - this.startTimeMs) / 1000;

    // Movement input (WASD + Arrow Keys)
    let moveX = 0;
    let moveZ = 0;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveZ -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveZ += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveX += 1;

    const isMoving = moveX !== 0 || moveZ !== 0;
    const isSprinting =
      this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');

    if (isMoving) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      const speed3d = (isSprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed) * 0.065;
      const nx = this.hunter.root.position.x + moveX * speed3d * dt;
      const nz = this.hunter.root.position.z + moveZ * speed3d * dt;

      if (!this.isBlocked(nx, nz, this.world.colliders)) {
        this.hunter.root.position.x = nx;
        this.hunter.root.position.z = nz;
      } else {
        if (!this.isBlocked(nx, this.hunter.root.position.z, this.world.colliders)) {
          this.hunter.root.position.x = nx;
        }
        if (!this.isBlocked(this.hunter.root.position.x, nz, this.world.colliders)) {
          this.hunter.root.position.z = nz;
        }
      }

      // Smoothly rotate Hunter toward movement direction
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 12);
      this.hunter.root.rotation.y = this.facingYaw;

      // Sync minimap coordinates (1 unit = 10px, center = 512, 480)
      this.onPlayerMove?.(
        Math.round(this.hunter.root.position.x * 10 + 512),
        Math.round(this.hunter.root.position.z * 10 + 480)
      );
    }

    // Check interactables
    let nearest: WorldInteractable3D | null = null;
    let bestDist = Infinity;
    for (const item of this.world.interactables) {
      const dist = this.hunter.root.position.distanceTo(item.position);
      if (dist <= item.radius && dist < bestDist) {
        bestDist = dist;
        nearest = item;
      }
    }
    this.nearbyInteractable = nearest;
    if (nearest) {
      this.promptSprite.visible = true;
      this.promptSprite.position.set(
        nearest.position.x,
        5.5 + Math.sin(elapsed * 3) * 0.15,
        nearest.position.z
      );
    } else {
      this.promptSprite.visible = false;
    }

    // Update animations & AI
    this.world.update(elapsed);
    this.hunter.updateAnimation(dt, elapsed, isMoving, isSprinting);
    this.enemyManager.update(dt, nowMs, this.hunter.root.position, this.camera.position);

    // Smooth third-person perspective camera with bounds clamping
    const desiredCamPos = new THREE.Vector3(
      THREE.MathUtils.clamp(this.hunter.root.position.x, -44, 44),
      9.2,
      THREE.MathUtils.clamp(this.hunter.root.position.z + 12.8, -36, 54)
    );
    this.cameraPos.lerp(desiredCamPos, Math.min(1, dt * 6.5));
    this.camera.position.copy(this.cameraPos);

    const desiredLook = new THREE.Vector3(
      this.hunter.root.position.x,
      1.6,
      this.hunter.root.position.z - 1.5
    );
    this.cameraLookAt.lerp(desiredLook, Math.min(1, dt * 8));
    this.camera.lookAt(this.cameraLookAt);

    this.renderer.render(this.scene, this.camera);
  };

  // ─── Public API (called by GameBridge) ────────────────────────────────────────

  public spawnEncounter(specs: EncounterEnemySpec[]): void {
    const altarPos =
      this.world.interactables[0]?.position ?? new THREE.Vector3(-1.2, 0, -12);
    this.enemyManager.spawnEncounter(specs, altarPos, this.hunter.root.position);
  }

  public clearEncounter(): void {
    this.enemyManager.clear();
  }

  public activateGlow(color: number = 0x7b2fff): void {
    this.hunter.activateAura(color);
  }

  public getPlayerPosition(): { x: number; y: number } {
    return {
      x: Math.round(this.hunter.root.position.x * 10 + 512),
      y: Math.round(this.hunter.root.position.z * 10 + 480),
    };
  }

  public destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);

    this.enemyManager.clear();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && 'map' in m && m.map instanceof THREE.Texture) {
            m.map.dispose();
          }
          m?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
