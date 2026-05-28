import * as THREE from "three";

// Small helpers for building PS1-style props.
// Each builder returns the mesh (and optionally an updater for animation).

export interface Tickable {
  tick: (dt: number, time: number) => void;
}

function flat(color: number, emissive = 0x000000) {
  return new THREE.MeshLambertMaterial({ color, emissive, flatShading: true });
}

// Old CRT television with animated static texture.
export function buildTV(scene: THREE.Scene, x: number, y: number, z: number, rotY = 0): Tickable {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.9), flat(0x2a2a2a));
  body.position.y = 0.45;
  group.add(body);

  // Antenna
  const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4), flat(0x888888));
  a1.position.set(-0.25, 1.2, 0);
  a1.rotation.z = 0.5;
  group.add(a1);
  const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4), flat(0x888888));
  a2.position.set(0.25, 1.2, 0);
  a2.rotation.z = -0.5;
  group.add(a2);

  // Static screen (canvas texture)
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.7),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  screen.position.set(0, 0.5, 0.46);
  group.add(screen);

  // Glow light
  const light = new THREE.PointLight(0xbfd6ff, 0.6, 3.5);
  light.position.set(0, 0.6, 0.6);
  group.add(light);

  scene.add(group);

  let acc = 0;
  return {
    tick: (dt) => {
      acc += dt;
      if (acc < 0.06) return;
      acc = 0;
      const img = ctx.createImageData(canvas.width, canvas.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      tex.needsUpdate = true;
      light.intensity = 0.4 + Math.random() * 0.4;
    },
  };
}

// Wall-mounted framed picture (religious or family). Renders a tiny canvas image.
export function buildFramedPicture(
  scene: THREE.Scene,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    w?: number;
    h?: number;
    kind: "cross" | "madonna" | "family" | "jesus";
  },
) {
  const w = opts.w ?? 0.6;
  const h = opts.h ?? 0.8;
  const group = new THREE.Group();
  group.position.set(opts.x, opts.y, opts.z);
  group.rotation.y = opts.rotY;

  // Frame
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.04),
    flat(0x4a2a10),
  );
  group.add(frame);

  // Picture canvas
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e8d8a8";
  ctx.fillRect(0, 0, 64, 96);

  if (opts.kind === "cross") {
    ctx.fillStyle = "#3a1a08";
    ctx.fillRect(28, 14, 8, 70);
    ctx.fillRect(16, 28, 32, 8);
  } else if (opts.kind === "madonna") {
    ctx.fillStyle = "#6a8acb"; // robe
    ctx.fillRect(14, 36, 36, 50);
    ctx.fillStyle = "#f0c89a"; // face
    ctx.fillRect(22, 18, 20, 22);
    ctx.fillStyle = "#ffe070"; // halo
    ctx.fillRect(20, 12, 24, 4);
    ctx.fillStyle = "#000";
    ctx.fillRect(26, 26, 3, 3);
    ctx.fillRect(35, 26, 3, 3);
  } else if (opts.kind === "jesus") {
    ctx.fillStyle = "#7a4a20";
    ctx.fillRect(14, 28, 36, 26); // hair
    ctx.fillStyle = "#f0c89a";
    ctx.fillRect(20, 32, 24, 30); // face
    ctx.fillStyle = "#000";
    ctx.fillRect(25, 42, 3, 3);
    ctx.fillRect(36, 42, 3, 3);
    ctx.fillRect(28, 52, 8, 2); // beard line
    ctx.fillStyle = "#ffd84a";
    ctx.beginPath();
    ctx.arc(32, 30, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0c89a";
    ctx.fillRect(20, 32, 24, 30);
  } else {
    // family — three blocky figures
    ctx.fillStyle = "#88aacc";
    ctx.fillRect(0, 0, 64, 60);
    ctx.fillStyle = "#2a1a10";
    ctx.fillRect(8, 40, 14, 40);
    ctx.fillRect(26, 36, 14, 44);
    ctx.fillRect(44, 44, 12, 36);
    ctx.fillStyle = "#f0c89a";
    ctx.fillRect(10, 30, 10, 10);
    ctx.fillRect(28, 24, 10, 10);
    ctx.fillRect(46, 34, 8, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const pic = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  pic.position.z = 0.025;
  group.add(pic);
  scene.add(group);
}

// Cupboard (closed). Just a visual + collision box.
export function buildCupboard(
  scene: THREE.Scene,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(0x6a4a2a));
  body.position.set(x, h / 2, z);
  scene.add(body);
  // Doors (front face)
  const doors = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.95, h * 0.9, 0.04),
    flat(0x4a2a10),
  );
  doors.position.set(x, h / 2, z + d / 2 + 0.025);
  scene.add(doors);
  // Handles
  const handleMat = flat(0xcccccc);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), handleMat);
  hl.position.set(x - w * 0.2, h / 2, z + d / 2 + 0.08);
  scene.add(hl);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), handleMat);
  hr.position.set(x + w * 0.2, h / 2, z + d / 2 + 0.08);
  scene.add(hr);
}

