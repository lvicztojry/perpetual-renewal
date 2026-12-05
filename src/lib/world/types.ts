/**
 * Pure world state. No React, DOM, Node or provider imports in this module.
 * The renderer only reads this shape; every mutation goes through `rules.ts`.
 */

export type WorldAbilityId = "origin" | "shift" | "craft" | "leap";

export const WORLD_ABILITIES: Record<WorldAbilityId, { name: string; description: string }> = {
  origin: { name: "原物", description: "在空地凭空造出石块，用不完" },
  shift: { name: "挪移", description: "让已有的东西换个位置" },
  craft: { name: "巧物", description: "看懂结构之后，把东西修好" },
  leap: { name: "跃迁", description: "从点亮过的锚点之间一步跨过去" }
};

/** The bell captions already registered for these abilities. */
export const ABILITY_INTRO_KIND: Record<WorldAbilityId, string> = {
  origin: "origin",
  shift: "shift",
  craft: "craft",
  leap: "leap"
};

export function isWorldAbility(value: unknown): value is WorldAbilityId {
  return typeof value === "string" && Object.hasOwn(WORLD_ABILITIES, value);
}

/** Item ids are the only vocabulary the renderer knows how to draw. */
export type WorldItemId =
  | "stone"
  | "plank"
  | "timber"
  | "broken_lamp"
  | "fixed_lamp"
  | "parts"
  | "crate"
  | "table"
  | "crafted_table"
  | "shelf"
  | "bed"
  | "bench";

export const ITEM_LABELS: Record<string, string> = {
  stone: "石块",
  plank: "桥板",
  timber: "旧木料",
  broken_lamp: "坏掉的站台灯",
  fixed_lamp: "修好的灯",
  parts: "零件",
  crate: "木箱",
  table: "桌子",
  crafted_table: "拼好的木桌",
  shelf: "木架",
  bed: "床",
  bench: "长椅"
};

export function itemLabel(itemId: string): string {
  return ITEM_LABELS[itemId] ?? "物件";
}

/** A placed object keeps one stable id for its whole life, including after 挪移. */
export type WorldObject = {
  id: string;
  roomId: string;
  itemId: string;
  x: number;
  y: number;
  /** Free-form, rule-checked state: `on-floor`, `bridge`, `broken`, `fixed`. */
  state: "on-floor" | "bridge" | "broken" | "fixed";
};

export type WorldRoom = {
  id: string;
  name: string;
  /** Template id in the area registry: a room or a free-exploration region. */
  templateId: string;
  createdAt: string;
};

export type WorldActor = {
  companionId: string;
  roomId: string;
  x: number;
  y: number;
};

export type WorldEvent = {
  id: string;
  at: string;
  kind: "awakened" | "built" | "shifted" | "repaired" | "invited" | "talked" | "meal" | "remembered" | "encounter" | "anchor" | "leapt";
  text: string;
  /** Present when a companion took part, so a memory can name real participants. */
  companionIds?: string[];
  roomId?: string;
};

export type WorldEncounter = {
  status: "active" | "won" | "lost";
  turn: number;
  x: number;
  y: number;
  carrying: boolean;
  blocked: { x: number; y: number }[];
  log: string[];
  patrolStep?: number;
};

export type WorldState = {
  version: 2;
  userId: string;
  /** Human-readable position of the whole journey, used for tests and copy. */
  roomId: string;
  x: number;
  y: number;
  facing: "up" | "down" | "left" | "right";
  rooms: WorldRoom[];
  objects: WorldObject[];
  inventory: Record<string, number>;
  abilities: WorldAbilityId[];
  recipes: string[];
  structures: string[];
  actors: WorldActor[];
  events: WorldEvent[];
  /**
   * Ids of the teleport anchors this player has lit. Unknown ids are kept as they
   * are, so a save written by a later build survives a rollback.
   */
  anchors: string[];
  /** Explicit confirmations only; a scene is never remembered automatically. */
  rememberedEventIds: string[];
  encounter: WorldEncounter | null;
};

export type WorldView = WorldState & { revision: number; updatedAt: string };

export type WorldMoveResult = { state: WorldState; moved: boolean };

/** Stored form adds bookkeeping that never reaches the client. */
export type StoredWorld = WorldView & {
  clientRequestId: string;
  lastActionId: string | null;
  actionLog: { actionId: string; kind: string; at: string }[];
  talkTurns?: WorldTalkTurn[];
};

export type WorldTalkTurn = {
  actionId: string;
  companionId: string;
  content: string;
  roomId: string;
  attemptId: string;
  startedAt: number;
  status: "pending" | "failed" | "done";
  reply?: { companionId: string; name: string; content: string };
};
