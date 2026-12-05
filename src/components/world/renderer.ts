"use client";

/**
 * Minimal canvas renderer for `/world`. It owns drawing and input only; every
 * state change is a plain data object from `@/lib/world/rules`.
 *
 * Art is pre-rendered once per sprite into a small offscreen canvas, then blitted
 * 1:1 each frame; the element is upscaled by CSS with `image-rendering: pixelated`,
 * so the result stays crisp at any device scale.
 */
import { tileAt, type TileKind } from "@/lib/world/maps";
import { areaOf } from "@/lib/world/atlas";
import { encounterGuide } from "@/lib/world/rules";
import { anchorsOf } from "@/lib/world/anchors";
import type { WorldState } from "@/lib/world/types";
import {
  ALL_SPRITES,
  ANCHOR_SPRITES,
  ARCH_DOOR_SPRITE,
  COMPANION_DOWN,
  COMPANION_LEFT,
  COMPANION_RIGHT,
  DECOR_SPRITES,
  DOOR_SPRITE,
  FLOOR_SPRITE_B,
  ITEM_SPRITES,
  PLAYER_DOWN,
  PLAYER_DOWN_STEP,
  PLAYER_LEFT,
  PLAYER_LEFT_STEP,
  PLAYER_RIGHT,
  PLAYER_RIGHT_STEP,
  PLAYER_UP,
  STAIRS_DOOR_SPRITE,
  TILE_SPRITES,
  WATER_SPRITE_B,
  type Sprite
} from "./sprites";
import { LANDMARK_SPRITES } from "./sprites";
import { REGION_LANDMARKS } from "./landmarks";
import { SCALE, TILE, cameraFor, tileAtPoint, visibleRange } from "./renderer-view";
import { drawAsh, drawHaze, drawSky, drawSkyline } from "./sky";

export { TILE, SCALE };

/** Decoration layout per room: purely presentational, never rules state. */
const DECOR: Partial<Record<string, { sprite: Sprite; x: number; y: number; glow?: boolean; shadow?: boolean }[]>> = {
  cabin: [
    { sprite: DECOR_SPRITES.window, x: 6, y: 0 },
    { sprite: DECOR_SPRITES.lantern, x: 2, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 2, y: 5 },
    { sprite: DECOR_SPRITES.stool, x: 5, y: 2 },
    { sprite: DECOR_SPRITES.plant, x: 8, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 4, y: 7 }
  ],
  station: [
    { sprite: DECOR_SPRITES.lantern, x: 5, y: 0, glow: true },
    { sprite: DECOR_SPRITES.lantern, x: 9, y: 0, glow: true },
    { sprite: DECOR_SPRITES.bench, x: 1, y: 2 },
    { sprite: DECOR_SPRITES.bench, x: 11, y: 6 },
    { sprite: DECOR_SPRITES.plant, x: 12, y: 1 },
    { sprite: DECOR_SPRITES.mat, x: 6, y: 7 }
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
    { sprite: DECOR_SPRITES.lantern, x: 1, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rubble, x: 9, y: 2 },
    { sprite: DECOR_SPRITES.plant, x: 2, y: 7 },
    { sprite: DECOR_SPRITES.plant, x: 8, y: 6 }
  ],
  room: [
    { sprite: DECOR_SPRITES.lantern, x: 3, y: 0, glow: true },
    { sprite: DECOR_SPRITES.rug, x: 3, y: 3 }
  ]
};

const cache = new Map<Sprite, HTMLCanvasElement>();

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

/** Warm halo under a lit lamp, drawn beneath everything else. */
function drawLampGlow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const gradient = ctx.createRadialGradient(x + TILE / 2, y + TILE / 2, 2, x + TILE / 2, y + TILE / 2, TILE * 1.6);
  gradient.addColorStop(0, "rgba(255, 226, 160, 0.30)");
  gradient.addColorStop(0.6, "rgba(255, 200, 130, 0.10)");
  gradient.addColorStop(1, "rgba(255, 200, 130, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - TILE, y - TILE, TILE * 3, TILE * 3);
}

/** Soft contact shadow so a standing sprite is not pasted flat on the floor. */
function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "rgba(8, 6, 4, 0.30)";
  ctx.fillRect(x + 4, y + TILE - 3, TILE - 8, 2);
  ctx.fillStyle = "rgba(8, 6, 4, 0.16)";
  ctx.fillRect(x + 3, y + TILE - 1, TILE - 6, 1);
}

