/**
 * Deterministic world rules. Same state + same action ⇒ same result, so retries
 * can be replayed and tests need no clock or network.
 */
import {
  PLAZA_LAMP_STAND,
  ROOM_ORDER,
  ROOM_TEMPLATES,
  STATION_GAP,
  doorAt,
  holdsObjectsOn,
  isBlocked,
  tileAt,
  type TileKind,
  type WorldDoor
} from "./maps";
import { MAX_PATH_STEPS, areaOf, type AreaTemplate } from "./atlas";
import { anchorAt, anchorById, anchorsOf } from "./anchors";
import { residentById } from "./residents";
import { allyById, allyRecruitedByTrial } from "./allies";
import { isCompanionTrait, type CompanionTraitId } from "./traits";
import { vignetteById } from "./vignettes";
import {
  applyWeaponDuelChoice,
  applyZodiacChoice,
  applyZodiacCompanionAssist,
  applyZodiacEcho,
  startZodiacSession,
  trialById,
  trialLockedReason,
  TIER_LABELS,
  WEAPON_DUEL_TRIAL_ID
} from "./zodiac-games";
import { decodeWeaponDuelChoice, WeaponDuelError } from "./weapon-duel";
import {
  WORLD_ABILITIES,
  isWorldAbility,
  type StoredWorld,
  type WorldAbilityId,
  type WorldActorAction,
  type WorldObject,
  type WorldState
} from "./types";

export class WorldError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}
export const invalid = () => new WorldError(400, "world_invalid", "这个动作不成立，请检查材料或位置。");
export const conflict = () => new WorldError(409, "world_conflict", "这片地方已在别处更新。请重新读取，当前动作仍保留。");
export const missing = () => new WorldError(404, "world_missing", "找不到要操作的东西。");
export const notAwake = (ability: WorldAbilityId) =>
  new WorldError(403, "world_not_awake", `你还没有觉醒「${WORLD_ABILITIES[ability].name}」。`);

export const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 }
} as const;
export type Direction = keyof typeof DIRS;

export function anchorNear(state: WorldState, x: number, y: number) {
  return anchorAt(currentTemplate(state).id, x, y);
}

/** The anchor you are standing beside right now, if any (for the guide and UI). */
export function anchorUnderfoot(state: WorldState) {
  return anchorAt(currentTemplate(state).id, state.x, state.y) ??
    anchorAt(currentTemplate(state).id, state.x, state.y + 1);
}

/** Lit anchors, for the jump panel. Unknown ids are left out. */
export function litAnchors(state: WorldState) {
  return state.anchors.map(id => anchorById(id)).filter((anchor): anchor is NonNullable<typeof anchor> => anchor !== null);
}

/** Every anchor in a place, for the renderer and the directory. */
export function anchorsIn(templateId: string) {
  return anchorsOf(templateId);
}

const templateOf = (state: WorldState, roomId: string): AreaTemplate => {
  const room = state.rooms.find(r => r.id === roomId);
  if (!room) throw missing();
  const template = areaOf(room.templateId);
  if (!template) throw missing();
  return template;
};

const currentTemplate = (state: WorldState): AreaTemplate => templateOf(state, state.roomId);

const occupied = (state: WorldState, x: number, y: number, roomId: string) =>
  state.objects.some(o => o.roomId === roomId && o.x === x && o.y === y) ||
  state.actors.some(a => a.roomId === roomId && a.x === x && a.y === y);

/** A plank laid as a bridge is walked on, and a following companion steps aside rather than trapping you. */
const blocksWalking = (state: WorldState, x: number, y: number, roomId: string) =>
  state.objects.some(o => o.roomId === roomId && o.x === x && o.y === y && o.state !== "bridge") ||
  state.actors.some(a => a.roomId === roomId && a.x === x && a.y === y && a.mode !== "follow");

/** Walls and the outside of the map can never hold anything. */
const holdsObjects = (state: WorldState, roomId: string, x: number, y: number) =>
  holdsObjectsOn(tileAt(templateOf(state, roomId), x, y));

/** Water and gaps become walkable only while a bridge object lies on them. */
const isBridgeTile = (state: WorldState, roomId: string, x: number, y: number) => {
  const kind = tileAt(templateOf(state, roomId), x, y);
  return kind === "water" || kind === "gap";
};

const bridged = (state: WorldState, x: number, y: number, roomId: string) =>
  state.objects.some(o => o.roomId === roomId && o.x === x && o.y === y && o.state === "bridge");

/** A tile is open when the map allows it, or when a bridge has been laid there. */
export function tileOpen(state: WorldState, roomId: string, x: number, y: number): boolean {
  const kind = tileAt(templateOf(state, roomId), x, y);
  if (isBlocked(kind) && !(kind !== "wall" && kind !== "void" && bridged(state, x, y, roomId))) return false;
  return kind !== "void";
}

/** Shallow water and a broken road accept a stone or a plank as a crossing. */
export function canBridge(kind: TileKind): boolean {
  return kind === "water" || kind === "gap";
}

/** A door with a milestone gate: the lamp has to be standing where it is asked. */
export function doorLocked(state: WorldState, door: WorldDoor): string | null {
  const requires = door.requires;
  if (!requires) return null;
  if (requires.ability && !state.abilities.includes(requires.ability)) return door.lockedHint ?? "这扇门还打不开。";
  if (requires.clearedGame && !(state.clearedGames ?? []).includes(requires.clearedGame)) {
    return door.lockedHint ?? "前方的剧情尚未推进到此，这扇门暂时无法推开。";
  }
  if (requires.itemId) {
    // A gate on a named tile (a lamp stand) needs the item standing there. A gate
    // without one accepts the item carried or already lying in this room. A tile
    // may name another place, so a door reached from elsewhere still waits on it.
    const onTile = requires.onTile;
    if (onTile) {
      const room = onTile.templateId
        ? state.rooms.find(r => r.templateId === onTile.templateId) ?? null
        : state.rooms.find(r => r.id === state.roomId) ?? null;
      const ready = room !== null && state.objects.some(o => o.itemId === requires.itemId && o.roomId === room.id && o.x === onTile.x && o.y === onTile.y);
      if (!ready) return door.lockedHint ?? "还差一件事。";
    } else {
      const ready = (state.inventory[requires.itemId] ?? 0) > 0 ||
        state.objects.some(o => o.roomId === state.roomId && o.itemId === requires.itemId);
      if (!ready) return door.lockedHint ?? "还差一件事。";
    }
  }
  return null;
}

/** Where a held item is expected to go in this room, if the room names a spot. */
export function placeTargetFor(state: WorldState, itemId: string): { x: number; y: number } | null {
  const template = currentTemplate(state);
  if (itemId === "fixed_lamp" && template.id === "plaza") return PLAZA_LAMP_STAND;
  return null;
}

const bump = (kind: StoredWorld["events"][number]["kind"], text: string, roomId: string, companionIds?: string[]) => ({
  id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
  at: new Date().toISOString(),
  kind,
  text,
  roomId,
  ...(companionIds?.length ? { companionIds } : {})
});

export function createInitialWorld(userId: string): WorldState {
  const now = new Date().toISOString();
  const cabin = ROOM_TEMPLATES.cabin;
  const room = { id: "room-cabin", name: cabin.name, templateId: cabin.id as "cabin", createdAt: now };
  return {
    version: 2,
    userId,
    roomId: room.id,
    x: cabin.entry.x,
    y: cabin.entry.y,
    facing: "up",
    rooms: [room],
    objects: cabin.spawns.map((spawn, index) => ({
      id: `cabin-${index + 1}`,
      roomId: room.id,
      itemId: spawn.itemId,
      x: spawn.x,
      y: spawn.y,
      state: spawn.state as WorldObject["state"]
    })),
    inventory: {},
    abilities: [],
    recipes: [],
    structures: [],
    actors: [],
    events: [bump("awakened", "你在起始小屋醒来。", room.id)],
    rememberedEventIds: [],
    anchors: [],
    encounter: null
  };
}

/**
 * Older saves predate the bigger maps: their coordinates and exits were laid out
 * for the 10×9 cabin and a single downward door. Keep the save playable instead of
 * dropping it — an unwalkable or out-of-map position moves to the room's entry.
 *
 * A room whose template this build does not know is left exactly as it is. That
 * is how a save written by a newer build survives a rollback: its region, its
 * objects and its place in the directory stay dormant instead of being rewritten
 * into a second cabin. The player simply lands in the cabin until code returns.
 */
