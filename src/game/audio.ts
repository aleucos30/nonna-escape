// Simple audio: WebAudio ambient drone + speech synthesis for Nonna lines.

let ctx: AudioContext | null = null;
let ambientNodes: { stop: () => void } | null = null;
let roomNodes: { stop: () => void } | null = null;

export function startAmbient() {
  if (ambientNodes) return;
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;

  // Low drone
  const osc1 = c.createOscillator();
  osc1.type = "sawtooth";
  osc1.frequency.value = 55;
  const osc2 = c.createOscillator();
  osc2.type = "sine";
  osc2.frequency.value = 82;

  const gain = c.createGain();
  gain.gain.value = 0.04;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 400;

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);

  // wind noise
  const bufferSize = 2 * c.sampleRate;
  const noiseBuffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) output[i] = (Math.random() * 2 - 1) * 0.5;
  const noise = c.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const noiseFilter = c.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 200;
  const noiseGain = c.createGain();
  noiseGain.gain.value = 0.05;
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(c.destination);

  osc1.start();
  osc2.start();
  noise.start();

  ambientNodes = {
    stop: () => {
      osc1.stop();
      osc2.stop();
      noise.stop();
    },
  };
}

export function stopAmbient() {
  ambientNodes?.stop();
  ambientNodes = null;
  roomNodes?.stop();
  roomNodes = null;
}

// Refrigerator hum + ticking wall clock — looped while in the apartment.
export function startRoomSounds() {
  if (roomNodes) return;
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;

  // Fridge hum: low buzz + slight wobble
  const fridge = c.createOscillator();
  fridge.type = "sawtooth";
  fridge.frequency.value = 70;
  const fridgeLFO = c.createOscillator();
  fridgeLFO.frequency.value = 0.7;
  const fridgeLFOGain = c.createGain();
  fridgeLFOGain.gain.value = 3;
  fridgeLFO.connect(fridgeLFOGain);
  fridgeLFOGain.connect(fridge.frequency);
  const fridgeFilter = c.createBiquadFilter();
  fridgeFilter.type = "lowpass";
  fridgeFilter.frequency.value = 180;
  const fridgeGain = c.createGain();
  fridgeGain.gain.value = 0.05;
  fridge.connect(fridgeFilter);
  fridgeFilter.connect(fridgeGain);
  fridgeGain.connect(c.destination);
  fridge.start();
  fridgeLFO.start();

  // Wall clock tick: short click every second
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 1800;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.04, c.currentTime + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.06);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.08);
  };
  const interval = window.setInterval(tick, 1000);

  roomNodes = {
    stop: () => {
      stopped = true;
      window.clearInterval(interval);
      try { fridge.stop(); fridgeLFO.stop(); } catch {}
    },
  };
}

export function playJumpscareSound() {
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;
  const osc = c.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(800, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(60, c.currentTime + 0.8);
  const g = c.createGain();
  g.gain.setValueAtTime(0.3, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.9);
  osc.connect(g);
  g.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.9);
}

// Pressure-cooker whistle — high sustained tone with vibrato + hiss,
// rising in intensity. Used for the Nonna catch jumpscare.
export function playPressureWhistle(duration = 1.6) {
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;
  const t0 = c.currentTime;

  // Main whistle tone
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(1850, t0);
  osc.frequency.linearRampToValueAtTime(2400, t0 + duration * 0.6);
  osc.frequency.linearRampToValueAtTime(2100, t0 + duration);
  // Vibrato
  const lfo = c.createOscillator();
  lfo.frequency.value = 9;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 35;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  const oscGain = c.createGain();
  oscGain.gain.setValueAtTime(0.0001, t0);
  oscGain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.12);
  oscGain.gain.setValueAtTime(0.32, t0 + duration - 0.15);
  oscGain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(oscGain);
  oscGain.connect(c.destination);

  // Steam hiss layer
  const buf = c.createBuffer(1, c.sampleRate * duration, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const noiseHP = c.createBiquadFilter();
  noiseHP.type = "highpass";
  noiseHP.frequency.value = 3500;
  const noiseGain = c.createGain();
  noiseGain.gain.setValueAtTime(0.0001, t0);
  noiseGain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.2);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  noise.connect(noiseHP);
  noiseHP.connect(noiseGain);
  noiseGain.connect(c.destination);

  osc.start(t0);
  lfo.start(t0);
  noise.start(t0);
  osc.stop(t0 + duration + 0.05);
  lfo.stop(t0 + duration + 0.05);
  noise.stop(t0 + duration + 0.05);
}

export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "it-IT";
  u.rate = 0.9;
  u.pitch = 0.7;
  u.volume = 0.9;
  const voices = window.speechSynthesis.getVoices();
  const it = voices.find((v) => v.lang.startsWith("it"));
  if (it) u.voice = it;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function playDoorSlam() {
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;
  const buf = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length;
    data[i] = (Math.random() * 2 - 1) * (1 - t) * 0.6;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 220;
  const g = c.createGain();
  g.gain.value = 0.5;
  src.connect(filt);
  filt.connect(g);
  g.connect(c.destination);
  src.start();
}

export function playGlitch() {
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;
  for (let i = 0; i < 5; i++) {
    const osc = c.createOscillator();
    osc.type = "square";
    osc.frequency.value = 200 + Math.random() * 2000;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, c.currentTime + i * 0.04);
    g.gain.exponentialRampToValueAtTime(0.15, c.currentTime + i * 0.04 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.04 + 0.05);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(c.currentTime + i * 0.04);
    osc.stop(c.currentTime + i * 0.04 + 0.06);
  }
}

export function playFootstep() {
  ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
  const c = ctx;
  const buf = c.createBuffer(1, c.sampleRate * 0.08, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.4;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 500;
  const g = c.createGain();
  g.gain.value = 0.3;
  src.connect(filt);
  filt.connect(g);
  g.connect(c.destination);
  src.start();
}