// Plastic checkered tablecloth — flat plane on top of the kitchen table.
export function buildTablecloth(scene: THREE.Scene, x: number, y: number, z: number, w: number, d: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? "#c8302a" : "#f4e9d8";
      ctx.fillRect(i * 8, j * 8, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshLambertMaterial({ map: tex, flatShading: true }),
  );
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.set(x, y + 0.001, z);
  scene.add(cloth);
}

// Ticking analog wall clock with rotating hands.
export function buildWallClock(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  rotY: number,
): Tickable {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 0.04, 12),
    flat(0xeeeae0),
  );
  face.rotation.x = Math.PI / 2;
  group.add(face);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.025, 6, 16),
    flat(0x222222),
  );
  group.add(rim);

  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.13, 0.01),
    flat(0x000000),
  );
  hourHand.position.z = 0.03;
  hourHand.geometry.translate(0, 0.06, 0);
  group.add(hourHand);

  const minHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.2, 0.01),
    flat(0x000000),
  );
  minHand.position.z = 0.035;
  minHand.geometry.translate(0, 0.1, 0);
  group.add(minHand);

  const secHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.22, 0.005),
    flat(0xcc1a1a),
  );
  secHand.position.z = 0.04;
  secHand.geometry.translate(0, 0.11, 0);
  group.add(secHand);

  scene.add(group);

  return {
    tick: (_dt, time) => {
      const secs = time / 1000;
      // Snap the second hand each tick (ticking feel)
      const tickSec = Math.floor(secs);
      secHand.rotation.z = -(tickSec % 60) * (Math.PI / 30);
      minHand.rotation.z = -((secs / 60) % 60) * (Math.PI / 30);
      hourHand.rotation.z = -((secs / 3600) % 12) * (Math.PI / 6);
    },
  };
}

// A wall-mounted light switch (purely decorative — no collision).
export function buildSwitch(scene: THREE.Scene, x: number, y: number, z: number, rotY: number) {
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.18, 0.02),
    flat(0xeeeae0),
  );
  plate.position.set(x, y, z);
  plate.rotation.y = rotY;
  scene.add(plate);
  const toggle = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.08, 0.025),
    flat(0xcccccc),
  );
  toggle.position.set(x, y, z);
  toggle.rotation.y = rotY;
  // push out a bit along the normal of the plate
  toggle.position.x += Math.sin(rotY) * 0.02;
  toggle.position.z += Math.cos(rotY) * 0.02;
  scene.add(toggle);
}

// Refrigerator — tall white-ish box.
export function buildFridge(scene: THREE.Scene, x: number, z: number) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.7), flat(0xeae2d0));
  body.position.set(x, 1.0, z);
  scene.add(body);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.95, 0.04),
    flat(0xdcd2bc),
  );
  door.position.set(x, 1.0, z + 0.37);
  scene.add(door);
  // handle
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.5, 0.04),
    flat(0x444444),
  );
  handle.position.set(x + 0.3, 1.2, z + 0.41);
  scene.add(handle);
  // little magnet sticker
  const sticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.12),
    flat(0xff3a3a, 0x220000),
  );
  sticker.position.set(x - 0.15, 1.5, z + 0.4);
  scene.add(sticker);
}