export function normalizeWorld(state: WorldState): WorldState {
  const next = structuredClone(state) as StoredWorld;
  next.version = 2;
  if (!next.rooms.length) throw missing();
  const current = next.rooms.find(r => r.id === next.roomId);
  const currentArea = current ? areaOf(current.templateId) : null;
  if (!currentArea) {
    const first = next.rooms.find(r => areaOf(r.templateId)?.id === "cabin") ??
      next.rooms.find(r => areaOf(r.templateId)) ?? next.rooms[0];
    const fallback = areaOf(first.templateId);
    if (!fallback) throw missing();
    next.roomId = first.id;
    next.x = fallback.entry.x; next.y = fallback.entry.y;
  }
  const template = templateOf(next, next.roomId);
  const inBounds = Number.isInteger(next.x) && Number.isInteger(next.y) &&
    next.y >= 0 && next.y < template.grid.length && next.x >= 0 && next.x < template.grid[0].length;
  if (!inBounds || !tileOpen(next, next.roomId, next.x, next.y)) {
    next.x = template.entry.x;
    next.y = template.entry.y;
  }
  next.objects = next.objects.filter(o => {
    const room = next.rooms.find(r => r.id === o.roomId);
    if (!room) return false;
    const area = areaOf(room.templateId);
    // An unknown area's objects are kept untouched, never discarded.
    if (!area) return true;
    return o.y >= 0 && o.y < area.grid.length && o.x >= 0 && o.x < area.grid[0].length;
  });
  next.actors = next.actors.filter(a => next.rooms.some(r => r.id === a.roomId));
  next.rememberedEventIds ??= [];
  // Anchors are ids only; an id this build does not know is kept, not pruned.
  next.anchors = Array.isArray(next.anchors) ? [...new Set(next.anchors.filter(id => typeof id === "string"))] : [];
  next.restoredTiles = next.restoredTiles && typeof next.restoredTiles === "object" ? { ...next.restoredTiles } : {};
  next.residents = Array.isArray(next.residents) ? [...new Set(next.residents.filter(id => typeof id === "string"))] : [];
  next.metAllies = Array.isArray(next.metAllies) ? [...new Set(next.metAllies.filter(id => typeof id === "string"))] : [];
  next.activeAllyId = typeof next.activeAllyId === "string" && next.metAllies.includes(next.activeAllyId) ? next.activeAllyId : null;
  next.completedVignettes = Array.isArray(next.completedVignettes) ? [...new Set(next.completedVignettes.filter(id => typeof id === "string"))] : [];
  next.companionTraits = next.companionTraits && typeof next.companionTraits === "object" ? { ...next.companionTraits } : {};
  next.dao = typeof next.dao === "number" && Number.isFinite(next.dao) ? Math.max(0, Math.floor(next.dao)) : 0;
  next.clearedGames = Array.isArray(next.clearedGames) ? [...new Set(next.clearedGames.filter(id => typeof id === "string"))] : [];
  next.zodiacGame = next.zodiacGame ?? null;
  if (next.encounter?.status === "active" && template.id !== "station") {
    next.encounter.status = "lost";
    next.encounter.log.push("你已经离开旧车站，这次遭遇结束了。");
  }
  return next as WorldState;
}

/** Walking into a door travels; every other step is a normal grid move. */
function doorStep(state: WorldState, x: number, y: number): WorldDoor | WorldError | null {
  const door = doorAt(currentTemplate(state), x, y);
  if (!door) return null;
  const locked = doorLocked(state, door);
  if (locked) return new WorldError(403, "world_door_locked", locked);
  return door;
}

/** Why the next step is blocked, when it is a gated door. Used for readable feedback. */
export function doorHint(state: WorldState, dir: Direction): string | null {
  const delta = DIRS[dir];
  const door = doorAt(currentTemplate(state), state.x + delta.dx, state.y + delta.dy);
  if (!door) return null;
  return doorLocked(state, door);
}

/** Known scenic landmark coordinates in oldcity, used when a companion walks over to inspect one. */
const LANDMARK_POINTS: Record<string, Record<string, { x: number; y: number }>> = {
  oldcity: {
    clockTower: { x: 35, y: 21 },
    carriage: { x: 22, y: 8 },
    shelter: { x: 61, y: 21 },
    yellowDoor: { x: 62, y: 21 },
    deadScreen: { x: 9, y: 11 },
    cabinShell: { x: 14, y: 16 },
    stationShell: { x: 47, y: 12 }
  }
};

function faceToward(from: { x: number; y: number }, to: { x: number; y: number }): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "down" : "up";
}

/** Move `mode === "follow"` companions in a non-overlapping RPG party train behind the player. */
function trailFollowers(state: WorldState, prevPlayer: { x: number; y: number }) {
  const followers = state.actors.filter(a => a.roomId === state.roomId && a.mode === "follow");
  if (!followers.length) return;
  const occupiedKeys = new Set<string>([`${state.x},${state.y}`]);
  for (const actor of state.actors) {
    if (actor.roomId === state.roomId && actor.mode !== "follow") {
      occupiedKeys.add(`${actor.x},${actor.y}`);
    }
  }
  let targetSlot = prevPlayer;
  let leaderPos = { x: state.x, y: state.y };
  for (const actor of followers) {
    const oldPos = { x: actor.x, y: actor.y };
    const selfKey = `${actor.x},${actor.y}`;
    const targetKey = `${targetSlot.x},${targetSlot.y}`;
    const overlapping = occupiedKeys.has(selfKey);
    const distToLeader = Math.abs(actor.x - leaderPos.x) + Math.abs(actor.y - leaderPos.y);
    if (!overlapping && distToLeader <= 1) {
      actor.facing = faceToward(actor, leaderPos);
      occupiedKeys.add(selfKey);
      leaderPos = oldPos;
      targetSlot = oldPos;
      continue;
    }
    if (!occupiedKeys.has(targetKey) && tileOpen(state, state.roomId, targetSlot.x, targetSlot.y)) {
      actor.facing = faceToward(actor, targetSlot);
      actor.x = targetSlot.x;
      actor.y = targetSlot.y;
      occupiedKeys.add(targetKey);
      leaderPos = { x: actor.x, y: actor.y };
      targetSlot = oldPos;
    } else {
      // Fallback: pick an adjacent free tile around the current leader so followers never stack.
      const fallback = [
        { x: leaderPos.x - 1, y: leaderPos.y },
        { x: leaderPos.x + 1, y: leaderPos.y },
        { x: leaderPos.x, y: leaderPos.y - 1 },
        { x: leaderPos.x, y: leaderPos.y + 1 }
      ].find(p => !occupiedKeys.has(`${p.x},${p.y}`) && tileOpen(state, state.roomId, p.x, p.y));
      if (fallback) {
        actor.facing = faceToward(actor, fallback);
        actor.x = fallback.x;
        actor.y = fallback.y;
        occupiedKeys.add(`${fallback.x},${fallback.y}`);
        leaderPos = fallback;
        targetSlot = oldPos;
      } else {
        occupiedKeys.add(selfKey);
        leaderPos = oldPos;
        targetSlot = oldPos;
      }
    }
  }
}

/** Carry any `mode === "follow"` companion from `fromRoomId` into the player's new room. */
function bringFollowers(state: WorldState, fromRoomId: string) {
  if (fromRoomId === state.roomId) return;
  for (const actor of state.actors) {
    if (actor.roomId !== fromRoomId || actor.mode !== "follow") continue;
    try {
      const spot = nearbyFree(state, { x: state.x, y: state.y });
      actor.roomId = state.roomId;
      actor.x = spot.x;
      actor.y = spot.y;
      actor.facing = faceToward(spot, state);
    } catch {
      // Room is completely full; leave the follower in the previous room.
    }
  }
}

/** Deterministic local intent matcher for common Chinese companion commands (used as fallback or shortcut). */
export function parseLocalActorIntent(content: string): WorldActorAction | null {
  const text = content.trim();
  if (!text) return null;
  if (/先回去|回去休息|先走吧|告别|离开这里/.test(text)) return { type: "leave" };
  if (/吃饭|开饭|吃顿饭|共餐/.test(text)) return { type: "meal" };
  if (/别跟|不用跟|停在这|在这等|在这里等|留在这|先歇|待在这/.test(text)) return { type: "stay" };
  if (/跟我走|跟着我|一起走|跟我一起|跟紧我|陪我逛|随我/.test(text)) return { type: "follow" };
  if (/去看|坐到|走到|看看|去.*旁/.test(text)) {
    if (/巨钟|钟楼/.test(text)) return { type: "move_to", target: "clockTower" };
    if (/车厢|月台/.test(text)) return { type: "move_to", target: "carriage" };
    if (/黄门/.test(text)) return { type: "move_to", target: "yellowDoor" };
    if (/显示屏|屏幕/.test(text)) return { type: "move_to", target: "deadScreen" };
    if (/灯座/.test(text)) return { type: "move_to", target: "lampStand" };
    if (/灯/.test(text)) return { type: "move_to", target: "lamp" };
    if (/长椅|椅子/.test(text)) return { type: "move_to", target: "bench" };
    if (/木桌|桌子/.test(text)) return { type: "move_to", target: "table" };
    if (/床/.test(text)) return { type: "move_to", target: "bed" };
    if (/木架|书架/.test(text)) return { type: "move_to", target: "shelf" };
    if (/锚点/.test(text)) return { type: "move_to", target: "anchor" };
  }
  if (/过来|到这来|来我这|走近|来这边|来我身边|来找我|来陪我/.test(text)) return { type: "come_here" };
  return null;
}

