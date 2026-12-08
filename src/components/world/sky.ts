/**
 * Sky, distance, ambient motes and drifting ash for `/world`.
 *
 * Everything is procedural and deterministic: the same `frame` always paints the
 * same pixels, so tests can check particle maths without a canvas and the
 * picture never flickers between frames.
 */
import type { Camera } from "./renderer-view";
import { TILE } from "./renderer-view";

/** Deterministic 0..1 pseudo-random from two integers (integer hash, no state). */
export function noise(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 10000) / 10000;
}

export type AshParticle = { x: number; y: number; shade: number };

/**
 * Ash falling across the visible area. Positions drift with the frame and wrap
 * in screen space, so particles are always on screen whatever the camera does.
 */
export function ashParticles(width: number, height: number, frame: number, count = 34): AshParticle[] {
  const step = Math.floor(frame / 3);
  return Array.from({ length: count }, (_, i) => {
    const drift = (noise(i, 7) - 0.42) * 0.65;
    const speed = 0.28 + noise(i, 11) * 0.55;
    const x = (noise(i, 1) * width + drift * step) % width;
    const y = (noise(i, 2) * height + speed * step) % height;
    return {
      x: x < 0 ? x + width : x,
      y: y < 0 ? y + height : y,
      shade: noise(i, 3)
    };
  });
}

/**
 * Apocalyptic crimson-rust sky of 终焉之地 (inspired by cracked dome & ember skyline),
 * gradually softening toward warm twilight amber as the player restores the world (`renewal` 0..1).
 */
