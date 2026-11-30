// src/game/three/hunterModel.ts
// VEILBREAK Hunter — "Kael Voss" — stylised dark-suit katana assassin.
// Inspired by the aesthetic of Killer is Dead: slim black suit with thin lapels,
// white dress-shirt visible at chest, slim black tie, slicked-back dark hair
// with a dramatic widow's peak, sharp angular face with glowing crimson eyes,
// right arm normal (sword hand), left arm a sleek supernatural violet-chrome
// "Veil Arm" (mechanical silhouette hinting at dark power), and a katana
// worn at the left hip drawn ready.  No copyrighted assets — 100% procedural geometry.

import * as THREE from 'three';

export interface HunterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  capeGroup: THREE.Group;
  plumeGroup: THREE.Group;      // repurposed: jacket collar/lapels group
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

  // ── Materials ────────────────────────────────────────────────────────────────
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x0d0d14,   // near-black obsidian suit
    roughness: 0.52,
    metalness: 0.18,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xdde6f0,   // pale white shirt
    roughness: 0.65,
    metalness: 0.0,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,   // black tie
    roughness: 0.7,
    metalness: 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd4a98a,   // slightly pale skin
    roughness: 0.68,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x0f0f18,   // blue-black hair
    roughness: 0.6,
    metalness: 0.15,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xcc0000,
    emissiveIntensity: 2.8,
  });
  const veilArmMat = new THREE.MeshStandardMaterial({
    color: 0x2a1055,
    emissive: 0x7b2fff,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.18,
  });
  const veilGlowMat = new THREE.MeshStandardMaterial({
    color: 0xb16fff,
    emissive: 0xb16fff,
    emissiveIntensity: 1.6,
    transparent: true,
    opacity: 0.72,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xd0e8ff,
    emissive: 0x9d4fff,
    emissiveIntensity: 0.55,
    metalness: 0.96,
    roughness: 0.08,
  });
  const tsugaMat = new THREE.MeshStandardMaterial({
    color: 0x1a0a2e,
    metalness: 0.6,
    roughness: 0.4,
  });
  const shoesMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0a,
    metalness: 0.3,
    roughness: 0.45,
  });

  // ── Ground shadow ────────────────────────────────────────────────────────────
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // ── Aura ring (ability visual) ────────────────────────────────────────────────
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x7b2fff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.3, 28), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  // ── Legs (slim suit trousers + dress shoes) ───────────────────────────────────
  const buildLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.5, 8), suitMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.48, 8), suitMat);
    shin.position.y = -0.72;
    shin.castShadow = true;
    leg.add(shin);

    // Oxford shoe
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.3), shoesMat);
    shoe.position.set(0, -0.95, 0.06);
    shoe.castShadow = true;
    leg.add(shoe);

    // Shoe tip (rounded)
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 5), shoesMat);
    toeCap.scale.set(1.0, 0.65, 1.3);
    toeCap.position.set(0, -0.95, 0.19);
    leg.add(toeCap);

    return leg;
  };

  const leftLeg = buildLeg(-0.14);
  const rightLeg = buildLeg(0.14);
  bodyPivot.add(leftLeg, rightLeg);

  // ── Torso (slim suit jacket) ─────────────────────────────────────────────────
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 8), suitMat);
  waist.position.y = 1.06;
  waist.castShadow = true;
  bodyPivot.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.52, 8), suitMat);
  chest.position.y = 1.44;
  chest.scale.set(1.05, 1, 0.74);
  chest.castShadow = true;
  bodyPivot.add(chest);

  // White shirt visible at collar/chest opening
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.22), shirtMat);
  shirt.position.set(0, 1.56, 0.17);
  bodyPivot.add(shirt);

  // Slim black tie
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.06), tieMat);
  tie.position.set(0, 1.44, 0.2);
  bodyPivot.add(tie);
  const tieTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.08, 4), tieMat);
  tieTip.position.set(0, 1.3, 0.2);
  tieTip.rotation.z = Math.PI;
  bodyPivot.add(tieTip);

  // Jacket lapels — thin V-shaped flaps
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.05), suitMat);
    lapel.position.set(side * 0.07, 1.6, 0.17);
    lapel.rotation.z = side * 0.35;
    lapel.rotation.y = side * -0.2;
    bodyPivot.add(lapel);
  }

  // ── Neck ─────────────────────────────────────────────────────────────────────
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.16, 7), skinMat);
  neck.position.y = 1.84;
  neck.castShadow = true;
  bodyPivot.add(neck);

  // ── Head ─────────────────────────────────────────────────────────────────────
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.0, 0);

  // Face — angular jaw, defined cheekbones
  const faceBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.26), skinMat);
  faceBase.castShadow = true;
  headGroup.add(faceBase);

  // Narrow angular jaw shaping
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 6), skinMat);
  jaw.position.set(0, -0.19, 0);
  headGroup.add(jaw);

  // Cheekbone highlights
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), skinMat);
    cheek.position.set(side * 0.13, 0.04, 0.1);
    headGroup.add(cheek);
  }

  // Crimson glowing eyes — narrow/sharp
  for (const ex of [-0.075, 0.075]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.04), eyeMat);
    eye.position.set(ex, 0.05, 0.14);
    eye.rotation.z = ex > 0 ? 0.12 : -0.12;
    headGroup.add(eye);

    // Subtle glow halo around eyes
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.04), new THREE.MeshBasicMaterial({
      color: 0xff0000, transparent: true, opacity: 0.28, side: THREE.DoubleSide,
    }));
    glow.position.set(ex, 0.05, 0.145);
    headGroup.add(glow);
  }

  // Nose bridge (subtle)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 0.045), skinMat);
  nose.position.set(0, -0.02, 0.138);
  headGroup.add(nose);

  // Sharp thin lips
  const lips = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.035), new THREE.MeshStandardMaterial({ color: 0x8b2f2f, roughness: 0.6 }));
  lips.position.set(0, -0.1, 0.136);
  headGroup.add(lips);

  // ── Hair (slicked back with dramatic widow's peak) ────────────────────────────
  const hairGroup = new THREE.Group();

  // Main crown
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.158, 10, 8), hairMat);
  crown.scale.set(1.0, 0.72, 1.0);
  crown.position.set(0, 0.14, -0.02);
  crown.castShadow = true;
  hairGroup.add(crown);

  // Widow's peak — sharp downward point at forehead centre
  const peak = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.14, 5), hairMat);
  peak.position.set(0, 0.11, 0.14);
  peak.rotation.x = Math.PI / 2.0;
  hairGroup.add(peak);

  // Swept back sides
  for (const side of [-1, 1]) {
    const sweep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.19), hairMat);
    sweep.position.set(side * 0.145, 0.02, 0.0);
    sweep.rotation.z = side * 0.18;
    hairGroup.add(sweep);
  }

  // Back lock / nape
  const nape = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.18, 0.1), hairMat);
  nape.position.set(0, 0.0, -0.14);
  hairGroup.add(nape);

  headGroup.add(hairGroup);
  bodyPivot.add(headGroup);

  // ── Jacket collar / capeGroup placeholder ────────────────────────────────────
  // (capeGroup is kept in the rig interface for API compat; here it's the collar)
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 1.72, 0);
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.07), suitMat);
  collarL.position.set(-0.1, 0, 0.1);
  collarL.rotation.z = 0.3;
  capeGroup.add(collarL);
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.07), suitMat);
  collarR.position.set(0.1, 0, 0.1);
  collarR.rotation.z = -0.3;
  capeGroup.add(collarR);
  bodyPivot.add(capeGroup);

  // plumeGroup — repurposed as reference anchor for rig API compat
  const plumeGroup = new THREE.Group();
  bodyPivot.add(plumeGroup);

  // ── Arms ─────────────────────────────────────────────────────────────────────
  // Right arm — human, sword hand
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.6, 0);

  const ruArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.42, 7), suitMat);
  ruArm.position.y = -0.21;
  ruArm.castShadow = true;
  rightArm.add(ruArm);

  const rlArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.38, 7), suitMat);
  rlArm.position.y = -0.6;
  rlArm.castShadow = true;
  rightArm.add(rlArm);

  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.07), skinMat);
  rHand.position.y = -0.84;
  rightArm.add(rHand);

  bodyPivot.add(rightArm);

  // ── Left arm — "Veil Arm" (supernatural, slim chrome-violet mechanical) ───────
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.6, 0);

  const luArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.42, 8), veilArmMat);
  luArm.position.y = -0.21;
  luArm.castShadow = true;
  leftArm.add(luArm);

  const llArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.38, 8), veilArmMat);
  llArm.position.y = -0.6;
  llArm.castShadow = true;
  leftArm.add(llArm);

  // Veil arm segmentation rings
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 14), veilGlowMat);
    ring.position.y = -0.26 - r * 0.14;
    ring.rotation.x = Math.PI / 2;
    leftArm.add(ring);
  }

  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.07), veilArmMat);
  lHand.position.y = -0.84;
  leftArm.add(lHand);

  // Finger-claw suggestions on left hand
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.09, 4), veilGlowMat);
    finger.position.set(-0.03 + f * 0.02, -0.95, 0.0);
    finger.rotation.x = 0.4;
    leftArm.add(finger);
  }

  bodyPivot.add(leftArm);

  // ── Katana (worn on left hip, tilted diagonally — drawn position) ─────────────
  const katana = new THREE.Group();
  katana.position.set(-0.14, -0.42, 0.06);
  katana.rotation.z = 0.65;   // angled along hip
  katana.rotation.x = -0.15;

  // Tsuka (handle — wrapped)
  const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.4, 7), tsugaMat);
  tsuka.position.y = 0;
  katana.add(tsuka);

  // Tsuba (guard — thin disc)
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 10), new THREE.MeshStandardMaterial({ color: 0x1a0a2e, metalness: 0.75, roughness: 0.3 }));
  tsuba.position.y = 0.21;
  katana.add(tsuba);

  // Blade — long slightly curved (simulate curve with rotation)
  const blade = new THREE.Group();
  blade.position.y = 0.22;

  const bladeMain = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.08, 0.065), bladeMat);
  bladeMain.position.y = 0.54;
  blade.add(bladeMain);

  // Kissaki (tip taper)
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.1, 4), bladeMat);
  tip.position.y = 1.13;
  blade.add(tip);

  katana.add(blade);
  leftArm.add(katana);

  // ── Slash Arc (attack VFX on right side) ─────────────────────────────────────
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0x8820ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 2.0, 24, 1, -Math.PI * 0.4, Math.PI * 0.8),
    slashMat
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.rotation.z = Math.PI / 2;
  slashArc.position.set(0, 1.2, 0.8);
  bodyPivot.add(slashArc);

  // ── State ─────────────────────────────────────────────────────────────────────
  let attackTimer = 0;
  let auraTimer   = 0;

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
      attackTimer = 0.32;
    },

    activateAura: (color: number) => {
      auraMat.color.setHex(color);
      auraTimer = 0.75;
    },

    updateAnimation: (dt, elapsed, isMoving, isSprinting) => {
      // Aura
      if (auraTimer > 0) {
        auraTimer = Math.max(0, auraTimer - dt);
        const t = auraTimer / 0.75;
        auraMat.opacity = t * 0.6;
        const s = 1 + (1 - t) * 0.85;
        auraRing.scale.set(s, s, 1);
      } else {
        auraMat.opacity = 0;
      }

      // Attack slash
      if (attackTimer > 0) {
        attackTimer = Math.max(0, attackTimer - dt);
        const prog = 1 - attackTimer / 0.32;
        // Slash swing: extend right arm forward, rotate body slightly
        rightArm.rotation.x = -1.8 + prog * 2.6;
        rightArm.rotation.z = -0.35 + prog * 0.7;
        bodyPivot.rotation.y = prog > 0.4 ? (prog - 0.4) * -0.6 : 0;
        slashMat.opacity = Math.sin(prog * Math.PI) * 0.9;
        const ss = 0.85 + prog * 0.5;
        slashArc.scale.set(ss, ss, 1);
      } else {
        slashMat.opacity = 0;
        rightArm.rotation.z = 0;
      }

      if (isMoving) {
        const freq = isSprinting ? 13 : 9;
        const amp  = isSprinting ? 0.65 : 0.44;
        const swing = Math.sin(elapsed * freq) * amp;
        leftLeg.rotation.x  =  swing;
        rightLeg.rotation.x = -swing;
        // Arms swing opposite to legs — suit look
        leftArm.rotation.x  = -swing * 0.5;
        if (attackTimer <= 0) rightArm.rotation.x = swing * 0.5;
        // Slight forward lean when sprinting
        bodyPivot.rotation.x = isSprinting ? 0.12 : 0.04;
        bodyPivot.position.y = Math.abs(Math.sin(elapsed * freq)) * 0.055;
        // Collar sway
        capeGroup.rotation.z = Math.sin(elapsed * freq) * 0.03;
      } else {
        // Idle breathing
        leftLeg.rotation.x  *= 0.84;
        rightLeg.rotation.x *= 0.84;
        leftArm.rotation.x  *= 0.84;
        if (attackTimer <= 0) rightArm.rotation.x = Math.sin(elapsed * 2.1) * 0.04;
        bodyPivot.position.y = Math.sin(elapsed * 2.3) * 0.025;
        bodyPivot.rotation.x *= 0.88;
        capeGroup.rotation.z = 0;
        // Veil arm subtle pulse — handled by emissive material, ring glow already set
      }
    },
  };
}
