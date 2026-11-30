// src/game/three/enemyManager3d.ts
// 3D Rift Encounter Enemy Manager: procedural anime-inspired 3D enemy models,
// billboard health bars, idle/chase/attack AI, hit sparks, and defeat animations.

import * as THREE from 'three';
import type { EncounterEnemySpec, EnemyArchetype } from '../../types';
import type { ColliderBox } from './worldBuilder';

interface Enemy3D {
  spec: EncounterEnemySpec;
  hp: number;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hpBillboard: THREE.Group;
  lastAttackMs: number;
  hitFlashUntilMs: number;
  knockback: THREE.Vector3;
  dying: boolean;
  deathProgress: number;
  phase: number;
}

function createNameLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 48);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  ctx.strokeText(text, 128, 30);
  ctx.fillStyle = '#fda4af';
  ctx.fillText(text, 128, 30);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.55, 1);
  return sprite;
}

function buildEnemyBody(archetype: EnemyArchetype): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: archetype === 'warden' ? 0x1b162e : archetype === 'shade' ? 0x140822 : 0x151520,
    roughness: 0.55,
    metalness: 0.4,
  });
  const glowColor =
    archetype === 'warden' ? 0x9333ea : archetype === 'shade' ? 0xdc143c : 0xf43f5e;
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.7,
    roughness: 0.2,
  });

  if (archetype === 'warden') {
    // Towering horned Rift Knight
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.65), bodyMat);
    torso.position.y = 1.35;
    torso.castShadow = true;
    g.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    core.position.set(0, 1.45, 0.34);
    g.add(core);

    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), bodyMat);
    helm.position.y = 2.3;
    helm.castShadow = true;
    g.add(helm);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.08), glowMat);
    visor.position.set(0, 2.32, 0.28);
    g.add(visor);

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 5), bodyMat);
      horn.position.set(sx * 0.28, 2.72, 0);
      horn.rotation.z = -sx * 0.35;
      g.add(horn);
    }

    // Halberd
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), bodyMat);
    pole.position.set(0.68, 1.4, 0.2);
    g.add(pole);
    const axe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.35), glowMat);
    axe.position.set(0.68, 2.5, 0.32);
    g.add(axe);
  } else if (archetype === 'shade') {
    // Floating cloaked Rift Wraith
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.0, 7), bodyMat);
    cloak.position.y = 1.3;
    cloak.castShadow = true;
    g.add(cloak);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bodyMat);
    hood.position.y = 2.2;
    g.add(hood);

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.05), glowMat);
    eyeL.position.set(-0.1, 2.22, 0.28);
    g.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.05), glowMat);
    eyeR.position.set(0.1, 2.22, 0.28);
    g.add(eyeR);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.045, 6, 20), glowMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.6;
    g.add(halo);
  } else {
    // Cyber-anime Rift Stalker
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 1.15), bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.52), bodyMat);
    head.position.set(0, 1.32, 0.45);
    head.castShadow = true;
    g.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), glowMat);
    visor.position.set(0, 1.34, 0.7);
    g.add(visor);

    for (const sx of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.22), glowMat);
      blade.position.set(sx * 0.48, 1.15, 0.1);
      blade.rotation.x = 0.35;
      g.add(blade);
    }
  }

  return g;
}

