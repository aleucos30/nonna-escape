import * as THREE from "three";
import { applyDoorPose, buildLevel, collideMove, effectiveWalls, type InteriorDoor, type HidingSpot, type LevelData } from "./level";
import { Nonna } from "./nonna";
import {
  playDoorSlam,
  playFootstep,
  playGlitch,
  playPressureWhistle,
  speak,
  startAmbient,
  startRoomSounds,
  stopAmbient,
} from "./audio";
import type { SlangToken } from "./memes";

const NONNA_LINES = [
  "Mangia.",
  "Mangi poco!",
  "Dove vai?",
  "Ti ho visto!",
  "Sempre di corsa!",
  "Mangia prima!",
  "Ti ho fatto le polpette.",
];

export interface GameCallbacks {
  onStaminaChange: (v: number) => void;
  onGuiltChange: (v: number) => void;
  onHasKeyChange: (v: boolean) => void;
  onSubtitle: (text: string) => void;
  onCaught: () => void;
  onEscaped: () => void;
  onMemeInventory: (words: string[]) => void;
  onMemeCooldown: (frac: number) => void;
  onGlitch: () => void;
  onPopup: (text: string) => void;
  onMinimap: (s: MinimapState) => void;
  onInteractLabel: (label: string) => void;
  onSlangInventory?: (tokens: SlangToken[]) => void;
}

export interface MinimapState {
  px: number;
  pz: number;
  nx: number;
  nz: number;
  nonnaVisible: boolean;
  keyX: number;
  keyZ: number;
  keySeen: boolean;
  hasKey: boolean;
}

export class Game {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  level!: LevelData;
  nonna!: Nonna;
  keyMesh!: THREE.Object3D;
  doorMesh!: THREE.Object3D;

  private container: HTMLElement;
  private cb: GameCallbacks;

  // player state
  private yaw = 0;
  private pitch = 0;
  private pos = new THREE.Vector3();
  private velocityY = 0;
  private radius = 0.3;
  private eyeHeight = 1.6;
  private hasKey = false;
  private stamina = 100;
  private guilt = 0;

  private keys: Record<string, boolean> = {};
  private running = false;
  private paused = false;
  private dead = false;
  private last = 0;
  private raf = 0;

  // Touch / external input
  private moveX = 0; // -1..1
  private moveY = 0; // -1..1 (forward positive)
  private sprinting = false;
  private hiding = false;
  private memeInventory: string[] = [];
  private slangInventory: SlangToken[] = [];
  private memeCooldown = 0;
  private sprintNoiseTimer = 0;
  private envEventTimer = 6;
  private footstepTimer = 0;
  private keySeen = false;
  private minimapTimer = 0;
  private interactLabel = "";
  private dyingTimer = 0; // counts up after die() for camera tilt-to-Nonna
  private dyingTargetYaw = 0;