function resolveMoveTarget(state: WorldState, target: string): { x: number; y: number } | null {
  const template = currentTemplate(state);
  const key = target.trim();
  if (!key) return null;
  if (key === "lampStand" && template.id === "plaza") return PLAZA_LAMP_STAND;
  const landmark = LANDMARK_POINTS[template.id]?.[key];
  if (landmark) return landmark;
  if (key === "anchor") {
    const anchors = anchorsOf(template.id);
    if (anchors.length) {
      return [...anchors].sort((a, b) =>
        (Math.abs(a.x - state.x) + Math.abs(a.y - state.y)) - (Math.abs(b.x - state.x) + Math.abs(b.y - state.y))
      )[0];
    }
  }
  const byExact = state.objects.find(o => o.roomId === state.roomId && (o.id === key || o.itemId === key));
  if (byExact) return { x: byExact.x, y: byExact.y };
  if (key === "lamp") {
    const lamp = state.objects.find(o => o.roomId === state.roomId && (o.itemId === "fixed_lamp" || o.itemId === "broken_lamp"));
    if (lamp) return { x: lamp.x, y: lamp.y };
  }
  if (key === "table") {
    const table = state.objects.find(o => o.roomId === state.roomId && (o.itemId === "crafted_table" || o.itemId === "table"));
    if (table) return { x: table.x, y: table.y };
  }
  return null;
}

/**
 * Deterministically execute a validated companion action inside the world rules.
 * Never teleports into walls, never invents items, and gracefully returns `applied: false`
 * if the target is unavailable in the current area.
 */
export function applyActorAction(
  state: WorldState,
  companionId: string,
  action: WorldActorAction
): { state: WorldState; applied: boolean; effectText?: string } {
  const next = structuredClone(state);
  const ensureActorAt = (around: { x: number; y: number }, mode?: "stay" | "follow") => {
    const existing = next.actors.find(a => a.companionId === companionId);
    const others = next.actors.filter(a => a.companionId !== companionId);
    const temp = { ...next, actors: others };
    const spot = nearbyFree(temp, around);
    const facing = faceToward(spot, around);
    if (existing) {
      existing.roomId = next.roomId;
      existing.x = spot.x;
      existing.y = spot.y;
      existing.facing = facing;
      if (mode) existing.mode = mode;
    } else {
      next.actors.push({ companionId, roomId: next.roomId, x: spot.x, y: spot.y, mode: mode ?? "stay", facing });
    }
  };

  switch (action.type) {
    case "come_here": {
      ensureActorAt({ x: next.x, y: next.y });
      return { state: next, applied: true, effectText: "走到了你身边。" };
    }
    case "follow": {
      ensureActorAt({ x: next.x, y: next.y }, "follow");
      return { state: next, applied: true, effectText: "开始跟在你身旁同行。" };
    }
    case "stay": {
      const actor = next.actors.find(a => a.companionId === companionId && a.roomId === next.roomId);
      if (!actor) return { state, applied: false };
      actor.mode = "stay";
      return { state: next, applied: true, effectText: "停留在原地等你。" };
    }
    case "move_to": {
      const target = resolveMoveTarget(next, action.target);
      if (!target) return { state, applied: false };
      ensureActorAt(target, "stay");
      return { state: next, applied: true, effectText: "走了过去查看。" };
    }
    case "meal": {
      if (!hasMealTable(next)) return { state, applied: false };
      const table = next.objects.find(o => o.roomId === next.roomId && o.itemId === "crafted_table");
      if (table) ensureActorAt({ x: table.x, y: table.y }, "stay");
      next.events.push(bump("meal", "你们在亲手拼好的木桌旁坐下，一起吃了一顿饭。", next.roomId, [companionId]));
      return { state: next, applied: true, effectText: "在木桌旁和你一起吃了顿饭。" };
    }
    case "emote": {
      return { state: next, applied: true };
    }
    case "leave": {
      const beforeCount = next.actors.length;
      next.actors = next.actors.filter(a => a.companionId !== companionId);
      if (next.actors.length === beforeCount) return { state, applied: false };
      return { state: next, applied: true, effectText: "向你道别后离开了这里。" };
    }
    default:
      return { state, applied: false };
  }
}

/** Movement is free-form; it never consumes an action id or a model call. */
export function move(state: WorldState, dir: Direction): { state: WorldState; moved: boolean } {
  const next = structuredClone(state);
  const delta = DIRS[dir];
  next.facing = dir;
  const target = { x: next.x + delta.dx, y: next.y + delta.dy };
  const door = doorStep(next, target.x, target.y);
  if (door) {
    if (door instanceof WorldError) return { state: next, moved: false };
    return { state: enterDoor(next, door), moved: true };
  }
  if (!tileOpen(next, next.roomId, target.x, target.y) || blocksWalking(next, target.x, target.y, next.roomId)) {
    return { state: next, moved: false };
  }
  const prev = { x: next.x, y: next.y };
  next.x = target.x;
  next.y = target.y;
  trailFollowers(next, prev);
  return { state: next, moved: true };
}

/** Entering a template adds that place to the directory the first time. */
export function enterTemplate(state: WorldState, templateId: string, entry?: { x: number; y: number }): WorldState {
  const template = areaOf(templateId);
  if (!template) throw missing();
  const next = structuredClone(state) as StoredWorld;
  // Regions and rooms are both singletons per template id; a future region with
  // several instances would need its own instance id scheme here.
  let room = next.rooms.find(r => r.templateId === templateId);
  if (!room) {
    room = { id: `room-${templateId}`, name: template.name, templateId, createdAt: new Date().toISOString() };
    next.rooms.push(room);
    for (const spawn of template.spawns) {
      const id = `${templateId}-${spawn.itemId}-${spawn.x}-${spawn.y}`;
      if (!next.objects.some(o => o.id === id)) {
        next.objects.push({ id, roomId: room.id, itemId: spawn.itemId, x: spawn.x, y: spawn.y, state: spawn.state as WorldObject["state"] });
      }
    }
    next.events.push(bump("awakened", firstWords(template), room.id));
  }
  const fromRoomId = next.roomId;
  const spot = entry ?? template.entry;
  next.roomId = room.id;
  next.x = spot.x;
  next.y = spot.y;
  next.facing = "up";
  bringFollowers(next, fromRoomId);
  return next;
}

/** One line per new place: the guide does the rest, the event log keeps the fact. */
function firstWords(template: AreaTemplate): string {
  switch (template.id) {
    case "station": return "你第一次来到旧车站。水沟把站台分成了两半。";
    case "street": return "你第一次走进旧城残巷。塌下的路把巷子截成了两段。";
    case "plaza": return "你第一次来到旧城广场。广场中央空着一座灯座。";
    case "hill": return "你第一次爬上后山草坡。整座旧城在脚下。";
    case "oldcity": return "你第一次走出旧城广场的东门。灰烬落在一座环着巨钟的荒废旧城里。";
    case "rustyard": return "你穿过旧城环东北侧的铁门，踏入锈铁仓库区。灰烬之下，十二生肖的局仍在运转。";
    default: return `你第一次来到${template.name}。`;
  }
}

/** Facing direction pointing inward from the nearest back door, so you never stare at the wall you just entered from. */
function inwardFacing(template: AreaTemplate, fromTemplateId: string, spot: { x: number; y: number }): Direction {
  const candidates = template.doors
    .filter(d => d.to === fromTemplateId)
    .map(d => ({ d, dist: Math.abs(d.x - spot.x) + Math.abs(d.y - spot.y) }))
    .sort((a, b) => a.dist - b.dist);
  const back = candidates[0]?.d;
  if (!back || candidates[0].dist > 2) return "up";
  const dx = spot.x - back.x;
  const dy = spot.y - back.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  if (dy !== 0) return dy > 0 ? "down" : "up";
  return "up";
}

export function enterDoor(state: WorldState, door: WorldDoor): WorldState {
  const locked = doorLocked(state, door);
  if (locked) throw new WorldError(403, "world_door_locked", locked);
  const fromId = currentTemplate(state).id;
  const entered = enterTemplate(state, door.to, door.entry);
  const target = areaOf(door.to);
  if (target) entered.facing = inwardFacing(target, fromId, door.entry);
  return entered;
}

/**
 * Canon awakening prerequisites: an Echo cannot be awakened for free; each
 * requires experiencing a specific world event, discovery, or Zodiac trial.
 * Returns `null` when ready to awaken, or a readable Chinese hint otherwise.
 */
export function abilityUnlockHint(state: WorldState, ability: WorldAbilityId): string | null {
  const visited = (id: string) => state.rooms.some(r => r.templateId === id);
  const cleared = state.clearedGames ?? [];
  switch (ability) {
    case "origin":
      return visited("station") || visited("oldcity") || visited("rustyard")
        ? null
        : "走出起始小屋、踏入旧车站直面断路时，才会触动「原物」的觉醒契机。";
    case "shift":
      return visited("station") || visited("oldcity") || visited("rustyard")
        ? null
        : "踏入旧车站、看到被水沟隔开的桥板时，才会触动「挪移」的觉醒契机。";
    case "craft":
      return state.recipes.includes("lamp") || state.recipes.includes("table")
        ? null
        : "先在旧车站点击坏掉的站台灯「看懂结构」（或拆解旧木箱），方能觉醒「巧物」。";
    case "leap":
      return state.anchors.length >= 1
        ? null
        : "先走近并点亮至少 1 座传送锚点，方能感应空间节点并觉醒「跃迁」。";
    case "verdant":
      return visited("oldcity") && ((state.residents?.length ?? 0) >= 1 || state.anchors.length >= 2)
        ? null
        : "踏入旧城环并以「生生不息」唤出 1 位烟火居民（或点亮 2 座锚点）后，方能觉醒「茂木」。";
    case "snatch":
      return cleared.includes("rustyard:ren_rat")
        ? null
        : "在外域一「锈铁仓库区」通关「人鼠 · 仓库寻道」后，方能觉醒原著回响「探囊」。";
    case "keen_ear":
      return cleared.includes("rustyard:ren_rabbit")
        ? null
        : "在外域一「锈铁仓库区」通关「人兔 · 锁死密室」后，方能觉醒原著回响「灵闻」。";
    case "blaze":
      return cleared.includes("rustyard:di_goat") || cleared.includes("rainport:di_horse")
        ? null
        : "在外域一通关「地羊 · 说谎者之桌」（或在沉雨镇击退「地马」），直面地级威压与赤红余烬时，方能触动「爆燃」的觉醒契机。";
    case "gale":
      return cleared.includes("mistport:tian_horse") || cleared.includes("mistport:di_jade_snake")
        ? null
        : "在外域三「迷雾沉船港」击破地蛇或直面「天马 · 凌波逐风」时，方能感悟狂风与潮汐之力，觉醒原著回响「劲风」。";
    default:
      return null;
  }
}

