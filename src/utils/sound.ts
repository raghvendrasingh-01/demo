let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let enabled = true;
let lastTickAt = 0;
let lastCrumpleAt = 0;
let userInteracted = false;

if (typeof window !== "undefined") {
  const unlockAudio = () => {
    userInteracted = true;
    if (enabled && audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  };
  window.addEventListener("pointerdown", unlockAudio, {
    once: true,
    passive: true,
    capture: true,
  });
  window.addEventListener("keydown", unlockAudio, {
    once: true,
    passive: true,
    capture: true,
  });
  window.addEventListener("touchstart", unlockAudio, {
    once: true,
    passive: true,
    capture: true,
  });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !userInteracted) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {
      // Ignore autoplay blocks until user gesture
    });
  }

  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(next: boolean): void {
  enabled = next;
  if (next) {
    userInteracted = true;
    const ctx = getAudioContext();
    if (ctx) {
      playClickChime();
    }
  }
}

export function playHoverTick(): void {
  if (!enabled) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 45) return;
  lastTickAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(1260, now + 0.028);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.018, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.035);
}

export function playClickChime(): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [587.33, 880];

  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.035;

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.03, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.12);
  });
}

export function playCommandBeep(): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(784, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.026, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.065);
}

export function playPortalTransition(): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [329.63, 493.88];

  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.04;

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, start + 0.14);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.022, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.17);
  });
}

export function playPaperCrumple(
  mode: "black" | "white",
  intensity = 1
): void {
  if (!enabled) return;
  const nowMs = performance.now();
  if (nowMs - lastCrumpleAt < 240) return;
  lastCrumpleAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const clamped = Math.min(1, Math.max(0.35, intensity));
  const buffer = getNoiseBuffer(ctx);
  const isWhite = mode === "white";
  const crackleCount = 6;

  for (let i = 0; i < crackleCount; i++) {
    const ratio = i / (crackleCount - 1);
    const start = now + i * 0.028 + Math.random() * 0.012;
    const duration = 0.042 + Math.random() * 0.028;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    const baseFreq = isWhite
      ? 1200 + ratio * 3100
      : 3500 - ratio * 2350;
    filter.frequency.setValueAtTime(
      baseFreq + (Math.random() - 0.5) * 320,
      start
    );
    filter.Q.setValueAtTime(2.6 + Math.random() * 2.2, start);

    const gain = ctx.createGain();
    const peak = (0.032 + Math.random() * 0.022) * clamped;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    const offset = Math.random() * Math.max(0.01, buffer.duration - duration);
    src.start(start, offset, duration + 0.01);
  }

  const sweepOsc = ctx.createOscillator();
  const sweepGain = ctx.createGain();
  sweepOsc.type = isWhite ? "triangle" : "sine";

  if (isWhite) {
    sweepOsc.frequency.setValueAtTime(220, now);
    sweepOsc.frequency.exponentialRampToValueAtTime(580, now + 0.19);
  } else {
    sweepOsc.frequency.setValueAtTime(135, now);
    sweepOsc.frequency.exponentialRampToValueAtTime(42, now + 0.21);
  }

  sweepGain.gain.setValueAtTime(0.0001, now);
  sweepGain.gain.linearRampToValueAtTime(0.024 * clamped, now + 0.025);
  sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

  sweepOsc.connect(sweepGain);
  sweepGain.connect(ctx.destination);

  sweepOsc.start(now);
  sweepOsc.stop(now + 0.23);
}
