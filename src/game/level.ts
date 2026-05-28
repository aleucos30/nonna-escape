import * as THREE from "three";
import { buildMemePickup, SLANG_TOKENS, type MemePickup } from "./memes";
import {
  buildTV,
  buildFramedPicture,
  buildCupboard,
  buildTablecloth,
  buildWallClock,
  buildSwitch,
  buildFridge,
  buildDoilyTable,
  buildUmbrellaStand,
  buildStrawChair,
  type Tickable,
} from "./decorations";

// Axis-aligned wall segment (used for collision).
export interface Wall {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LevelData {
  walls: Wall[];
  keyPos: THREE.Vector3;
  keyRoom: "kitchen" | "living" | "bathroom" | "bedroom";
  doorPos: THREE.Vector3;
  doorWall: Wall; // the door blocker, removed when unlocked
  spawn: THREE.Vector3;
  nonnaSpawn: THREE.Vector3;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  tick: (dt: number, time: number) => void;
  memes: MemePickup[];
  doors: InteriorDoor[];
  hidingSpots: HidingSpot[];
}

// Interior doors between rooms. open=true → wall is removed from collisions.
export interface InteriorDoor {
  id: string;
  label: string;
  pos: THREE.Vector3;        // world position (center of door)
  open: boolean;
  wall: Wall;                // collision blocker when closed
  mesh: THREE.Object3D;      // visible door panel
  hinge: { x: number; z: number }; // pivot for the swing animation
}

export interface HidingSpot {
  id: string;
  label: string;             // e.g. "ARMADIO", "VASCA", "SOTTO IL LETTO"
  pos: THREE.Vector3;
  radius: number;            // proximity to use
}

// PS1 vibes: low res textures, vertex jitter via low precision, flat lighting.
function ps1Material(color: number, opts: { emissive?: number } = {}) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive: opts.emissive ?? 0x000000,
    flatShading: true,
  });
}