/** 生生不息 owns creating a companion; 原物 only makes objects the user already knows. */
export function awaken(state: WorldState, ability: WorldAbilityId): WorldState {
  if (!isWorldAbility(ability)) throw invalid();
  if (state.abilities.includes(ability)) throw conflict();
  const locked = abilityUnlockHint(state, ability);
  if (locked) throw new WorldError(403, "world_awaken_locked", locked);
  const next = structuredClone(state);
  next.abilities.push(ability);
  next.events.push(bump("awakened", `你觉醒了「${WORLD_ABILITIES[ability].name}」。`, next.roomId));
  if (ability === "origin") next.inventory.stone = (next.inventory.stone ?? 0) + 1;
  return next;
}

export type WorldAction =
  | { kind: "move"; dir: Direction }
  | { kind: "sync"; x: number; y: number; facing: Direction }
  | { kind: "path"; steps: { x: number; y: number; facing: Direction }[] }
  | { kind: "awaken"; ability: WorldAbilityId }
  | { kind: "origin"; itemId: "stone"; x: number; y: number }
  | { kind: "origin:material"; itemId: "stone" | "timber" }
  | { kind: "shift"; objectId: string; x: number; y: number }
  | { kind: "pick"; objectId: string }
  | { kind: "place"; itemId: string; x: number; y: number }
  | { kind: "learn"; structure: "lamp" }
  | { kind: "repair"; objectId: string }
  | { kind: "invite"; companionId: string }
  | { kind: "actor:action"; companionId: string; actorAction: WorldActorAction }
  | { kind: "room:create"; name: string }
  | { kind: "room:visit"; roomId: string }
  | { kind: "salvage"; objectId?: string }
  | { kind: "craft:table" }
  | { kind: "craft:item"; itemId: "fence" | "lantern_post" | "flower_box" }
  | { kind: "verdant"; x: number; y: number }
  | { kind: "meal"; companionId: string }
  | { kind: "event"; text: string }
  | { kind: "remember"; eventId: string }
  | { kind: "anchor:light"; anchorId: string }
  | { kind: "leap"; anchorId: string }
  | { kind: "resident:summon"; residentId: string }
  | { kind: "ally:meet"; allyId: string }
  | { kind: "ally:select"; allyId: string | null }
  | { kind: "trait:set"; companionId: string; primary: CompanionTraitId; secondary?: CompanionTraitId }
  | { kind: "vignette:trigger"; vignetteId: string; companionId: string; companionName?: string; matched?: boolean }
  | { kind: "zodiac:start"; gameId: string; companionId?: string; companionName?: string; companionTrait?: CompanionTraitId; weaponSeed?: number }
  | { kind: "zodiac:choice"; choiceId: string }
  | { kind: "zodiac:echo"; ability: WorldAbilityId }
  | { kind: "zodiac:assist" }
  | { kind: "zodiac:leave" }
  | { kind: "encounter:start" }
  | { kind: "encounter:leave" }
  | { kind: "encounter:move"; dir: Direction };

const RECIPE_LAMP = { id: "lamp", parts: 1 };

export const CRAFT_RECIPES: Record<"fence" | "lantern_post" | "flower_box", { name: string; costs: Record<string, number>; description: string }> = {
  fence: { name: "木篱笆", costs: { timber: 1 }, description: "消耗 1 份旧木料，围出温暖的院落边界" },
  flower_box: { name: "花木箱", costs: { timber: 1 }, description: "消耗 1 份旧木料，为街角添一抹野花" },
  lantern_post: { name: "暖光路灯", costs: { timber: 1, stone: 1 }, description: "消耗 1 份旧木料与 1 块石块，照亮暗沉废土" }
};

/** 0..1 score representing how far the player has transformed the End-Land into a living home. */
export function worldRenewalScore(state: WorldState): number {
  const anchorPart = Math.min(1, state.anchors.length / 7) * 0.35;
  const restoredCount = Object.keys(state.restoredTiles ?? {}).length;
  const verdantPart = Math.min(1, restoredCount / 16) * 0.35;
  const builtCount = state.objects.filter(o => ["fence", "lantern_post", "flower_box", "crafted_table", "fixed_lamp"].includes(o.itemId)).length;
  const builtPart = Math.min(1, builtCount / 6) * 0.2;
  const abilityPart = Math.min(1, state.abilities.length / 5) * 0.1;
  return Math.min(1, anchorPart + verdantPart + builtPart + abilityPart);
}

export function requiresAbility(action: WorldAction): WorldAbilityId | null {
  switch (action.kind) {
    case "origin":
    case "origin:material": return "origin";
    case "shift": return "shift";
    case "leap": return "leap";
    case "verdant": return "verdant";
    case "repair":
    case "craft:table":
    case "craft:item": return "craft";
    default: return null;
  }
}

const assertFree = (state: WorldState, x: number, y: number) => {
  if (!tileOpen(state, state.roomId, x, y)) throw new WorldError(400, "world_illegal_tile", "那里过不去，换个位置试试。");
  if (occupied(state, x, y, state.roomId)) throw new WorldError(400, "world_occupied", "那里已经有东西了。");
};

/** One reported step: a door travels, anything else must be exactly adjacent. */
function stepOnto(state: WorldState, step: { x: number; y: number; facing: Direction }): WorldState {
  const next = structuredClone(state);
  next.facing = step.facing;
  const door = doorStep(next, step.x, step.y);
  if (door) {
    if (door instanceof WorldError) throw door;
    return enterDoor(next, door);
  }
  if (Math.abs(step.x - next.x) + Math.abs(step.y - next.y) !== 1) throw invalid();
  if (!tileOpen(next, next.roomId, step.x, step.y) || blocksWalking(next, step.x, step.y, next.roomId)) throw invalid();
  const prev = { x: next.x, y: next.y };
  next.x = step.x; next.y = step.y;
  trailFollowers(next, prev);
  return next;
}

/** Apply one rule-checked action. Returns a new state; throws WorldError on refusal. */
const FIXED_SCENERY_ITEMS = new Set(["table", "crafted_table", "shelf", "bed", "bench", "crate"]);
const BUILDABLE_HOME_AREAS = new Set(["oldcity", "room", "cabin"]);

/**
 * Fixed scenery props in non-home scenes (faction HQs, station, plaza, outer regions)
 * cannot be picked into the backpack or destroyed; only player-placed items, loose
 * materials (stone/plank/lamp), and buildable home/oldcity props can be collected.
 */
export function canPickObject(state: WorldState, object: WorldObject): boolean {
  if (object.id.startsWith("place-") || object.id.startsWith("origin-")) return true;
  const room = state.rooms.find(r => r.id === object.roomId);
  const templateId = room?.templateId ?? "";
  if (templateId.startsWith("hq_")) return false;
  if (!BUILDABLE_HOME_AREAS.has(templateId) && FIXED_SCENERY_ITEMS.has(object.itemId)) return false;
  return true;
}

