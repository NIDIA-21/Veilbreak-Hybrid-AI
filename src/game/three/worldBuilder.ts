// src/game/three/worldBuilder.ts
// Procedural 3D Ashveil Settlement environment: terrain, roads, gothic buildings,
// trees, lanterns, supernatural crystals, and the 3D Rift Altar.

import * as THREE from 'three';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldInteractable3D {
  id: string;
  name: string;
  type: string;
  description: string;
  lore: string;
  position: THREE.Vector3;
  radius: number;
}

export interface WorldBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  interactables: WorldInteractable3D[];
  altarCrystal: THREE.Mesh;
  altarRings: THREE.Mesh[];
  floatingCrystals: THREE.Mesh[];
  update: (elapsed: number) => void;
}

function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d1219';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 2 + Math.random() * 6;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(26, 36, 48, 0.45)' : 'rgba(18, 12, 32, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(123, 47, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 256; g += 32) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(256, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#232026';
  ctx.fillRect(0, 0, 128, 128);

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const offset = row % 2 === 0 ? 0 : 8;
      const shade = 34 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade + 5})`;
      ctx.fillRect((col * 16 + offset) % 128, row * 16, 14, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGothicBuilding(
  w: number,
  h: number,
  d: number,
  wallColor: number,
  roofColor: number,
  accentColor: number,
  isTower = false
): THREE.Group {
  const b = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.85,
    metalness: 0.15,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.7,
    metalness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c12,
    roughness: 0.6,
    metalness: 0.4,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // Main stone body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  b.add(body);

  // Corner pillars
  const pillarGeo = new THREE.BoxGeometry(0.6, h + 0.2, 0.6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, trimMat);
      pillar.position.set(sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.1));
      pillar.castShadow = true;
      b.add(pillar);
    }
  }

  // Roof
  if (isTower) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.65, 6), roofMat);
    spire.position.y = h + h * 0.32;
    spire.castShadow = true;
    b.add(spire);
  } else {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, h * 0.55, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + h * 0.27;
    roof.castShadow = true;
    b.add(roof);
  }

  // Glowing gothic windows on front & back
  const winGeo = new THREE.BoxGeometry(1.1, 1.8, 0.18);
  for (const sx of [-w * 0.26, w * 0.26]) {
    const winFront = new THREE.Mesh(winGeo, windowMat);
    winFront.position.set(sx, h * 0.58, d / 2 + 0.05);
    b.add(winFront);

    const winBack = new THREE.Mesh(winGeo, windowMat);
    winBack.position.set(sx, h * 0.58, -d / 2 - 0.05);
    b.add(winBack);
  }

  // Door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.2), trimMat);
  door.position.set(0, 1.4, d / 2 + 0.05);
  b.add(door);

  return b;
}

export function buildAshveilWorld(): WorldBuildResult {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const floatingCrystals: THREE.Mesh[] = [];

  // ── Ground & Roads ──────────────────────────────────────────────────────────
  const groundTex = createGroundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 104),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.08,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const roadTex = createRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.85,
    metalness: 0.1,
  });

  const roadH = new THREE.Mesh(new THREE.BoxGeometry(88, 0.12, 7.6), roadMat);
  roadH.position.set(0, 0.06, -12);
  roadH.receiveShadow = true;
  group.add(roadH);

  const roadV = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.12, 84), roadMat);
  roadV.position.set(0, 0.06, 0);
  roadV.receiveShadow = true;
  group.add(roadV);

  // ── Gothic Settlement Buildings ─────────────────────────────────────────────
  const buildingSpecs = [
    { x: -24, z: -26, w: 12, h: 7.5, d: 10, wall: 0x261c17, roof: 0x451f14, accent: 0xf59e0b, tower: false }, // Inn
    { x: 24, z: -26, w: 13, h: 8, d: 11, wall: 0x1e1b22, roof: 0x2f181c, accent: 0xf97316, tower: false }, // Forge
    { x: -24, z: 14, w: 14, h: 9, d: 12, wall: 0x17102c, roof: 0x2a1452, accent: 0x9333ea, tower: false }, // Temple
    { x: 24, z: 14, w: 9, h: 14, d: 9, wall: 0x111c24, roof: 0x132f3d, accent: 0x06b6d4, tower: true }, // Warden Tower
    { x: -12, z: 31, w: 10, h: 6.5, d: 9, wall: 0x1d1814, roof: 0x362419, accent: 0xd97706, tower: false }, // Lodge
    { x: 14, z: 31, w: 10, h: 6.5, d: 9, wall: 0x1d1814, roof: 0x362419, accent: 0xd97706, tower: false }, // Lodge
  ];

  for (const spec of buildingSpecs) {
    const mesh = createGothicBuilding(
      spec.w,
      spec.h,
      spec.d,
      spec.wall,
      spec.roof,
      spec.accent,
      spec.tower
    );
    mesh.position.set(spec.x, 0, spec.z);
    group.add(mesh);

    colliders.push({
      minX: spec.x - spec.w / 2 - 0.6,
      maxX: spec.x + spec.w / 2 + 0.6,
      minZ: spec.z - spec.d / 2 - 0.6,
      maxZ: spec.z + spec.d / 2 + 0.6,
    });
  }

  // ── Street Lanterns ─────────────────────────────────────────────────────────
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2c221a, roughness: 0.8 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffaa33,
    emissive: 0xff7700,
    emissiveIntensity: 2.2,
  });

  const lanternCoords = [
    [-16, -16.5], [16, -16.5], [-16, -7.5], [16, -7.5],
    [-4.5, -28], [4.5, 10], [-4.5, 22], [4.5, -2],
  ];

  lanternCoords.forEach(([lx, lz], idx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), postMat);
    post.position.set(lx, 1.8, lz);
    post.castShadow = true;
    group.add(post);

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), flameMat);
    head.position.set(lx, 3.8, lz);
    group.add(head);

    if (idx % 2 === 0) {
      const light = new THREE.PointLight(0xff8c22, 5, 16, 1.8);
      light.position.set(lx, 3.9, lz);
      group.add(light);
    }
  });

  // ── Trees & Rocks ───────────────────────────────────────────────────────────
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x24180e, roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x0e2217, roughness: 0.9 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e222d, roughness: 0.9, flatShading: true });

  const treeCoords = [
    [-40, -36], [40, -36], [-40, 36], [40, 36],
    [-38, -2], [38, -2], [-14, -38], [14, -38],
    [-36, 26], [36, 26],
  ];

  for (const [tx, tz] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 3.2, 6), trunkMat);
    trunk.position.set(tx, 1.6, tz);
    trunk.castShadow = true;
    group.add(trunk);

    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.6, 7), foliageMat);
    c1.position.set(tx, 4.0, tz);
    c1.castShadow = true;
    group.add(c1);

    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.0, 7), foliageMat);
    c2.position.set(tx, 5.8, tz);
    c2.castShadow = true;
    group.add(c2);

    colliders.push({ minX: tx - 0.9, maxX: tx + 0.9, minZ: tz - 0.9, maxZ: tz + 0.9 });
  }

  const rockCoords = [
    [-12, -22], [11, -21], [-15, 4], [15, 5], [-30, -18], [31, -18],
  ];
  for (const [rx, rz] of rockCoords) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), rockMat);
    rock.position.set(rx, 0.65, rz);
    rock.scale.set(1.3, 0.8, 1.1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // ── Supernatural Blue, Violet & Crimson Crystals ────────────────────────────
  const crystalPalette = [0x3b82f6, 0x9333ea, 0xdc143c];
  const crystalCoords = [
    [-32, -32], [32, -32], [-34, 32], [34, 32], [-19, 2], [19, 2],
  ];

  crystalCoords.forEach(([cx, cz], i) => {
    const col = crystalPalette[i % crystalPalette.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.3,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mat);
    crystal.position.set(cx, 1.8, cz);
    crystal.scale.set(0.7, 1.7, 0.7);
    crystal.castShadow = true;
    group.add(crystal);
    floatingCrystals.push(crystal);

    const cLight = new THREE.PointLight(col, 4, 14, 1.6);
    cLight.position.set(cx, 2.2, cz);
    group.add(cLight);
  });

  // ── 3D Rift Altar (mapped to 2D x=500, y=360 -> 3D x=-1.2, z=-12) ───────────
  const altarPos = new THREE.Vector3(-1.2, 0, -12);
  const altarGroup = new THREE.Group();
  altarGroup.position.copy(altarPos);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x130a24,
    roughness: 0.45,
    metalness: 0.5,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0x7b2fff,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.45, 8), obsidianMat);
  step1.position.y = 0.22;
  step1.receiveShadow = true;
  step1.castShadow = true;
  altarGroup.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.5, 8), obsidianMat);
  step2.position.y = 0.65;
  step2.receiveShadow = true;
  step2.castShadow = true;
  altarGroup.add(step2);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.5, 6), obsidianMat);
  pedestal.position.y = 1.6;
  pedestal.castShadow = true;
  altarGroup.add(pedestal);

  // 4 Rune Pillars around the dais
  for (let p = 0; p < 4; p++) {
    const ang = (Math.PI / 2) * p + Math.PI / 4;
    const px = Math.cos(ang) * 3.0;
    const pz = Math.sin(ang) * 3.0;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, 0.45), obsidianMat);
    pillar.position.set(px, 1.4, pz);
    pillar.castShadow = true;
    altarGroup.add(pillar);

    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), runeMat);
    cap.position.set(px, 2.85, pz);
    altarGroup.add(cap);
  }

  // Floating 3D Rift Crystal
  const altarCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshStandardMaterial({
      color: 0xdc143c,
      emissive: 0xdc143c,
      emissiveIntensity: 1.8,
      roughness: 0.1,
      metalness: 0.4,
    })
  );
  altarCrystal.scale.set(0.75, 1.45, 0.75);
  altarCrystal.position.y = 3.7;
  altarCrystal.castShadow = true;
  altarGroup.add(altarCrystal);

  // Orbiting energy rings
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.05, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0x7b2fff, emissive: 0x7b2fff, emissiveIntensity: 1.8 })
  );
  ring1.position.y = 3.7;
  altarGroup.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.04, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0xdc143c, emissive: 0xdc143c, emissiveIntensity: 1.6 })
  );
  ring2.position.y = 3.7;
  altarGroup.add(ring2);

  const altarLight = new THREE.PointLight(0xdc143c, 9, 22, 1.5);
  altarLight.position.y = 4.0;
  altarGroup.add(altarLight);

  const altarVioletLight = new THREE.PointLight(0x7b2fff, 7, 20, 1.5);
  altarVioletLight.position.y = 2.2;
  altarGroup.add(altarVioletLight);

  group.add(altarGroup);

  colliders.push({
    minX: altarPos.x - 1.8,
    maxX: altarPos.x + 1.8,
    minZ: altarPos.z - 1.8,
    maxZ: altarPos.z + 1.8,
  });

  const interactables: WorldInteractable3D[] = [
    {
      id: 'rift-altar-01',
      name: 'Rift Altar',
      type: 'altar',
      description:
        'An ancient altar carved from obsidian and rift-stone. Its surface is etched with runes that glow crimson whenever the Veil between worlds grows thin.',
      lore:
        'DISCOVERY — RIFT ALTAR\n\nThe altar predates the settlement by centuries. Scholars theorise it was placed here by a civilization that could traverse the Veil at will. Its runes translate roughly to "Where echoes bleed, the gate remembers."\n\nCurrent status: ACTIVE. Dimensional energy output has increased 340% in the past seven days. The hunters council has classified this as Priority Threat Level: CRIMSON.',
      position: altarPos,
      radius: 7.5,
    },
  ];

  return {
    group,
    colliders,
    interactables,
    altarCrystal,
    altarRings: [ring1, ring2],
    floatingCrystals,
    update: (elapsed: number) => {
      altarCrystal.rotation.y = elapsed * 1.1;
      altarCrystal.position.y = 3.7 + Math.sin(elapsed * 2.2) * 0.25;
      ring1.rotation.x = elapsed * 0.9;
      ring1.rotation.y = elapsed * 0.6;
      ring2.rotation.x = -elapsed * 0.7;
      ring2.rotation.z = elapsed * 0.8;

      floatingCrystals.forEach((c, idx) => {
        c.rotation.y = elapsed * 0.8 + idx;
        c.position.y = 1.8 + Math.sin(elapsed * 1.8 + idx * 1.3) * 0.22;
      });
    },
  };
}