export function drawSky(ctx: CanvasRenderingContext2D, width: number, height: number, renewal = 0, crimson = false, rain = false) {
  const r = crimson || rain ? 0 : Math.max(0, Math.min(1, renewal));
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (rain) {
    // Stormy slate-crimson rain sky for Rainport (Volume 2 · Chapter 3)
    sky.addColorStop(0, "#0b111a");
    sky.addColorStop(0.32, "#192636");
    sky.addColorStop(0.68, "#2b3b4c");
    sky.addColorStop(0.9, "#5c3b42");
    sky.addColorStop(1, "#7d4b4a");
  } else if (crimson) {
    // Canon untamed End-Land: oppressive blood-crimson sky & pulsing dark-red horizon
    sky.addColorStop(0, "#140406");
    sky.addColorStop(0.28, "#3e0a0e");
    sky.addColorStop(0.62, "#7f1819");
    sky.addColorStop(0.86, "#b52b24");
    sky.addColorStop(1, "#d95038");
  } else if (r < 0.45) {
    // Apocalyptic crimson-ash sky
    sky.addColorStop(0, "#170b0d");
    sky.addColorStop(0.32, "#381414");
    sky.addColorStop(0.68, "#7d291e");
    sky.addColorStop(0.88, "#bd4c2f");
    sky.addColorStop(1, "#e6854e");
  } else if (r < 0.8) {
    // Transitioning dusk-amber sky
    sky.addColorStop(0, "#141117");
    sky.addColorStop(0.35, "#2e1f22");
    sky.addColorStop(0.7, "#6b4130");
    sky.addColorStop(1, "#bd7c4d");
  } else {
    // Restored warm dawn sky
    sky.addColorStop(0, "#142230");
    sky.addColorStop(0.4, "#294152");
    sky.addColorStop(0.78, "#5c756c");
    sky.addColorStop(1, "#c4a878");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Cracked dome fissures in the upper sky while the world is still in its End-Land state.
  if (r < 0.65) {
    ctx.save();
    ctx.strokeStyle = `rgba(18, 8, 9, ${0.52 * (1 - r)})`;
    ctx.lineWidth = 1;
    const cx = width * 0.5;
    const cy = height * 0.14;
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 14);
      ctx.lineTo(cx + Math.cos(ang + 0.25) * 58, cy + Math.sin(ang + 0.25) * 26);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Two parallax ruined skylines behind the outer wall, with occasional distant
 * warm window glints so the old city feels vast and lived-in.
 */
export function drawSkyline(ctx: CanvasRenderingContext2D, width: number, height: number, camera: Camera) {
  for (const layer of [
    { factor: 0.2, color: "#191716", base: 0.35, seed: 3, windows: false },
    { factor: 0.45, color: "#26211c", base: 0.49, seed: 9, windows: true }
  ]) {
    const offset = ((camera.camX * TILE * layer.factor) % 160 + 160) % 160;
    const horizon = height * layer.base;
    for (let index = -1; index < width / 36 + 2; index += 1) {
      const left = Math.floor(index * 36 - offset);
      const towerHeight = Math.floor(18 + noise(index + layer.seed, layer.seed) * 44);
      const towerWidth = 14 + Math.floor(noise(index + layer.seed, layer.seed + 1) * 18);
      ctx.fillStyle = layer.color;
      ctx.fillRect(left, horizon - towerHeight, towerWidth, towerHeight + height);
      if (noise(index, layer.seed + 2) > 0.58) {
        ctx.fillRect(left + Math.floor(towerWidth * 0.25), horizon - towerHeight - 7, Math.floor(towerWidth * 0.45), 7);
      }
      if (layer.windows && noise(index, layer.seed + 5) > 0.62) {
        ctx.fillStyle = "rgba(245, 210, 140, 0.26)";
        const wy = Math.floor(horizon - towerHeight + 6 + noise(index, 19) * 12);
        ctx.fillRect(left + 4, wy, 2, 2);
        if (towerWidth > 20) ctx.fillRect(left + 9, wy + 5, 2, 2);
      }
    }
  }
}

/** Ash & glowing crimson embers drifting across the End-Land sky. */
export function drawAsh(ctx: CanvasRenderingContext2D, width: number, height: number, frame: number, renewal = 0, crimson = false) {
  const count = crimson ? 52 : 34;
  for (const particle of ashParticles(width, height, frame, count)) {
    const isEmber = (crimson || renewal < 0.65) && particle.shade > (crimson ? 0.62 : 0.78);
    ctx.fillStyle = isEmber
      ? (crimson ? "rgba(255, 74, 52, 0.9)" : "rgba(255, 118, 66, 0.85)")
      : particle.shade > 0.5
        ? (crimson ? "rgba(220, 128, 118, 0.62)" : "rgba(218, 186, 162, 0.65)")
        : (crimson ? "rgba(128, 44, 44, 0.55)" : "rgba(116, 94, 86, 0.45)");
    const size = isEmber ? 2 : 1;
    ctx.fillRect(particle.x | 0, particle.y | 0, size, 1);
  }
}

/** Soft drifting dust motes (indoors) or warm fireflies (hill & plaza). */
export function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: number,
  mode: "dust" | "firefly"
) {
  const count = mode === "firefly" ? 14 : 12;
  const t = frame * (mode === "firefly" ? 0.025 : 0.012);
  for (let i = 0; i < count; i += 1) {
    const baseX = noise(i, 61) * width;
    const baseY = noise(i, 67) * height;
    const driftX = Math.sin(t + noise(i, 71) * 6.28) * (mode === "firefly" ? 10 : 6);
    const driftY = Math.cos(t * 0.8 + noise(i, 73) * 6.28) * (mode === "firefly" ? 7 : 4) - (mode === "dust" ? (frame * 0.04) % height : 0);
    const x = ((baseX + driftX) % width + width) % width;
    const y = ((baseY + driftY) % height + height) % height;
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(frame * 0.06 + i * 1.7));
    if (mode === "firefly") {
      ctx.fillStyle = `rgba(255, 228, 150, ${0.14 * pulse})`;
      ctx.fillRect((x | 0) - 1, (y | 0) - 1, 3, 3);
      ctx.fillStyle = `rgba(255, 244, 200, ${0.78 * pulse})`;
      ctx.fillRect(x | 0, y | 0, 1, 1);
    } else {
      ctx.fillStyle = `rgba(255, 232, 184, ${0.28 * pulse})`;
      ctx.fillRect(x | 0, y | 0, 1, 1);
    }
  }
}