export function applyAction(state: WorldState, action: WorldAction): WorldState {
  const required = requiresAbility(action);
  if (required && !state.abilities.includes(required)) throw notAwake(required);
  if (state.encounter?.status === "active" && ["move", "sync", "path", "room:create", "room:visit", "leap", "anchor:light"].includes(action.kind)) {
    throw new WorldError(409, "world_encounter_active", "遭遇中请用方向键或下方方向按钮移动，也可以撤回小屋。");
  }
  switch (action.kind) {
    case "move": return move(state, action.dir).state;
    case "sync": {
      // The client simulates walking locally; the server re-checks the reported
      // position (and that a room change really happened through a door) before
      // adopting it, so a forged jump cannot enter an unvisited map.
      return stepOnto(state, action);
    }
    case "path": {
      // A click on a far tile becomes several adjacent steps; each is validated
      // against the same rules, so the path can never skip a wall or an obstacle.
      if (action.steps.length < 1 || action.steps.length > MAX_PATH_STEPS) throw invalid();
      // Once a door is crossed the rest of the route belongs to the new map and
      // is dropped rather than replayed as forged coordinates.
      let current: WorldState = state;
      for (const step of action.steps) {
        current = stepOnto(current, step);
        if (current.roomId !== state.roomId) break;
      }
      return current;
    }
    case "awaken": return awaken(state, action.ability);
    case "origin": {
      if (!isWorldAbility("origin")) throw invalid();
      const next = structuredClone(state);
      const template = currentTemplate(next);
      // 原物 never runs out: every use raises a fresh stone on the chosen tile.
      // (The one stone granted on awakening stays in hand for 放下 instead.)
      // 原物 can drop a stone into shallow water or a broken road: that is the
      // taskbook's "用原物在浅水的合法格生成石块" crossing, equal to a laid plank.
      const kind = tileAt(template, action.x, action.y);
      const intoGap = kind === "water" || kind === "gap";
      if (intoGap) {
        if (occupied(next, action.x, action.y, next.roomId)) throw new WorldError(400, "world_occupied", "那里已经有东西了。");
      } else {
        assertFree(next, action.x, action.y);
      }
      next.objects.push({
        id: `origin-${action.itemId}-${action.x}-${action.y}-${next.objects.length}`, roomId: next.roomId, itemId: action.itemId,
        x: action.x, y: action.y, state: intoGap ? "bridge" : "on-floor"
      });
      next.events.push(bump("built", `${WORLD_ABILITIES.origin.name}：把${action.itemId === "stone" ? "石块" : "物件"}放在了这里。`, next.roomId));
      return next;
    }
    case "origin:material": {
      if (action.itemId !== "stone" && action.itemId !== "timber") throw invalid();
      const next = structuredClone(state);
      next.inventory[action.itemId] = Math.min(99, (next.inventory[action.itemId] ?? 0) + 1);
      const label = action.itemId === "timber" ? "旧木料" : "石块";
      next.events.push(bump("built", `${WORLD_ABILITIES.origin.name}：凭空造出了一份额外的${label}。`, next.roomId));
      return next;
    }
    case "shift": {
      const next = structuredClone(state);
      const object = next.objects.find(o => o.id === action.objectId && o.roomId === next.roomId);
      if (!object) throw missing();
      if (action.x === object.x && action.y === object.y) throw invalid();
      const blocker = next.objects.find(o => o !== object && o.roomId === next.roomId && o.x === action.x && o.y === action.y);
      if (blocker) throw new WorldError(400, "world_occupied", "那里已经有东西了。");
      const targetKind = tileAt(currentTemplate(next), action.x, action.y);
      // A stone or plank may be laid across water or a broken road; other objects
      // still need ordinary ground.
      const laysBridge = (object.itemId === "plank" || object.itemId === "stone") && canBridge(targetKind);
      if (!laysBridge && !holdsObjects(next, next.roomId, action.x, action.y)) throw new WorldError(400, "world_illegal_tile", "那里放不下东西，换个位置试试。");
      // Keep the id: the same object survives the move, including a bridge that opens a gap.
      object.x = action.x; object.y = action.y;
      // Laying a plank or stone over water or a gap creates the crossing the player can walk.
      if (laysBridge || ((object.itemId === "plank" || object.itemId === "stone") && isBridgeTile(next, next.roomId, action.x, action.y))) object.state = "bridge";
      next.events.push(bump("shifted", `${WORLD_ABILITIES.shift.name}：物件换了个位置。`, next.roomId));
      return next;
    }
    case "pick": {
      const next = structuredClone(state);
      const index = next.objects.findIndex(o => o.id === action.objectId && o.roomId === next.roomId);
      if (index < 0) throw missing();
      if (!canPickObject(next, next.objects[index])) {
        throw new WorldError(403, "world_fixed_prop", "这是固定场景陈设，不能收进背包或破坏。");
      }
      const [object] = next.objects.splice(index, 1);
      next.inventory[object.itemId] = (next.inventory[object.itemId] ?? 0) + 1;
      return next;
    }
    case "place": {
      const stock = state.inventory[action.itemId] ?? 0;
      if (stock < 1) throw new WorldError(409, "world_no_material", "你手上没有这种东西。");
      const next = structuredClone(state);
      const template = currentTemplate(next);
      // A held lamp may be set straight onto its stand; anything else needs free
      // ground (or, for a stone or plank, water and broken road to bridge).
      const ontoStand = action.itemId === "fixed_lamp" && template.id === "plaza" &&
        action.x === PLAZA_LAMP_STAND.x && action.y === PLAZA_LAMP_STAND.y;
      const bridge = !ontoStand && isBridgeTile(next, next.roomId, action.x, action.y);
      if (!ontoStand && !bridge) assertFree(next, action.x, action.y);
      if ((ontoStand || bridge) && occupied(next, action.x, action.y, next.roomId)) throw new WorldError(400, "world_occupied", "那里已经有东西了。");
      next.objects.push({ id: `place-${action.itemId}-${action.x}-${action.y}-${next.objects.length}`, roomId: next.roomId, itemId: action.itemId, x: action.x, y: action.y, state: ontoStand ? "fixed" : bridge ? "bridge" : "on-floor" });
      next.inventory[action.itemId] = stock - 1;
      next.events.push(bump("built", ontoStand
        ? "修好的灯被放在了广场中央的灯座上。"
        : `你把${action.itemId === "stone" ? "石块" : "手上的东西"}放下了。`, next.roomId));
      return next;
    }
    case "learn": {
      const next = structuredClone(state);
      const recipe = RECIPE_LAMP;
      if (!next.recipes.includes(recipe.id)) { next.recipes.push(recipe.id); next.structures.push("站台灯"); }
      const hasParts = next.objects.some(o => o.roomId === next.roomId && o.itemId === "broken_lamp") || (next.inventory.broken_lamp ?? 0) > 0;
      if (!hasParts) throw new WorldError(409, "world_no_parts", "附近没有可以拆看的东西。");
      // Learning the structure is a one-off: repeating it never farms more parts.
      if (next.inventory.parts === undefined) next.inventory.parts = recipe.parts;
      next.events.push(bump("awakened", "你看懂了站台灯的结构，也留下了可用的零件。", next.roomId));
      return next;
    }
    case "repair": {
      const next = structuredClone(state);
      // The lamp stays a world object; it is repaired where it lies, not out of thin air.
      const object = next.objects.find(o => o.id === action.objectId && o.roomId === next.roomId);
      if (!object || object.itemId !== "broken_lamp") throw missing();
      if (!next.recipes.includes(RECIPE_LAMP.id)) throw new WorldError(409, "world_no_recipe", "你还没有看懂它的结构。");
      const parts = next.inventory.parts ?? 0;
      if (parts < RECIPE_LAMP.parts) throw new WorldError(409, "world_no_material", "材料不够，先找齐零件。");
      next.inventory.parts = parts - RECIPE_LAMP.parts;
      object.itemId = "fixed_lamp"; object.state = "fixed";
      next.events.push(bump("repaired", `${WORLD_ABILITIES.craft.name}：灯修好了。`, next.roomId));
      return next;
    }
    case "invite": {
      if (state.actors.some(a => a.companionId === action.companionId && a.roomId === state.roomId)) return state;
      const next = structuredClone(state);
      const spot = nearbyFree(next, { x: next.x, y: next.y });
      next.actors = next.actors.filter(a => a.companionId !== action.companionId);
      next.actors.push({ companionId: action.companionId, roomId: next.roomId, ...spot, mode: "stay", facing: faceToward(spot, next) });
      next.events.push(bump("invited", "你邀约的人来到了这里。", next.roomId, [action.companionId]));
      return next;
    }
    case "actor:action": {
      const outcome = applyActorAction(state, action.companionId, action.actorAction);
      return outcome.state;
    }
    case "room:create": {
      if (currentTemplate(state).id !== "cabin") throw new WorldError(409, "world_home_required", "先回起始小屋，再开辟一间房。");
      const name = action.name.trim();
      if (!name || name.length > 32) throw invalid();
      if (state.rooms.some(room => room.name === name)) throw new WorldError(409, "world_room_name_taken", "已经有这个名字的房间了。");
      const next = structuredClone(state);
      const room = { id: `room-home-${next.rooms.length}`, name, templateId: "room" as const, createdAt: new Date().toISOString() };
      next.rooms.push(room);
      next.events.push(bump("built", `你开辟了「${name}」。`, room.id));
      return visitHomeRoom(next, room.id);
    }
    case "room:visit": return visitHomeRoom(state, action.roomId);
    case "anchor:light": return lightAnchor(state, action.anchorId);
    case "leap": return leapTo(state, action.anchorId);
    case "resident:summon": {
      const resident = residentById(action.residentId);
      if (!resident) throw missing();
      if (!state.rooms.some(r => r.templateId === resident.templateId)) {
        throw new WorldError(409, "world_area_unvisited", "先踏入旧城环，再以「生生不息」唤起街角烟火。");
      }
      const next = structuredClone(state);
      next.residents ??= [];
      if (next.residents.includes(resident.id)) return state;
      next.residents.push(resident.id);
      const room = next.rooms.find(r => r.templateId === resident.templateId);
      next.events.push(bump("resident", `生生不息：你在旧城环唤出了「${resident.name} · ${resident.role}」，街角添了几分烟火气。`, room?.id ?? next.roomId));
      return next;
    }
    case "ally:meet": {
      const ally = allyById(action.allyId);
      if (!ally) throw missing();
      if (ally.source.kind !== "story") {
        throw new WorldError(403, "world_ally_trial_only", "这位良人只能在对应的生肖游戏场地中并肩脱险后结识。");
      }
      if (currentTemplate(state).id !== ally.areaId) {
        throw new WorldError(409, "world_wrong_room", "先前往外域剧情路口与对方相遇。");
      }
      const next = structuredClone(state);
      next.metAllies ??= [];
      const firstMeet = !next.metAllies.includes(ally.id);
      if (firstMeet) {
        next.metAllies.push(ally.id);
        next.events.push(bump("invited", `在赤红废墟路途上结识了「${ally.name}（${ally.title}）」，对方愿意陪你一起闯关。`, next.roomId));
      }
      next.activeAllyId = ally.id;
      return next;
    }
    case "ally:select": {
      const next = structuredClone(state);
      if (!action.allyId) {
        next.activeAllyId = null;
        return next;
      }
      if (!(next.metAllies ?? []).includes(action.allyId)) {
        throw new WorldError(404, "world_ally_unknown", "还没有在外域结识这位角色。");
      }
      next.activeAllyId = action.allyId;
      return next;
    }
    case "trait:set": {
      if (!isCompanionTrait(action.primary)) throw invalid();
      if (action.secondary !== undefined && (!isCompanionTrait(action.secondary) || action.secondary === action.primary)) throw invalid();
      const next = structuredClone(state);
      next.companionTraits ??= {};
      next.companionTraits[action.companionId] = {
        primary: action.primary,
        ...(action.secondary ? { secondary: action.secondary } : {})
      };
      return next;
    }
    case "vignette:trigger": {
      const vignette = vignetteById(action.vignetteId);
      if (!vignette) throw missing();
      if (currentTemplate(state).id !== vignette.templateId) {
        throw new WorldError(409, "world_wrong_room", "先来到旧城环再触发这处奇遇。");
      }
      const dist = Math.abs(vignette.x - state.x) + Math.abs(vignette.y - state.y);
      if (dist > 3) throw new WorldError(400, "world_too_far", "再走近一些才能看清这里的动静。");
      const actor = state.actors.find(a => a.companionId === action.companionId && a.roomId === state.roomId);
      if (!actor) throw new WorldError(409, "world_companion_required", "需要有一位同行的人物在身边，才能一起触发这处奇遇。");
      const next = structuredClone(state);
      next.completedVignettes ??= [];
      if (next.completedVignettes.includes(vignette.id)) return state;
      next.completedVignettes.push(vignette.id);
      const matched = action.matched === true;
      const rewards = matched ? vignette.matchedReward : vignette.fallbackReward;
      for (const [itemId, qty] of Object.entries(rewards)) {
        next.inventory[itemId] = Math.min(99, (next.inventory[itemId] ?? 0) + qty);
      }
      const name = action.companionName?.trim() || "同行者";
      const story = matched ? vignette.matchedText(name) : vignette.fallbackText(name);
      next.events.push(bump("vignette", `${vignette.title}：${story}`, next.roomId, [action.companionId]));
      return next;
    }
    case "salvage": {
      if (currentTemplate(state).id !== "station") throw new WorldError(409, "world_station_required", "在旧车站可以回收木箱里的材料。");
      const next = structuredClone(state);
      if (action.objectId) {
        const index = next.objects.findIndex(item => item.roomId === next.roomId && item.id === action.objectId && item.itemId === "crate");
        if (index < 0) throw missing();
        next.objects.splice(index, 1);
      } else {
        if (!(next.inventory.crate > 0)) throw missing();
        next.inventory.crate -= 1;
      }
      next.inventory.timber = (next.inventory.timber ?? 0) + 1;
      if (!next.recipes.includes("table")) next.recipes.push("table");
      next.events.push(bump("built", "你从旧木箱拆下一份木料，也看懂了箱盖内侧画的木桌结构。", next.roomId));
      return next;
    }
    case "craft:table": {
      if (currentTemplate(state).id !== "room") throw new WorldError(409, "world_home_required", "回到你自己的房间再制作木桌。");
      if (!state.recipes.includes("table")) throw new WorldError(409, "world_no_recipe", "先在旧车站查看木箱里的桌子图样。");
      if (!(state.inventory.timber > 0)) throw new WorldError(409, "world_no_material", "制作木桌需要一份旧木料。");
      const next = structuredClone(state);
      next.inventory.timber -= 1;
      next.inventory.crafted_table = (next.inventory.crafted_table ?? 0) + 1;
      next.events.push(bump("built", "巧物：你用带回的旧木料拼好了一张木桌。", next.roomId));
      return next;
    }
    case "craft:item": {
      const recipe = CRAFT_RECIPES[action.itemId];
      if (!recipe) throw invalid();
      for (const [mat, qty] of Object.entries(recipe.costs)) {
        if ((state.inventory[mat] ?? 0) < qty) throw new WorldError(409, "world_no_material", `材料不够，打造${recipe.name}需要更多原料（可用「原物」造出）。`);
      }
      const next = structuredClone(state);
      for (const [mat, qty] of Object.entries(recipe.costs)) {
        next.inventory[mat] = (next.inventory[mat] ?? 0) - qty;
      }
      next.inventory[action.itemId] = (next.inventory[action.itemId] ?? 0) + 1;
      next.events.push(bump("built", `巧物：你亲手打造了一件「${recipe.name}」。`, next.roomId));
      return next;
    }
    case "verdant": {
      const template = currentTemplate(state);
      const kind = tileAt(template, action.x, action.y);
      if (!["ash", "grass", "cobble", "floor"].includes(kind) || doorAt(template, action.x, action.y)) {
        throw new WorldError(400, "world_illegal_tile", "这里无法催生草木，选一块灰烬地或空地试试。");
      }
      const next = structuredClone(state);
      next.restoredTiles ??= {};
      const key = `${next.roomId}:${action.x},${action.y}`;
      const currentStage = next.restoredTiles[key];
      const nextStage: "grass" | "flower" | "tree" =
        !currentStage ? (kind === "grass" ? "flower" : "grass") :
        currentStage === "grass" ? "flower" :
        "tree";
      if (currentStage === "tree") return state;
      next.restoredTiles[key] = nextStage;
      const stageText = nextStage === "grass" ? "灰烬地上冒出了青翠草芽" : nextStage === "flower" ? "草丛间绽开了几朵野花" : "一棵枝叶饱满的绿树破土长成";
      next.events.push(bump("built", `茂木：${stageText}。`, next.roomId));
      return next;
    }
    case "meal": {
      if (!hasMealTable(state) || !state.actors.some(actor => actor.roomId === state.roomId && actor.companionId === action.companionId)) {
        throw new WorldError(409, "world_meal_unavailable", "在自己的房间放好木桌，再邀约一位人物来一起吃饭。");
      }
      const next = structuredClone(state);
      next.events.push(bump("meal", "你们在亲手拼好的木桌旁坐下，一起吃了一顿饭。", next.roomId, [action.companionId]));
      return next;
    }
    case "event": {
      if (!action.text.trim()) throw invalid();
      const next = structuredClone(state);
      next.events.push(bump("talked", action.text.slice(0, 500), next.roomId, [...new Set(next.actors.map(a => a.companionId))]));
      return next;
    }
    case "remember": {
      const next = structuredClone(state);
      const event = next.events.find(e => e.id === action.eventId);
      if (!event) throw missing();
      if (!next.rememberedEventIds.includes(event.id)) next.rememberedEventIds.push(event.id);
      return next;
    }
    case "encounter:start": return startEncounter(state);
    case "encounter:leave": return retreatEncounter(state, "你主动撤回了起始小屋。");
    case "encounter:move": return moveEncounter(state, action.dir);
    case "zodiac:start": {
      const trial = trialById(action.gameId);
      if (!trial) throw missing();
      if (currentTemplate(state).id !== trial.areaId) {
        throw new WorldError(409, "world_wrong_room", "先前往锈铁仓库区对应的生肖场地。");
      }
      const locked = trialLockedReason(trial, state.clearedGames ?? []);
      if (locked) throw new WorldError(403, "world_trial_locked", locked);
      const next = structuredClone(state);
      let companion = action.companionId && action.companionName && action.companionTrait
        ? { id: action.companionId, name: action.companionName, trait: action.companionTrait }
        : null;
      if (!companion && next.activeAllyId) {
        const ally = allyById(next.activeAllyId);
        if (ally) companion = { id: ally.id, name: ally.name, trait: ally.trait };
      }
      next.zodiacGame = startZodiacSession(trial, companion, action.weaponSeed);
      return next;
    }
    case "zodiac:choice": {
      const zodiac = state.zodiacGame;
      if (zodiac?.gameId === WEAPON_DUEL_TRIAL_ID) {
        if (!zodiac.weaponDuel) throw new WorldError(409, "world_weapon_legacy", "这场旧对局需要重新开局。");
        try {
          const { revision, command } = decodeWeaponDuelChoice(action.choiceId);
          if (revision !== zodiac.weaponDuel.revision) throw conflict();
          const res = applyWeaponDuelChoice(zodiac, command);
          const next = structuredClone(state);
          next.zodiacGame = res.session;
          if (res.won) finalizeZodiacWin(next, zodiac.gameId);
          return next;
        } catch (error) {
          if (error instanceof WeaponDuelError) throw new WorldError(400, "world_weapon_invalid", error.message);
          throw error;
        }
      }
      if (!state.zodiacGame || state.zodiacGame.status !== "active") {
        throw new WorldError(400, "world_no_trial", "当前没有进行中的生肖游戏。");
      }
      const next = structuredClone(state);
      const res = applyZodiacChoice(next.zodiacGame!, action.choiceId);
      next.zodiacGame = res.session;
      if (res.won) finalizeZodiacWin(next, res.session.gameId);
      return next;
    }
    case "zodiac:echo": {
      if (!state.zodiacGame || state.zodiacGame.status !== "active") {
        throw new WorldError(400, "world_no_trial", "当前没有进行中的生肖游戏。");
      }
      if (!state.abilities.includes(action.ability)) throw notAwake(action.ability);
      const next = structuredClone(state);
      const res = applyZodiacEcho(next.zodiacGame!, action.ability, next.abilities);
      next.zodiacGame = res.session;
      if (res.won) finalizeZodiacWin(next, res.session.gameId);
      return next;
    }
    case "zodiac:assist": {
      if (!state.zodiacGame || state.zodiacGame.status !== "active") {
        throw new WorldError(400, "world_no_trial", "当前没有进行中的生肖游戏。");
      }
      const next = structuredClone(state);
      const res = applyZodiacCompanionAssist(next.zodiacGame!);
      next.zodiacGame = res.session;
      return next;
    }
    case "zodiac:leave": {
      const next = structuredClone(state);
      const wasLostTian = next.zodiacGame?.status === "lost" && trialById(next.zodiacGame.gameId)?.tier === "tian";
      next.zodiacGame = null;
      if (wasLostTian && currentTemplate(next).id === "rustyard") {
        next.x = 6;
        next.y = 26;
      }
      return next;
    }
    default: throw invalid();
  }
}

