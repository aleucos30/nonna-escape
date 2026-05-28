// Shared 2D cartoon drawing for Nonna. Used by the in-world billboard sprite
// AND by the full-screen jumpscare overlay so the look stays consistent.

export type NonnaPose = "walk" | "alert" | "scream";

// Draw a full-body Nonna onto a 128x192 canvas.
export function drawNonnaBody(ctx: CanvasRenderingContext2D, pose: NonnaPose) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  // ----- Floral dress (bright pink for contrast) -----
  ctx.fillStyle = "#e94f8a";
  // Trapezoid dress
  ctx.beginPath();
  ctx.moveTo(36, 80);
  ctx.lineTo(92, 80);
  ctx.lineTo(108, 168);
  ctx.lineTo(20, 168);
  ctx.closePath();
  ctx.fill();

  // Floral spots
  ctx.fillStyle = "#fff1c2";
  for (const [x, y] of [
    [44, 100], [70, 110], [56, 130], [88, 132], [38, 148], [78, 156],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#3a8a3a";
  for (const [x, y] of [[52, 116], [82, 140], [46, 156]]) {
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Apron
  ctx.fillStyle = "#fff1e0";
  ctx.beginPath();
  ctx.moveTo(52, 90);
  ctx.lineTo(76, 90);
  ctx.lineTo(86, 160);
  ctx.lineTo(42, 160);
  ctx.closePath();
  ctx.fill();

  // Outline dress
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 80);
  ctx.lineTo(20, 168);
  ctx.lineTo(108, 168);
  ctx.lineTo(92, 80);
  ctx.stroke();

  // Arms
  ctx.fillStyle = "#f0c89a";
  ctx.beginPath();
  ctx.ellipse(24, 110, 10, 24, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(104, 110, 10, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Wooden spoon dripping tomato sauce (right hand)
  ctx.fillStyle = "#a87340";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5;
  // handle
  ctx.beginPath();
  ctx.rect(96, 130, 22, 5);
  ctx.fill();
  ctx.stroke();
  // spoon bowl
  ctx.beginPath();
  ctx.ellipse(122, 132, 8, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // tomato sauce on spoon
  ctx.fillStyle = "#c81818";
  ctx.beginPath();
  ctx.ellipse(122, 130, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // dripping droplets
  for (const [dx, dr] of [
    [120, 3], [126, 2.5], [123, 2],
  ]) {
    ctx.beginPath();
    ctx.ellipse(dx, 142 + dr * 2, dr, dr * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hands
  ctx.fillStyle = "#f0c89a";
  ctx.beginPath();
  ctx.arc(22, 134, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(106, 134, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Slippers (oversized brown)
  ctx.fillStyle = "#5a2a14";
  ctx.beginPath();
  ctx.ellipse(44, 178, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(84, 178, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ----- Head -----
  drawHead(ctx, 64, 50, 1, pose);
}

// Draw just the head (also used for jumpscare). cx,cy is head center, scale 1 = ~40px wide.
export function drawHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pose: NonnaPose,
) {
  const s = scale;
  // Messy gray hair (background blob)
  ctx.fillStyle = "#d6d2c8";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 18 * s, 30 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // hair tufts
  for (const [ox, oy, r] of [
    [-26, -22, 6], [-18, -30, 7], [-2, -32, 6],
    [14, -30, 7], [26, -22, 6], [-30, -8, 5], [30, -8, 5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx + ox * s, cy + oy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Face
  ctx.fillStyle = "#f4cfa4";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 26 * s, 30 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wrinkle lines
  ctx.strokeStyle = "#a07a52";
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 18 * s, cy - 2 * s); ctx.lineTo(cx - 12 * s, cy + 2 * s);
  ctx.moveTo(cx + 12 * s, cy + 2 * s); ctx.lineTo(cx + 18 * s, cy - 2 * s);
  ctx.stroke();

  // Angry eyebrows
  ctx.fillStyle = "#3a2a1a";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 18 * s, cy - 14 * s);
  ctx.lineTo(cx - 4 * s, cy - 8 * s);
  ctx.lineTo(cx - 4 * s, cy - 4 * s);
  ctx.lineTo(cx - 18 * s, cy - 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 18 * s, cy - 14 * s);
  ctx.lineTo(cx + 4 * s, cy - 8 * s);
  ctx.lineTo(cx + 4 * s, cy - 4 * s);
  ctx.lineTo(cx + 18 * s, cy - 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Big white eyes
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5 * s;
  const eyeR =
    pose === "scream" ? 9 * s : pose === "alert" ? 8 * s : 7 * s;
  ctx.beginPath();
  ctx.arc(cx - 10 * s, cy - 2 * s, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 10 * s, cy - 2 * s, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pupils — small + bloodshot red ring on scream
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx - 10 * s, cy - 2 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 10 * s, cy - 2 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();

  if (pose === "scream") {
    ctx.strokeStyle = "#c81a1a";
    ctx.lineWidth = 1 * s;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10 * s + Math.cos(a) * 4 * s, cy - 2 * s + Math.sin(a) * 4 * s);
      ctx.lineTo(cx - 10 * s + Math.cos(a) * eyeR, cy - 2 * s + Math.sin(a) * eyeR);
      ctx.moveTo(cx + 10 * s + Math.cos(a) * 4 * s, cy - 2 * s + Math.sin(a) * 4 * s);
      ctx.lineTo(cx + 10 * s + Math.cos(a) * eyeR, cy - 2 * s + Math.sin(a) * eyeR);
      ctx.stroke();
    }
  }

  // Nose
  ctx.strokeStyle = "#a07a52";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 2 * s);
  ctx.quadraticCurveTo(cx + 4 * s, cy + 8 * s, cx, cy + 10 * s);
  ctx.stroke();

  // Mouth
  ctx.fillStyle = "#3a0a0a";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5 * s;
  if (pose === "scream") {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 18 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Row of grotesque false teeth (top)
    ctx.fillStyle = "#fff8dc";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1 * s;
    for (let i = -2; i <= 2; i++) {
      const tx = cx + i * 4 * s;
      ctx.beginPath();
      ctx.rect(tx - 1.6 * s, cy + 10 * s, 3.2 * s, 5 * s);
      ctx.fill();
      ctx.stroke();
    }
    // bottom teeth
    for (let i = -2; i <= 2; i++) {
      const tx = cx + i * 4 * s;
      ctx.beginPath();
      ctx.rect(tx - 1.6 * s, cy + 22 * s, 3.2 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
    }
    // Tongue
    ctx.fillStyle = "#d44";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20 * s, 5 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Drool dripping from chin
    ctx.fillStyle = "rgba(220,240,255,0.85)";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1 * s;
    for (const [ox, oy, r] of [
      [-6, 30, 2.5], [4, 32, 2], [-1, 36, 3],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * s, cy + oy * s, r * s, r * 1.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    if (pose === "alert") {
      // surprised "O" mouth
      ctx.beginPath();
      ctx.arc(cx, cy + 18 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // question mark above head
      ctx.fillStyle = "#ffeb3b";
      ctx.font = `bold ${20 * s}px monospace`;
      ctx.textAlign = "center";
      ctx.fillText("?", cx + 22 * s, cy - 30 * s);
    } else {
      // angry frown
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, cy + 18 * s);
      ctx.quadraticCurveTo(cx, cy + 14 * s, cx + 8 * s, cy + 18 * s);
      ctx.stroke();
    }
  }
}