export class EnemyManager3D {
  private scene: THREE.Scene;
  private colliders: ColliderBox[];
  private enemies: Enemy3D[] = [];
  private sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];

  public onPlayerDamaged?: (damage: number, attackerName: string) => void;
  public onEnemyDefeated?: (
    enemyId: string,
    enemyName: string,
    xpReward: number,
    remaining: number
  ) => void;
  public onEncounterCompleted?: () => void;

  constructor(scene: THREE.Scene, colliders: ColliderBox[]) {
    this.scene = scene;
    this.colliders = colliders;
  }

  public spawnEncounter(
    specs: EncounterEnemySpec[],
    altarPos: THREE.Vector3,
    playerPos: THREE.Vector3
  ): void {
    this.clear();
    const total = specs.length;

    specs.forEach((spec, idx) => {
      let sx = altarPos.x;
      let sz = altarPos.z + 8;

      for (let attempt = 0; attempt < 14; attempt++) {
        const angle = (Math.PI * 2 * idx) / Math.max(1, total) + attempt * 0.42;
        const radius = 7.5 + (attempt % 3) * 2.2;
        const cx = THREE.MathUtils.clamp(altarPos.x + Math.cos(angle) * radius, -44, 44);
        const cz = THREE.MathUtils.clamp(altarPos.z + Math.sin(angle) * radius, -42, 42);
        const distToPlayer = Math.hypot(cx - playerPos.x, cz - playerPos.z);

        if (distToPlayer >= 7.0 && !this.isBlocked(cx, cz, 0.7)) {
          sx = cx;
          sz = cz;
          break;
        }
      }

      const group = new THREE.Group();
      group.position.set(sx, 0, sz);

      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.65, 18),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      group.add(shadow);

      const bodyGroup = buildEnemyBody(spec.archetype);
      group.add(bodyGroup);

      // Billboard HP bar & name
      const hpBillboard = new THREE.Group();
      hpBillboard.position.y = 3.15;

      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.16),
        new THREE.MeshBasicMaterial({ color: 0x090a10, side: THREE.DoubleSide })
      );
      hpBillboard.add(hpBg);

      const hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.42, 0.11),
        new THREE.MeshBasicMaterial({ color: 0xdc143c, side: THREE.DoubleSide })
      );
      hpFill.position.z = 0.01;
      hpBillboard.add(hpFill);

      const nameSprite = createNameLabelSprite(spec.name);
      nameSprite.position.y = 0.34;
      hpBillboard.add(nameSprite);

      group.add(hpBillboard);
      this.scene.add(group);
      this.spawnHitSparks(group.position, 0x7b2fff, 6);

      this.enemies.push({
        spec,
        hp: spec.maxHp,
        group,
        bodyGroup,
        hpFill,
        hpBillboard,
        lastAttackMs: 0,
        hitFlashUntilMs: 0,
        knockback: new THREE.Vector3(),
        dying: false,
        deathProgress: 0,
        phase: idx * 1.3,
      });
    });
  }

  public applyPlayerAttack(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    range: number,
    damage: number,
    nowMs: number
  ): void {
    const hitCenter = origin.clone().addScaledVector(forward, 1.8);
    for (const enemy of this.enemies) {
      if (enemy.dying) continue;
      const dist = Math.hypot(
        enemy.group.position.x - hitCenter.x,
        enemy.group.position.z - hitCenter.z
      );
      if (dist <= range) {
        enemy.hp = Math.max(0, enemy.hp - damage);
        enemy.hitFlashUntilMs = nowMs + 160;
        enemy.knockback.copy(forward).multiplyScalar(9.5);

        const pct = Math.max(0.01, enemy.hp / enemy.spec.maxHp);
        enemy.hpFill.scale.x = pct;
        enemy.hpFill.position.x = -(1 - pct) * 0.71;

        this.spawnHitSparks(
          new THREE.Vector3(enemy.group.position.x, 1.3, enemy.group.position.z),
          0xdc143c,
          7
        );

        if (enemy.hp <= 0) {
          enemy.dying = true;
          this.spawnHitSparks(
            new THREE.Vector3(enemy.group.position.x, 1.1, enemy.group.position.z),
            0x9333ea,
            12
          );
          const remaining = this.enemies.filter((e) => !e.dying).length;
          this.onEnemyDefeated?.(
            enemy.spec.id,
            enemy.spec.name,
            enemy.spec.xpReward,
            remaining
          );
          if (remaining === 0) {
            this.onEncounterCompleted?.();
          }
        }
      }
    }
  }

  public update(
    dt: number,
    nowMs: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3
  ): void {
    const detectRadius = 26;
    const attackRadius = 3.2;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.hpBillboard.lookAt(cameraPos);

      if (enemy.dying) {
        enemy.deathProgress += dt * 3.2;
        const s = Math.max(0.01, 1 - enemy.deathProgress);
        enemy.bodyGroup.scale.set(1 + enemy.deathProgress * 0.5, s, 1 + enemy.deathProgress * 0.5);
        enemy.group.position.y -= dt * 0.8;
        if (enemy.deathProgress >= 1) {
          this.scene.remove(enemy.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      enemy.phase += dt * 3.5;
      enemy.bodyGroup.position.y = Math.sin(enemy.phase) * 0.08;

      // Knockback
      if (enemy.knockback.lengthSq() > 0.05) {
        const nx = enemy.group.position.x + enemy.knockback.x * dt;
        const nz = enemy.group.position.z + enemy.knockback.z * dt;
        if (!this.isBlocked(nx, nz, 0.7)) {
          enemy.group.position.x = nx;
          enemy.group.position.z = nz;
        }
        enemy.knockback.multiplyScalar(0.84);
      }

      const dx = playerPos.x - enemy.group.position.x;
      const dz = playerPos.z - enemy.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.01 && dist <= detectRadius) {
        const targetAngle = Math.atan2(dx, dz);
        enemy.bodyGroup.rotation.y = targetAngle;
      }

      if (dist <= attackRadius) {
        if (nowMs - enemy.lastAttackMs >= enemy.spec.attackCooldownMs) {
          enemy.lastAttackMs = nowMs;
          enemy.bodyGroup.position.z = 0.35;
          this.spawnHitSparks(
            new THREE.Vector3(playerPos.x, 1.2, playerPos.z),
            0xf97316,
            5
          );
          this.onPlayerDamaged?.(enemy.spec.attackDamage, enemy.spec.name);
        } else {
          enemy.bodyGroup.position.z *= 0.85;
        }
      } else if (dist <= detectRadius) {
        enemy.bodyGroup.position.z *= 0.85;
        const speed3d = enemy.spec.speed * 0.085;
        const stepX = (dx / dist) * speed3d * dt;
        const stepZ = (dz / dist) * speed3d * dt;
        const nx = enemy.group.position.x + stepX;
        const nz = enemy.group.position.z + stepZ;
        if (!this.isBlocked(nx, nz, 0.7)) {
          enemy.group.position.x = nx;
          enemy.group.position.z = nz;
        }
      }

      // Hit flash tint via scale pulse
      if (nowMs < enemy.hitFlashUntilMs) {
        enemy.bodyGroup.scale.set(1.12, 0.92, 1.12);
      } else {
        enemy.bodyGroup.scale.set(1, 1, 1);
      }
    }

    // Update hit sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.vel.y -= 9.8 * dt;
      const sc = Math.max(0.01, sp.life * 2);
      sp.mesh.scale.setScalar(sc);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  private spawnHitSparks(pos: THREE.Vector3, color: number, count: number): void {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          2 + Math.random() * 4,
          (Math.random() - 0.5) * 6
        ),
        life: 0.45,
      });
    }
  }

  private isBlocked(x: number, z: number, radius: number): boolean {
    if (x < -46 || x > 46 || z < -44 || z > 44) return true;
    for (const c of this.colliders) {
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  public clear(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.group);
    }
    this.enemies = [];
    for (const s of this.sparks) {
      this.scene.remove(s.mesh);
    }
    this.sparks = [];
  }
}