export function awardCoopWeaponClear(state: WorldState): WorldState {
  if (state.clearedGames?.includes(WEAPON_DUEL_TRIAL_ID)) return state;
  if (!state.rooms.some(room => room.templateId === "ashpit")) {
    throw new WorldError(403, "world_trial_locked", "抵达第三卷的炽灰矿坑后，可以在这个房间领取合作首通奖励。");
  }
  const next = structuredClone(state);
  finalizeZodiacWin(next, WEAPON_DUEL_TRIAL_ID, true);
  return next;
}

function finalizeZodiacWin(next: WorldState, gameId: string, fromCoop = false) {
  const trial = trialById(gameId);
  if (!trial) return;
  next.clearedGames ??= [];
  const firstClear = !next.clearedGames.includes(trial.id);
  if (firstClear) {
    next.clearedGames.push(trial.id);
    next.dao = (next.dao ?? 0) + trial.rewardDao;
    for (const [itemId, qty] of Object.entries(trial.rewardItems)) {
      next.inventory[itemId] = Math.min(99, (next.inventory[itemId] ?? 0) + qty);
    }
    // Only attach chat Companion ids to memory-eligible events (pixel-world allies start with "ally:").
    const cid = fromCoop ? undefined : next.zodiacGame?.companionId;
    const helper = cid && !cid.startsWith("ally:") ? [cid] : undefined;
    const helperText = fromCoop ? "（联机合作）" : next.zodiacGame?.companionName ? `（与${next.zodiacGame.companionName}并肩破局）` : "";
    next.events.push(bump(
      "zodiac",
      `通关${TIER_LABELS[trial.tier]}生肖游戏「${trial.title}」${helperText}，获得 ${trial.rewardDao} 枚「道」。`,
      next.roomId,
      helper
    ));
    // Recruit any pixel-world ally who survived this Zodiac trial alongside the player.
    const recruited = allyRecruitedByTrial(trial.id);
    if (recruited) {
      next.metAllies ??= [];
      if (!next.metAllies.includes(recruited.id)) {
        next.metAllies.push(recruited.id);
        if (!next.activeAllyId) next.activeAllyId = recruited.id;
        next.events.push(bump("invited", `在「${trial.title}」中并肩脱险，正式结识了「${recruited.name}（${recruited.title}）」！`, next.roomId));
      }
    }
  }
}

