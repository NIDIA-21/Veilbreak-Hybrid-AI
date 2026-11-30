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

  // ── Shared material factory ────────────────────────────────────────────────
  const mk = (hex: number, rough = 0.55, metal = 0.35) =>
    new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
  const mkE = (hex: number, emHex: number, intensity = 1.8) =>
    new THREE.MeshStandardMaterial({
      color: hex, emissive: emHex, emissiveIntensity: intensity, roughness: 0.2, metalness: 0.3,
    });

  if (archetype === 'warden') {
    // ── "VEIL WARDEN" — Massive pale-skinned void knight in torn military coat ──
    // Inspired by: tall imposing humanoid in a long dark coat with exposed bone/sinew
    const coatMat  = mk(0x0e0e18, 0.6, 0.15);
    const boneMat  = mk(0xd4c8a8, 0.65, 0.05);
    const voidGlow = mkE(0x1a0033, 0x9933ff, 2.2);

    // Legs — long in torn coat-tails
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.65, 7), coatMat);
      thigh.position.set(sx * 0.19, 0.46, 0); thigh.castShadow = true; g.add(thigh);
      const shin  = new THREE.Mesh(new THREE.CylinderGeometry(0.1,  0.08, 0.6,  7), coatMat);
      shin.position.set(sx * 0.19, -0.1, 0); shin.castShadow = true; g.add(shin);
      const boot  = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.34), mk(0x0a0a0a));
      boot.position.set(sx * 0.19, -0.44, 0.06); boot.castShadow = true; g.add(boot);
    }

    // Waist & chest — broad military coat
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.4, 8), coatMat);
    waist.position.y = 0.9; waist.castShadow = true; g.add(waist);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.72, 8), coatMat);
    chest.position.y = 1.42; chest.scale.set(1.1, 1, 0.8); chest.castShadow = true; g.add(chest);

    // Exposed ribcage — bone-white ribs protruding through torn coat
    for (let r = 0; r < 4; r++) {
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.42, 5), boneMat);
        rib.position.set(sx * 0.1, 1.55 - r * 0.12, 0.2);
        rib.rotation.z = sx * (0.9 + r * 0.08);
        rib.rotation.x = -0.3;
        g.add(rib);
      }
    }

    // Void core (pulsing glowing heart)
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), voidGlow);
    core.position.set(0, 1.42, 0.22); g.add(core);

    // Arms — massive with bone-spur gauntlets
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), coatMat);
      shoulder.position.set(sx * 0.6, 1.72, 0); shoulder.castShadow = true; g.add(shoulder);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.52, 7), coatMat);
      upper.position.set(sx * 0.6, 1.3, 0); upper.castShadow = true; g.add(upper);
      const fore  = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.46, 7), boneMat);
      fore.position.set(sx * 0.6, 0.9, 0); fore.castShadow = true; g.add(fore);
      // Bone-spur knuckles
      for (let s = 0; s < 3; s++) {
        const spur = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, 4), boneMat);
        spur.position.set(sx * 0.6 + (s - 1) * 0.04 * sx, 0.65, 0.06 + s * 0.04);
        spur.rotation.x = -0.6;
        g.add(spur);
      }
    }

    // Head — skull-like, stretched upward, pale bone with gaping jaw
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.48), boneMat);
    skull.position.y = 2.1; skull.castShadow = true; g.add(skull);
    // Hollow eye sockets
    for (const ex of [-0.14, 0.14]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), mk(0x050508));
      socket.position.set(ex, 2.14, 0.22); socket.scale.z = 0.6; g.add(socket);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), voidGlow);
      pupil.position.set(ex, 2.14, 0.24); g.add(pupil);
    }
    // Stretched jaw
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.38), boneMat);
    jaw.position.set(0, 1.86, 0.04); jaw.rotation.x = -0.3; g.add(jaw);
    // Crown horns — curved back
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.72, 5), boneMat);
      horn.position.set(sx * 0.22, 2.56, -0.08);
      horn.rotation.z = -sx * 0.5;
      horn.rotation.x = -0.25;
      g.add(horn);
    }
    const centreHorn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5, 5), boneMat);
    centreHorn.position.set(0, 2.6, 0); g.add(centreHorn);

    // Void scythe — massive dark blade
    const poleG = new THREE.Group();
    poleG.position.set(0.75, 0.6, 0.2); poleG.rotation.z = -0.15;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 2.9, 6), coatMat);
    poleG.add(pole);
    const scythe = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.1, 4), voidGlow);
    scythe.position.y = 1.8; scythe.rotation.z = -Math.PI * 0.42; poleG.add(scythe);
    g.add(poleG);

  } else if (archetype === 'shade') {
    // ── "RIFT SHADE" — Contorted white-haired wraith with exposed sinew/spine ──
    // Inspired by: pale emaciated figure with wild white hair, long limbs, crimson eyes
    const fleshMat  = mk(0xd0bfa8, 0.72, 0.0);
    const sinewMat  = mk(0xb38a6e, 0.8,  0.0);
    const hairMat   = mk(0xf0f0ff, 0.6,  0.0);
    const crimsonG  = mkE(0x2a0000, 0xdc143c, 2.4);

    // Bare emaciated legs — unnaturally long
    for (const sx of [-1, 1]) {
      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.76, 6), fleshMat);
      femur.position.set(sx * 0.16, 0.56, 0); g.add(femur);
      const tib   = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.72, 6), fleshMat);
      tib.position.set(sx * 0.16, -0.14, 0); g.add(tib);
      const foot  = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.26), fleshMat);
      foot.position.set(sx * 0.16, -0.52, 0.06); g.add(foot);
      // Claw toes
      for (let t = 0; t < 3; t++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.1, 4), mk(0x1a0000));
        claw.position.set(sx * 0.16 + (t-1)*0.04, -0.58, 0.18);
        claw.rotation.x = -0.5;
        g.add(claw);
      }
    }

    // Spine — exposed vertebrae
    for (let v = 0; v < 7; v++) {
      const vert = new THREE.Mesh(new THREE.BoxGeometry(0.1 - v*0.008, 0.07, 0.1 - v*0.006), sinewMat);
      vert.position.set(0, 0.95 + v * 0.14, -0.12);
      g.add(vert);
    }

    // Torso — gaunt, caved chest
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.38), fleshMat);
    torso.position.y = 1.35; torso.castShadow = true; g.add(torso);
    // Prominent sternum ridge
    const stern = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.06), sinewMat);
    stern.position.set(0, 1.36, 0.19); g.add(stern);

    // Arms — spindly, long, claw-tipped
    for (const sx of [-1, 1]) {
      const up = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.56, 6), fleshMat);
      up.position.set(sx * 0.38, 1.44, 0); g.add(up);
      const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.52, 6), fleshMat);
      lo.position.set(sx * 0.38, 1.0, 0); g.add(lo);
      // Clawed fingers — 4 long finger blades
      for (let f = 0; f < 4; f++) {
        const fing = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.3, 4), mk(0x1a0000, 0.5));
        fing.position.set(sx * 0.38 + (f-1.5)*0.04*sx, 0.72, 0.06);
        fing.rotation.x = -0.6;
        fing.rotation.z = sx * (f - 1.5) * 0.08;
        g.add(fing);
      }
    }

    // Head — elongated, hollow, wild white hair
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.34), fleshMat);
    head.position.y = 2.0; head.castShadow = true; g.add(head);
    // Jaw — hanging open
    const jaw  = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), fleshMat);
    jaw.position.set(0, 1.78, 0.04); jaw.rotation.x = -0.6; g.add(jaw);
    // Crimson hollow eye sockets
    for (const ex of [-0.1, 0.1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 6), mk(0x0a0000));
      socket.position.set(ex, 2.04, 0.17); socket.scale.z = 0.5; g.add(socket);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), crimsonG);
      glow.position.set(ex, 2.04, 0.19); g.add(glow);
    }
    // Mouth-slit with crimson interior
    const mouthG = mkE(0x1a0000, 0xdc143c, 1.4);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.04), mouthG);
    mouth.position.set(0, 1.86, 0.17); g.add(mouth);

    // Wild explosion of white hair
    for (let h = 0; h < 18; h++) {
      const ang = (h / 18) * Math.PI * 2;
      const len = 0.28 + Math.random() * 0.44;
      const lock = new THREE.Mesh(new THREE.ConeGeometry(0.028 - h*0.001, len, 4), hairMat);
      lock.position.set(
        Math.cos(ang) * 0.2,
        2.3 + Math.sin(h * 0.7) * 0.1,
        Math.sin(ang) * 0.18
      );
      lock.rotation.z = ang + Math.PI;
      lock.rotation.x = Math.sin(h) * 0.4;
      g.add(lock);
    }

    // Floating crimson energy rings
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 + r*0.25, 0.028, 5, 18), crimsonG);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.5 + r * 0.3;
      ring.rotation.y = r * Math.PI * 0.5;
      g.add(ring);
    }

  } else {
    // ── "VEIL STALKER" — Cyborg humanoid with white/silver armour & red circuits ──
    // Inspired by: sleek white-armoured cyborg enemies with exposed mechanical joints
    const plateMat = mk(0xe8e8f0, 0.3, 0.75);  // white chrome plate
    const mechMat  = mk(0x1a1a2a, 0.5, 0.65);  // dark joint/underlayer
    const circuitG = mkE(0x0d001a, 0xf43f5e, 2.0); // crimson circuit glow

    // Legs — articulated mechanical
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.52, 7), plateMat);
      thigh.position.set(sx * 0.17, 0.44, 0); thigh.castShadow = true; g.add(thigh);
      // Knee joint — dark ball
      const knee  = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 6), mechMat);
      knee.position.set(sx * 0.17, 0.14, 0.06); g.add(knee);
      const shin  = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.48, 7), plateMat);
      shin.position.set(sx * 0.17, -0.11, 0); shin.castShadow = true; g.add(shin);
      const foot  = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.3), plateMat);
      foot.position.set(sx * 0.17, -0.4, 0.06); foot.castShadow = true; g.add(foot);
      // Circuit line down shin
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.4, 0.025), circuitG);
      line.position.set(sx * 0.17, -0.11, 0.09); g.add(line);
    }

    // Torso — angular white plate
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 8), plateMat);
    waist.position.y = 0.86; waist.castShadow = true; g.add(waist);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.52), plateMat);
    chest.position.y = 1.38; chest.castShadow = true; g.add(chest);
    // Chest circuit lines
    const hLine = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.016, 0.03), circuitG);
    hLine.position.set(0, 1.42, 0.27); g.add(hLine);
    for (const vx of [-0.22, 0.22]) {
      const vLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.5, 0.03), circuitG);
      vLine.position.set(vx, 1.38, 0.27); g.add(vLine);
    }
    // Central power core
    const pCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), circuitG);
    pCore.position.set(0, 1.38, 0.3); g.add(pCore);

    // Shoulder armour — angular pauldrons
    for (const sx of [-1, 1]) {
      const paul = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.32), plateMat);
      paul.position.set(sx * 0.56, 1.66, 0); paul.castShadow = true; g.add(paul);
      // Upper arm
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.44, 7), mechMat);
      upper.position.set(sx * 0.56, 1.3, 0); upper.castShadow = true; g.add(upper);
      // White forearm plate
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.4, 7), plateMat);
      fore.position.set(sx * 0.56, 0.95, 0); fore.castShadow = true; g.add(fore);
      // Wrist blade weapon
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.14), circuitG);
      blade.position.set(sx * 0.56, 0.6, 0.1); blade.rotation.x = 0.3; g.add(blade);
    }

    // Head — angular helmet, narrow visor
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), plateMat);
    helm.position.y = 1.98; helm.castShadow = true; g.add(helm);
    // Face ridge
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), plateMat);
    ridge.position.set(0, 1.98, 0.22); g.add(ridge);
    // Narrow horizontal visor slit
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.06), circuitG);
    visor.position.set(0, 2.0, 0.24); g.add(visor);
    // Side sensor dots
    for (const sx of [-1, 1]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), circuitG);
      dot.position.set(sx * 0.22, 1.9, 0.22); g.add(dot);
    }
    // Helmet crest
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.38), plateMat);
    crest.position.set(0, 2.24, -0.04); g.add(crest);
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
