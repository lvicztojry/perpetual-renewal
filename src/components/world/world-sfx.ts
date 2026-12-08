"use client";

/**
 * Lightweight procedural Web Audio synthesizer for `/world`.
 * Zero external audio assets; silently no-ops if muted or AudioContext is unavailable.
 */

export type WorldSfxKind = "step" | "door" | "anchor" | "pick" | "quest" | "duel";

let audioCtx: AudioContext | null = null;
let mutedState = false;

function getCtx(): AudioContext | null {
  if (mutedState || typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try { audioCtx = new Ctor(); } catch { return null; }
  }
  if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function setWorldSfxMuted(muted: boolean) {
  mutedState = muted;
}

export function playWorldSfx(kind: WorldSfxKind) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, dur: number, vol: number, type: OscillatorType = "sine", delay = 0, slideTo?: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + delay + dur);
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(vol, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (kind) {
    case "step":
      tone(150 + Math.random() * 25, 0.045, 0.025, "triangle", 0, 95);
      break;
    case "door":
      tone(220, 0.16, 0.05, "sine", 0, 140);
      tone(330, 0.14, 0.03, "triangle", 0.04, 260);
      break;
    case "pick":
      tone(520, 0.08, 0.045, "triangle", 0, 740);
      break;
    case "anchor":
      tone(523.25, 0.45, 0.06, "sine", 0);
      tone(783.99, 0.55, 0.045, "sine", 0.08);
      tone(1046.5, 0.65, 0.035, "sine", 0.16);
      break;
    case "quest":
      tone(440, 0.25, 0.05, "triangle", 0);
      tone(554.37, 0.28, 0.05, "triangle", 0.09);
      tone(659.25, 0.42, 0.055, "sine", 0.18);
      break;
    case "duel":
      tone(1220, 0.09, 0.027, "sine", 0, 985);
      break;
  }
}