export function hasMealTable(state: WorldState) {
  return currentTemplate(state).id === "room" && state.objects.some(item => item.roomId === state.roomId && item.itemId === "crafted_table");
}

function visitHomeRoom(state: WorldState, roomId: string): WorldState {
  if (!["cabin", "room"].includes(currentTemplate(state).id)) throw new WorldError(409, "world_home_required", "先回起始小屋，再从家园目录进房间。");
  const room = state.rooms.find(item => item.id === roomId && item.templateId === "room");
  if (!room) throw missing();
  if (roomId === state.roomId) return state;
  const next = structuredClone(state);
  const fromRoomId = next.roomId;
  next.roomId = roomId;
  const spot = nearbyFree(next, ROOM_TEMPLATES.room.entry);
  next.x = spot.x; next.y = spot.y; next.facing = "up";
  bringFollowers(next, fromRoomId);
  return next;
}

const ANCHOR_REACH = 1;
const anchorsMissing = (id: string) => new WorldError(404, "world_anchor_missing", `找不到这座锚点（${id}）。`);
const anchorDark = () => new WorldError(403, "world_anchor_dark", "这座锚点还没点亮。先走到它跟前点亮一次。");

/** Light the anchor you are standing beside. Free, repeatable, no bell. */
function lightAnchor(state: WorldState, anchorId: string): WorldState {
  const anchor = anchorById(anchorId);
  if (!anchor) throw anchorsMissing(anchorId);
  if (anchor.templateId !== currentTemplate(state).id) throw anchorsMissing(anchorId);
  if (state.anchors.includes(anchorId)) return state;
  const reachBottom = Math.abs(anchor.x - state.x) + Math.abs(anchor.y - state.y);
  const reachTop = Math.abs(anchor.x - state.x) + Math.abs((anchor.y - 1) - state.y);
  // The marker spans two tiles vertically; standing on or beside either tile counts as close.
  const onMarker = reachBottom <= ANCHOR_REACH || reachTop <= ANCHOR_REACH;
  if (!onMarker) throw new WorldError(400, "world_anchor_far", "走近一点才看得清这座锚点。");
  const next = structuredClone(state);
  next.anchors.push(anchorId);
  next.events.push(bump("anchor", `你点亮了${anchor.name}。`, next.roomId));
  return next;
}

/**
 * 跃迁: any lit anchor, from anywhere. Like a door, it can switch maps, so it is
 * refused mid-encounter and lands on a free neighbour of the anchor, never in it.
 */
function leapTo(state: WorldState, anchorId: string): WorldState {
  const anchor = anchorById(anchorId);
  if (!anchor) throw anchorsMissing(anchorId);
  if (!state.anchors.includes(anchorId)) throw anchorDark();
  const area = areaOf(anchor.templateId);
  if (!area) throw anchorsMissing(anchorId);
  const here = currentTemplate(state).id;
  if (here === anchor.templateId && Math.abs(anchor.x - state.x) + Math.abs(anchor.y - state.y) <= 1) return state;
  // Walk in by the template's own entry gate, then step out to the anchor.
  const entered = enterTemplate(state, anchor.templateId);
  const next = structuredClone(entered);
  const candidates = [
    { x: anchor.x + 1, y: anchor.y },
    { x: anchor.x - 1, y: anchor.y },
    { x: anchor.x, y: anchor.y },
    { x: anchor.x, y: anchor.y - 1 },
    { x: anchor.x, y: anchor.y - 2 }
  ];
  const spot = candidates.find(tile =>
    tile.x >= 0 && tile.y >= 0 && tile.y < area.grid.length && tile.x < area.grid[0].length &&
    !doorAt(area, tile.x, tile.y) && tileOpen(next, next.roomId, tile.x, tile.y) &&
    !occupied(next, tile.x, tile.y, next.roomId));
  if (!spot) throw new WorldError(409, "world_no_space", "锚点周围站不下人，先挪开些东西。");
  next.x = spot.x; next.y = spot.y;
  next.facing = "down";
  next.events.push(bump("leapt", `你跃迁到了${anchor.name}。`, next.roomId));
  return next;
}

function nearbyFree(state: WorldState, around: { x: number; y: number }) {  const template = currentTemplate(state);
  const candidates = [
    { x: around.x + 1, y: around.y },
    { x: around.x - 1, y: around.y },
    { x: around.x, y: around.y - 1 },
    { x: around.x, y: around.y + 1 },
    around
  ];
  for (const spot of candidates) {
    if (spot.x < 0 || spot.y < 0 || spot.y >= template.grid.length || spot.x >= template.grid[0].length) continue;
    if (!doorAt(template, spot.x, spot.y) && tileOpen(state, state.roomId, spot.x, spot.y) && !occupied(state, spot.x, spot.y, state.roomId)) return spot;
  }
  throw new WorldError(409, "world_no_space", "这里挤不下了，先挪开些东西。");
}

const ENCOUNTER_GOAL = { x: 9, y: 2 };
const ENCOUNTER_START = { x: 1, y: 8 };
const ENCOUNTER_PATROL = [{ x: 10, y: 2 }, { x: 11, y: 2 }, { x: 11, y: 3 }, { x: 10, y: 3 }];
const ENCOUNTER_TURN_LIMIT = 40;
const DIRECTION_TEXT: Record<Direction, string> = { up: "上", down: "下", left: "左", right: "右" };
/** Fixed debris in the south half of the station; a laid object clears its tile. */
const ENCOUNTER_BLOCKED = [
  { x: 4, y: 7 }, { x: 5, y: 7 }, { x: 6, y: 7 }, { x: 7, y: 7 }
];

