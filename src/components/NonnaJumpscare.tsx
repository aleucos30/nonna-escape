import { useEffect, useRef } from "react";
import { drawHead } from "@/game/nonnaArt";

// Full-screen cartoon Nonna face — shown during the catch sequence.
// Includes the floating drool-dripping dentures and the sauce-loaded wooden spoon.
export function NonnaJumpscare() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = 320;
    const H = 320;
    canvas.width = W;
    canvas.height = H;
    // Deep blood-red background with vignette
    const grad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 220);
    grad.addColorStop(0, "#7a0808");
    grad.addColorStop(1, "#1a0202");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // The screaming face — fills the screen
    drawHead(ctx, W / 2, 150, 3.8, "scream");

    // ----- Floating dentures detached from the mouth, drooling -----
    const dx = 70, dy = 270;
    ctx.fillStyle = "#fff8dc";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    // gum line
    ctx.beginPath();
    ctx.ellipse(dx, dy, 36, 12, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb8b8";
    ctx.fill();
    ctx.stroke();
    // teeth row
    ctx.fillStyle = "#fff8dc";
    for (let i = -4; i <= 4; i++) {
      const tx = dx + i * 7 + Math.sin(i * 1.3) * 2;
      const ty = dy - 4 + Math.cos(i * 0.6) * 2;
      ctx.beginPath();
      ctx.rect(tx - 3, ty, 6, 9);
      ctx.fill();
      ctx.stroke();
    }
    // drool strings from dentures
    ctx.strokeStyle = "rgba(220,240,255,0.9)";
    ctx.lineWidth = 3;
    for (const ox of [-22, -6, 12, 28]) {
      ctx.beginPath();
      ctx.moveTo(dx + ox, dy + 6);
      ctx.quadraticCurveTo(dx + ox + 3, dy + 24, dx + ox - 2, dy + 42);
      ctx.stroke();
    }
    // drool blob at end
    ctx.fillStyle = "rgba(220,240,255,0.85)";
    for (const [ox, oy] of [[-24, 44], [-8, 46], [10, 44], [26, 46]]) {
      ctx.beginPath();
      ctx.ellipse(dx + ox, dy + oy, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ----- Giant sauce-loaded wooden spoon swinging in from the right -----
    ctx.save();
    ctx.translate(W - 70, 250);
    ctx.rotate(-0.7);
    // handle
    ctx.fillStyle = "#a87340";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(-110, -8, 120, 16);
    ctx.fill();
    ctx.stroke();
    // spoon bowl
    ctx.beginPath();
    ctx.ellipse(30, 0, 30, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // tomato sauce in bowl
    ctx.fillStyle = "#c81818";
    ctx.beginPath();
    ctx.ellipse(30, -4, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // sauce drips
    for (const [dxs, dys, r] of [[10, 22, 5], [22, 30, 6], [38, 28, 4], [50, 24, 5]]) {
      ctx.beginPath();
      ctx.ellipse(dxs, dys, r, r * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Red splatter spots scattered
    ctx.fillStyle = "rgba(180,0,0,0.7)";
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = 4 + Math.random() * 10;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-[60] flex items-center justify-center bg-black">
      <canvas
        ref={ref}
        className="h-full w-full"
        style={{
          imageRendering: "pixelated",
          objectFit: "cover",
          animation: "jumpscare-shake 0.07s infinite",
        }}
      />
      {/* VHS glitch bars */}
      <div
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, transparent 2px, transparent 5px)",
          animation: "vhs-flicker 0.1s infinite",
        }}
      />
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-3xl font-black tracking-widest text-red-200 crt-text">
        MANGIA!!!
      </div>
    </div>
  );
}