// Build a small Italian apartment: kitchen, hallway, living room, bathroom + exit door area.
export function buildLevel(scene: THREE.Scene): LevelData {
  const walls: Wall[] = [];
  const wallHeight = 3;
  // Slightly thicker wall blockers so the player's collision circle never
  // sneaks through visual seams at corners.
  const wallThickness = 0.35;
  const tickables: Tickable[] = [];
  const doors: InteriorDoor[] = [];
  const hidingSpots: HidingSpot[] = [];

  // Outer bounds: 20 x 16
  const minX = -10,
    maxX = 10,
    minZ = -8,
    maxZ = 8;

  // Patterned floor — bold black & white checker (PS1 kitchen vibes)
  const floorGeo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ);
  const floorCanvas = document.createElement("canvas");
  floorCanvas.width = floorCanvas.height = 64;
  {
    const c = floorCanvas.getContext("2d")!;
    // 2x2 checker tile, slightly grungy
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        c.fillStyle = (i + j) % 2 === 0 ? "#e6dcc0" : "#3a2418";
        c.fillRect(i * 32, j * 32, 32, 32);
      }
    }
    // grime speckle
    c.fillStyle = "rgba(60,40,20,0.25)";
    for (let k = 0; k < 40; k++) {
      c.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);
    }
  }
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.magFilter = THREE.NearestFilter;
  floorTex.minFilter = THREE.NearestFilter;
  floorTex.repeat.set(10, 8);
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTex, flatShading: true });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  scene.add(floor);

  // Ceiling (dark)
  const ceil = new THREE.Mesh(floorGeo, ps1Material(0x2a1a10));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((minX + maxX) / 2, wallHeight, (minZ + maxZ) / 2);
  scene.add(ceil);

  // Wallpaper — retro 1970s Italian: warm orange ground with brown geometric
  // flowers and cream diamonds. Loud, kitsch, deeply unsettling.
  const wallCanvas = document.createElement("canvas");
  wallCanvas.width = wallCanvas.height = 64;
  {
    const c = wallCanvas.getContext("2d")!;
    c.fillStyle = "#c46a2a"; // burnt orange ground
    c.fillRect(0, 0, 64, 64);
    // cream diamonds
    c.fillStyle = "#f4d68a";
    c.beginPath();
    for (const [cx, cy] of [[16, 16], [48, 16], [16, 48], [48, 48], [32, 32]]) {
      c.moveTo(cx, cy - 8);
      c.lineTo(cx + 8, cy);
      c.lineTo(cx, cy + 8);
      c.lineTo(cx - 8, cy);
      c.closePath();
    }
    c.fill();
    // brown geometric flower centers
    c.fillStyle = "#5a2a10";
    for (const [cx, cy] of [[16, 16], [48, 16], [16, 48], [48, 48], [32, 32]]) {
      c.fillRect(cx - 2, cy - 2, 4, 4);
    }
    // olive vertical stripes
    c.fillStyle = "rgba(80,60,30,0.35)";
    for (let i = 0; i < 64; i += 16) c.fillRect(i, 0, 1, 64);
  }
  const wallTex = new THREE.CanvasTexture(wallCanvas);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.magFilter = THREE.NearestFilter;
  wallTex.minFilter = THREE.NearestFilter;
  wallTex.repeat.set(5, 2);
  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, flatShading: true });

  function addWall(x1: number, z1: number, x2: number, z2: number) {
    const w: Wall = {
      minX: Math.min(x1, x2) - wallThickness / 2,
      maxX: Math.max(x1, x2) + wallThickness / 2,
      minZ: Math.min(z1, z2) - wallThickness / 2,
      maxZ: Math.max(z1, z2) + wallThickness / 2,
    };
    walls.push(w);
    const geo = new THREE.BoxGeometry(w.maxX - w.minX, wallHeight, w.maxZ - w.minZ);
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set((w.minX + w.maxX) / 2, wallHeight / 2, (w.minZ + w.maxZ) / 2);
    scene.add(m);
    return w;
  }

  // ---- Outer walls (front door is on +X wall, centered at z = -1..1) ----
  addWall(minX, minZ, maxX, minZ); // south
  addWall(minX, maxZ, maxX, maxZ); // north
  addWall(minX, minZ, minX, maxZ); // west
  // East wall split around front door (z = -1..1)
  addWall(maxX, minZ, maxX, -1);
  addWall(maxX, 1, maxX, maxZ);

  // Front door (exit) — blocker removed when player has key
  const doorWall: Wall = {
    minX: maxX - 0.1,
    maxX: maxX + 0.1,
    minZ: -1,
    maxZ: 1,
  };
  walls.push(doorWall);
  const doorGeo = new THREE.BoxGeometry(0.2, wallHeight, 2);
  const doorMat = ps1Material(0x3a1f10, { emissive: 0x110000 });
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(maxX, wallHeight / 2, 0);
  door.name = "door";
  scene.add(door);
  // Door handle
  const doorHandle = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 8),
    ps1Material(0xd4a64a, { emissive: 0x221500 }),
  );
  doorHandle.position.set(maxX - 0.12, 1.4, -0.6);
  scene.add(doorHandle);

  // ---- Interior layout ----
  // Hallway is the central z = -1..1 strip running west-east.
  // Kitchen (south-west): x[-10,-1], z[-8,-1]
  // Living  (south-east): x[ -1, 10], z[-8,-1]
  // Bathroom(north-west): x[-10,-2], z[ 1, 8]
  // Bedroom (north-east): x[ -2, 10], z[ 1, 8]  (unused area, kept simple)

  // Kitchen / Living dividing wall (south of hallway)
  // gap into kitchen at x = -5..-4, gap into living at x = 4..5
  addWall(minX, -1, -5, -1);
  addWall(-4, -1, 4, -1);
  addWall(5, -1, maxX, -1);

  // Bathroom / Bedroom dividing wall (north of hallway)
  addWall(minX, 1, -6, 1);   // bathroom wall
  addWall(-5, 1, -2, 1);     // partial
  addWall(-2, 1, 4, 1);      // bedroom wall
  addWall(5, 1, maxX, 1);
  // Bathroom east wall (separating bathroom from bedroom)
  addWall(-2, 1, -2, maxZ);
  // Kitchen / Living dividing wall inside south rooms
  addWall(-1, minZ, -1, -1);

  // Furniture (just visual + collision boxes)
  function addBox(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
  ) {
    const wl: Wall = {
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    };
    walls.push(wl);
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, ps1Material(color));
    m.position.set(x, h / 2, z);
    scene.add(m);
  }

  // ===== KITCHEN (south-west) =====
  // Table with plastic red-checkered cover
  addBox(-6, -4, 2.2, 1.2, 0.9, 0x9a8a6a);
  buildTablecloth(scene, -6, 0.9, -4, 2.4, 1.4);
  // Straw-bottomed chairs (the classic "sedia spagliata")
  buildStrawChair(scene, -7.2, -3.0, 0);
  buildStrawChair(scene, -4.8, -3.0, Math.PI);
  walls.push({ minX: -7.45, maxX: -6.95, minZ: -3.25, maxZ: -2.75 });
  walls.push({ minX: -5.05, maxX: -4.55, minZ: -3.25, maxZ: -2.75 });
  // Stove
  addBox(-9.2, -6.5, 1.2, 1, 1.0, 0x3a3a3a);
  // Refrigerator (humming)
  buildFridge(scene, -9.3, -5);
  walls.push({ minX: -9.75, maxX: -8.85, minZ: -5.35, maxZ: -4.65 });
  // Cupboards along south wall
  buildCupboard(scene, -7.5, -7.5, 1.6, 0.5, 1.0);
  walls.push({ minX: -8.3, maxX: -6.7, minZ: -7.75, maxZ: -7.25 });
  buildCupboard(scene, -5.5, -7.5, 1.6, 0.5, 1.0);
  walls.push({ minX: -6.3, maxX: -4.7, minZ: -7.75, maxZ: -7.25 });
  // Dark walnut tall cabinet on inner kitchen wall
  buildCupboard(scene, -2.0, -2.5, 1.0, 0.5, 1.8);
  walls.push({ minX: -2.5, maxX: -1.5, minZ: -2.75, maxZ: -2.25 });
  // Religious image above the table
  buildFramedPicture(scene, {
    x: -6, y: 2.0, z: -7.85, rotY: 0, kind: "jesus", w: 0.7, h: 0.9,
  });
  // Light switch by kitchen doorway
  buildSwitch(scene, -4.9, 1.4, -1.05, 0);
  // Flickering kitchen ceiling light (warm yellow)
  const kitchenLight = new THREE.PointLight(0xffd28a, 1.6, 12);
  kitchenLight.position.set(-6, 2.7, -4);
  scene.add(kitchenLight);
  // small bulb
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff1c0 }),
  );
  bulb.position.copy(kitchenLight.position);
  scene.add(bulb);
  tickables.push({
    tick: (_dt, time) => {
      // Gentler flicker — keep the room readable
      const flicker = Math.random() < 0.03 ? 0.9 + Math.random() * 0.4 : 1.5 + Math.sin(time * 0.01) * 0.1;
      kitchenLight.intensity = flicker;
      (bulb.material as THREE.MeshBasicMaterial).color.setScalar(0.5 + flicker * 0.5);
    },
  });

  // ===== LIVING ROOM (south-east) =====
  addBox(6, -6, 3, 1, 0.8, 0x5a2a2a); // sofa
  addBox(6, -6.55, 3, 0.2, 1.4, 0x4a1a1a); // sofa backrest
  // Coffee table with crocheted doily
  buildDoilyTable(scene, 6, -4.5, 1.5, 0.8, 0.4);
  walls.push({ minX: 5.25, maxX: 6.75, minZ: -4.9, maxZ: -4.1 });
  // TV cabinet under the wall-mounted TV
  addBox(6, -2.3, 1.8, 0.5, 0.5, 0x2a1808);
  // Television facing sofa
  tickables.push(buildTV(scene, 6, 0.4, -2.5, Math.PI));
  walls.push({ minX: 5.4, maxX: 6.6, minZ: -2.95, maxZ: -2.05 });
  // Cross on living-room wall
  buildFramedPicture(scene, {
    x: 9.85, y: 2.0, z: -5, rotY: -Math.PI / 2, kind: "cross", w: 0.5, h: 0.8,
  });
  // Family photo
  buildFramedPicture(scene, {
    x: 3, y: 1.9, z: -7.85, rotY: 0, kind: "family", w: 0.8, h: 0.6,
  });
  // Living room lamp (warm yellow)
  const livingLight = new THREE.PointLight(0xffb060, 1.3, 11);
  livingLight.position.set(6, 2.5, -5);
  scene.add(livingLight);
  buildSwitch(scene, 4.9, 1.4, -1.05, Math.PI);

  // ===== HALLWAY (center strip) =====
  // Console table
  addBox(0, -0.4, 1.2, 0.4, 0.8, 0x3a2010);
  // Copper umbrella stand by the front door
  buildUmbrellaStand(scene, 8.6, 0, -1.8);
  walls.push({ minX: 8.35, maxX: 8.85, minZ: -2.05, maxZ: -1.55 });
  // Landline phone cabinet (narrow piece against hallway wall)
  addBox(-7.5, 0.6, 0.8, 0.5, 1.1, 0x3a1f0a);
  const phone = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.15, 0.25),
    ps1Material(0x222222),
  );
  phone.position.set(-7.5, 1.18, 0.6);
  scene.add(phone);
  // Narrow clutter pieces in hallway
  addBox(8.5, 0.7, 0.4, 0.4, 1.0, 0x2a1810);
  addBox(-3.6, 0.6, 0.6, 0.5, 0.5, 0x8a6a3a);
  // Wall clock (ticking)
  tickables.push(buildWallClock(scene, 0, 2.0, 0.95, Math.PI));
  // Madonna picture on hallway wall
  buildFramedPicture(scene, {
    x: -3, y: 1.9, z: -1.05, rotY: 0, kind: "madonna", w: 0.6, h: 0.85,
  });
  buildFramedPicture(scene, {
    x: 2.5, y: 1.9, z: 1.05, rotY: Math.PI, kind: "cross", w: 0.4, h: 0.6,
  });
  // Hallway dim orange bulb
  const hallLight = new THREE.PointLight(0xff9450, 1.0, 10);
  hallLight.position.set(0, 2.7, 0);
  scene.add(hallLight);
  // Front door entry rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.2),
    ps1Material(0x6a1a1a),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(maxX - 1.2, 0.01, 0);
  scene.add(rug);
  // Door highlight light
  const doorLight = new THREE.PointLight(0xff8844, 1.0, 5);
  doorLight.position.set(maxX - 0.7, 1.6, 0);
  scene.add(doorLight);
  // Light switch next to front door
  buildSwitch(scene, maxX - 0.3, 1.4, 1.1, Math.PI);

  // ===== BATHROOM (north-west) =====
  // Bathroom door frame visual (slightly recessed)
  const bathDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 2.2, 1.0),
    ps1Material(0x3a1f10),
  );
  bathDoor.position.set(-5.5, 1.1, 1);
  scene.add(bathDoor);
  // Tub
  addBox(-8.5, 6, 1.4, 2.4, 0.7, 0xeeeae0);
  // Sink + mirror
  addBox(-3, 6.5, 1.0, 0.8, 0.9, 0xddd5c0);
  buildFramedPicture(scene, {
    x: -3, y: 1.9, z: 7.85, rotY: Math.PI, kind: "cross", w: 0.3, h: 0.4,
  });
  // Toilet (just a box)
  addBox(-6, 6.5, 0.6, 0.8, 0.5, 0xe5e0d0);
  // Bathroom cool greenish light
  const bathLight = new THREE.PointLight(0xb8ffd0, 0.9, 9);
  bathLight.position.set(-6, 2.6, 5);
  scene.add(bathLight);
  buildSwitch(scene, -5.3, 1.4, 1.1, Math.PI);

  // ===== BEDROOM (north-east, mostly decorative) =====
  addBox(7, 6, 2.5, 1.6, 0.6, 0x3a3a6a); // bed
  addBox(4.5, 6, 0.6, 0.6, 0.8, 0x6a4a2a); // nightstand
  buildFramedPicture(scene, {
    x: 7, y: 2.1, z: 7.85, rotY: 0, kind: "madonna", w: 0.6, h: 0.85,
  });
  buildCupboard(scene, 3, 7.5, 1.6, 0.6, 2.0); // wardrobe
  walls.push({ minX: 2.2, maxX: 3.8, minZ: 7.2, maxZ: 7.8 });
  // Bedroom warm lamp
  const bedLight = new THREE.PointLight(0xffaa66, 0.9, 9);
  bedLight.position.set(7, 2.5, 5);
  scene.add(bedLight);

  // ===== KEY — randomly spawns in one of 4 rooms =====
  const keySpawns: { room: LevelData["keyRoom"]; pos: [number, number, number] }[] = [
    // Y values sit just above the surface of the host furniture.
    { room: "kitchen",  pos: [-6,  1.05, -4]   }, // kitchen table top (h=0.9)
    { room: "living",   pos: [6,   0.55, -4.5] }, // coffee table top (h=0.4)
    { room: "bathroom", pos: [-3,  1.05,  6.5] }, // sink top (h=0.9)
    { room: "bedroom",  pos: [4.5, 0.95,  6]   }, // nightstand top (h=0.8)
  ];
  const chosen = keySpawns[Math.floor(Math.random() * keySpawns.length)];
  const keyGroup = new THREE.Group();
  keyGroup.position.set(chosen.pos[0], chosen.pos[1], chosen.pos[2]);
  keyGroup.name = "key";
  // ----- GIANT golden keychain (3D) -----
  // Polished gold material (basic so it pops in dark rooms)
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
  const goldDarkMat = new THREE.MeshLambertMaterial({
    color: 0xffb000, emissive: 0x5a3a00, flatShading: true,
  });
  // Big ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18), goldDarkMat);
  ring.rotation.x = Math.PI / 2;
  keyGroup.add(ring);
  // 3 hanging keys dangling from the ring
  const keyTints = [0xffd24a, 0xe6a830, 0xfff099];
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.42, 0.04),
      new THREE.MeshLambertMaterial({ color: keyTints[i], emissive: 0x4a3000, flatShading: true }),
    );
    shaft.position.y = -0.21;
    k.add(shaft);
    // bow (head ring) at top
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 10), goldMat);
    bow.rotation.x = Math.PI / 2;
    bow.position.y = 0.04;
    k.add(bow);
    // teeth
    for (const ty of [-0.35, -0.3, -0.25]) {
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.03, 0.04),
        new THREE.MeshLambertMaterial({ color: keyTints[i], flatShading: true }),
      );
      tooth.position.set(0.05, ty, 0);
      k.add(tooth);
    }
    k.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.26, -0.05, Math.sin((i / 3) * Math.PI * 2) * 0.26);
    k.rotation.z = (i - 1) * 0.25;
    keyGroup.add(k);
  }
  // Glittering tag
  const tag = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.12, 0.02),
    new THREE.MeshLambertMaterial({ color: 0xc81a1a, emissive: 0x3a0000, flatShading: true }),
  );
  tag.position.set(0, 0.36, 0);
  keyGroup.add(tag);
  // Glow halo: large additive sphere so the key reads from across the room.
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffd24a, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 12), haloMat);
  keyGroup.add(halo);
  const keyLight = new THREE.PointLight(0xffdd33, 3.0, 8);
  keyLight.position.set(0, 0.3, 0);
  keyGroup.add(keyLight);
  scene.add(keyGroup);
  // Pulse the halo + slow spin
  tickables.push({
    tick: (_dt, time) => {
      const p = 0.7 + Math.sin(time * 0.005) * 0.3;
      haloMat.opacity = 0.3 + p * 0.3;
      halo.scale.setScalar(0.9 + p * 0.3);
      keyLight.intensity = 2.2 + p * 1.4;
    },
  });

  // ===== Ambient lighting — warm and readable =====
  scene.add(new THREE.AmbientLight(0x6a5040, 1.0));
  // Soft fill from above (warm sky, dark floor)
  const hemi = new THREE.HemisphereLight(0xffd2a0, 0x2a1810, 0.4);
  hemi.position.set(0, 5, 0);
  scene.add(hemi);

  // ===== Meme-word pickups scattered around the apartment =====
  const memeSpots: [number, number, number][] = [
    [-7.5, 1.4, -7.4], // kitchen cupboard top
    [3.0, 1.2, -7.6],  // living wall near family photo
    [-3.0, 1.3, 7.5],  // bathroom sink area
    [4.5, 1.3, 6.5],   // bedroom nightstand
    [0, 1.1, 0.6],     // hallway console table
  ];
  const picked = [...SLANG_TOKENS].sort(() => Math.random() - 0.5).slice(0, memeSpots.length);
  const memes: MemePickup[] = memeSpots.map(([x, y, z], i) =>
    buildMemePickup(scene, picked[i], new THREE.Vector3(x, y, z)),
  );

  // ===== INTERIOR DOORS — at the doorways between rooms =====
  // Each door starts open (no collision) so the level is navigable; player can
  // close them with the interact button to slow Nonna down. Closing triggers SLAM noise.
  function addDoor(id: string, label: string, x: number, z: number, axis: "x" | "z", hingeOffset: number) {
    // wall covers the doorway gap (1m wide along the axis perpendicular to the wall)
    const wall: Wall =
      axis === "x"
        ? { minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.1, maxZ: z + 0.1 }
        : { minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.5, maxZ: z + 0.5 };
    const geo =
      axis === "x"
        ? new THREE.BoxGeometry(1.0, 2.2, 0.08)
        : new THREE.BoxGeometry(0.08, 2.2, 1.0);
    const mat = ps1Material(0x4a2510, { emissive: 0x110800 });
    const mesh = new THREE.Mesh(geo, mat);
    // start open: rotate 90° around hinge
    const hingeX = axis === "x" ? x + hingeOffset : x;
    const hingeZ = axis === "x" ? z : z + hingeOffset;
    const door: InteriorDoor = {
      id, label,
      pos: new THREE.Vector3(x, 1.1, z),
      open: true,
      wall, mesh,
      hinge: { x: hingeX, z: hingeZ },
    };
    // open pose (visible against wall, no collision)
    applyDoorPose(door);
    scene.add(mesh);
    doors.push(door);
  }
  addDoor("kitchen",  "PORTA CUCINA",   -4.5, -1, "x", -0.5);
  addDoor("living",   "PORTA SALOTTO",   4.5, -1, "x",  0.5);
  addDoor("bathroom", "PORTA BAGNO",    -5.5,  1, "x", -0.5);
  addDoor("bedroom",  "PORTA CAMERA",    4.5,  1, "x",  0.5);

  // ===== HIDING SPOTS =====
  hidingSpots.push(
    { id: "wardrobe", label: "ARMADIO",        pos: new THREE.Vector3(3,    1, 7.5), radius: 1.2 },
    { id: "bed",      label: "SOTTO IL LETTO", pos: new THREE.Vector3(7,    1, 6),   radius: 1.4 },
    { id: "tub",      label: "VASCA",          pos: new THREE.Vector3(-8.5, 1, 6),   radius: 1.4 },
  );

  return {
    walls,
    keyPos: keyGroup.position.clone(),
    keyRoom: chosen.room,
    doorPos: new THREE.Vector3(maxX, 1.5, 0),
    doorWall,
    spawn: new THREE.Vector3(7, 1.6, -5),
    nonnaSpawn: new THREE.Vector3(7, 0, 5),
    bounds: { minX, maxX, minZ, maxZ },
    memes,
    doors,
    hidingSpots,
    tick: (dt, time) => {
      for (const t of tickables) t.tick(dt, time);
      // Float + spin meme pickups
      for (const m of memes) {
        if (!m.mesh.parent) continue;
        m.mesh.position.y = m.mesh.userData.baseY ?? m.mesh.position.y;
        if (!m.mesh.userData.baseY) m.mesh.userData.baseY = m.mesh.position.y;
        m.mesh.position.y =
          (m.mesh.userData.baseY as number) + Math.sin(time * 0.003 + m.mesh.position.x) * 0.08;
        m.mesh.rotation.y += dt * 1.5;
      }
      // Spin key
      keyGroup.rotation.y += dt * 1.5;
      keyGroup.position.y =
        (chosen.pos[1]) + Math.sin(time * 0.003) * 0.05;
    },
  };
}

