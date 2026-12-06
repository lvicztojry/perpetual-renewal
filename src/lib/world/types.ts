/**
 * Pure world state. No React, DOM, Node or provider imports in this module.
 * The renderer only reads this shape; every mutation goes through `rules.ts`.
 */

import type { CompanionTraitId, CompanionTraitOverride } from "./traits";
import type { ZodiacGameSession } from "./zodiac-games";

export type WorldAbilityId = "origin" | "shift" | "craft" | "leap" | "verdant" | "keen_ear" | "snatch";

export const WORLD_ABILITIES: Record<WorldAbilityId, { name: string; description: string }> = {
  origin: { name: "原物", description: "凭空造出石块、旧木料等基础原料，也可铺过浅水与断路" },
  shift: { name: "挪移", description: "隔空挪动地图上的物件，可把桥板或石块铺过水沟与断路" },
  craft: { name: "巧物", description: "看懂结构后修理坏物件，或消耗原料打造路灯、篱笆与木桌" },
  leap: { name: "跃迁", description: "在任意位置发动，一步跨到已点亮的传送锚点" },
  verdant: { name: "茂木", description: "在灰烬与荒地上催生青草、野花与绿树，逐步复苏终焉之地" },
  keen_ear: { name: "灵闻", description: "感知异常回响与谎言破绽，在欺诈关卡中辨别真假发言" },
  snatch: { name: "探囊", description: "隔空取物：大地图远距拾取，并在寻找/逃脱关卡直接取出封锁物" }
};

/** The bell captions already registered for these abilities. */
export const ABILITY_INTRO_KIND: Record<WorldAbilityId, string> = {
  origin: "origin",
  shift: "shift",
  craft: "craft",
  leap: "leap",
  verdant: "verdant",
  keen_ear: "keen_ear",
  snatch: "snatch"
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
  | "bench"
  | "fence"
  | "lantern_post"
  | "flower_box";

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
  bench: "长椅",
  fence: "木篱笆",
  lantern_post: "暖光路灯",
  flower_box: "花木箱"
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

export type WorldActorEmote = "heart" | "note" | "dots" | "spark";

export type WorldActorAction =
  | { type: "come_here" }
  | { type: "follow" }
  | { type: "stay" }
  | { type: "move_to"; target: string }
  | { type: "meal" }
  | { type: "emote"; emote: WorldActorEmote }
  | { type: "leave" };

export type WorldActor = {
  companionId: string;
  roomId: string;
  x: number;
  y: number;
  /** Persistent companion posture: stays put or follows the player across tiles & rooms. */
  mode?: "stay" | "follow";
  /** Last facing direction for sprite rendering. */
  facing?: "up" | "down" | "left" | "right";
};

export type WorldEvent = {
  id: string;
  at: string;
  kind: "awakened" | "built" | "shifted" | "repaired" | "invited" | "talked" | "meal" | "remembered" | "encounter" | "anchor" | "leapt" | "resident" | "vignette" | "zodiac";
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
  /**
   * Ground tiles restored by 「茂木」, keyed by `${roomId}:${x},${y}`.
   * Stages progress from barren ash -> grass -> flower -> tree.
   */
  restoredTiles?: Record<string, "grass" | "flower" | "tree">;
  /** Resident NPC ids summoned into restored areas via 「生生不息」. */
  residents?: string[];
  /** Pixel-world-only met ally ids (never mixed into chat Companions). */
  metAllies?: string[];
  /** Currently accompanying pixel-world-only ally id, if any. */
  activeAllyId?: string | null;
  /** Optional player overrides for each companion's exploration trait focus. */
  companionTraits?: Record<string, CompanionTraitOverride>;
  /** Completed companion exploration vignette ids. */
  completedVignettes?: string[];
  /** Collected 「道」 tokens from Zodiac trials. */
  dao?: number;
  /** Cleared Twelve Zodiac trial ids. */
  clearedGames?: string[];
  /** Active Zodiac trial session, if any. */
  zodiacGame?: ZodiacGameSession | null;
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
