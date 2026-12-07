"use client";

/**
 * Pixel-art canvas renderer for `/world`. It owns drawing and pointer mapping
 * only; every state change is a plain data object from `@/lib/world/rules`.
 *
 * Art is pre-rendered once per sprite into a small offscreen canvas, then blitted
 * 1:1 each frame; the element is upscaled by CSS with `image-rendering: pixelated`,
 * so the result stays crisp at any device scale.
 */
import { isWalkable, tileAt, type TileKind, type WorldDoor } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { doorLocked, encounterGuide, worldRenewalScore } from "@/lib/world/rules";
import { anchorsOf } from "@/lib/world/anchors";
import { poisInArea } from "@/lib/world/exploration";
import { residentsOf } from "@/lib/world/residents";
import { storyAlliesOf, allyById } from "@/lib/world/allies";
import { allFactionMapNpcsOf } from "@/lib/world/factions";
import { vignettesOf } from "@/lib/world/vignettes";
import { isTrialVisible, trialsOf } from "@/lib/world/zodiac-games";
import type { WorldState } from "@/lib/world/types";
import {
  ALL_SPRITES,
  ALLY_SPRITES,
  ANCHOR_SPRITES,
  ARCH_DOOR_SPRITE,
  COMPANION_DOWN,
  COMPANION_DOWN_STEP,
  COMPANION_LEFT,
  COMPANION_LEFT_STEP,
  COMPANION_PALETTES,
  COMPANION_RIGHT,
  COMPANION_RIGHT_STEP,
  COMPANION_UP,
  DECOR_SPRITES,
  DOOR_SPRITE,
  FACTION_NPC_SPRITES,
  FLOOR_SPRITE_B,
  ITEM_SPRITES,
  LUSH_FLOWER_SPRITE,
  LUSH_TREE_SPRITE,
  PLAYER_DOWN,
  PLAYER_DOWN_STEP,
  PLAYER_LEFT,
  PLAYER_LEFT_STEP,
  PLAYER_RIGHT,
  PLAYER_RIGHT_STEP,
  PLAYER_UP,
  PLAYER_UP_STEP,
  RESIDENT_SPRITES,
  STAIRS_DOOR_SPRITE,
  TILE_SPRITES,
  WATER_SPRITE_B,
  ZODIAC_HOST_SPRITES,
  type Sprite
} from "./sprites";
import { LANDMARK_SPRITES } from "./sprites";
import { REGION_LANDMARKS } from "./landmarks";
import { SCALE, TILE, cameraFor, tileAtPoint, visibleRange } from "./renderer-view";
import { drawAmbientMotes, drawAsh, drawAtmosphere, drawHaze, drawRain, drawSky, drawSkyline, noise, type TimeMood } from "./sky";
import { drawExternalSprite, initExternalSprites } from "./sprite-loader";

export { TILE, SCALE };

/** Decoration layout per room: purely presentational, never rules state. */
const DECOR: Partial<Record<string, { sprite: Sprite; x: number; y: number; glow?: boolean; shadow?: boolean }[]>> = {
  cabin: [
    { sprite: DECOR_SPRITES.window, x: 6, y: 0 },
    { sprite: DECOR_SPRITES.lantern, x: 2, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 9, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 2, y: 5 },
    { sprite: DECOR_SPRITES.stool, x: 5, y: 2 },
    { sprite: DECOR_SPRITES.plant, x: 8, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 6, y: 7 }
  ],
  station: [
    { sprite: DECOR_SPRITES.lantern, x: 5, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 9, y: 0, glow: true },
    { sprite: DECOR_SPRITES.bench, x: 1, y: 2 },
    { sprite: DECOR_SPRITES.bench, x: 11, y: 6 },
    { sprite: DECOR_SPRITES.plant, x: 12, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 6, y: 8 }
  ],
  street: [
    { sprite: DECOR_SPRITES.lantern, x: 1, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 12, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rubble, x: 1, y: 4 },
    { sprite: DECOR_SPRITES.rubble, x: 11, y: 3 },
    { sprite: DECOR_SPRITES.rubble, x: 2, y: 6 },
    { sprite: DECOR_SPRITES.plant, x: 12, y: 7 }
  ],
  plaza: [
    { sprite: DECOR_SPRITES.gate, x: 7, y: 0 },
    { sprite: DECOR_SPRITES.lantern, x: 2, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 11, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lampStand, x: 7, y: 4, shadow: true },
    { sprite: DECOR_SPRITES.bench, x: 2, y: 6 },
    { sprite: DECOR_SPRITES.rubble, x: 11, y: 8 },
    { sprite: DECOR_SPRITES.plant, x: 1, y: 1 }
  ],
  hill: [
    { sprite: DECOR_SPRITES.lantern, x: 2, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 9, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rubble, x: 9, y: 2 },
    { sprite: DECOR_SPRITES.plant, x: 2, y: 7 },
    { sprite: DECOR_SPRITES.plant, x: 8, y: 6 }
  ],
  room: [
    { sprite: DECOR_SPRITES.lantern, x: 3, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 3, y: 3 }
  ],
  hq_tiantangkou: [
    { sprite: DECOR_SPRITES.window, x: 6, y: 0 },
    { sprite: DECOR_SPRITES.lantern, x: 3, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 10, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 5, y: 6 },
    { sprite: DECOR_SPRITES.plant, x: 2, y: 1 },
    { sprite: DECOR_SPRITES.plant, x: 11, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 7, y: 9 }
  ],
  hq_jidao: [
    { sprite: DECOR_SPRITES.lantern, x: 3, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 10, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 5, y: 6 },
    { sprite: DECOR_SPRITES.rubble, x: 1, y: 8 },
    { sprite: DECOR_SPRITES.mat, x: 7, y: 9 }
  ],
  hq_cat: [
    { sprite: DECOR_SPRITES.window, x: 4, y: 0 },
    { sprite: DECOR_SPRITES.window, x: 9, y: 0 },
    { sprite: DECOR_SPRITES.lantern, x: 2, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 11, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 5, y: 7 },
    { sprite: DECOR_SPRITES.plant, x: 1, y: 1 },
    { sprite: DECOR_SPRITES.plant, x: 12, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 7, y: 9 }
  ]
};

const cache = new Map<Sprite, HTMLCanvasElement>();
const tintedCache = new Map<string, HTMLCanvasElement>();

function companionVariant(base: Sprite, companionId: string): HTMLCanvasElement {
  let hash = 0;
  for (let i = 0; i < companionId.length; i += 1) hash = (hash * 31 + companionId.charCodeAt(i)) | 0;
  const paletteIdx = Math.abs(hash) % COMPANION_PALETTES.length;
  if (paletteIdx === 0) return spriteCanvas(base);
  const key = `${paletteIdx}:${base.w}x${base.h}:${base.rows[4]}:${base.rows[10]}:${base.rows[14]}`;
  const hit = tintedCache.get(key);
  if (hit) return hit;
  const canvas = spriteCanvas({ ...base, colors: COMPANION_PALETTES[paletteIdx] });
  tintedCache.set(key, canvas);
  return canvas;
}

