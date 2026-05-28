import { useEffect, useRef, useState } from "react";
import { Game, type MinimapState } from "@/game/Game";
import type { SlangToken } from "@/game/memes";
import { NonnaJumpscare } from "./NonnaJumpscare";

type Status = "menu" | "playing" | "paused" | "dead" | "escaped";

export function HorrorGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);

  const [status, setStatus] = useState<Status>("menu");
  const [stamina, setStamina] = useState(100);
  const [guilt, setGuilt] = useState(0);
  const [hasKey, setHasKey] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [jumpscare, setJumpscare] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [warning, setWarning] = useState(false);
  const [memes, setMemes] = useState<string[]>([]);
  const [slang, setSlang] = useState<SlangToken[]>([]);
  const [memeCd, setMemeCd] = useState(0);
  const [glitch, setGlitch] = useState(false);
  const [popup, setPopup] = useState("");
  const [interactLabel, setInteractLabel] = useState("PRENDI");
  const [minimap, setMinimap] = useState<MinimapState>({
    px: 0, pz: 0, nx: 0, nz: 0, nonnaVisible: false,
    keyX: 0, keyZ: 0, keySeen: false, hasKey: false,
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const g = new Game(containerRef.current, {
      onStaminaChange: setStamina,
      onGuiltChange: setGuilt,
      onHasKeyChange: setHasKey,
      onSubtitle: setSubtitle,
      onCaught: () => {
        setJumpscare(true);
        setTimeout(() => {
          setJumpscare(false);
          setStatus("dead");
        }, 1200);
      },
      onEscaped: () => setStatus("escaped"),
      onMemeInventory: setMemes,
      onSlangInventory: setSlang,
      onMemeCooldown: setMemeCd,
      onGlitch: () => {
        setGlitch(true);
        setTimeout(() => setGlitch(false), 600);
      },
      onPopup: (text) => {
        setPopup(text);
        setTimeout(() => setPopup(""), 1400);
      },
      onMinimap: setMinimap,
      onInteractLabel: setInteractLabel,
    });
    gameRef.current = g;
    g.start();
    return () => {
      g.dispose();
      gameRef.current = null;
    };
  }, []);

  // Pulse a warning indicator when guilt is high (proxy for "Nonna nearby")
  useEffect(() => {
    setWarning(guilt > 35);
  }, [guilt]);

  // Keep React's hiding state in sync with the game (interact button can also toggle it).
  useEffect(() => {
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!g) return;
      const h = g.isHiding();
      setHiding((prev) => (prev !== h ? h : prev));
    }, 150);
    return () => clearInterval(id);
  }, []);

  function startGame() {
    setStatus("playing");
    gameRef.current?.setPaused(false);
  }

  function retry() {
    gameRef.current?.reset();
    setStatus("playing");
    gameRef.current?.setPaused(false);
    setHiding(false);
  }

  function resume() {
    setStatus("playing");
    gameRef.current?.setPaused(false);
  }

  function pause() {
    setStatus("paused");
    gameRef.current?.setPaused(true);
  }

  function toggleHide() {
    const next = !hiding;
    gameRef.current?.setHiding(next);
    // Reflect what the game actually accepted (gated by proximity to a spot).
    setHiding(gameRef.current?.isHiding() ?? false);
  }

  return (
    <div
      className="relative h-[100dvh] w-screen overflow-hidden bg-black select-none touch-none"
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      <div
        ref={containerRef}
        className={`absolute inset-0 ${jumpscare ? "jumpscare" : ""}`}
      />

      {jumpscare && <NonnaJumpscare />}

      {/* VHS overlay */}
      <div className="vhs-overlay" />

      {/* HUD */}
      {status === "playing" && (
        <>
          {/* Top HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between p-3 text-white crt-text">
            <div className="space-y-2">
              <Minimap state={minimap} />
              <Bar label="ENERGIA" value={stamina} color="bg-green-500" />
              <Bar label="SENSO DI COLPA" value={guilt} color="bg-red-600" />
            </div>
            <div className="flex flex-col items-end gap-1 text-[11px]">
              <div className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
                REC
              </div>
              <div
                className={`mt-1 rounded border px-2 py-1 text-[10px] ${
                  hasKey
                    ? "border-yellow-300 text-yellow-300"
                    : "border-white/40 text-white/60"
                }`}
              >
                🗝️ CHIAVE {hasKey ? "✓" : "—"}
              </div>
              <button
                onClick={pause}
                className="pointer-events-auto mt-1 rounded border border-white/40 bg-black/60 px-3 py-2 text-sm"
                aria-label="Pausa"
              >
                ❚❚
              </button>
            </div>
          </div>

          {/* Warning indicator */}
          {warning && (
            <div className="pointer-events-none absolute left-1/2 top-20 z-40 -translate-x-1/2 animate-pulse rounded bg-red-600/80 px-3 py-1 text-xs font-bold tracking-widest text-white crt-text">
              ⚠ NONNA È VICINA
            </div>
          )}

          {/* Slang token inventory chips (colored by effect) */}
          {slang.length > 0 && (
            <div className="pointer-events-none absolute left-1/2 top-32 z-40 flex max-w-[80%] -translate-x-1/2 flex-wrap justify-center gap-1">
              {slang.map((t, i) => {
                const icon = t.effect === "freeze" ? "❄" : t.effect === "guilt" ? "💧" : "⚡";
                return (
                  <span
                    key={i}
                    className="rounded border bg-black/70 px-2 py-0.5 text-[10px] font-bold tracking-wider crt-text"
                    style={{ borderColor: t.color, color: t.color }}
                  >
                    {icon} {t.word.toUpperCase()}
                  </span>
                );
              })}
            </div>
          )}

          {/* Meme popup ("+ RIZZ", '"SKIBIDI!"') */}
          {popup && (
            <div className="pointer-events-none absolute left-1/2 top-1/3 z-50 -translate-x-1/2 animate-pulse rounded-lg border-2 border-green-400 bg-black/80 px-6 py-3 text-2xl font-black tracking-widest text-green-300 crt-text">
              {popup}
            </div>
          )}

          {/* Glitch flash overlay */}
          {glitch && (
            <div
              className="pointer-events-none absolute inset-0 z-30 mix-blend-screen"
              style={{
                background:
                  "repeating-linear-gradient(90deg, rgba(0,255,128,0.25) 0px, rgba(255,0,255,0.25) 4px, transparent 4px, transparent 8px)",
                animation: "vhs-flicker 0.05s infinite",
              }}
            />
          )}

          {/* Crosshair */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 text-2xl opacity-60">
            +
          </div>

          {/* Subtitle */}
          {subtitle && (
            <div className="pointer-events-none absolute inset-x-4 bottom-44 z-40 mx-auto max-w-md text-center">
              <div className="inline-block bg-black/70 px-3 py-2 text-base text-white crt-text">
                {subtitle}
              </div>
            </div>
          )}

          {/* Hiding overlay */}
          {hiding && (
            <div className="pointer-events-none absolute inset-0 z-30 bg-black/70">
              <div className="absolute left-1/2 top-1/3 -translate-x-1/2 text-center text-white crt-text">
                <div className="text-3xl">🫥</div>
                <div className="text-sm tracking-widest">NASCOSTO</div>
              </div>
            </div>
          )}

          {/* Touch controls */}
          <TouchControls
            onMove={(x, y) => gameRef.current?.setMove(x, y)}
            onLook={(dx, dy) => gameRef.current?.look(dx, dy)}
            onInteract={() => gameRef.current?.interact()}
            onSprintChange={(v) => gameRef.current?.setSprint(v)}
            onHideToggle={toggleHide}
            hiding={hiding}
            onUseMeme={() => gameRef.current?.useMeme()}
            memeCount={memes.length}
            memeCooldown={memeCd}
            interactLabel={interactLabel}
          />
        </>
      )}

      {/* Menus */}
      {status === "menu" && (
        <Overlay>
          <h1 className="crt-text mb-2 text-3xl font-bold tracking-widest text-red-500">
            FUGGI DALLA
          </h1>
          <h1 className="crt-text mb-6 text-4xl font-bold tracking-widest text-red-500">
            NONNA ITALIANA
          </h1>
          <p className="crt-text mb-6 max-w-xs text-center text-xs text-white/80">
            Trova la chiave. Raggiungi la porta. NON farti prendere dalla Nonna.
          </p>
          <div className="crt-text mb-6 max-w-xs space-y-1 text-center text-[10px] text-white/60">
            <div>🕹️ SINISTRA — muoviti</div>
            <div>👆 DESTRA — guarda</div>
            <div>🅰️ PRENDI · 🅱️ CORRI · 🫥 NASCONDITI</div>
          </div>
          <Btn onClick={startGame}>TOCCA PER INIZIARE</Btn>
        </Overlay>
      )}

      {status === "paused" && (
        <Overlay>
          <h2 className="crt-text mb-6 text-2xl text-white">PAUSA</h2>
          <div className="flex flex-col gap-3">
            <Btn onClick={resume}>RIPRENDI</Btn>
            <Btn onClick={retry}>RIPROVA</Btn>
          </div>
        </Overlay>
      )}

      {status === "dead" && (
        <GameOverSauce onRetry={retry} />
      )}

      {status === "escaped" && (
        <Overlay>
          <div className="crt-text mb-2 text-6xl">🏃‍♂️💨</div>
          <h2 className="crt-text mb-2 text-3xl text-green-400">FUGGITO!</h2>
          <p className="crt-text mb-6 text-sm text-white/80">
            Senso di colpa: {Math.round(guilt)}%
          </p>
          <Btn onClick={retry}>GIOCA ANCORA</Btn>
        </Overlay>
      )}
    </div>
  );
}