/** A pulsing warm ring on the tile the held item is meant to go on. */
function drawPlaceRing(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
  const pulse = 0.55 + 0.45 * (Math.sin(frame / 12) * 0.5 + 0.5);
  ctx.save();
  ctx.fillStyle = `rgba(255, 226, 160, ${0.10 + 0.12 * pulse})`;
  ctx.fillRect(x - TILE / 2, y - TILE / 2, TILE * 2, TILE * 2);
  ctx.strokeStyle = `rgba(255, 226, 160, ${0.55 + 0.45 * pulse})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
  ctx.fillStyle = "#ffe2a0";
  ctx.fillRect(x + TILE / 2 - 1, y - 3, 2, 3);
  ctx.fillRect(x + TILE / 2 - 1, y + TILE, 2, 3);
  ctx.restore();
}

/**
 * A door's light marks the way in. It is drawn from the doorway itself, so it also
 * shows on the player's side of a wall the door is cut into.
 */
function drawDoorLight(ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) {
  const pulse = 0.6 + 0.4 * (Math.sin(frame / 16) * 0.5 + 0.5);
  const gradient = ctx.createRadialGradient(x + TILE / 2, y + TILE / 2, 1, x + TILE / 2, y + TILE / 2, TILE * 1.15);
  gradient.addColorStop(0, `rgba(255, 226, 160, ${0.26 * pulse})`);
  gradient.addColorStop(1, "rgba(255, 200, 130, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - TILE / 2, y - TILE / 2, TILE * 2, TILE * 2);
  ctx.strokeStyle = `rgba(255, 226, 160, ${0.40 + 0.35 * pulse})`;
  ctx.lineWidth = 1;
  // A little arc over the top of the doorway, like light spilling out of it.
  ctx.beginPath();
  ctx.arc(x + TILE / 2, y + TILE / 2, TILE / 2 + 1, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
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
  const outdoor = template.ambience === "ash";
  const reduced = frame === 0;
  const range = visibleRange(camera, gridWidth, gridHeight);

  // Outside the region's outer wall there is skyline, not a void tile.
  if (outdoor) {
    drawSky(ctx, width, height);
    drawSkyline(ctx, width, height, camera);
  } else {
    ctx.fillStyle = "#0a0c0b";
    ctx.fillRect(0, 0, width, height);
  }

  const wave = Math.floor(frame / 24) % 2;
  const stepping = Math.floor(frame / 10) % 2 === 1;

  ctx.save();
  ctx.translate(camera.originX * TILE, camera.originY * TILE);

  // Ground layer. Wooden floors alternate between two joint layouts so a room
  // does not read as one repeated tile.
  for (let y = range.y0; y < range.y1; y += 1) {
    for (let x = range.x0; x < range.x1; x += 1) {
      const kind = tileAt(template, x, y);
      if (outdoor && kind === "void") continue;
      const sprite = kind === "floor" && (x + y) % 3 === 1 ? FLOOR_SPRITE_B : tileSprite(kind, wave + x + y);
      ctx.drawImage(spriteCanvas(sprite), x * TILE, y * TILE);
    }
  }

  // The top row is a wall, so the floor beneath it sits in its shadow.
  for (let y = Math.max(1, range.y0); y < range.y1; y += 1) {
    const row = template.grid[y];
    if (!row || !row.includes("#")) continue;
    const above = template.grid[y - 1];
    for (let x = range.x0; x < Math.min(range.x1, row.length); x += 1) {
      if (above[x] !== "#" || row[x] === "#") continue;
      ctx.fillStyle = "rgba(13, 10, 7, 0.34)";
      ctx.fillRect(x * TILE, y * TILE, TILE, 5);
      ctx.fillStyle = "rgba(13, 10, 7, 0.16)";
      ctx.fillRect(x * TILE, y * TILE + 5, TILE, 3);
    }
  }

  // The stand is a prop that stands on this tile rather than a floor decal: the
  // contact shadow keeps it from melting into the paving.
  for (const decor of DECOR[template.id] ?? []) {
    if (decor.shadow) drawShadow(ctx, decor.x * TILE, decor.y * TILE);
    if (decor.glow) drawLampGlow(ctx, decor.x * TILE, decor.y * TILE);
    ctx.drawImage(spriteCanvas(decor.sprite), decor.x * TILE, decor.y * TILE);
  }

  // A tile is only an interactive "put it here" target while something is armed,
  // and without a ring the plaza's stand is easy to lose on the cobble road.
  if (placeTarget) drawPlaceRing(ctx, placeTarget.x * TILE, placeTarget.y * TILE, frame);

  // Big props anchor on their bottom-left tile and grow upwards.
  for (const landmark of REGION_LANDMARKS[template.id] ?? []) {
    const sprite = LANDMARK_SPRITES[landmark.key];
    if (!sprite) continue;
    const left = landmark.x * TILE;
    const top = (landmark.y + 1) * TILE - sprite.h;
    if (landmark.glow) drawLampGlow(ctx, landmark.x * TILE, landmark.y * TILE);
    if (landmark.key.startsWith("lampPost") || landmark.key.startsWith("deadTree")) drawShadow(ctx, landmark.x * TILE, landmark.y * TILE);
    ctx.drawImage(spriteCanvas(sprite), left, top);
  }

  // Anchors sit on the ground like the landmarks: unlit ones are a dim post,
  // lit ones carry a warm plate. They never block walking.
  if (template.id) {
    for (const anchor of anchorsOf(template.id)) {
      const sprite = state.anchors.includes(anchor.id) ? ANCHOR_SPRITES.lit : ANCHOR_SPRITES.unlit;
      ctx.drawImage(spriteCanvas(sprite), anchor.x * TILE, (anchor.y + 1) * TILE - sprite.h);
    }
  }

  // Every door is drawn over the wall tile it sits in, in the art the map asked for.
  // A door that is a real portal gets a light of its own first, so the way in is
  // visible from a few tiles away on a dark wall as well as on a bright floor.
  for (const door of template.doors) {
    drawDoorLight(ctx, door.x * TILE, door.y * TILE, frame);
    const art = door.art === "arch" ? ARCH_DOOR_SPRITE : door.art === "stairs" ? STAIRS_DOOR_SPRITE : DOOR_SPRITE;
    ctx.drawImage(spriteCanvas(art), door.x * TILE, door.y * TILE);
  }

  for (const object of state.objects.filter(o => o.roomId === state.roomId)) {
    const sprite = ITEM_SPRITES[object.itemId];
    if (object.itemId === "fixed_lamp") drawLampGlow(ctx, object.x * TILE, object.y * TILE);
    if (!sprite) continue;
    // A plank laid as a bridge hugs the ground instead of standing upright.
    const lift = object.state === "bridge" ? 4 : 0;
    if (!lift) drawShadow(ctx, object.x * TILE, object.y * TILE);
    ctx.drawImage(spriteCanvas(sprite), object.x * TILE, object.y * TILE + lift);
  }

  // A chosen object gets a bright frame, so "I clicked it" is visible on the map.
  const selected = selectedObjectId
    ? state.objects.find(o => o.id === selectedObjectId && o.roomId === state.roomId)
    : null;
  if (selected) {
    const x = selected.x * TILE, y = selected.y * TILE;
    ctx.strokeStyle = "#ffe2a0";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    ctx.fillStyle = "#ffe2a0";
    ctx.fillRect(x, y, 4, 1);
    ctx.fillRect(x, y, 1, 4);
    ctx.fillRect(x + TILE - 4, y + TILE - 1, 4, 1);
    ctx.fillRect(x + TILE - 1, y + TILE - 4, 1, 4);
  }

  const actors = state.actors.filter(a => a.roomId === state.roomId);
  actors.forEach((actor, index) => {
    // Actors have no facing in the rules; alternate the silhouette so two people
    // standing in a room do not look like the same sprite pasted twice.
    const sprite = index % 3 === 2 ? COMPANION_RIGHT : index % 3 === 1 ? COMPANION_LEFT : COMPANION_DOWN;
    drawShadow(ctx, actor.x * TILE, actor.y * TILE);
    ctx.drawImage(spriteCanvas(sprite), actor.x * TILE, actor.y * TILE);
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

  // During an encounter, its position replaces the saved exploration position.
  const player = encounter ?? state;
  const playerSprite =
    encounter ? PLAYER_DOWN :
    state.facing === "up" ? PLAYER_UP :
    state.facing === "right" ? (stepping ? PLAYER_RIGHT_STEP : PLAYER_RIGHT) :
    state.facing === "left" ? (stepping ? PLAYER_LEFT_STEP : PLAYER_LEFT) :
    stepping ? PLAYER_DOWN_STEP : PLAYER_DOWN;
  drawShadow(ctx, player.x * TILE, player.y * TILE);
  ctx.drawImage(spriteCanvas(playerSprite), player.x * TILE, player.y * TILE);

  if (encounter?.carrying) {
    ctx.save();
    ctx.shadowColor = "#ffe2a0";
    ctx.shadowBlur = 8;
    ctx.drawImage(spriteCanvas(ITEM_SPRITES.fixed_lamp), player.x * TILE, player.y * TILE);
    ctx.restore();
  }

  ctx.restore();

  // Ash and haze sit in screen space, over the world but under the HUD.
  if (outdoor) {
    drawHaze(ctx, width, height);
    if (!reduced) drawAsh(ctx, width, height, frame);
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
