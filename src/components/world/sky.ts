/**
 * Sky, distance and drifting ash for outdoor regions.
 *
 * Everything is procedural and deterministic: the same `frame` always paints the
 * same pixels, so a test can check the particle maths without a canvas and the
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
export function ashParticles(width: number, height: number, frame: number, count = 26): AshParticle[] {
  const step = Math.floor(frame / 3);
  return Array.from({ length: count }, (_, i) => {
    const drift = (noise(i, 7) - 0.5) * 0.6;
    const speed = 0.35 + noise(i, 11) * 0.5;
    const x = (noise(i, 1) * width + drift * step) % width;
    const y = (noise(i, 2) * height + speed * step) % height;
    return {
      x: x < 0 ? x + width : x,
      y: y < 0 ? y + height : y,
      shade: noise(i, 3)
    };
  });
}

/** Dead ochre above a grey horizon, with a dim band where the old city used to be. */
export function drawSky(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#141311");
  sky.addColorStop(0.45, "#25211b");
  sky.addColorStop(0.78, "#3a332a");
  sky.addColorStop(1, "#4a4135");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Two skyline silhouettes behind the map, scrolling at different speeds. Only
 * visible where the map shows `void`, i.e. outside the region's outer wall.
 */
export function drawSkyline(ctx: CanvasRenderingContext2D, width: number, height: number, camera: Camera) {
  for (const layer of [
    { factor: 0.25, color: "#1d1a17", base: 0.36, seed: 3 },
    { factor: 0.5, color: "#27221d", base: 0.5, seed: 9 }
  ]) {
    const offset = ((camera.camX * TILE * layer.factor) % 160 + 160) % 160;
    const horizon = height * layer.base;
    ctx.fillStyle = layer.color;
    for (let index = -1; index < width / 40 + 2; index += 1) {
      const left = index * 40 - offset;
      const towerHeight = 18 + noise(index + layer.seed, layer.seed) * 46;
      const towerWidth = 16 + Math.floor(noise(index + layer.seed, layer.seed + 1) * 18);
      ctx.fillRect(left, horizon - towerHeight, towerWidth, towerHeight + height);
      // A broken-off top, so the silhouette does not read as a neat skyline.
      if (noise(index, layer.seed + 2) > 0.6) {
        ctx.fillRect(left + towerWidth * 0.3, horizon - towerHeight - 8, towerWidth * 0.4, 8);
      }
    }
  }
}

/** Ash drifting down in screen space; static when the user asked for less motion. */
export function drawAsh(ctx: CanvasRenderingContext2D, width: number, height: number, frame: number) {
  for (const particle of ashParticles(width, height, frame)) {
    ctx.fillStyle = particle.shade > 0.66 ? "#9c9484" : particle.shade > 0.33 ? "#7c7566" : "#585247";
    ctx.fillRect(particle.x | 0, particle.y | 0, 1, 1);
  }
}

/** A thin grey haze at the map's edges, so the border wall does not look painted on. */
export function drawHaze(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const left = ctx.createLinearGradient(0, 0, width * 0.12, 0);
  left.addColorStop(0, "rgba(30, 27, 23, 0.55)");
  left.addColorStop(1, "rgba(30, 27, 23, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, width * 0.12, height);
  const right = ctx.createLinearGradient(width, 0, width * 0.88, 0);
  right.addColorStop(0, "rgba(30, 27, 23, 0.55)");
  right.addColorStop(1, "rgba(30, 27, 23, 0)");
  ctx.fillStyle = right;
  ctx.fillRect(width * 0.88, 0, width * 0.12, height);
}
