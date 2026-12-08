"use client";

/**
 * Procedural Web Audio BGM & Battle Sound Engine (零外部依赖像素风 BGM 合成器).
 *
 * Plays three looping moods and cross-switches cleanly:
 *   - "explore": warm twilight arpeggios for Old City & cozy interiors
 *   - "outer": tense crimson/rainy ambient bass & bell pulses for Rustyard & Rainport
 *   - "combat": energetic chiptune battle beat + driving bass + lead synth
 */
export type BgmMood = "explore" | "outer" | "combat";

let audioCtx: AudioContext | null = null;
let timer: number | null = null;
let currentMood: BgmMood | null = null;
let muted = false;
let step = 0;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playNote(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  if (muted || freq <= 0) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

// Peaceful C-major / A-minor twilight arpeggio (Hz)
const EXPLORE_LEAD = [523.25, 659.25, 783.99, 659.25, 440.0, 523.25, 659.25, 587.33, 349.23, 440.0, 523.25, 440.0, 392.0, 493.88, 587.33, 493.88];
const EXPLORE_BASS = [130.81, 0, 0, 0, 110.0, 0, 0, 0, 87.31, 0, 0, 0, 98.0, 0, 0, 0];

// Moody D-minor End-Land pulse
const OUTER_LEAD = [293.66, 0, 349.23, 0, 440.0, 0, 415.3, 0, 349.23, 0, 329.63, 0, 293.66, 0, 220.0, 0];
const OUTER_BASS = [73.42, 73.42, 0, 73.42, 87.31, 0, 82.41, 0, 65.41, 65.41, 0, 65.41, 73.42, 0, 110.0, 0];

// High-energy E-minor battle theme
const COMBAT_LEAD = [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 493.88, 329.63, 392.0, 523.25, 659.25, 783.99, 659.25, 587.33, 493.88];
const COMBAT_BASS = [164.81, 164.81, 196.0, 164.81, 146.83, 146.83, 196.0, 146.83, 130.81, 130.81, 164.81, 130.81, 123.47, 146.83, 164.81, 196.0];

function tickBgm() {
  if (muted || !currentMood) return;
  const idx = step % 16;
  if (currentMood === "explore") {
    playNote(EXPLORE_LEAD[idx], 0.42, "triangle", 0.032);
    playNote(EXPLORE_BASS[idx], 0.7, "sine", 0.036);
  } else if (currentMood === "outer") {
    playNote(OUTER_LEAD[idx], 0.48, "sine", 0.028);
    playNote(OUTER_BASS[idx], 0.25, "triangle", 0.038);
  } else {
    playNote(COMBAT_LEAD[idx], 0.16, "square", 0.022);
    playNote(COMBAT_BASS[idx], 0.14, "sawtooth", 0.026);
    // Subtle rhythmic percussion pulse on even beats
    if (idx % 2 === 0) playNote(idx % 4 === 0 ? 70 : 120, 0.06, "triangle", 0.035);
  }
  step += 1;
}

export function setWorldBgm(mood: BgmMood | null) {
  if (mood === currentMood && timer !== null) return;
  currentMood = mood;
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  if (!mood || typeof window === "undefined") return;
  step = 0;
  const intervalMs = mood === "combat" ? 175 : mood === "outer" ? 360 : 420;
  timer = window.setInterval(tickBgm, intervalMs);
}

export function setWorldBgmMuted(nextMuted: boolean) {
  muted = nextMuted;
}

/** Crisp battle sound effects (slash, blaze burst, parry clang, break, combo, victory). */
export function playBattleSfx(kind: "slash" | "blaze" | "shield" | "heal" | "break" | "combo" | "enemy_hit" | "parry" | "evade" | "victory") {
  if (muted) return;
  if (kind === "slash") {
    playNote(540, 0.09, "sawtooth", 0.05);
    playNote(320, 0.1, "square", 0.04, 0.04);
  } else if (kind === "blaze") {
    playNote(220, 0.22, "sawtooth", 0.065);
    playNote(140, 0.28, "square", 0.06, 0.05);
    playNote(440, 0.18, "sawtooth", 0.045, 0.08);
  } else if (kind === "parry") {
    playNote(980, 0.14, "triangle", 0.075);
    playNote(1320, 0.2, "sine", 0.06, 0.05);
  } else if (kind === "break") {
    playNote(300, 0.12, "square", 0.06);
    playNote(620, 0.16, "sawtooth", 0.055, 0.06);
    playNote(880, 0.22, "triangle", 0.05, 0.12);
  } else if (kind === "combo") {
    playNote(440, 0.12, "square", 0.055);
    playNote(554, 0.12, "square", 0.055, 0.07);
    playNote(659, 0.16, "sawtooth", 0.06, 0.14);
    playNote(880, 0.28, "triangle", 0.065, 0.21);
  } else if (kind === "shield") {
    playNote(392, 0.15, "triangle", 0.05);
    playNote(523, 0.18, "sine", 0.045, 0.06);
  } else if (kind === "heal") {
    playNote(523, 0.14, "sine", 0.05);
    playNote(659, 0.16, "sine", 0.05, 0.08);
    playNote(784, 0.22, "triangle", 0.05, 0.16);
  } else if (kind === "evade") {
    playNote(720, 0.08, "sine", 0.045);
    playNote(960, 0.1, "sine", 0.04, 0.05);
  } else if (kind === "enemy_hit") {
    playNote(150, 0.16, "sawtooth", 0.065);
    playNote(95, 0.2, "square", 0.055, 0.05);
  } else if (kind === "victory") {
    playNote(523.25, 0.14, "triangle", 0.06);
    playNote(659.25, 0.14, "triangle", 0.06, 0.12);
    playNote(783.99, 0.16, "triangle", 0.065, 0.24);
    playNote(1046.5, 0.36, "triangle", 0.07, 0.36);
  }
}