/** Atmospheric edge haze & subtle depth vignette so the viewport feels framed like a scene. */
export function drawHaze(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const left = ctx.createLinearGradient(0, 0, width * 0.13, 0);
  left.addColorStop(0, "rgba(22, 19, 16, 0.58)");
  left.addColorStop(1, "rgba(22, 19, 16, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, width * 0.13, height);

  const right = ctx.createLinearGradient(width, 0, width * 0.87, 0);
  right.addColorStop(0, "rgba(22, 19, 16, 0.58)");
  right.addColorStop(1, "rgba(22, 19, 16, 0)");
  ctx.fillStyle = right;
  ctx.fillRect(width * 0.87, 0, width * 0.13, height);

  const top = ctx.createLinearGradient(0, 0, 0, height * 0.12);
  top.addColorStop(0, "rgba(18, 16, 14, 0.42)");
  top.addColorStop(1, "rgba(18, 16, 14, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, height * 0.12);
}

export type TimeMood = "dawn" | "dusk" | "night";

/** Animated slanting rain streaks & ground splash glints for stormy regions like Rainport. */
export function drawRain(ctx: CanvasRenderingContext2D, width: number, height: number, frame: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(182, 214, 240, 0.34)";
  ctx.lineWidth = 1;
  const count = 48;
  for (let i = 0; i < count; i += 1) {
    const speed = 3.2 + noise(i, 19) * 2.4;
    const x0 = ((noise(i, 13) * width - frame * 0.9) % width + width) % width;
    const y0 = ((noise(i, 17) * height + frame * speed) % height + height) % height;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - 2.5, y0 + 8);
    ctx.stroke();
  }
  ctx.restore();
}

/** Subtle radial vignette and color-grade tint per area, time mood, and world renewal progress. */
export function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  templateId: string,
  timeMood: TimeMood = "dusk",
  renewal = 0
) {
  const crimsonStrength = Math.max(0, 1 - renewal * 1.4);
  const tints: Record<string, string> = {
    cabin: "rgba(255, 204, 130, 0.045)",
    room: "rgba(255, 208, 142, 0.045)",
    station: "rgba(130, 74, 68, 0.08)",
    street: "rgba(148, 66, 56, 0.09)",
    plaza: "rgba(168, 88, 66, 0.07)",
    hill: "rgba(152, 92, 68, 0.06)",
    oldcity: `rgba(186, 62, 42, ${(0.04 + 0.11 * crimsonStrength).toFixed(3)})`,
    rustyard: "rgba(178, 28, 26, 0.24)",
    rainport: "rgba(38, 68, 98, 0.22)"
  };
  const tint = tints[templateId];
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
  }
  if (templateId === "rustyard") {
    // Deep crimson mist bands along top & bottom edges for canon End-Land dread
    const mist = ctx.createLinearGradient(0, 0, 0, height);
    mist.addColorStop(0, "rgba(118, 14, 18, 0.34)");
    mist.addColorStop(0.22, "rgba(118, 14, 18, 0)");
    mist.addColorStop(0.78, "rgba(118, 14, 18, 0)");
    mist.addColorStop(1, "rgba(92, 10, 14, 0.38)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, width, height);
  }
  if (timeMood === "dawn") {
    ctx.fillStyle = "rgba(168, 202, 214, 0.075)";
    ctx.fillRect(0, 0, width, height);
  } else if (timeMood === "night") {
    ctx.fillStyle = "rgba(12, 22, 42, 0.22)";
    ctx.fillRect(0, 0, width, height);
  }
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.hypot(cx, cy);
  const vignette = ctx.createRadialGradient(cx, cy, outer * 0.48, cx, cy, outer * 1.05);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, timeMood === "night" ? "rgba(4, 7, 12, 0.5)" : "rgba(18, 7, 7, 0.38)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}
