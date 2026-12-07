/**
 * Pure world state. No React, DOM, Node or provider imports in this module.
 * The renderer only reads this shape; every mutation goes through `rules.ts`.
 */

import type { CompanionTraitOverride } from "./traits";
import type { ZodiacGameSession } from "./zodiac-games";

export type WorldAbilityId = "origin" | "shift" | "craft" | "leap" | "verdant" | "keen_ear" | "snatch" | "blaze" | "gale";

export const WORLD_ABILITIES: Record<WorldAbilityId, { name: string; description: string }> = {
  origin: { name: "原物", description: "大世界：点空地/浅水/断路造石块，或于工坊凭空造原料｜战斗：凝造岩壁护盾并反伤" },
  shift: { name: "挪移", description: "大世界：先点物件再点目标格隔空挪动，可架桥铺过水沟断路｜战斗：挪移巨石重击破韧" },
  craft: { name: "巧物", description: "大世界：修理坏灯，或按 B 打开工坊打造路灯、篱笆与花木箱｜战斗：架设自动箭匣持续追击" },
  leap: { name: "跃迁", description: "大世界：按 M 打开地图选任意已点亮锚点瞬移直达｜战斗：瞬步穿盾奇袭并闪避反击" },
  verdant: { name: "茂木", description: "大世界：点灰烬地或草地依次催生青草→野花→绿树，复苏终焉之地｜战斗：藤蔓回血并削弱敌攻" },
  keen_ear: { name: "灵闻", description: "大世界：感知区域生肖波动并解开回声机关｜试炼/战斗：辨识谎言破绽，大幅提升暴击伤害" },
  snatch: { name: "探囊", description: "大世界：远距点击任意物件隔空拾取并解开封锁箱｜试炼/战斗：隔空取物破局，夺取敌方护盾" },
  blaze: { name: "爆燃", description: "大世界：震碎旧木箱与焦木藤蔓回收零件｜战斗：引爆赤红烈焰造成高额扩散伤害与灼烧" },
  gale: { name: "劲风", description: "大世界：掀动狂风吹散迷雾炽灰、驱动风车与风锁机关｜试炼/战斗：蓬莱 0 AP 吹关门、拔河破重心，战斗群体破韧推条" }
};

/** The bell captions already registered for these abilities. */
export const ABILITY_INTRO_KIND: Record<WorldAbilityId, string> = {
  origin: "origin",
  shift: "shift",
  craft: "craft",
  leap: "leap",
  verdant: "verdant",
  keen_ear: "keen_ear",
  snatch: "snatch",
  blaze: "blaze",
  gale: "gale"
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

type WorldViewMetadata = { revision: number; updatedAt: string };
export type WorldView = Omit<WorldState, "zodiacGame"> & WorldViewMetadata & {
  zodiacGame?: import("./zodiac-games").ZodiacGameView | null;
};

export type WorldMoveResult = { state: WorldState; moved: boolean };

/** Stored form adds bookkeeping that never reaches the client. */
export type StoredWorld = WorldState & WorldViewMetadata & {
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
