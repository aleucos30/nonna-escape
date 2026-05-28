import * as THREE from "three";

// Italian slang tokens. Each token has a gameplay effect:
//   - freeze : freezes Nonna for N seconds
//   - guilt  : reduces the player's guilt meter
//   - energy : refills stamina + brief sprint boost
export type TokenEffect = "freeze" | "guilt" | "energy";

export interface SlangToken {
  word: string;
  effect: TokenEffect;
  amount: number; // seconds (freeze) or points (guilt/energy)
  color: string;  // chip / pickup tint
}

export const SLANG_TOKENS: SlangToken[] = [
  { word: "Troppo amo",    effect: "energy", amount: 60, color: "#ff7adf" },
  { word: "Sta pullpando", effect: "freeze", amount: 4,  color: "#9bff5a" },
  { word: "Bro",           effect: "guilt",  amount: 25, color: "#7ad6ff" },
  { word: "Amo",           effect: "guilt",  amount: 20, color: "#ff9ec7" },
  { word: "Tipo",          effect: "freeze", amount: 2,  color: "#c9b8ff" },
  { word: "Cringe",        effect: "freeze", amount: 3,  color: "#ffd54a" },
  { word: "Spaccare",      effect: "energy", amount: 80, color: "#ff5a3a" },
  { word: "Stonks",        effect: "energy", amount: 50, color: "#5aff8a" },
  { word: "Vibes",         effect: "guilt",  amount: 30, color: "#a5f3ff" },
  { word: "Gasato",        effect: "energy", amount: 70, color: "#ffa64a" },
  { word: "Sta sclerando", effect: "freeze", amount: 5,  color: "#ff4a4a" },
];

// Compatibility export — kept for any old import sites.
export const MEME_WORDS = SLANG_TOKENS.map((t) => t.word);

export interface MemePickup {
  word: string;
  token: SlangToken;
  mesh: THREE.Mesh;
  light: THREE.PointLight;
}

// Build a small floating neon text plane for a slang token.
export function buildMemePickup(scene: THREE.Scene, token: SlangToken, pos: THREE.Vector3): MemePickup {
  const word = token.word;
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(0,0,0,0)";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Auto-fit text width
  let fontSize = 64;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  do {
    ctx.font = `bold ${fontSize}px 'Courier New', monospace`;
    if (ctx.measureText(word).width <= canvas.width - 20) break;
    fontSize -= 4;
  } while (fontSize > 18);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#1a0033";
  ctx.strokeText(word, canvas.width / 2, 48);
  ctx.fillStyle = token.color;
  ctx.fillText(word, canvas.width / 2, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.26), mat);
  mesh.position.copy(pos);
  mesh.userData.memeWord = word;
  scene.add(mesh);

  const lightColor = new THREE.Color(token.color);
  const light = new THREE.PointLight(lightColor.getHex(), 0.8, 2.6);
  light.position.copy(pos);
  scene.add(light);

  return { word, token, mesh, light };
}