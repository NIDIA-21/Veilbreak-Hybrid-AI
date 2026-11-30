// src/game/three/hunterModel.ts
// Original stylized 3D Dark Knight Hunter ("Shadow Vanguard") inspired by
// dark-fantasy anime armored knights: angular helm with sweeping crimson plume,
// spiked pauldrons, segmented obsidian plate, tattered cape, and ornate longsword.

import * as THREE from 'three';

export interface HunterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  capeGroup: THREE.Group;
  plumeGroup: THREE.Group;
  auraRing: THREE.Mesh;
  slashArc: THREE.Mesh;
  triggerAttackAnim: () => void;
  activateAura: (color: number) => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    isMoving: boolean,
    isSprinting: boolean
  ) => void;
}

export function createHunter3D(): HunterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x161622,
    roughness: 0.38,
    metalness: 0.72,
  });
  const darkUnderMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b12,
    roughness: 0.6,
    metalness: 0.4,
  });
  const silverTrimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.85,
  });
  const plumeMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.55,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x110c1a,
    roughness: 0.85,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x7c3aed,
    emissiveIntensity: 2.2,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x7b2fff,
    emissiveIntensity: 0.4,
    metalness: 0.92,
    roughness: 0.12,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.48 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Aura ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x7b2fff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.4, 28), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  // ── Articulated Armored Legs & Greaves ──────────────────────────────────────
  const buildLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.92, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.46, 8), plateMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), silverTrimMat);
    knee.position.set(0, -0.46, 0.04);
    leg.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.46, 8), plateMat);
    shin.position.y = -0.68;
    shin.castShadow = true;
    leg.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.28), darkUnderMat);
    boot.position.set(0, -0.87, 0.05);
    boot.castShadow = true;
    leg.add(boot);

    return leg;
  };

  const leftLeg = buildLeg(-0.16);
  const rightLeg = buildLeg(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  // ── Segmented Armored Torso & Waist Tassets ─────────────────────────────────
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.34, 8), darkUnderMat);
  waist.position.y = 1.08;
  waist.castShadow = true;
  bodyPivot.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.21, 0.56, 8), plateMat);
  chest.position.y = 1.48;
  chest.scale.set(1.08, 1, 0.78);
  chest.castShadow = true;
  bodyPivot.add(chest);

  // Ribbed chest ridges
  for (let r = 0; r < 3; r++) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.42 - r * 0.05, 0.045, 0.36), silverTrimMat);
    ridge.position.set(0, 1.56 - r * 0.11, 0.02);
    bodyPivot.add(ridge);
  }

  // Gorget / high armored collar
  const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 8), plateMat);
  gorget.position.y = 1.8;
  bodyPivot.add(gorget);

  // ── Tattered Split Cape ─────────────────────────────────────────────────────
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 1.72, -0.18);

  const capeMain = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.45, 4, 6), capeMat);
  capeMain.position.set(0, -0.72, -0.05);
  capeMain.rotation.x = 0.16;
  capeMain.castShadow = true;
  capeGroup.add(capeMain);

  // Tattered side tails
  for (const sx of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 4), capeMat);
    tail.position.set(sx * 0.32, -1.25, -0.12);
    tail.rotation.x = Math.PI + 0.18;
    tail.rotation.z = sx * 0.12;
    capeGroup.add(tail);
  }
  bodyPivot.add(capeGroup);

  // ── Angular Knight Helm & Sweeping Crimson Plume ────────────────────────────
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.04, 0);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.38, 6), plateMat);
  helm.castShadow = true;
  headGroup.add(helm);

  // Angular faceplate visor
  const visor = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4), plateMat);
  visor.rotation.x = Math.PI / 2.2;
  visor.position.set(0, -0.02, 0.08);
  headGroup.add(visor);

  // Glowing visor eyes
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.05), eyeMat);
  eyeL.position.set(-0.06, 0.01, 0.17);
  eyeL.rotation.z = -0.18;
  headGroup.add(eyeL);

  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.05), eyeMat);
  eyeR.position.set(0.06, 0.01, 0.17);
  eyeR.rotation.z = 0.18;
  headGroup.add(eyeR);

  // Tall sweeping plume curving backward from helm crest
  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(0, 0.18, -0.02);

  const plumeSegments: Array<[number, number, number, number, number]> = [
    [0, 0.16, 0.02, -0.25, 0.14],
    [0, 0.34, -0.12, -0.75, 0.13],
    [0, 0.38, -0.32, -1.35, 0.11],
    [0, 0.24, -0.52, -1.95, 0.09],
    [0, 0.02, -0.68, -2.35, 0.065],
  ];
  for (const [px, py, pz, rx, rad] of plumeSegments) {
    const seg = new THREE.Mesh(new THREE.ConeGeometry(rad, 0.34, 6), plumeMat);
    seg.position.set(px, py, pz);
    seg.rotation.x = rx;
    seg.castShadow = true;
    plumeGroup.add(seg);
  }
  headGroup.add(plumeGroup);
  bodyPivot.add(headGroup);

  // ── Spiked Pauldrons & Articulated Arms ─────────────────────────────────────
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 1.66, 0);

    // Pauldron with jagged spikes
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), plateMat);
    pauldron.scale.set(1.15, 0.85, 1.05);
    pauldron.castShadow = true;
    arm.add(pauldron);

    const spikeAngles = [0.25, 0.65, 1.05];
    spikeAngles.forEach((ang, idx) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34 - idx * 0.05, 5), silverTrimMat);
      spike.position.set(side * (0.1 + idx * 0.05), 0.18 - idx * 0.04, -idx * 0.04);
      spike.rotation.z = -side * ang;
      spike.castShadow = true;
      arm.add(spike);
    });

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.38, 7), darkUnderMat);
    upperArm.position.y = -0.22;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.36, 7), plateMat);
    gauntlet.position.y = -0.54;
    gauntlet.castShadow = true;
    arm.add(gauntlet);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyPivot.add(leftArm, rightArm);

  // ── Ornate Longsword attached to Right Gauntlet ─────────────────────────────
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -0.7, 0.1);
  swordGroup.rotation.x = Math.PI / 2.15;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.36, 6), darkUnderMat);
  swordGroup.add(hilt);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.08), silverTrimMat);
  crossguard.position.y = 0.18;
  swordGroup.add(crossguard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.48, 0.11), bladeMat);
  blade.position.y = 0.92;
  blade.castShadow = true;
  swordGroup.add(blade);

  rightArm.add(swordGroup);

  // 3D Sword Slash Arc Effect
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xdc143c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 2.2, 24, 1, -Math.PI * 0.42, Math.PI * 0.84),
    slashMat
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.rotation.z = Math.PI / 2;
  slashArc.position.set(0, 1.25, 0.85);
  bodyPivot.add(slashArc);

  let attackTimer = 0;
  let auraTimer = 0;

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    capeGroup,
    plumeGroup,
    auraRing,
    slashArc,
    triggerAttackAnim: () => {
      attackTimer = 0.28;
    },
    activateAura: (color: number) => {
      auraMat.color.setHex(color);
      auraTimer = 0.7;
    },
    updateAnimation: (dt, elapsed, isMoving, isSprinting) => {
      if (auraTimer > 0) {
        auraTimer = Math.max(0, auraTimer - dt);
        const t = auraTimer / 0.7;
        auraMat.opacity = t * 0.65;
        const s = 1 + (1 - t) * 0.9;
        auraRing.scale.set(s, s, 1);
      } else {
        auraMat.opacity = 0;
      }

      if (attackTimer > 0) {
        attackTimer = Math.max(0, attackTimer - dt);
        const progress = 1 - attackTimer / 0.28;
        rightArm.rotation.x = -2.0 + progress * 2.9;
        rightArm.rotation.z = -0.45 + progress * 0.8;
        slashMat.opacity = Math.sin(progress * Math.PI) * 0.88;
        const s = 0.9 + progress * 0.45;
        slashArc.scale.set(s, s, 1);
      } else {
        slashMat.opacity = 0;
        rightArm.rotation.z = 0;
      }

      if (isMoving) {
        const freq = isSprinting ? 14 : 9.5;
        const amp = isSprinting ? 0.72 : 0.46;
        const swing = Math.sin(elapsed * freq) * amp;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.65;
        if (attackTimer <= 0) {
          rightArm.rotation.x = swing * 0.5;
        }
        bodyPivot.position.y = Math.abs(Math.sin(elapsed * freq)) * 0.08;
        bodyPivot.rotation.x = isSprinting ? 0.14 : 0.06;
        capeGroup.rotation.x = 0.2 + (isSprinting ? 0.35 : 0.15) + Math.sin(elapsed * freq) * 0.08;
        plumeGroup.rotation.x = -0.18 + Math.sin(elapsed * freq) * 0.08;
      } else {
        leftLeg.rotation.x *= 0.82;
        rightLeg.rotation.x *= 0.82;
        leftArm.rotation.x *= 0.82;
        if (attackTimer <= 0) {
          rightArm.rotation.x = Math.sin(elapsed * 2.2) * 0.05;
        }
        bodyPivot.position.y = Math.sin(elapsed * 2.4) * 0.03;
        bodyPivot.rotation.x *= 0.85;
        capeGroup.rotation.x = 0.08 + Math.sin(elapsed * 2.0) * 0.03;
        plumeGroup.rotation.x = Math.sin(elapsed * 2.5) * 0.04;
      }
    },
  };
}