export function encounterGuide(encounter: NonNullable<WorldState["encounter"]>) {
  const step = encounter.patrolStep ?? encounter.turn;
  const at = ENCOUNTER_PATROL[step % ENCOUNTER_PATROL.length];
  const next = ENCOUNTER_PATROL[(step + 1) % ENCOUNTER_PATROL.length];
  return { at, next, goal: ENCOUNTER_GOAL, exit: ENCOUNTER_START, limit: ENCOUNTER_TURN_LIMIT };
}

export function startEncounter(state: WorldState): WorldState {
  if (state.encounter?.status === "active" || state.encounter?.status === "won") throw conflict();
  if (currentTemplate(state).id !== "station") throw new WorldError(400, "world_wrong_room", "遭遇只在旧车站发生。");
  const next = structuredClone(state);
  // Blockers are fixed, so the same choice always yields the same result.
  next.encounter = {
    status: "active", turn: 0, x: ENCOUNTER_START.x, y: ENCOUNTER_START.y, carrying: false, patrolStep: 0,
    blocked: ENCOUNTER_BLOCKED.map(tile => ({ ...tile })),
    log: ["你摸黑进了站台，要取回那盏灯，再退回来。"]
  };
  return next;
}

export function moveEncounter(state: WorldState, dir: Direction): WorldState {
  const encounter = state.encounter;
  if (!encounter || encounter.status !== "active") throw new WorldError(400, "world_no_encounter", "现在没有正在进行的遭遇。");
  const next = structuredClone(state);
  const data = next.encounter!;
  const delta = DIRS[dir];
  const target = { x: data.x + delta.dx, y: data.y + delta.dy };
  const { at, next: patrolTarget } = encounterGuide(data);
  const blockedByBarrier = data.blocked.some(b => b.x === target.x && b.y === target.y) && !next.objects.some(o => o.roomId === next.roomId && o.x === target.x && o.y === target.y);
  // The encounter walks on the same tiles as normal play, so a laid bridge works here too.
  const kind: TileKind = tileAt(currentTemplate(next), target.x, target.y);
  if (isBlocked(kind) && !bridged(next, target.x, target.y, next.roomId)) {
    data.log = [...data.log.slice(-15), `往${DIRECTION_TEXT[dir]}走不通。`];
    return next;
  }
  if (blockedByBarrier) {
    data.log = [...data.log.slice(-15), `往${DIRECTION_TEXT[dir]}被瓦砾挡住了。可以挪物过去垫住，也可以绕开。`];
    return next;
  }
  data.x = target.x; data.y = target.y; data.turn += 1;
  data.patrolStep = (data.patrolStep ?? encounter.turn) + 1;
  if ([at, patrolTarget].some(tile => tile.x === target.x && tile.y === target.y)) {
    return retreatEncounter(next, "巡逻机关发现了你，你撤回了起始小屋。");
  }
  if (target.x === ENCOUNTER_GOAL.x && target.y === ENCOUNTER_GOAL.y) {
    data.carrying = true;
    data.log.push("你拿到了那盏灯。");
  }
  if (data.carrying && target.x === ENCOUNTER_START.x && target.y === ENCOUNTER_START.y) {
    data.status = "won";
    data.log.push("你带着灯退了出来。");
    next.inventory.fixed_lamp = (next.inventory.fixed_lamp ?? 0) + 1;
    next.events.push(bump("encounter", "遭遇成功：你从旧车站取回了灯。", next.roomId));
    return next;
  }
  if (data.turn >= ENCOUNTER_TURN_LIMIT) return retreatEncounter(next, "行动步数用完了，你撤回了起始小屋。");
  return next;
}

function retreatEncounter(state: WorldState, reason: string): WorldState {
  if (state.encounter?.status !== "active") throw new WorldError(400, "world_no_encounter", "现在没有正在进行的遭遇。");
  const next = enterTemplate(state, "cabin");
  const encounter = next.encounter!;
  encounter.status = "lost";
  encounter.log = [...encounter.log.slice(-15), reason];
  next.events.push(bump("encounter", reason, next.roomId));
  return next;
}

/** A bridge on the station's water also lets the player walk through normally. */
export function stationGapCovered(state: WorldState): boolean {
  return state.objects.some(o => o.roomId === "room-station" && o.x === STATION_GAP.x && o.y === STATION_GAP.y);
}

// ------------------------------------------------------------------ guide --

export type GuideStep = {
  id: string;
  title: string;
  hint: string;
  /** Room that must be current for the step to be the focus; null = anywhere. */
  room: string | null;
  done: boolean;
};

/**
 * A small, always-visible walkthrough derived from saved state (never stored
 * separately). It only recommends; every step is still a normal game action.
 */
export function guideSteps(state: WorldState): GuideStep[] {
  const visited = (id: string) => state.rooms.some(r => r.templateId === id);
  const has = (itemId: string) => (state.inventory[itemId] ?? 0) > 0;
  const lampAnywhere = state.objects.some(o => o.itemId === "fixed_lamp");
  const lampInPlaza = state.objects.some(o => o.itemId === "fixed_lamp" && o.roomId === "room-plaza" && o.x === PLAZA_LAMP_STAND.x && o.y === PLAZA_LAMP_STAND.y);
  const stationBridged = state.objects.some(o => o.roomId === "room-station" && o.state === "bridge");
  // "把灯带回广场" only appears when it can actually be done. Standing in the plaza
  // holding the lamp, the one thing left is the stand, so the guide says so.
  const lampStep = !lampInPlaza && has("fixed_lamp") && currentTemplate(state).id === "plaza"
    ? { title: "把灯放上灯座", hint: "在「手上」点修好的灯的「放下」，再点广场中央的灯座。" }
    : has("fixed_lamp")
      ? { title: "把灯带回广场", hint: "沿残巷和北门走到旧城广场。广场中央空着一座灯座。" }
      : lampAnywhere
        ? { title: "把灯带过来", hint: "修好的灯还在旧车站。点它，选「收进手上」，再一路带到广场的灯座上。" }
        : { title: "修好那盏灯", hint: "回旧车站，点坏掉的灯看懂结构、修好它，再带着它来广场的灯座。" };
  return [
    {
      id: "wake", title: "醒来", hint: "点地面走走，点物件看看。南边的门通向外面的旧车站。",
      room: "cabin", done: visited("station")
    },
    {
      id: "reach-station", title: "走到旧车站", hint: "水沟把站台分成两半。觉醒挪移，把桥板挪到水面上；或者觉醒原物，直接在水里放一块石头。",
      room: "station", done: stationBridged || visited("street")
    },
    {
      id: "awaken", title: "让回响醒来", hint: "在右侧点「原物」「挪移」，把这次动作做完，就能觉醒它。",
      room: "station", done: state.abilities.length > 0
    },
    {
      id: "bridge", title: "过水沟", hint: "选中桥板，用挪移把它挪到水里；觉醒原物后也可以直接把石头放进水里。铺好以后点对岸走过去。",
      room: "station", done: stationBridged
    },
    {
      id: "lamp", title: "看懂坏灯", hint: "点站台角落的坏灯，选「看懂它的结构」，再「修好它」，最后收进手上。",
      room: "station", done: has("fixed_lamp") || lampAnywhere
    },
    {
      id: "street", title: "穿过残巷", hint: "北门的另一头是旧城残巷。捡起巷口的石块，用挪移把它垫进塌了的那格，再往北走。",
      room: "station", done: visited("street")
    },
    {
      id: "plaza", title: lampStep.title, hint: lampStep.hint,
      room: "plaza", done: lampInPlaza
    },
    {
      id: "hill", title: "走上后山", hint: "灯亮着，山门就推得开。去坡顶看看整座旧城。",
      room: "plaza", done: visited("hill")
    },
    {
      id: "region", title: "走出东门", room: "plaza", done: visited("oldcity"),
      hint: "广场东墙上有一道门。外面是环着巨钟的旧城，可以自由走动，也可以带一个人同行。"
    },
    {
      id: "people", title: "带上一个人", hint: "在「这里的人」里邀约一位人物，说句话，再把这段经历记下来。",
      room: null, done: state.actors.length > 0
    },
    {
      id: "all", title: "终焉之地打开了", hint: "五处地方都走过了，东门外的旧城也去过了。剩下的，是你想在这里做的事。",
      room: null, done: visited("hill") && lampInPlaza && visited("oldcity")
    }
  ];
}

/** The step the guide shows now: first unfinished step for this room, else first unfinished. */
export function currentGuideStep(state: WorldState): GuideStep | null {
  const steps = guideSteps(state);
  const room = currentTemplate(state).id;
  const unfinished = steps.filter(step => !step.done);
  if (!unfinished.length) return null;
  const wantHill = unfinished.find(step => step.id === "hill");
  if (room === "hill" && wantHill) return wantHill;
  return unfinished.find(step => step.room === room) ?? unfinished[0];
}

/** Visited places in walking order, for the directory. */
export function visitedRooms(state: WorldState) {
  return ROOM_ORDER.filter(id => state.rooms.some(r => r.templateId === id))
    .map(id => ({ id, name: areaOf(id)?.name ?? id }));
}

/** Can the player stand on this tile? Doors are edges, never squares. */
export function canStand(state: WorldState, roomId: string, x: number, y: number): boolean {
  if (!tileOpen(state, roomId, x, y) || blocksWalking(state, x, y, roomId)) return false;
  const room = state.rooms.find(r => r.id === roomId);
  const area = room ? areaOf(room.templateId) : null;
  return !(area && doorAt(area, x, y));
}
