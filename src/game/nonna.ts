import * as THREE from "three";
import { collideMove, effectiveWalls, hasLineOfSight, type LevelData, type Wall } from "./level";
import { drawNonnaBody } from "./nonnaArt";

export type NonnaState = "wander" | "investigate" | "chase" | "frozen";

export class Nonna {
  group: THREE.Group;
  sprite!: THREE.Mesh;
  private texWalk!: THREE.CanvasTexture;
  private texAlert!: THREE.CanvasTexture;
  private texScream!: THREE.CanvasTexture;
  private matWalk!: THREE.MeshBasicMaterial;
  private matAlert!: THREE.MeshBasicMaterial;
  private matScream!: THREE.MeshBasicMaterial;
  state: NonnaState = "wander";
  target = new THREE.Vector3();
  wanderTimer = 0;
  speakTimer = 3;
  freezeTimer = 0;
  investigateTimer = 0;
  // Stuck detection — repick target if she barely moves while not chasing.
  private stuckTimer = 0;
  private lastPos = new THREE.Vector3();
  speed = 1.6;
  chaseSpeed = 2.8;
  radius = 0.4;
  sightRange = 10;
  sightAngle = Math.PI / 2.2; // ~80° FOV
  aggression = 1; // multiplier set by guilt

  constructor(scene: THREE.Scene, spawn: THREE.Vector3) {
    this.group = new THREE.Group();
    this.group.position.copy(spawn);

    // 2D billboard cartoon sprite — bright, always lit, recognizable silhouette.
    this.texWalk = makeNonnaTexture("walk");
    this.texAlert = makeNonnaTexture("alert");
    this.texScream = makeNonnaTexture("scream");
    this.matWalk = new THREE.MeshBasicMaterial({
      map: this.texWalk,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    this.matAlert = new THREE.MeshBasicMaterial({
      map: this.texAlert,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    this.matScream = new THREE.MeshBasicMaterial({
      map: this.texScream,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    const planeGeo = new THREE.PlaneGeometry(1.6, 2.4);
    this.sprite = new THREE.Mesh(planeGeo, this.matWalk);
    this.sprite.position.y = 1.2;
    this.group.add(this.sprite);

    // Glow halo so she pops in dark rooms
    const halo = new THREE.PointLight(0xff80a0, 0.6, 3);
    halo.position.set(0, 1.4, 0);
    this.group.add(halo);

    scene.add(this.group);
    this.pickWanderTarget(spawn.x, spawn.z);
  }

  private pickWanderTarget(x: number, z: number, level?: LevelData) {
    // pick a random point within bounds; retry if it lands inside a wall.
    const walls = level ? effectiveWalls(level) : [];
    for (let i = 0; i < 8; i++) {
      const tx = THREE.MathUtils.clamp(x + (Math.random() - 0.5) * 10, -8, 8);
      const tz = THREE.MathUtils.clamp(z + (Math.random() - 0.5) * 10, -6, 6);
      let blocked = false;
      for (const w of walls) {
        if (tx > w.minX - 0.4 && tx < w.maxX + 0.4 && tz > w.minZ - 0.4 && tz < w.maxZ + 0.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.target.set(tx, 0, tz);
        this.wanderTimer = 3 + Math.random() * 3;
        return;
      }
    }
    // fallback: known-safe spot in the hallway
    this.target.set(0, 0, 0);
    this.wanderTimer = 3;
  }

  update(
    dt: number,
    player: THREE.Vector3,
    playerYawDir: THREE.Vector3,
    level: LevelData,
    hidden: boolean,
    onSpeak: () => void,
  ) {
    // Frozen — meme glitch is suppressing her
    if (this.state === "frozen") {
      this.freezeTimer -= dt;
      if (this.freezeTimer <= 0) this.state = "wander";
      // jitter sprite during freeze
      this.sprite.position.x = (Math.random() - 0.5) * 0.1;
      return;
    } else {
      this.sprite.position.x = 0;
    }

    // Sight check
    const dx = player.x - this.group.position.x;
    const dz = player.z - this.group.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const liveWalls = effectiveWalls(level);
    const visible =
      !hidden &&
      dist < this.sightRange &&
      hasLineOfSight(this.group.position.x, this.group.position.z, player.x, player.z, liveWalls);

    // She uses 360° awareness when close; vision cone otherwise
    if (visible) {
      if (dist < 3) this.state = "chase";
      else {
        // is player roughly in front?
        const facing = new THREE.Vector3(
          Math.sin(this.group.rotation.y),
          0,
          Math.cos(this.group.rotation.y),
        );
        const toPlayer = new THREE.Vector3(dx, 0, dz).normalize();
        if (facing.dot(toPlayer) > Math.cos(this.sightAngle)) this.state = "chase";
      }
    } else if (this.state === "chase" && (hidden || dist > 12)) {
      this.state = "investigate";
      this.investigateTimer = 4;
    }

    // Target selection
    if (this.state === "chase") {
      this.target.set(player.x, 0, player.z);
      // Suppress unused-arg warning while keeping API stable
      void playerYawDir;
    } else if (this.state === "investigate") {
      this.investigateTimer -= dt;
      const reached =
        Math.hypot(this.target.x - this.group.position.x, this.target.z - this.group.position.z) <
        0.6;
      if (reached || this.investigateTimer <= 0) {
        this.state = "wander";
        this.pickWanderTarget(this.group.position.x, this.group.position.z, level);
      }
    } else {
      this.wanderTimer -= dt;
      const reached =
        Math.hypot(this.target.x - this.group.position.x, this.target.z - this.group.position.z) <
        0.5;
      if (this.wanderTimer <= 0 || reached) {
        this.pickWanderTarget(this.group.position.x, this.group.position.z, level);
      }
    }

    // Move toward target
    const tx = this.target.x - this.group.position.x;
    const tz = this.target.z - this.group.position.z;
    const tl = Math.hypot(tx, tz) || 1;
    const baseSpeed =
      this.state === "chase"
        ? this.chaseSpeed
        : this.state === "investigate"
          ? this.speed * 1.2
          : this.speed;
    const speed = baseSpeed * this.aggression;
    const vx = (tx / tl) * speed * dt;
    const vz = (tz / tl) * speed * dt;
    const [nx, nz] = collideMove(
      this.group.position.x,
      this.group.position.z,
      this.group.position.x + vx,
      this.group.position.z + vz,
      this.radius,
      liveWalls,
    );
    this.group.position.x = nx;
    this.group.position.z = nz;

    // Stuck detection: if she's not making progress (stuck on a corner), repick.
    const moved = Math.hypot(nx - this.lastPos.x, nz - this.lastPos.z);
    if (moved < 0.01 && this.state !== "chase") {
      this.stuckTimer += dt;
      if (this.stuckTimer > 0.8) {
        this.stuckTimer = 0;
        this.pickWanderTarget(this.group.position.x, this.group.position.z, level);
      }
    } else {
      this.stuckTimer = 0;
    }
    this.lastPos.set(nx, 0, nz);
    // Billboard: always face the player on Y axis so the sprite is visible.
    const fxp = player.x - this.group.position.x;
    const fzp = player.z - this.group.position.z;
    this.sprite.rotation.y = Math.atan2(fxp, fzp);

    // Swap pose based on state
    const targetMat =
      this.state === "chase"
        ? this.matScream
        : this.state === "investigate"
          ? this.matAlert
          : this.matWalk;
    if (this.sprite.material !== targetMat) this.sprite.material = targetMat;

    // Subtle bob while moving
    const bob = Math.sin(performance.now() * 0.008) * 0.04;
    this.sprite.position.y = 1.2 + bob;

    // Speak periodically
    this.speakTimer -= dt;
    if (this.speakTimer <= 0) {
      onSpeak();
      this.speakTimer = 6 + Math.random() * 5;
    }
  }

  // Investigate a noise at (x, z). Stronger noises override existing investigations.
  hear(x: number, z: number) {
    if (this.state === "chase" || this.state === "frozen") return;
    this.target.set(x, 0, z);
    this.state = "investigate";
    this.investigateTimer = 4;
  }

  // Freeze her in place (meme glitch).
  freeze(seconds: number) {
    this.state = "frozen";
    this.freezeTimer = seconds;
    if (this.sprite.material !== this.matAlert) this.sprite.material = this.matAlert;
  }

  // For external use if needed
  static utils = { hasLineOfSight, collideMove } as {
    hasLineOfSight: typeof hasLineOfSight;
    collideMove: (x: number, z: number, nx: number, nz: number, r: number, w: Wall[]) => [number, number];
  };
}

function makeNonnaTexture(pose: "walk" | "alert" | "scream"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  drawNonnaBody(ctx, pose);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}