function spriteCanvas(sprite: Sprite): HTMLCanvasElement {
  const hit = cache.get(sprite);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = sprite.w;
  canvas.height = sprite.h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    sprite.rows.forEach((row, y) => {
      [...row].forEach((key, x) => {
        const color = sprite.colors[key];
        if (!color) return; // '.' and any unknown key stay transparent.
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      });
    });
  }
  cache.set(sprite, canvas);
  return canvas;
}

/** Organic warm halo under a lit lamp or lantern, breathing gently over time. */
function drawLampGlow(ctx: CanvasRenderingContext2D, x: number, y: number, frame = 0, radius = TILE * 1.9, strength = 1) {
  const phase = (x * 0.17 + y * 0.31) % 6.28;
  const flicker = frame === 0 ? 1 : 0.92 + 0.08 * Math.sin(frame / 14 + phase) + 0.04 * Math.sin(frame / 7 + phase * 2);
  const cx = x + TILE / 2;
  const cy = y + TILE / 2;
  const r = radius * flicker;
  const gradient = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
  gradient.addColorStop(0, `rgba(255, 236, 178, ${0.34 * strength * flicker})`);
  gradient.addColorStop(0.45, `rgba(255, 198, 118, ${0.15 * strength * flicker})`);
  gradient.addColorStop(1, "rgba(255, 180, 96, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/** Soft grounded contact shadow so characters and standing props sit on the floor. */
function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, wide = false) {
  const pad = wide ? 2 : 3;
  ctx.fillStyle = "rgba(8, 6, 4, 0.34)";
  ctx.fillRect(x + pad + 1, y + TILE - 3, TILE - (pad + 1) * 2, 2);
  ctx.fillStyle = "rgba(8, 6, 4, 0.18)";
  ctx.fillRect(x + pad, y + TILE - 2, TILE - pad * 2, 2);
}

/** A pulsing warm ring on the tile the held item is meant to go on. */
function drawPlaceRing(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
  const pulse = 0.55 + 0.45 * (Math.sin(frame / 12) * 0.5 + 0.5);
  ctx.save();
  ctx.fillStyle = `rgba(255, 226, 160, ${0.12 + 0.14 * pulse})`;
  ctx.fillRect(x - TILE / 2, y - TILE / 2, TILE * 2, TILE * 2);
  ctx.strokeStyle = `rgba(255, 226, 160, ${0.6 + 0.4 * pulse})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
  ctx.fillStyle = "#ffe2a0";
  ctx.fillRect(x + TILE / 2 - 1, y - 3, 2, 3);
  ctx.fillRect(x + TILE / 2 - 1, y + TILE, 2, 3);
  ctx.restore();
}

/** Direction pointing from a wall door inward toward walkable floor. */
function doorInwardDelta(grid: string[], door: WorldDoor): { dx: number; dy: number } {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (door.y === 0) return { dx: 0, dy: 1 };
  if (door.y === h - 1) return { dx: 0, dy: -1 };
  if (door.x === 0) return { dx: 1, dy: 0 };
  if (door.x === w - 1) return { dx: -1, dy: 0 };
  for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]] as const) {
    const row = grid[door.y + dy];
    const ch = row?.[door.x + dx];
    if (ch && ch !== "#" && ch !== "W" && ch !== "F" && ch !== " ") return { dx, dy };
  }
  return { dx: 0, dy: 1 };
}

/**
 * A door's light marks the way through: warm light spills inward onto the floor
 * in front of the doorway, plus a subtle pulsing chevron so exits (including
 * mountain arches to the overworld) are unmistakable at a glance.
 */
function drawDoorLight(
  ctx: CanvasRenderingContext2D,
  door: WorldDoor,
  grid: string[],
  frame: number,
  locked: boolean
) {
  const x = door.x * TILE;
  const y = door.y * TILE;
  const pulse = 0.62 + 0.38 * (Math.sin(frame / 16 + door.x * 0.7) * 0.5 + 0.5);
  const { dx, dy } = doorInwardDelta(grid, door);
  const isArch = door.art === "arch" || door.art === "stairs";

  const coreColor = locked
    ? `rgba(210, 134, 96, ${0.18 * pulse})`
    : isArch
      ? `rgba(176, 232, 206, ${0.30 * pulse})`
      : `rgba(255, 226, 160, ${0.28 * pulse})`;
  const edgeColor = locked
    ? "rgba(210, 134, 96, 0)"
    : isArch
      ? "rgba(176, 232, 206, 0)"
      : "rgba(255, 200, 130, 0)";

  // Radial threshold glow centered slightly inward so it reads on the floor.
  const cx = x + TILE / 2 + dx * 4;
  const cy = y + TILE / 2 + dy * 4;
  const r = TILE * (isArch ? 1.45 : 1.2);
  const gradient = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
  gradient.addColorStop(0, coreColor);
  gradient.addColorStop(1, edgeColor);
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle pixel chevron on the inward tile pointing toward the exit.
  if (!locked) {
    const bob = frame === 0 ? 0 : Math.round(Math.sin(frame / 14) * 1);
    const px = Math.round(x + TILE / 2 + dx * (TILE * 0.75 + bob));
    const py = Math.round(y + TILE / 2 + dy * (TILE * 0.75 + bob));
    ctx.fillStyle = isArch
      ? `rgba(198, 244, 220, ${0.55 + 0.35 * pulse})`
      : `rgba(255, 232, 172, ${0.45 + 0.35 * pulse})`;
    // Point outward (opposite of inward delta) toward the door!
    const ox = -dx, oy = -dy;
    ctx.fillRect(px + ox, py + oy, 1, 1);
    if (ox !== 0) {
      ctx.fillRect(px, py - 1, 1, 1);
      ctx.fillRect(px, py + 1, 1, 1);
      ctx.fillRect(px - ox, py - 2, 1, 1);
      ctx.fillRect(px - ox, py + 2, 1, 1);
    } else {
      ctx.fillRect(px - 1, py, 1, 1);
      ctx.fillRect(px + 1, py, 1, 1);
      ctx.fillRect(px - 2, py - oy, 1, 1);
      ctx.fillRect(px + 2, py - oy, 1, 1);
    }
  }
}

/** Subtle interactive reticle for hovered tile or active click-walk destination. */
function drawTileReticle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, inset = 1) {
  const px = x * TILE + inset;
  const py = y * TILE + inset;
  const size = TILE - inset * 2;
  ctx.fillStyle = color;
  // Four crisp pixel corners.
  ctx.fillRect(px, py, 3, 1); ctx.fillRect(px, py, 1, 3);
  ctx.fillRect(px + size - 3, py, 3, 1); ctx.fillRect(px + size - 1, py, 1, 3);
  ctx.fillRect(px, py + size - 1, 3, 1); ctx.fillRect(px, py + size - 3, 1, 3);
  ctx.fillRect(px + size - 3, py + size - 1, 3, 1); ctx.fillRect(px + size - 1, py + size - 3, 1, 3);
}

function tileSprite(kind: TileKind, wave: number) {
  if (kind === "water") return wave % 2 ? WATER_SPRITE_B : TILE_SPRITES.water;
  return TILE_SPRITES[kind as keyof typeof TILE_SPRITES] ?? TILE_SPRITES.void;
}

export type WorldView = {
  /** Id of the object shown as selected, if any. */
  selectedObjectId?: string | null;
  /** Where the armed item has to go, so the renderer can ring it. */
  placeTarget?: { x: number; y: number } | null;
  /** Destination tile of an active click-to-walk route. */
  walkTarget?: { x: number; y: number } | null;
  /** Tile currently under the pointer, for tactile hover feedback. */
  hoverTile?: { x: number; y: number } | null;
  /** Optional time-of-day atmospheric mood. */
  timeMood?: TimeMood;
  /** Optional smooth camera pixel offset for large outdoor regions. */
  cameraPixelOffset?: { x: number; y: number };
  /** Optional smooth visual positions (fractional tiles) for animated NPC walking. */
  actorVisuals?: Record<string, { x: number; y: number; facing?: "up" | "down" | "left" | "right" }>;
  /** Optional floating emote/speech indicator above a companion's head. */
  actorBubble?: { companionId: string; emote?: string; active: boolean } | null;
  /** Optional Genshin-style golden story waypoint beacon (in-area tile coords). */
  storyWaypoint?: { x: number; y: number; label: string } | null;
  /** Reunited Cat Squad member ids that dynamically move into `hq_cat`. */
  reunitedCatMembers?: string[];
  /** Real-time co-op multiplayer peers currently in the same area. */
  coopPeers?: { peerId: string; name: string; x: number; y: number; facing: "up" | "down" | "left" | "right"; emote?: string }[];
  /** Exploration POI ids already collected/solved by the player. */
  collectedPoiIds?: string[];
};

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  state: WorldState,
  width: number,
  height: number,
  frame = 0,
  selectedObjectId: string | null = null,
  view?: WorldView
) {
  ctx.imageSmoothingEnabled = false;
  const placeTarget = view?.placeTarget ?? null;
  const walkTarget = view?.walkTarget ?? null;
  const hoverTile = view?.hoverTile ?? null;
  const timeMood: TimeMood = view?.timeMood ?? "dusk";
  const camOff = view?.cameraPixelOffset ?? { x: 0, y: 0 };
  const actorVisuals = view?.actorVisuals ?? null;
  const actorBubble = view?.actorBubble ?? null;
  const storyWaypoint = view?.storyWaypoint ?? null;
  const reunitedCatMembers = view?.reunitedCatMembers ?? [];
  const coopPeers = view?.coopPeers ?? [];
  const collectedPoiSet = new Set(view?.collectedPoiIds ?? []);
  const lampBoost = timeMood === "night" ? 1.3 : timeMood === "dawn" ? 0.85 : 1;
  const room = state.rooms.find(r => r.id === state.roomId);
  const template = room ? areaOf(room.templateId) : null;
  if (!template) {
    ctx.fillStyle = "#0a0c0b";
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const gridWidth = template.grid[0].length, gridHeight = template.grid.length;
  const focus = state.encounter?.status === "active" ? state.encounter : state;
  const camera = cameraFor(gridWidth, gridHeight, Math.max(1, Math.round(width / TILE)), Math.max(1, Math.round(height / TILE)), focus);
  const crimson = template.ambience === "crimson";
  const rain = template.ambience === "rain";
  const outdoor = template.ambience === "ash" || crimson || rain;
  const reduced = frame === 0;
  const range = visibleRange(camera, gridWidth, gridHeight);

  // World renewal progress (0 = stark crimson End-Land, 1 = restored living world).
  initExternalSprites();
  const renewal = worldRenewalScore(state);

  // Outside the region's outer wall there is skyline, not a void tile.
  if (outdoor) {
    drawSky(ctx, width, height, renewal, crimson, rain);
    drawSkyline(ctx, width, height, camera);
  } else {
    ctx.fillStyle = "#0a0c0b";
    ctx.fillRect(0, 0, width, height);
  }

  const wave = Math.floor(frame / 24) % 2;
  const stepping = Math.floor(frame / 10) % 2 === 1;

  ctx.save();
  ctx.translate(camera.originX * TILE + Math.round(camOff.x), camera.originY * TILE + Math.round(camOff.y));

  // Ground layer with subtle shoreline depth and water shimmer glints.
  for (let y = range.y0; y < range.y1; y += 1) {
    for (let x = range.x0; x < range.x1; x += 1) {
      const kind = tileAt(template, x, y);
      if (outdoor && kind === "void") continue;
      const restored = state.restoredTiles?.[`${state.roomId}:${x},${y}`];
      const effectiveKind = restored ? "grass" : kind;
      const sprite = effectiveKind === "floor" && (x + y) % 3 === 1 ? FLOOR_SPRITE_B : tileSprite(effectiveKind, wave + x + y);
      if (!drawExternalSprite(ctx, effectiveKind, x * TILE, y * TILE, TILE, TILE)) {
        ctx.drawImage(spriteCanvas(sprite), x * TILE, y * TILE);
      }
      if (restored === "flower") {
        if (!drawExternalSprite(ctx, "flower", x * TILE, y * TILE, TILE, TILE)) {
          ctx.drawImage(spriteCanvas(LUSH_FLOWER_SPRITE), x * TILE, y * TILE);
        }
      }

      // Cute-Fantasy-inspired organic edge curbs & micro-details so tiles blend seamlessly.
      if (kind === "cobble") {
        const px = x * TILE, py = y * TILE;
        if (y > 0 && tileAt(template, x, y - 1) === "ash") {
          ctx.fillStyle = "#2b2520";
          ctx.fillRect(px, py, TILE, 1);
          ctx.fillStyle = "rgba(210, 198, 174, 0.22)";
          ctx.fillRect(px, py + 1, TILE, 1);
        }
        if (y + 1 < gridHeight && tileAt(template, x, y + 1) === "ash") {
          ctx.fillStyle = "#1c1714";
          ctx.fillRect(px, py + TILE - 1, TILE, 1);
        }
        if (x > 0 && tileAt(template, x - 1, y) === "ash") {
          ctx.fillStyle = "#2b2520";
          ctx.fillRect(px, py, 1, TILE);
        }
        if (x + 1 < gridWidth && tileAt(template, x + 1, y) === "ash") {
          ctx.fillStyle = "#1c1714";
          ctx.fillRect(px + TILE - 1, py, 1, TILE);
        }
      } else if (kind === "ash") {
        // Subtle crimson ember cracks in barren ash, gradually sprouting tiny moss tufts as renewal rises!
        const n = noise(x, y);
        if (renewal < 0.5 && n > 0.86) {
          ctx.fillStyle = "rgba(214, 78, 44, 0.34)";
          ctx.fillRect(x * TILE + 5, y * TILE + 7, 3, 1);
          ctx.fillRect(x * TILE + 7, y * TILE + 8, 2, 1);
        } else if (renewal >= 0.45 && n > 0.78) {
          ctx.fillStyle = "#4d7840";
          ctx.fillRect(x * TILE + 4, y * TILE + 9, 2, 2);
          ctx.fillStyle = "#7ab058";
          ctx.fillRect(x * TILE + 5, y * TILE + 8, 1, 1);
        }
      } else if (kind === "grass") {
        // Organic darker grass outline where grass borders stone/floor + occasional small blade highlight.
        const px = x * TILE, py = y * TILE;
        if (y > 0 && tileAt(template, x, y - 1) !== "grass") {
          ctx.fillStyle = "#1e2e18";
          ctx.fillRect(px, py, TILE, 1);
        }
        if (noise(x + 13, y + 7) > 0.82) {
          ctx.fillStyle = "#92b862";
          ctx.fillRect(px + 6, py + 5, 1, 2);
          ctx.fillRect(px + 8, py + 6, 1, 2);
        }
      }

      // Subtle shoreline rim where water meets walkable land, plus animated water sparkles.
      if (kind === "water") {
        if (y > 0 && isWalkable(tileAt(template, x, y - 1))) {
          ctx.fillStyle = "rgba(12, 22, 28, 0.42)";
          ctx.fillRect(x * TILE, y * TILE, TILE, 2);
        }
        if (y + 1 < gridHeight && isWalkable(tileAt(template, x, y + 1))) {
          ctx.fillStyle = "rgba(165, 218, 232, 0.22)";
          ctx.fillRect(x * TILE, y * TILE + TILE - 1, TILE, 1);
        }
        if (!reduced && (Math.floor(frame / 18) + x * 3 + y * 5) % 9 === 0) {
          const sx = x * TILE + 2 + Math.floor(noise(x, y) * 10);
          const sy = y * TILE + 3 + Math.floor(noise(y, x) * 9);
          ctx.fillStyle = "rgba(218, 246, 255, 0.58)";
          ctx.fillRect(sx, sy, 2, 1);
        }
      }
    }
  }

  // Architectural wall shadows: cast south and east from walls and facades onto walkable tiles.
  for (let y = range.y0; y < range.y1; y += 1) {
    for (let x = range.x0; x < range.x1; x += 1) {
      const kind = tileAt(template, x, y);
      if (kind === "wall" || kind === "facade" || kind === "wreck") {
        // Subtle north-west stone rim highlight on walls.
        if (y === 0 || tileAt(template, x, y - 1) === "void") {
          ctx.fillStyle = "rgba(255, 235, 200, 0.08)";
          ctx.fillRect(x * TILE, y * TILE, TILE, 1);
        }
        continue;
      }
      if (kind === "void") continue;
      const above = y > 0 ? tileAt(template, x, y - 1) : "void";
      if (above === "wall" || above === "facade" || above === "wreck") {
        ctx.fillStyle = "rgba(10, 8, 6, 0.36)";
        ctx.fillRect(x * TILE, y * TILE, TILE, 4);
        ctx.fillStyle = "rgba(10, 8, 6, 0.16)";
        ctx.fillRect(x * TILE, y * TILE + 4, TILE, 3);
      }
      const left = x > 0 ? tileAt(template, x - 1, y) : "void";
      if (left === "wall" || left === "facade" || left === "wreck") {
        ctx.fillStyle = "rgba(10, 8, 6, 0.22)";
        ctx.fillRect(x * TILE, y * TILE, 3, TILE);
      }
    }
  }

  // Room decorations.
  for (const decor of DECOR[template.id] ?? []) {
    if (decor.shadow) drawShadow(ctx, decor.x * TILE, decor.y * TILE, true);
    if (decor.glow) drawLampGlow(ctx, decor.x * TILE, decor.y * TILE, frame, TILE * 2.1, 0.95 * lampBoost);
    ctx.drawImage(spriteCanvas(decor.sprite), decor.x * TILE, decor.y * TILE);
  }

  // Hover reticle and click-to-walk destination marker (drawn on the ground layer).
  if (hoverTile) {
    const hoverDoor = template.doors.find(d => d.x === hoverTile.x && d.y === hoverTile.y);
    const hoverObject = state.objects.some(o => o.roomId === state.roomId && o.x === hoverTile.x && o.y === hoverTile.y);
    const hoverActor = state.actors.some(a => a.roomId === state.roomId && a.x === hoverTile.x && a.y === hoverTile.y);
    const hoverAnchor = anchorsOf(template.id).some(a => a.x === hoverTile.x && (a.y === hoverTile.y || a.y - 1 === hoverTile.y));
    const hoverPoi = poisInArea(template.id).some(p => p.x === hoverTile.x && p.y === hoverTile.y);
    if (hoverDoor) {
      const isArch = hoverDoor.art === "arch" || hoverDoor.art === "stairs";
      drawTileReticle(ctx, hoverTile.x, hoverTile.y, isArch ? "rgba(186, 244, 218, 0.92)" : "rgba(255, 234, 176, 0.92)", 0);
    } else if (hoverObject || hoverActor || hoverAnchor || hoverPoi) {
      drawTileReticle(ctx, hoverTile.x, hoverTile.y, "rgba(255, 232, 180, 0.72)", 1);
    } else if (isWalkable(tileAt(template, hoverTile.x, hoverTile.y))) {
      drawTileReticle(ctx, hoverTile.x, hoverTile.y, "rgba(255, 232, 180, 0.36)", 1);
    }
  }
  if (walkTarget) {
    const pulse = 0.55 + 0.45 * (Math.sin(frame / 8) * 0.5 + 0.5);
    drawTileReticle(ctx, walkTarget.x, walkTarget.y, `rgba(255, 226, 160, ${0.5 + 0.45 * pulse})`, 2);
  }

  if (placeTarget) drawPlaceRing(ctx, placeTarget.x * TILE, placeTarget.y * TILE, frame);

  // Big props anchor on their bottom-left tile and grow upwards.
  for (const landmark of REGION_LANDMARKS[template.id] ?? []) {
    const sprite = LANDMARK_SPRITES[landmark.key];
    if (!sprite) continue;
    const left = landmark.x * TILE;
    const top = (landmark.y + 1) * TILE - sprite.h;
    if (landmark.glow || landmark.key === "lampPostLit") {
      drawLampGlow(ctx, landmark.x * TILE, (landmark.y - 1) * TILE, frame, TILE * 2.3, 1.05);
    }
    if (landmark.key.startsWith("lampPost") || landmark.key.startsWith("deadTree")) drawShadow(ctx, landmark.x * TILE, landmark.y * TILE);
    ctx.drawImage(spriteCanvas(sprite), left, top);
  }

  // Anchors sit on the ground like landmarks: lit ones emit a warm beacon halo.
  if (template.id) {
    for (const anchor of anchorsOf(template.id)) {
      const lit = state.anchors.includes(anchor.id);
      if (lit) drawLampGlow(ctx, anchor.x * TILE, (anchor.y - 1) * TILE, frame, TILE * 1.8, 0.9);
      const sprite = lit ? ANCHOR_SPRITES.lit : ANCHOR_SPRITES.unlit;
      ctx.drawImage(spriteCanvas(sprite), anchor.x * TILE, (anchor.y + 1) * TILE - sprite.h);
    }

    // Undiscovered companion exploration vignettes shimmer gently on the ground.
    const doneVignettes = new Set(state.completedVignettes ?? []);
    for (const v of vignettesOf(template.id)) {
      if (doneVignettes.has(v.id)) continue;
      if (v.x < range.x0 || v.x >= range.x1 || v.y < range.y0 || v.y >= range.y1) continue;
      const pulse = 0.5 + 0.5 * Math.sin(frame / 10 + v.x * 0.7);
      const cx = v.x * TILE + 8;
      const cy = v.y * TILE + 8 - Math.round(pulse * 2);
      ctx.fillStyle = `rgba(176, 232, 206, ${0.22 + 0.25 * pulse})`;
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = `rgba(255, 240, 190, ${0.7 + 0.3 * pulse})`;
      ctx.fillRect(cx, cy - 3, 1, 7);
      ctx.fillRect(cx - 3, cy, 7, 1);
      ctx.fillStyle = "#fff9e6";
      ctx.fillRect(cx, cy, 1, 1);
    }

    // Summoned living-world resident NPCs (【生生不息】) add warmth & street life.
    const summonedSet = new Set(state.residents ?? []);
    for (const resident of residentsOf(template.id)) {
      if (!summonedSet.has(resident.id)) continue;
      if (resident.x < range.x0 - 1 || resident.x > range.x1 + 1 || resident.y < range.y0 - 1 || resident.y > range.y1 + 1) continue;
      const sprite = RESIDENT_SPRITES[resident.id];
      if (!sprite) continue;
      if (resident.glow) {
        drawLampGlow(ctx, resident.x * TILE, resident.y * TILE, frame, TILE * 2.2, 0.95 * lampBoost);
      }
      drawShadow(ctx, resident.x * TILE, resident.y * TILE);
      const bob = reduced ? 0 : (Math.floor((frame + resident.x * 7) / 36) % 2 === 0 ? 0 : -1);
      ctx.drawImage(spriteCanvas(sprite), resident.x * TILE, resident.y * TILE + bob);
    }

    // Twelve Zodiac trial hosts (人级 / 地级 / 天级时刻) in outer regions.
    // 天级时刻 climax bosses only appear once their story prerequisites are cleared.
    const clearedList = state.clearedGames ?? [];
    const clearedSet = new Set(clearedList);
    for (const trial of trialsOf(template.id)) {
      if (!isTrialVisible(trial, clearedList)) continue;
      if (trial.x < range.x0 - 1 || trial.x > range.x1 + 1 || trial.y < range.y0 - 1 || trial.y > range.y1 + 1) continue;
      const sprite = ZODIAC_HOST_SPRITES[trial.id as keyof typeof ZODIAC_HOST_SPRITES];
      if (!sprite) continue;
      const cleared = clearedSet.has(trial.id);
      const pulse = 0.55 + 0.45 * Math.sin(frame / 12 + trial.x);
      const cx = trial.x * TILE + 8;
      const cy = trial.y * TILE + 8;
      // Distinct tier aura under host feet
      ctx.fillStyle = cleared
        ? "rgba(159, 216, 190, 0.25)"
        : trial.tier === "tian"
          ? `rgba(240, 178, 86, ${0.22 + 0.22 * pulse})`
          : trial.tier === "di"
            ? `rgba(218, 92, 92, ${0.2 + 0.16 * pulse})`
            : `rgba(232, 200, 138, ${0.16 + 0.12 * pulse})`;
      ctx.fillRect(cx - 8, cy + 2, 16, 6);
      if (trial.tier === "tian" && !cleared) {
        drawLampGlow(ctx, trial.x * TILE, trial.y * TILE, frame, TILE * 2.4, 1.15);
      }
      drawShadow(ctx, trial.x * TILE, trial.y * TILE, true);
      const bob = reduced ? 0 : (Math.floor((frame + trial.y * 5) / 28) % 2 === 0 ? 0 : -1);
      ctx.drawImage(spriteCanvas(sprite), trial.x * TILE, trial.y * TILE + bob);
    }

    // Story-encounter pixel-world allies standing at their story trigger spot.
    const metSet = new Set(state.metAllies ?? []);
    for (const ally of storyAlliesOf(template.id)) {
      if (state.activeAllyId === ally.id) continue; // drawn beside player when following
      if (ally.x < range.x0 - 1 || ally.x > range.x1 + 1 || ally.y < range.y0 - 1 || ally.y > range.y1 + 1) continue;
      const sprite = (ALLY_SPRITES as Record<string, Sprite>)[ally.id] ?? ALLY_SPRITES["ally:ferryman"];
      if (!sprite) continue;
      if (!metSet.has(ally.id)) {
        const pulse = 0.5 + 0.5 * Math.sin(frame / 10 + ally.x);
        ctx.fillStyle = `rgba(176, 232, 206, ${0.45 + 0.45 * pulse})`;
        ctx.fillRect(ally.x * TILE + 7, ally.y * TILE - 4, 2, 3);
      }
      drawShadow(ctx, ally.x * TILE, ally.y * TILE);
      const bob = reduced ? 0 : (Math.floor((frame + ally.x * 9) / 34) % 2 === 0 ? 0 : -1);
      ctx.drawImage(spriteCanvas(sprite), ally.x * TILE, ally.y * TILE + bob);
    }

    // Active pixel-world ally trails cleanly without overlapping the player or any companion.
    if (state.activeAllyId) {
      const activeAlly = allyById(state.activeAllyId);
      const sprite = activeAlly ? ((ALLY_SPRITES as Record<string, Sprite>)[activeAlly.id] ?? ALLY_SPRITES["ally:ferryman"]) : null;
      if (activeAlly && sprite && template.id === activeAlly.areaId) {
        const dx = state.facing === "right" ? -1 : state.facing === "left" ? 1 : 0;
        const dy = state.facing === "down" ? -1 : state.facing === "up" ? 1 : 0;
        const px = dy; // perpendicular flank
        const py = dx;
        const taken = new Set<string>([`${state.x},${state.y}`]);
        for (const a of state.actors) {
          if (a.roomId === state.roomId) taken.add(`${a.x},${a.y}`);
        }
        const candidates = [
          { x: state.x + dx, y: state.y + dy },
          { x: state.x + dx * 2, y: state.y + dy * 2 },
          { x: state.x + dx + px, y: state.y + dy + py },
          { x: state.x + dx - px, y: state.y + dy - py },
          { x: state.x + px, y: state.y + py },
          { x: state.x - px, y: state.y - py },
          { x: state.x - dx, y: state.y - dy }
        ];
        const spot = candidates.find(p => !taken.has(`${p.x},${p.y}`) && isWalkable(tileAt(template, p.x, p.y)));
        if (spot) {
          drawShadow(ctx, spot.x * TILE, spot.y * TILE);
          ctx.drawImage(spriteCanvas(sprite), spot.x * TILE, spot.y * TILE);
        }
      }
    }
  }

  // Doors & portals with directional inward light spill and exit chevrons.
  for (const door of template.doors) {
    const locked = doorLocked(state, door) !== null;
    drawDoorLight(ctx, door, template.grid, frame, locked);
    const art = door.art === "arch" ? ARCH_DOOR_SPRITE : door.art === "stairs" ? STAIRS_DOOR_SPRITE : DOOR_SPRITE;
    ctx.drawImage(spriteCanvas(art), door.x * TILE, door.y * TILE);
  }

  // Canon Faction NPCs (both inside HQ interior halls & roaming outdoor regions).
  for (const fNpc of allFactionMapNpcsOf(template.id, reunitedCatMembers)) {
    if (fNpc.x < range.x0 - 1 || fNpc.x > range.x1 + 1 || fNpc.y < range.y0 - 1 || fNpc.y > range.y1 + 1) continue;
    const sprite = FACTION_NPC_SPRITES[fNpc.factionId];
    if (!sprite) continue;
    const pulse = 0.55 + 0.45 * Math.sin(frame / 14 + fNpc.x);
    ctx.fillStyle = fNpc.color;
    ctx.globalAlpha = 0.22 + 0.16 * pulse;
    ctx.fillRect(fNpc.x * TILE + 1, fNpc.y * TILE + 10, TILE - 2, 6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = fNpc.color;
    ctx.fillRect(fNpc.x * TILE + 7, fNpc.y * TILE - 4, 2, 3);
    drawShadow(ctx, fNpc.x * TILE, fNpc.y * TILE);
    const bob = reduced ? 0 : (Math.floor((frame + fNpc.y * 7) / 32) % 2 === 0 ? 0 : -1);
    ctx.drawImage(spriteCanvas(sprite), fNpc.x * TILE, fNpc.y * TILE + bob);
  }

  for (const object of state.objects.filter(o => o.roomId === state.roomId)) {
    const sprite = ITEM_SPRITES[object.itemId];
    if (object.itemId === "fixed_lamp" || object.itemId === "lantern_post") drawLampGlow(ctx, object.x * TILE, object.y * TILE, frame, TILE * 2.4, 1.2 * lampBoost);
    else if (object.itemId === "broken_lamp") drawLampGlow(ctx, object.x * TILE, object.y * TILE, frame, TILE * 1.3, 0.55);
    if (!sprite) continue;
    // A plank laid as a bridge hugs the ground instead of standing upright.
    const lift = object.state === "bridge" ? 4 : 0;
    if (!lift) drawShadow(ctx, object.x * TILE, object.y * TILE);
    if (!drawExternalSprite(ctx, object.itemId, object.x * TILE, object.y * TILE + lift, TILE, TILE)) {
      ctx.drawImage(spriteCanvas(sprite), object.x * TILE, object.y * TILE + lift);
    }
  }

  // Lush trees grown by 「茂木」 rise above their ground tile with soft contact shadows.
  if (state.restoredTiles) {
    const prefix = `${state.roomId}:`;
    for (const [key, stage] of Object.entries(state.restoredTiles)) {
      if (stage !== "tree" || !key.startsWith(prefix)) continue;
      const [tx, ty] = key.slice(prefix.length).split(",").map(Number);
      if (tx < range.x0 || tx >= range.x1 || ty < range.y0 || ty >= range.y1) continue;
      drawShadow(ctx, tx * TILE, ty * TILE, true);
      const top = (ty + 1) * TILE - LUSH_TREE_SPRITE.h;
      if (!drawExternalSprite(ctx, "tree", tx * TILE, top, LUSH_TREE_SPRITE.w, LUSH_TREE_SPRITE.h)) {
        ctx.drawImage(spriteCanvas(LUSH_TREE_SPRITE), tx * TILE, top);
      }
    }
  }

  // Open-World Exploration POIs: Chests, Echo Puzzles, End-Land Shards & Lore Tablets.
  for (const poi of poisInArea(template.id)) {
    if (poi.x < range.x0 - 1 || poi.x > range.x1 + 1 || poi.y < range.y0 - 1 || poi.y > range.y1 + 1) continue;
    const done = collectedPoiSet.has(poi.id);
    const px = poi.x * TILE;
    const py = poi.y * TILE;
    const pulse = reduced ? 0.5 : (Math.sin(frame / 10 + poi.x) * 0.5 + 0.5);

    if (poi.kind === "shard") {
      if (done) continue; // Collected shards vanish cleanly
      const bob = reduced ? 0 : Math.round(Math.sin(frame / 9 + poi.y) * 2);
      ctx.fillStyle = `rgba(121, 226, 196, ${0.22 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(px + 8, py + 7 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#79e2c4";
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 2 + bob);
      ctx.lineTo(px + 12, py + 7 + bob);
      ctx.lineTo(px + 8, py + 12 + bob);
      ctx.lineTo(px + 4, py + 7 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff7d6";
      ctx.fillRect(px + 7, py + 5 + bob, 2, 3);
    } else if (poi.kind === "chest") {
      drawShadow(ctx, px, py);
      if (!done) {
        ctx.fillStyle = poi.tier === "precious"
          ? `rgba(255, 214, 102, ${0.22 + pulse * 0.25})`
          : `rgba(255, 230, 160, ${0.14 + pulse * 0.16})`;
        ctx.beginPath();
        ctx.arc(px + 8, py + 9, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      const bodyCol = poi.tier === "precious" ? "#c99632" : poi.tier === "exquisite" ? "#7a8da8" : "#8c5c36";
      const rimCol = poi.tier === "precious" ? "#ffe68a" : poi.tier === "exquisite" ? "#dce8f5" : "#d9b06a";
      ctx.fillStyle = "#16110c";
      ctx.fillRect(px + 2, py + 5, 12, 9);
      ctx.fillStyle = done ? "#3d332a" : bodyCol;
      ctx.fillRect(px + 3, py + (done ? 8 : 6), 10, done ? 5 : 7);
      ctx.fillStyle = done ? "#6e6252" : rimCol;
      ctx.fillRect(px + 3, py + (done ? 6 : 8), 10, 1);
      ctx.fillRect(px + 7, py + 8, 2, 2);
    } else if (poi.kind === "puzzle") {
      drawShadow(ctx, px, py);
      const glowCol = done ? "rgba(121, 226, 196, 0.32)" : `rgba(255, 152, 92, ${0.22 + pulse * 0.28})`;
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.arc(px + 8, py + 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1c1816";
      ctx.fillRect(px + 3, py + 4, 10, 10);
      ctx.fillStyle = done ? "#4e8f7b" : "#6b5446";
      ctx.fillRect(px + 4, py + 5, 8, 8);
      ctx.fillStyle = done ? "#a8ffe2" : "#ffbe73";
      ctx.fillRect(px + 6, py + 7, 4, 4);
    } else if (poi.kind === "lore") {
      drawShadow(ctx, px, py);
      ctx.fillStyle = "#18191e";
      ctx.fillRect(px + 4, py + 3, 8, 11);
      ctx.fillStyle = done ? "#5d646e" : "#85909e";
      ctx.fillRect(px + 5, py + 4, 6, 9);
      ctx.fillStyle = done ? "#9eaab8" : "#ffe49e";
      ctx.fillRect(px + 6, py + 6, 4, 1);
      ctx.fillRect(px + 6, py + 8, 4, 1);
      ctx.fillRect(px + 6, py + 10, 3, 1);
    }
  }

  // Selected object corner frame.
  const selected = selectedObjectId
    ? state.objects.find(o => o.id === selectedObjectId && o.roomId === state.roomId)
    : null;
  if (selected) {
    const x = selected.x * TILE, y = selected.y * TILE;
    ctx.strokeStyle = "rgba(255, 226, 160, 0.85)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    drawTileReticle(ctx, selected.x, selected.y, "#fff0c4", 0);
  }

  const actors = state.actors.filter(a => a.roomId === state.roomId);
  actors.forEach((actor, index) => {
    const vis = actorVisuals?.[actor.companionId];
    const ax = vis ? vis.x : actor.x;
    const ay = vis ? vis.y : actor.y;
    const moving = vis ? Math.hypot(actor.x - vis.x, actor.y - vis.y) > 0.08 : false;
    const facing = vis?.facing ?? actor.facing;
    const sprite =
      facing === "up" ? COMPANION_UP :
      facing === "right" ? (moving && stepping ? COMPANION_RIGHT_STEP : COMPANION_RIGHT) :
      facing === "left" ? (moving && stepping ? COMPANION_LEFT_STEP : COMPANION_LEFT) :
      facing ? (moving && stepping ? COMPANION_DOWN_STEP : COMPANION_DOWN) :
      index % 3 === 2 ? COMPANION_RIGHT : index % 3 === 1 ? COMPANION_LEFT : COMPANION_DOWN;
    const px = Math.round(ax * TILE);
    const py = Math.round(ay * TILE);
    const topY = py + TILE - sprite.h;
    drawShadow(ctx, px, py);
    ctx.drawImage(companionVariant(sprite, actor.companionId), px, topY);

    // Subtle follow-mode halo under a following companion, or speech/emote bubble above head.
    if (actor.mode === "follow") {
      ctx.fillStyle = "rgba(159, 216, 190, 0.55)";
      ctx.fillRect(px + 5, py + TILE - 1, 6, 1);
    }
    if (actorBubble && actorBubble.active && actorBubble.companionId === actor.companionId) {
      const bob = Math.round(Math.sin(frame / 10) * 1);
      const bx = px + 3;
      const by = topY - 9 + bob;
      ctx.fillStyle = "rgba(18, 24, 19, 0.92)";
      ctx.fillRect(bx, by, 10, 7);
      ctx.strokeStyle = "#ffe6aa";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, 9, 6);
      ctx.fillStyle = actorBubble.emote === "heart" ? "#f29ca3" : "#ffe6aa";
      ctx.fillRect(bx + 3, by + 3, 1, 1);
      ctx.fillRect(bx + 5, by + 3, 1, 1);
      ctx.fillRect(bx + 7, by + 3, 1, 1);
    }
  });

  const encounter = state.encounter?.status === "active" ? state.encounter : null;
  if (encounter) {
    for (const barrier of encounter.blocked) {
      if (state.objects.some(o => o.roomId === state.roomId && o.x === barrier.x && o.y === barrier.y)) continue;
      ctx.fillStyle = "#7a2f2f99";
      ctx.fillRect(barrier.x * TILE + 1, barrier.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = "#c2685a";
      ctx.fillRect(barrier.x * TILE + 6, barrier.y * TILE + 4, 4, TILE - 8);
    }
    const { at, next, goal, exit } = encounterGuide(encounter);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#9acee4";
    ctx.strokeRect(exit.x * TILE + 1.5, exit.y * TILE + 1.5, TILE - 3, TILE - 3);
    if (!encounter.carrying) {
      ctx.strokeStyle = "#ffe2a0";
      ctx.strokeRect(goal.x * TILE + 1.5, goal.y * TILE + 1.5, TILE - 3, TILE - 3);
      ctx.drawImage(spriteCanvas(ITEM_SPRITES.fixed_lamp), goal.x * TILE, goal.y * TILE);
    }
    ctx.strokeStyle = "#f38768";
    ctx.strokeRect(next.x * TILE + 1.5, next.y * TILE + 1.5, TILE - 3, TILE - 3);
    ctx.fillStyle = "#662b29";
    ctx.fillRect(at.x * TILE + 3, at.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = "#f38768";
    ctx.fillRect(at.x * TILE + 6, at.y * TILE + 6, 4, 4);
  }

  // Real-time Co-op multiplayer peers in the same map (with jade aura & overhead name tag).
  for (const peer of coopPeers) {
    if (peer.x < range.x0 - 1 || peer.x > range.x1 + 1 || peer.y < range.y0 - 1 || peer.y > range.y1 + 1) continue;
    const pSprite =
      peer.facing === "up" ? PLAYER_UP :
      peer.facing === "right" ? PLAYER_RIGHT :
      peer.facing === "left" ? PLAYER_LEFT :
      PLAYER_DOWN;
    const px = peer.x * TILE;
    const py = peer.y * TILE;
    ctx.fillStyle = "rgba(110, 224, 210, 0.32)";
    ctx.fillRect(px + 1, py + 11, TILE - 2, 5);
    drawShadow(ctx, px, py);
    ctx.drawImage(spriteCanvas(pSprite), px, (peer.y + 1) * TILE - pSprite.h);
    // Overhead name tag
    ctx.save();
    ctx.font = "bold 6px sans-serif";
    ctx.textAlign = "center";
    const label = peer.emote ? `${peer.emote} ${peer.name}` : peer.name;
    const tw = Math.min(54, Math.max(20, label.length * 6 + 6));
    ctx.fillStyle = "rgba(10, 20, 22, 0.82)";
    ctx.fillRect(px + 8 - tw / 2, py - 11, tw, 8);
    ctx.fillStyle = "#9ef5e8";
    ctx.fillText(label.slice(0, 8), px + 8, py - 5);
    ctx.restore();
  }

  // During an encounter, its position replaces the saved exploration position.
  const player = encounter ?? state;
  const playerSprite =
    encounter ? PLAYER_DOWN :
    state.facing === "up" ? (stepping ? PLAYER_UP_STEP : PLAYER_UP) :
    state.facing === "right" ? (stepping ? PLAYER_RIGHT_STEP : PLAYER_RIGHT) :
    state.facing === "left" ? (stepping ? PLAYER_LEFT_STEP : PLAYER_LEFT) :
    stepping ? PLAYER_DOWN_STEP : PLAYER_DOWN;
  const playerExtKey = `player_${encounter ? "down" : state.facing}`;
  drawShadow(ctx, player.x * TILE, player.y * TILE);
  if (!drawExternalSprite(ctx, playerExtKey, player.x * TILE, (player.y + 1) * TILE - playerSprite.h, playerSprite.w, playerSprite.h)) {
    ctx.drawImage(spriteCanvas(playerSprite), player.x * TILE, (player.y + 1) * TILE - playerSprite.h);
  }

  if (encounter?.carrying) {
    drawLampGlow(ctx, player.x * TILE, player.y * TILE, frame, TILE * 1.8, 1.1);
    ctx.drawImage(spriteCanvas(ITEM_SPRITES.fixed_lamp), player.x * TILE, player.y * TILE);
  }

  // Genshin-style golden story waypoint beacon & flowing golden guidance trail!
  if (storyWaypoint && !encounter) {
    const wx = storyWaypoint.x;
    const wy = storyWaypoint.y;
    const px = player.x * TILE + 8;
    const py = player.y * TILE + 8;
    const tx = wx * TILE + 8;
    const ty = wy * TILE + 8;
    const distTiles = Math.abs(wx - state.x) + Math.abs(wy - state.y);
    const vecX = tx - px;
    const vecY = ty - py;
    const vecLen = Math.hypot(vecX, vecY);

    // 1. Flowing golden ground guidance stream from player feet toward objective (Genshin V-track feel)
    if (vecLen > TILE * 1.5) {
      const ux = vecX / vecLen;
      const uy = vecY / vecLen;
      const maxTrailLen = Math.min(vecLen - 10, TILE * 14);
      const phase = reduced ? 0 : (frame * 0.9) % 18;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 224, 130, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = -phase;
      ctx.beginPath();
      ctx.moveTo(px + ux * 10, py + uy * 10);
      ctx.lineTo(px + ux * maxTrailLen, py + uy * maxTrailLen);
      ctx.stroke();
      ctx.setLineDash([]);
      // Animated golden light motes gliding along the guidance path
      for (let step = phase; step < maxTrailLen; step += 18) {
        const mx = px + ux * step;
        const my = py + uy * step;
        const fade = Math.max(0.15, 1 - step / (TILE * 15));
        ctx.fillStyle = `rgba(255, 240, 180, ${(0.85 * fade).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. In-viewport golden light pillar, diamond ◆, and floating distance label
    if (wx >= range.x0 - 1 && wx <= range.x1 + 1 && wy >= range.y0 - 1 && wy <= range.y1 + 1) {
      const pulse = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(frame / 10);
      const bob = reduced ? 0 : Math.round(Math.sin(frame / 12) * 2);
      const cx = wx * TILE + 8;
      const cy = wy * TILE + 8;
      // Soft vertical golden light beam
      const beam = ctx.createLinearGradient(cx, cy - 34, cx, cy + 4);
      beam.addColorStop(0, "rgba(255, 232, 160, 0)");
      beam.addColorStop(0.65, `rgba(255, 218, 128, ${0.18 + 0.14 * pulse})`);
      beam.addColorStop(1, `rgba(255, 236, 178, ${0.34 + 0.18 * pulse})`);
      ctx.fillStyle = beam;
      ctx.fillRect(cx - 6, cy - 34, 12, 38);
      // Pulsing golden ring on the ground
      ctx.strokeStyle = `rgba(255, 226, 148, ${0.65 + 0.35 * pulse})`;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(wx * TILE + 1.5, wy * TILE + 1.5, TILE - 3, TILE - 3);
      // Floating golden diamond ◆
      const dy = wy * TILE - 12 + bob;
      ctx.fillStyle = "#ffe28a";
      ctx.fillRect(cx, dy - 4, 1, 9);
      ctx.fillRect(cx - 1, dy - 3, 3, 7);
      ctx.fillRect(cx - 2, dy - 2, 5, 5);
      ctx.fillRect(cx - 3, dy - 1, 7, 3);
      ctx.fillRect(cx - 4, dy, 9, 1);
      ctx.fillStyle = "#fffbe8";
      ctx.fillRect(cx, dy - 1, 1, 3);
      ctx.fillRect(cx - 1, dy, 3, 1);
      // Floating distance pill
      ctx.save();
      ctx.font = "bold 7px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(14, 12, 10, 0.78)";
      ctx.fillRect(cx - 14, dy - 15, 28, 9);
      ctx.fillStyle = "#ffe89e";
      ctx.fillText(`${distTiles}m`, cx, dy - 8);
      ctx.restore();
    }
  }

  ctx.restore();

  // Screen-space atmosphere, motes, ash and vignette.
  drawAtmosphere(ctx, width, height, template.id, timeMood, renewal);
  if (outdoor) {
    drawHaze(ctx, width, height);
    if (!reduced) {
      if (rain) drawRain(ctx, width, height, frame);
      else drawAsh(ctx, width, height, frame, renewal, crimson);
    }
  } else if (!reduced) {
    if (template.id === "hill" || template.id === "plaza") drawAmbientMotes(ctx, width, height, frame, "firefly");
    else if (template.id === "cabin" || template.id === "room") drawAmbientMotes(ctx, width, height, frame, "dust");
  }

  // Off-screen golden directional compass when the story waypoint lies outside the visible viewport.
  if (storyWaypoint && !encounter) {
    const sx = (camera.originX + storyWaypoint.x + 0.5) * TILE + Math.round(camOff.x);
    const sy = (camera.originY + storyWaypoint.y + 0.5) * TILE + Math.round(camOff.y);
    const margin = 10;
    if (sx < margin || sx > width - margin || sy < margin || sy > height - margin) {
      const cx = Math.max(14, Math.min(width - 14, sx));
      const cy = Math.max(14, Math.min(height - 14, sy));
      const angle = Math.atan2(sy - cy, sx - cx);
      const dist = Math.abs(storyWaypoint.x - state.x) + Math.abs(storyWaypoint.y - state.y);
      const pulse = reduced ? 0.7 : 0.6 + 0.4 * Math.sin(frame / 10);

      ctx.save();
      ctx.translate(cx, cy);
      // Dark pill backdrop
      ctx.fillStyle = "rgba(16, 14, 12, 0.82)";
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 224, 142, ${0.65 + 0.3 * pulse})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Directional arrow pointing toward waypoint
      ctx.rotate(angle);
      ctx.fillStyle = "#ffe596";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-3, -4);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Tiny distance + target label beside the compass badge
      ctx.save();
      ctx.font = "bold 7px sans-serif";
      ctx.textAlign = "center";
      const shortLabel = storyWaypoint.label.length > 8 ? `${storyWaypoint.label.slice(0, 8)}…` : storyWaypoint.label;
      const tag = `${shortLabel} ${dist}m`;
      const tagW = Math.min(92, Math.max(34, tag.length * 6 + 8));
      const txPos = Math.max(tagW / 2 + 4, Math.min(width - tagW / 2 - 4, cx));
      const labelY = cy < height - 26 ? cy + 17 : cy - 12;
      ctx.fillStyle = "rgba(14, 12, 10, 0.82)";
      ctx.fillRect(txPos - tagW / 2, labelY - 7, tagW, 10);
      ctx.fillStyle = "#ffeab2";
      ctx.fillText(tag, txPos, labelY);
      ctx.restore();
    }
  }
}

/** Grid position under a pointer, or null when the click lands outside the map. */
export function tileFromPointer(state: WorldState, width: number, height: number, px: number, py: number) {
  const room = state.rooms.find(r => r.id === state.roomId);
  if (!room) return null;
  const template = areaOf(room.templateId);
  if (!template) return null;
  const focus = state.encounter?.status === "active" ? state.encounter : state;
  const camera = cameraFor(template.grid[0].length, template.grid.length, Math.max(1, Math.round(width / TILE)), Math.max(1, Math.round(height / TILE)), focus);
  return tileAtPoint(camera, px, py, template.grid[0].length, template.grid.length);
}

export { ALL_SPRITES };