  // bound handlers (for clean removal)
  private onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement !== this.renderer.domElement) return;
    this.look(e.movementX, e.movementY);
  };
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === "KeyE") this.tryInteract();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };
  private onResize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  constructor(container: HTMLElement, cb: GameCallbacks) {
    this.container = container;
    this.cb = cb;

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
    // PS1-ish: low internal resolution, nearest neighbor upscale
    this.renderer.setPixelRatio(0.5);
    this.renderer.setSize(container.clientWidth, container.clientHeight, false);
    this.renderer.domElement.style.imageRendering = "pixelated";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1014);
    this.scene.fog = new THREE.Fog(0x1a1014, 7, 22);

    this.camera = new THREE.PerspectiveCamera(
      75,
      container.clientWidth / container.clientHeight,
      0.05,
      60,
    );

    this.reset();

    window.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);

    // No pointer lock on mobile — touch handlers in React layer drive look/move.
  }

  // ---- Public input API (called from React touch controls) ----
  setMove(x: number, y: number) {
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveY = Math.max(-1, Math.min(1, y));
  }
  look(dx: number, dy: number) {
    this.yaw -= dx * 0.005;
    this.pitch -= dy * 0.005;
    this.pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.pitch));
  }
  setSprint(v: boolean) {
    this.sprinting = v;
  }
  setHiding(v: boolean) {
    // Hiding is only valid when near a hiding spot.
    if (v) {
      const spot = this.nearestHidingSpot();
      if (!spot) return;
    }
    this.hiding = v;
  }
  isHiding() {
    return this.hiding;
  }
  interact() {
    this.tryInteract();
  }

  useMeme() {
    if (this.dead || this.paused) return;
    if (this.slangInventory.length === 0 || this.memeCooldown > 0) return;
    const token = this.slangInventory.shift()!;
    this.memeInventory = this.slangInventory.map((t) => t.word);
    this.cb.onMemeInventory([...this.memeInventory]);
    this.cb.onSlangInventory?.([...this.slangInventory]);
    this.memeCooldown = 5;
    // Apply effect
    let label = "";
    switch (token.effect) {
      case "freeze":
        this.nonna.freeze(token.amount);
        label = `"${token.word.toUpperCase()}!" — Nonna bloccata ${token.amount}s`;
        break;
      case "guilt":
        this.guilt = Math.max(0, this.guilt - token.amount);
        this.cb.onGuiltChange(this.guilt);
        label = `"${token.word.toUpperCase()}!" — Senso di colpa −${token.amount}`;
        break;
      case "energy":
        this.stamina = Math.min(100, this.stamina + token.amount);
        this.cb.onStaminaChange(this.stamina);
        label = `"${token.word.toUpperCase()}!" — Energia +${token.amount}`;
        break;
    }
    playGlitch();
    this.cb.onGlitch();
    this.cb.onPopup(label);
    speak(token.word);
  }

  reset() {
    // clear scene
    while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
    this.scene.background = new THREE.Color(0x1a1014);
    this.scene.fog = new THREE.Fog(0x1a1014, 7, 22);

    this.level = buildLevel(this.scene);
    this.keyMesh = this.scene.getObjectByName("key")!;
    this.doorMesh = this.scene.getObjectByName("door")!;
    this.nonna = new Nonna(this.scene, this.level.nonnaSpawn);

    this.pos.copy(this.level.spawn);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.hasKey = false;
    this.stamina = 100;
    this.guilt = 0;
    this.memeInventory = [];
    this.slangInventory = [];
    this.memeCooldown = 0;
    this.envEventTimer = 6;
    this.dead = false;
    this.keySeen = false;
    this.cb.onStaminaChange(this.stamina);
    this.cb.onGuiltChange(this.guilt);
    this.cb.onHasKeyChange(false);
    this.cb.onMemeInventory([]);
    this.cb.onSlangInventory?.([]);
    this.cb.onMemeCooldown(0);
    this.emitMinimap();
  }

  start() {
    if (this.running) return;
    this.running = true;
    startAmbient();
    startRoomSounds();
    this.last = performance.now();
    this.loop();
  }

  setPaused(v: boolean) {
    this.paused = v;
    if (v && document.pointerLockElement) document.exitPointerLock();
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("mousemove", this.onMouseMove);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    stopAmbient();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container)
      this.container.removeChild(this.renderer.domElement);
  }

  private tryInteract() {
    if (this.dead || this.paused) return;
    // Hiding toggle takes priority when near a spot
    if (this.hiding) {
      this.hiding = false;
      this.cb.onSubtitle("");
      return;
    }
    const hide = this.nearestHidingSpot();
    if (hide) {
      this.hiding = true;
      this.cb.onSubtitle(`[ Nascosto: ${hide.label} ]`);
      return;
    }
    // Door toggle
    const door = this.nearestDoor();
    if (door) {
      door.open = !door.open;
      applyDoorPose(door);
      if (!door.open) {
        // SLAM — noise attracts Nonna
        playDoorSlam();
        this.nonna.hear(door.pos.x, door.pos.z);
        this.cb.onSubtitle("[ * SBAM * ]");
        setTimeout(() => this.cb.onSubtitle(""), 1200);
      } else {
        this.cb.onSubtitle("[ porta aperta ]");
        setTimeout(() => this.cb.onSubtitle(""), 800);
      }
      return;
    }
    // Meme pickup first (closest within range)
    for (const m of this.level.memes) {
      if (!m.mesh.parent) continue;
      const d = m.mesh.position.distanceTo(this.pos);
      if (d < 1.4) {
        this.scene.remove(m.mesh);
        this.scene.remove(m.light);
        this.slangInventory.push(m.token);
        this.memeInventory = this.slangInventory.map((t) => t.word);
        this.cb.onMemeInventory([...this.memeInventory]);
        this.cb.onSlangInventory?.([...this.slangInventory]);
        const sigil =
          m.token.effect === "freeze" ? "❄" : m.token.effect === "guilt" ? "💧" : "⚡";
        this.cb.onPopup(`${sigil} ${m.token.word.toUpperCase()}`);
        return;
      }
    }
    if (!this.hasKey) {
      const d = this.keyMesh.position.distanceTo(this.pos);
      if (d < 1.5) {
        this.hasKey = true;
        this.scene.remove(this.keyMesh);
        this.cb.onHasKeyChange(true);
        this.cb.onSubtitle("[ Hai preso la chiave! ]");
        this.addGuilt(20);
        setTimeout(() => this.cb.onSubtitle(""), 2500);
        // LOUD noise event: clatter that attracts Nonna to the key location
        playDoorSlam();
        this.nonna.hear(this.keyMesh.position.x, this.keyMesh.position.z);
        this.cb.onGlitch();
      }
    } else {
      const d = this.doorMesh.position.distanceTo(this.pos);
      if (d < 1.6) {
        this.cb.onSubtitle("[ Sei scappato dalla casa della Nonna! ]");
        this.cb.onEscaped();
      }
    }
  }

  private addGuilt(v: number) {
    this.guilt = Math.min(100, this.guilt + v);
    this.cb.onGuiltChange(this.guilt);
  }

  private nearestDoor(): InteriorDoor | null {
    let best: InteriorDoor | null = null;
    let bestD = 1.6;
    for (const d of this.level.doors) {
      const dist = Math.hypot(d.pos.x - this.pos.x, d.pos.z - this.pos.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }
  private nearestHidingSpot(): HidingSpot | null {
    let best: HidingSpot | null = null;
    let bestD = Infinity;
    for (const h of this.level.hidingSpots) {
      const dist = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z);
      if (dist < h.radius && dist < bestD) { bestD = dist; best = h; }
    }
    return best;
  }
  private updateInteractLabel() {
    let label = "";
    if (this.hiding) label = "ESCI";
    else {
      const hide = this.nearestHidingSpot();
      if (hide) label = `NASCONDITI (${hide.label})`;
      else {
        const door = this.nearestDoor();
        if (door) label = door.open ? "CHIUDI" : "APRI";
        else {
          // meme/key/door logic
          for (const m of this.level.memes) {
            if (m.mesh.parent && m.mesh.position.distanceTo(this.pos) < 1.4) {
              label = `PRENDI ${m.word.toUpperCase()}`;
              break;
            }
          }
          if (!label) {
            if (!this.hasKey && this.keyMesh && this.keyMesh.position.distanceTo(this.pos) < 1.5) {
              label = "PRENDI CHIAVE";
            } else if (this.hasKey && this.doorMesh && this.doorMesh.position.distanceTo(this.pos) < 1.6) {
              label = "ESCI DI CASA";
            } else {
              label = "PRENDI";
            }
          }
        }
      }
    }
    if (label !== this.interactLabel) {
      this.interactLabel = label;
      this.cb.onInteractLabel(label);
    }
  }

  private loop = () => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused && !this.dead) this.update(dt);
    else if (this.dead) this.updateDying(dt);
    this.renderer.render(this.scene, this.camera);
  };

  // Smoothly rotate the camera toward Nonna during the jumpscare window.
  private updateDying(dt: number) {
    this.dyingTimer += dt;
    // Lerp yaw toward target
    let diff = this.dyingTargetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8);
    // Camera leans toward her (slight pitch down + dolly in)
    this.pitch = THREE.MathUtils.lerp(this.pitch, -0.15, Math.min(1, dt * 6));
    this.camera.position.set(this.pos.x, this.eyeHeight, this.pos.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    // Make Nonna sprite balloon toward the camera for the zoom-in scream
    const s = 1 + Math.min(2.5, this.dyingTimer * 3.5);
    this.nonna.sprite.scale.setScalar(s);
  }

  private update(dt: number) {
    // Combine touch + keyboard input
    const kFwd = (this.keys["KeyW"] ? 1 : 0) - (this.keys["KeyS"] ? 1 : 0);
    const kStrafe = (this.keys["KeyD"] ? 1 : 0) - (this.keys["KeyA"] ? 1 : 0);
    let fwd = kFwd || this.moveY;
    let strafe = kStrafe || this.moveX;
    const mag = Math.hypot(fwd, strafe);
    if (mag > 1) { fwd /= mag; strafe /= mag; }
    const wantsRun =
      !!this.keys["ShiftLeft"] || !!this.keys["ShiftRight"] || this.sprinting;
    const moving = Math.abs(fwd) + Math.abs(strafe) > 0.05;
    // Cannot move while hiding
    const effFwd = this.hiding ? 0 : fwd;
    const effStrafe = this.hiding ? 0 : strafe;
    const running = wantsRun && moving && this.stamina > 0 && !this.hiding;
    // Guilt slows player up to 35%
    const guiltSlow = 1 - (this.guilt / 100) * 0.35;
    const speed = (running ? 4.8 : 2.6) * guiltSlow;

    if (running) {
      this.stamina = Math.max(0, this.stamina - 25 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 12 * dt);
    }
    this.cb.onStaminaChange(this.stamina);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // forward vector (camera looks down -Z when yaw=0)
    const fx = -sinY * effFwd + cosY * effStrafe;
    const fz = -cosY * effFwd - sinY * effStrafe;
    const len = Math.hypot(fx, fz) || 1;
    const nx = this.pos.x + (fx / len) * speed * dt;
    const nz = this.pos.z + (fz / len) * speed * dt;
    const [rx, rz] = collideMove(this.pos.x, this.pos.z, nx, nz, this.radius, effectiveWalls(this.level));
    this.pos.x = rx;
    this.pos.z = rz;

    // head bob (subtle)
    const bob = moving ? Math.sin(performance.now() * 0.012) * 0.04 : 0;
    this.camera.position.set(this.pos.x, this.eyeHeight + bob, this.pos.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // Nonna update
    const facing = new THREE.Vector3(-sinY, 0, -cosY);
    // Guilt makes Nonna more aggressive
    this.nonna.aggression = 1 + (this.guilt / 100) * 0.4;
    this.nonna.update(dt, this.pos, facing, this.level, this.hiding, () => {
      const line = NONNA_LINES[Math.floor(Math.random() * NONNA_LINES.length)];
      speak(line);
      this.cb.onSubtitle(`Nonna: "${line}"`);
      setTimeout(() => this.cb.onSubtitle(""), 3000);
    });

    // Animate key
    if (this.keyMesh.parent) {
      this.keyMesh.rotation.y += dt * 2;
      this.keyMesh.position.y = 0.15 + Math.sin(performance.now() * 0.003) * 0.03;
    }

    // Animate level props (TV static, flicker light, clock hands)
    this.level.tick(dt, performance.now());

    // If Nonna is chasing — accumulate guilt
    if (this.nonna.state === "chase") {
      this.addGuilt(8 * dt);
    }

    // Meme cooldown
    if (this.memeCooldown > 0) {
      this.memeCooldown = Math.max(0, this.memeCooldown - dt);
      this.cb.onMemeCooldown(this.memeCooldown / 5);
    }

    // Sprinting emits noise + footsteps
    if (running) {
      this.sprintNoiseTimer -= dt;
      if (this.sprintNoiseTimer <= 0) {
        this.sprintNoiseTimer = 1.2;
        this.nonna.hear(this.pos.x, this.pos.z);
      }
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.32;
        playFootstep();
      }
    }

    // Random environmental horror events
    this.envEventTimer -= dt;
    if (this.envEventTimer <= 0) {
      this.envEventTimer = 8 + Math.random() * 10;
      const roll = Math.random();
      if (roll < 0.4) {
        playDoorSlam();
        this.cb.onSubtitle("[ * SLAM * ]");
        setTimeout(() => this.cb.onSubtitle(""), 1500);
      } else if (roll < 0.7) {
        playFootstep();
        this.cb.onSubtitle("[ ...passi nel corridoio... ]");
        setTimeout(() => this.cb.onSubtitle(""), 2000);
      } else {
        this.cb.onGlitch();
      }
    }

    // Catch check
    const dd = this.nonna.group.position.distanceTo(this.pos);
    if (dd < 0.9 && !this.hiding) {
      this.die();
    }

    // Track if player has seen the key (LOS + close enough)
    if (!this.keySeen && this.keyMesh.parent) {
      const kd = this.keyMesh.position.distanceTo(this.pos);
      if (kd < 5) {
        // simple wall check via line of sight using level walls
        const visible = require_los(this.pos.x, this.pos.z, this.keyMesh.position.x, this.keyMesh.position.z, this.level.walls);
        if (visible) this.keySeen = true;
      }
    }

    // Throttled minimap emission (~10 Hz)
    this.minimapTimer -= dt;
    if (this.minimapTimer <= 0) {
      this.minimapTimer = 0.1;
      this.emitMinimap();
      this.updateInteractLabel();
    }
  }

  private emitMinimap() {
    const np = this.nonna?.group.position;
    const kp = this.keyMesh?.position;
    const visible = this.nonna
      ? this.nonna.state === "chase" || this.nonna.state === "investigate"
      : false;
    this.cb.onMinimap({
      px: this.pos.x,
      pz: this.pos.z,
      nx: np ? np.x : 0,
      nz: np ? np.z : 0,
      nonnaVisible: visible,
      keyX: kp ? kp.x : 0,
      keyZ: kp ? kp.z : 0,
      keySeen: this.keySeen,
      hasKey: this.hasKey,
    });
  }

  private die() {
    if (this.dead) return;
    this.dead = true;
    // Aim the camera at Nonna for the jumpscare.
    const ndx = this.nonna.group.position.x - this.pos.x;
    const ndz = this.nonna.group.position.z - this.pos.z;
    this.dyingTargetYaw = Math.atan2(-ndx, -ndz);
    this.dyingTimer = 0;
    if (document.pointerLockElement) document.exitPointerLock();
    playPressureWhistle(1.8);
    speak("MANGIA!!!");
    this.cb.onCaught();
  }
}

// Local LOS helper that defers to level's exported function to avoid extra imports above.
import { hasLineOfSight as _hasLOS } from "./level";
function require_los(ax: number, az: number, bx: number, bz: number, walls: import("./level").Wall[]) {
  return _hasLOS(ax, az, bx, bz, walls);
}