function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="mb-1 text-[10px] opacity-80">{label}</div>
      <div className="h-2 w-32 border border-white/40 bg-black/40">
        <div className={`h-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

// Minimap: top-down simplified view of the apartment.
// Bounds match level.ts: x in [-10,10], z in [-8,8]
function Minimap({ state }: { state: MinimapState }) {
  const W = 120, H = 96;
  const toX = (x: number) => ((x + 10) / 20) * W;
  const toY = (z: number) => ((z + 8) / 16) * H;
  return (
    <div className="rounded border border-white/40 bg-black/60 p-1">
      <svg width={W} height={H} className="block">
        {/* outer */}
        <rect x={0} y={0} width={W} height={H} fill="#1a1014" stroke="#6a5040" strokeWidth={1} />
        {/* room dividers (south wall of hallway / north wall of hallway) */}
        {/* hallway band z=-1..1 */}
        <rect x={0} y={toY(-1)} width={W} height={toY(1) - toY(-1)} fill="#2a1810" />
        {/* kitchen/living vertical divider at x=-1 (south) */}
        <line x1={toX(-1)} y1={toY(-8)} x2={toX(-1)} y2={toY(-1)} stroke="#6a5040" strokeWidth={1} />
        {/* bathroom/bedroom divider at x=-2 (north) */}
        <line x1={toX(-2)} y1={toY(1)} x2={toX(-2)} y2={toY(8)} stroke="#6a5040" strokeWidth={1} />
        {/* door marker (east wall, center) */}
        <rect x={W - 3} y={toY(-1)} width={3} height={toY(1) - toY(-1)} fill={state.hasKey ? "#ffdd33" : "#5a2a2a"} />
        {/* room labels */}
        <text x={toX(-6)} y={toY(-5)} fill="#a07050" fontSize={7} textAnchor="middle">CUCINA</text>
        <text x={toX(5)} y={toY(-5)} fill="#a07050" fontSize={7} textAnchor="middle">SALOTTO</text>
        <text x={toX(-6)} y={toY(5)} fill="#a07050" fontSize={7} textAnchor="middle">BAGNO</text>
        <text x={toX(4)} y={toY(5)} fill="#a07050" fontSize={7} textAnchor="middle">CAMERA</text>
        {/* key if discovered */}
        {state.keySeen && !state.hasKey && (
          <circle cx={toX(state.keyX)} cy={toY(state.keyZ)} r={3} fill="#ffdd33" stroke="#000" strokeWidth={0.5} />
        )}
        {/* nonna red dot only when chasing/investigating */}
        {state.nonnaVisible && (
          <circle cx={toX(state.nx)} cy={toY(state.nz)} r={3.5} fill="#ff2a2a" stroke="#000" strokeWidth={0.5}>
            <animate attributeName="r" values="3;4.5;3" dur="0.6s" repeatCount="indefinite" />
          </circle>
        )}
        {/* player white dot */}
        <circle cx={toX(state.px)} cy={toY(state.pz)} r={2.5} fill="#fff" stroke="#000" strokeWidth={0.5} />
      </svg>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-6">
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}

function Btn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="crt-text min-w-[200px] rounded border border-red-500/70 bg-black/60 px-6 py-4 text-lg text-red-400 active:bg-red-500/30"
    >
      {children}
    </button>
  );
}

// Blood-sauce game over screen — splatters, dripping crimson, "SEI STATO SGRIDATO!"
function GameOverSauce({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6"
      style={{
        background:
          "radial-gradient(circle at 30% 20%, #8a0e0e 0%, #4a0606 40%, #1a0202 100%)",
      }}
    >
      {/* Drip overlay */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
        style={{
          background:
            "radial-gradient(ellipse 60% 100% at 20% 0%, #5a0808 0%, transparent 60%)," +
            "radial-gradient(ellipse 40% 80% at 75% 0%, #6a0a0a 0%, transparent 60%)," +
            "radial-gradient(ellipse 30% 60% at 50% 0%, #7a0c0c 0%, transparent 70%)",
          filter: "blur(2px)",
        }}
      />
      <div className="relative flex flex-col items-center">
        <div className="crt-text mb-2 text-7xl">🍅</div>
        <h2
          className="crt-text mb-2 text-center text-4xl font-black tracking-widest text-red-200"
          style={{ textShadow: "0 0 14px #ff2020, 2px 2px 0 #2a0000" }}
        >
          SEI STATO
        </h2>
        <h2
          className="crt-text mb-4 text-center text-5xl font-black tracking-widest text-red-100"
          style={{ textShadow: "0 0 18px #ff2a2a, 3px 3px 0 #2a0000" }}
        >
          SGRIDATO!
        </h2>
        <p className="crt-text mb-6 text-sm italic text-red-200/90">
          "MANGIA!!!" — Nonna
        </p>
        <button
          onClick={onRetry}
          className="crt-text min-w-[220px] rounded border-2 border-red-300 bg-red-900/60 px-8 py-4 text-xl font-bold tracking-widest text-red-50 active:bg-red-700/80"
          style={{ textShadow: "1px 1px 0 #2a0000" }}
        >
          RIPROVA
        </button>
      </div>
    </div>
  );
}

// --------------------------------------------------------------
// Touch controls: left virtual joystick + right swipe-look pad +
// action buttons (interact / sprint / hide).
// --------------------------------------------------------------

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onInteract: () => void;
  onSprintChange: (v: boolean) => void;
  onHideToggle: () => void;
  hiding: boolean;
  onUseMeme: () => void;
  memeCount: number;
  memeCooldown: number;
  interactLabel: string;
}

function TouchControls({
  onMove,
  onLook,
  onInteract,
  onSprintChange,
  onHideToggle,
  hiding,
  onUseMeme,
  memeCount,
  memeCooldown,
  interactLabel,
}: TouchControlsProps) {
  const joyRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookLast = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  function handleJoyStart(e: React.PointerEvent) {
    if (joyId.current !== null) return;
    const rect = joyRef.current!.getBoundingClientRect();
    joyCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    joyId.current = e.pointerId;
    updateJoy(e.clientX, e.clientY);
    (e.target as Element).setPointerCapture(e.pointerId);
  }
  function handleJoyMove(e: React.PointerEvent) {
    if (joyId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  }
  function handleJoyEnd(e: React.PointerEvent) {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  }
  function updateJoy(cx: number, cy: number) {
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const max = 50;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, max);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    // Normalize to -1..1; invert Y so up = forward
    onMove(kx / max, -ky / max);
  }

  function handleLookStart(e: React.PointerEvent) {
    if (lookId.current !== null) return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    (e.target as Element).setPointerCapture(e.pointerId);
  }
  function handleLookMove(e: React.PointerEvent) {
    if (lookId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  }
  function handleLookEnd(e: React.PointerEvent) {
    if (lookId.current !== e.pointerId) return;
    lookId.current = null;
  }

  return (
    <>
      {/* Right-side look pad covers most of the screen above the buttons */}
      <div
        ref={lookRef}
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        className="absolute inset-y-0 right-0 z-20 w-1/2"
        style={{ touchAction: "none" }}
      />

      {/* Left thumb virtual joystick */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="absolute bottom-6 left-6 z-50 h-32 w-32 rounded-full border-2 border-white/40 bg-white/10 backdrop-blur-sm"
        style={{ touchAction: "none" }}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40 transition-transform"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>

      {/* Right thumb action buttons */}
      <div className="absolute bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        <button
          onPointerDown={onInteract}
          className="h-24 min-w-[6rem] rounded-full border-2 border-yellow-400/80 bg-yellow-500/20 px-3 text-[11px] font-bold leading-tight text-yellow-200 crt-text active:bg-yellow-500/40"
        >
          {interactLabel || "PRENDI"}
        </button>
        <button
          onPointerDown={onUseMeme}
          disabled={memeCount === 0 || memeCooldown > 0}
          className={`relative h-16 w-16 rounded-full border-2 text-[10px] font-bold crt-text ${
            memeCount > 0 && memeCooldown === 0
              ? "border-green-400 bg-green-500/20 text-green-200 active:bg-green-500/40"
              : "border-white/30 bg-black/40 text-white/40"
          }`}
        >
          MEME
          <span className="absolute -right-1 -top-1 rounded-full bg-green-500 px-1.5 text-[10px] text-black">
            {memeCount}
          </span>
          {memeCooldown > 0 && (
            <span
              className="absolute inset-0 rounded-full bg-black/60"
              style={{ clipPath: `inset(0 0 ${(1 - memeCooldown) * 100}% 0)` }}
            />
          )}
        </button>
        <div className="flex gap-3">
          <button
            onPointerDown={() => onSprintChange(true)}
            onPointerUp={() => onSprintChange(false)}
            onPointerCancel={() => onSprintChange(false)}
            onPointerLeave={() => onSprintChange(false)}
            className="h-16 w-16 rounded-full border-2 border-red-400/80 bg-red-500/20 text-[11px] font-bold text-red-200 crt-text active:bg-red-500/40"
          >
            CORRI
          </button>
          <button
            onPointerDown={onHideToggle}
            className={`h-16 w-16 rounded-full border-2 text-[11px] font-bold crt-text ${
              hiding
                ? "border-blue-300 bg-blue-500/40 text-white"
                : "border-blue-400/80 bg-blue-500/20 text-blue-200 active:bg-blue-500/40"
            }`}
          >
            NASCONDI
          </button>
        </div>
      </div>
    </>
  );
}