// Swing the door mesh around its hinge based on its `open` flag.
export function applyDoorPose(door: InteriorDoor) {
  // closed: panel centered at door.pos with no rotation.
  // open: pivot 90° around hinge so it swings flush to the wall.
  if (door.open) {
    const dx = door.pos.x - door.hinge.x;
    const dz = door.pos.z - door.hinge.z;
    // 90° rotation around Y
    const rx = door.hinge.x + dz;
    const rz = door.hinge.z - dx;
    door.mesh.position.set(rx, 1.1, rz);
    door.mesh.rotation.y = Math.PI / 2;
  } else {
    door.mesh.position.set(door.pos.x, 1.1, door.pos.z);
    door.mesh.rotation.y = 0;
  }
}

// Compute the live walls list, including currently-closed interior doors.
export function effectiveWalls(level: LevelData): Wall[] {
  const extra: Wall[] = [];
  for (const d of level.doors) if (!d.open) extra.push(d.wall);
  return level.walls.concat(extra);
}

// AABB collision for a circle (player) at (x,z) radius r vs walls
export function collideMove(
  x: number,
  z: number,
  nx: number,
  nz: number,
  r: number,
  walls: Wall[],
): [number, number] {
  // Sub-step the motion so we never tunnel through thin furniture or wall
  // seams at high speed. Each sub-step is at most ~half the collision radius.
  const dx = nx - x;
  const dz = nz - z;
  const dist = Math.hypot(dx, dz);
  const maxStep = Math.max(0.05, r * 0.5);
  const steps = Math.max(1, Math.ceil(dist / maxStep));
  let cx = x;
  let cz = z;
  const sx = dx / steps;
  const sz = dz / steps;
  for (let s = 0; s < steps; s++) {
    // X axis
    let tx = cx + sx;
    for (const w of walls) {
      if (
        tx + r > w.minX &&
        tx - r < w.maxX &&
        cz + r > w.minZ &&
        cz - r < w.maxZ
      ) {
        if (sx > 0) tx = w.minX - r - 0.001;
        else if (sx < 0) tx = w.maxX + r + 0.001;
      }
    }
    cx = tx;
    // Z axis
    let tz = cz + sz;
    for (const w of walls) {
      if (
        cx + r > w.minX &&
        cx - r < w.maxX &&
        tz + r > w.minZ &&
        tz - r < w.maxZ
      ) {
        if (sz > 0) tz = w.minZ - r - 0.001;
        else if (sz < 0) tz = w.maxZ + r + 0.001;
      }
    }
    cz = tz;
  }
  // Final depenetration pass — if we ended up inside any wall (e.g. spawned
  // there or pushed by another collider), shove out along the shortest axis.
  for (let pass = 0; pass < 2; pass++) {
    for (const w of walls) {
      if (cx + r > w.minX && cx - r < w.maxX && cz + r > w.minZ && cz - r < w.maxZ) {
        const penLeft   = cx + r - w.minX;
        const penRight  = w.maxX - (cx - r);
        const penTop    = cz + r - w.minZ;
        const penBottom = w.maxZ - (cz - r);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft)        cx = w.minX - r - 0.001;
        else if (minPen === penRight)  cx = w.maxX + r + 0.001;
        else if (minPen === penTop)    cz = w.minZ - r - 0.001;
        else                            cz = w.maxZ + r + 0.001;
      }
    }
  }
  return [cx, cz];
}

// Line of sight: does any wall block segment from a to b?
export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  walls: Wall[],
): boolean {
  // Sample along the line
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const steps = Math.ceil(dist / 0.25);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + dx * t;
    const pz = az + dz * t;
    for (const w of walls) {
      if (px > w.minX && px < w.maxX && pz > w.minZ && pz < w.maxZ) return false;
    }
  }
  return true;
}