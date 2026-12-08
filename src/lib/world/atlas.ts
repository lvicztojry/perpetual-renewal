/**
 * One registry for every place the player can stand in: the five rooms of the
 * old-city journey, the home-room template, and the free-exploration regions.
 *
 * Pure data and pure lookups only (no React, no DOM, no Node), because the rules
 * test loads this module in a bare VM alongside `rules.ts`.
 */
import {
  ROOM_TEMPLATES,
  TILE_LEGEND,
  doorAt,
  isWalkable,
  tileAt,
  type TileKind,
  type WorldDoor,
  type WorldRoomTemplate
} from "./maps";
import { OLD_CITY } from "./regions/oldcity";
import { RUSTYARD } from "./regions/rustyard";
import { RAINPORT } from "./regions/rainport";
import { MISTPORT } from "./regions/mistport";
import { ASHPIT } from "./regions/ashpit";
import { DEADWOOD } from "./regions/deadwood";

export type WorldPoint = { x: number; y: number };

export type AreaSpawn = { itemId: string; x: number; y: number; state: string };

/** A place with a grid, doors and props — the shape the rules and renderer need. */
export type AreaTemplate = {
  id: string;
  /** Rooms are drawn as interiors; regions get sky, parallax and drifting ash. */
  kind: "room" | "region";
  name: string;
  /** What the directory calls this place before it has been visited. */
  tease: string;
  grid: string[];
  spawns: AreaSpawn[];
  crossings?: { from: WorldPoint; to: WorldPoint }[];
  doors: WorldDoor[];
  entry: WorldPoint;
  /** Presentational only: never read by `rules.ts`. */
  ambience?: "interior" | "ash" | "crimson" | "rain";
  /** Tiles the connectivity test is allowed to leave unreachable. */
  isolated?: WorldPoint[];
};

const asRoom = (template: WorldRoomTemplate): AreaTemplate => ({ kind: "room", ...template });

/** Regions are kept in their own files, one per region. */
export const REGION_TEMPLATES: Record<string, AreaTemplate> = {
  oldcity: OLD_CITY,
  rustyard: RUSTYARD,
  rainport: RAINPORT,
  mistport: MISTPORT,
  ashpit: ASHPIT,
  deadwood: DEADWOOD
};

/** Every place, by template id. Rooms keep their existing ids. */
export const AREAS: Record<string, AreaTemplate> = {
  ...Object.fromEntries(Object.entries(ROOM_TEMPLATES).map(([id, template]) => [id, asRoom(template)])),
  ...REGION_TEMPLATES
};

export function areaOf(id: string): AreaTemplate | null {
  return AREAS[id] ?? null;
}

export function isRegion(template: AreaTemplate): boolean {
  return template.kind === "region";
}

/** Largest grid in play, so request bounds and path caps derive from the data. */
export const AREA_BOUNDS = Object.values(AREAS).reduce(
  (max, template) => ({
    cols: Math.max(max.cols, template.grid[0]?.length ?? 0),
    rows: Math.max(max.rows, template.grid.length)
  }),
  { cols: 0, rows: 0 }
);

/**
 * A click-to-walk route never needs more steps than the map's longest simple
 * route; 128 covers the current 72×44 region with room to spare. A test asserts
 * this stays at or above `cols + rows - 2`, so a bigger region fails loudly.
 */
export const MAX_PATH_STEPS = 320;

export type { TileKind, WorldDoor };
export { TILE_LEGEND, doorAt, isWalkable, tileAt };
