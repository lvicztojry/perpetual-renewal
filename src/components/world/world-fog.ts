/**
 * Client-side Genshin-style Fog-of-War exploration tracker for outer regions.
 *
 * Stores explored 2×2 tile chunks in localStorage per user & region so maps
 * start dark and progressively light up as you walk or light teleport anchors.
 */

export const FOG_CHUNK = 2;

export function fogKey(x: number, y: number): string {
  return `${Math.floor(x / FOG_CHUNK)},${Math.floor(y / FOG_CHUNK)}`;
}

export function readFog(userId: string, regionId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(`world-fog:${userId}:${regionId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

export function saveFog(userId: string, regionId: string, revealed: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`world-fog:${userId}:${regionId}`, JSON.stringify([...revealed]));
  } catch {}
}

/** Reveal all 2×2 chunks whose center falls within `radius` tiles of `(cx, cy)`. */
export function revealFogCircle(
  revealed: Set<string>,
  cx: number,
  cy: number,
  radius: number,
  cols: number,
  rows: number
): boolean {
  let changed = false;
  const minX = Math.max(0, Math.floor((cx - radius) / FOG_CHUNK));
  const maxX = Math.min(Math.floor((cols - 1) / FOG_CHUNK), Math.floor((cx + radius) / FOG_CHUNK));
  const minY = Math.max(0, Math.floor((cy - radius) / FOG_CHUNK));
  const maxY = Math.min(Math.floor((rows - 1) / FOG_CHUNK), Math.floor((cy + radius) / FOG_CHUNK));
  const r2 = radius * radius;
  for (let gy = minY; gy <= maxY; gy += 1) {
    const wy = gy * FOG_CHUNK + FOG_CHUNK * 0.5;
    for (let gx = minX; gx <= maxX; gx += 1) {
      const wx = gx * FOG_CHUNK + FOG_CHUNK * 0.5;
      const dx = wx - cx;
      const dy = wy - cy;
      if (dx * dx + dy * dy <= r2) {
        const key = `${gx},${gy}`;
        if (!revealed.has(key)) {
          revealed.add(key);
          changed = true;
        }
      }
    }
  }
  return changed;
}

export function isTileRevealed(revealed: Set<string>, x: number, y: number): boolean {
  return revealed.has(fogKey(x, y));
}

export function fogExplorePercent(revealed: Set<string>, cols: number, rows: number): number {
  const total = Math.max(1, Math.ceil((cols - 4) / FOG_CHUNK) * Math.ceil((rows - 4) / FOG_CHUNK));
  return Math.min(100, Math.round((revealed.size / total) * 100));
}