// Coffee table with crocheted lace doily on top — classic Italian living room piece.
export function buildDoilyTable(
  scene: THREE.Scene,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(0x3a2010));
  body.position.set(x, h / 2, z);
  scene.add(body);
  // Legs (visual only)
  const legMat = flat(0x2a1808);
  for (const [ox, oz] of [
    [-w / 2 + 0.05, -d / 2 + 0.05],
    [w / 2 - 0.05, -d / 2 + 0.05],
    [-w / 2 + 0.05, d / 2 - 0.05],
    [w / 2 - 0.05, d / 2 - 0.05],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), legMat);
    leg.position.set(x + ox, h / 2 - 0.02, z + oz);
    scene.add(leg);
  }
  // Doily — radial cream lace pattern on a transparent plane
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "#fff4e0";
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  // scallop edge
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // lace holes
  ctx.fillStyle = "rgba(0,0,0,0)";
  ctx.globalCompositeOperation = "destination-out";
  for (let r = 6; r < 26; r += 6) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const doily = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.min(w, d) * 0.95, Math.min(w, d) * 0.95),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05 }),
  );
  doily.rotation.x = -Math.PI / 2;
  doily.position.set(x, h + 0.002, z);
  scene.add(doily);
}

// Copper umbrella stand — narrow polished cylinder with a couple of umbrellas poking out.
export function buildUmbrellaStand(scene: THREE.Scene, x: number, _yIgnored: number, z: number) {
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8),
    new THREE.MeshLambertMaterial({ color: 0xb87333, emissive: 0x3a1a04, flatShading: true }),
  );
  stand.position.set(x, 0.275, z);
  scene.add(stand);
  // rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.025, 6, 12),
    new THREE.MeshLambertMaterial({ color: 0xd8945a, flatShading: true }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(x, 0.55, z);
  scene.add(rim);
  // umbrella shafts (two)
  for (const [ox, oz, tilt, color] of [
    [-0.05, 0.02, 0.18, 0x1a1a3a],
    [0.06, -0.04, -0.15, 0x3a1a1a],
  ] as const) {
    const um = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5),
      flat(0x1a1a1a),
    );
    um.position.set(x + ox, 0.85, z + oz);
    um.rotation.z = tilt;
    scene.add(um);
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 6, 6),
      flat(color),
    );
    handle.position.set(x + ox + Math.sin(tilt) * 0.45, 1.28, z + oz);
    scene.add(handle);
  }
}

// Classic Italian straw-bottomed chair ("sedia spagliata"): wooden frame + woven seat.
export function buildStrawChair(scene: THREE.Scene, x: number, z: number, rotY: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const wood = flat(0x5a3416);
  // Four legs
  for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), wood);
    leg.position.set(ox, 0.25, oz);
    group.add(leg);
  }
  // Woven straw seat
  const seatCanvas = document.createElement("canvas");
  seatCanvas.width = seatCanvas.height = 32;
  const sc = seatCanvas.getContext("2d")!;
  sc.fillStyle = "#d4a64a";
  sc.fillRect(0, 0, 32, 32);
  sc.strokeStyle = "#8a6a2a";
  sc.lineWidth = 1;
  for (let i = 0; i < 32; i += 3) {
    sc.beginPath(); sc.moveTo(0, i); sc.lineTo(32, i); sc.stroke();
    sc.beginPath(); sc.moveTo(i, 0); sc.lineTo(i, 32); sc.stroke();
  }
  const seatTex = new THREE.CanvasTexture(seatCanvas);
  seatTex.magFilter = THREE.NearestFilter;
  seatTex.minFilter = THREE.NearestFilter;
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.05, 0.5),
    new THREE.MeshLambertMaterial({ map: seatTex, flatShading: true }),
  );
  seat.position.y = 0.5;
  group.add(seat);
  // Backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.05), wood);
  back.position.set(0, 0.78, -0.22);
  group.add(back);
  // Two horizontal slats on back
  for (const y of [0.65, 0.85]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.03), flat(0x7a4a20));
    slat.position.set(0, y, -0.22);
    group.add(slat);
  }

  scene.add(group);
}