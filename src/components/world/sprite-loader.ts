"use client";

/**
 * Optional external PNG sprite-sheet loader for `/world`.
 *
 * Drop any top-down RPG PNG pack (e.g. Cute Fantasy RPG) into `public/sprites/`
 * with a `manifest.json` mapping sprite keys (like `player_down`, `companion_down`,
 * `grass`, `ash`, `tree`, `fence`, `lantern_post`) to `{ src, sx, sy, sw, sh }`.
 * When no external PNG is present, the renderer seamlessly falls back to the
 * built-in pixel sprites without network errors or layout shifts.
 */

export type ExternalSpriteRect = {
  src: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

type Manifest = Record<string, ExternalSpriteRect>;

let initialized = false;
let manifest: Manifest = {};
const images = new Map<string, HTMLImageElement>();

export function initExternalSprites() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  void fetch("/sprites/manifest.json")
    .then(res => (res.ok ? res.json() : null))
    .then((data: Manifest | null) => {
      if (!data || typeof data !== "object") return;
      manifest = data;
      const srcs = new Set(Object.values(data).map(item => item?.src).filter(Boolean));
      for (const src of srcs) {
        const img = new Image();
        img.src = src.startsWith("/") ? src : `/sprites/${src}`;
        images.set(src, img);
      }
    })
    .catch(() => {
      // No external sprite manifest present; built-in sprites stay active.
    });
}

/**
 * Draw an external PNG sprite if configured and loaded. Returns `true` if drawn,
 * `false` to let the renderer draw the built-in pixel sprite.
 */
export function drawExternalSprite(
  ctx: CanvasRenderingContext2D,
  key: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): boolean {
  const entry = manifest[key];
  if (!entry) return false;
  const img = images.get(entry.src);
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  ctx.drawImage(img, entry.sx, entry.sy, entry.sw, entry.sh, dx, dy, dw, dh);
  return true;
}
