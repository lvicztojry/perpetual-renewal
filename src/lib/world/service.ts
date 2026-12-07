import { generateWorldReply, validateActorAction, worldMemoryText } from "./generation";
import type { MemoryRecord } from "@/lib/renewal/types";
import { publicWorld, newWorldShell, type WorldRepository } from "./repository";
import { createWorldRepository } from "./repository";
import { WorldError, applyAction, applyActorAction, awardCoopWeaponClear, conflict, createInitialWorld, missing, normalizeWorld, parseLocalActorIntent, type WorldAction } from "./rules";
import { randomBytes, randomUUID } from "node:crypto";
import type { StoredWorld, WorldAbilityId, WorldTalkTurn } from "./types";
import { isWorldAbility } from "./types";
import { AREA_BOUNDS, MAX_PATH_STEPS } from "./atlas";
import { deriveCompanionTraits, isCompanionTrait } from "./traits";
import { vignetteById } from "./vignettes";
import { failure, integer, list, object, revision, text } from "./validation";
import { WEAPON_DUEL_TRIAL_ID } from "./zodiac-games";

const TALK_LEASE_MS = 90_000;
/** Grid bounds derive from the area registry, so a bigger map needs no edit here. */
const maxX = AREA_BOUNDS.cols - 1;
const maxY = AREA_BOUNDS.rows - 1;

export class WorldService {
  constructor(private readonly repository: WorldRepository = createWorldRepository(), private readonly generate = generateWorldReply) {}

  async read(userId: string) {
    const existing = await this.repository.read(userId);
    if (existing) {
      // Older saves are lifted to the current map layout on read; nothing is
      // written here, so a read never invents a revision.
      const normalized = normalizeWorld(existing) as StoredWorld;
      return { world: publicWorld({ ...normalized, revision: existing.revision, updatedAt: existing.updatedAt, clientRequestId: existing.clientRequestId, lastActionId: existing.lastActionId, actionLog: existing.actionLog }), created: false };
    }
    const { world, created } = await this.repository.ensure(userId, () => newWorldShell(userId, createInitialWorld(userId)));
    return { world: publicWorld(world), created };
  }

  async people(userId: string) {
    return (await this.repository.people(userId)).map(p => ({
      id: p.id,
      name: p.name,
      speakingStyle: p.speakingStyle,
      personality: p.personality,
      background: p.background,
      relationshipKind: p.relationshipKind,
      customKind: p.customKind
    }));
  }

  /** The co-op route verifies the authenticated seat and the room's winning duel first. */
  async claimCoopWeaponClear(userId: string) {
    await this.repository.mutate(userId, world => ({ world: { ...world, ...awardCoopWeaponClear(normalizeWorld(world)) } }));
  }

  /**
   * Idempotent by `actionId`: a retried submit returns the stored outcome.
   * `revision` guards concurrent edits.
   */
  async act(userId: string, value: unknown) {
    const input = object(value), actionId = text(input.actionId, 128), rev = revision(input.revision);
    const action = parseAction(input.action);
    let replayed = false;
    const needsPeople = action.kind === "invite" || action.kind === "meal" || action.kind === "actor:action" || action.kind === "trait:set" || action.kind === "vignette:trigger";
    const loadPeople = needsPeople || action.kind === "zodiac:start";
    const result = await this.repository.mutate(userId, (world, people) => {
      if (world.lastActionId === actionId || world.actionLog?.some(item => item.actionId === actionId)) { replayed = true; return { world }; }
      if (world.revision !== rev) throw conflict();
      if (needsPeople && !people.some(p => p.id === action.companionId && p.userId === userId)) throw missing();
      let resolvedAction = action;
      if (action.kind === "vignette:trigger") {
        const person = people.find(p => p.id === action.companionId && p.userId === userId);
        const vignette = vignetteById(action.vignetteId);
        if (person && vignette) {
          const profile = deriveCompanionTraits(person, world.companionTraits?.[person.id]);
          const matched = profile.primary === vignette.preferredTrait || profile.secondary === vignette.preferredTrait;
          resolvedAction = { ...action, companionName: person.name, matched };
        }
      } else if (action.kind === "zodiac:start") {
        const presentActor =
          world.actors.find(a => a.roomId === world.roomId && a.mode === "follow") ??
          world.actors.find(a => a.roomId === world.roomId);
        const targetId = action.companionId ?? presentActor?.companionId;
        const person = targetId ? people.find(p => p.id === targetId && p.userId === userId) : null;
        if (person && world.actors.some(a => a.companionId === person.id && a.roomId === world.roomId)) {
          const profile = deriveCompanionTraits(person, world.companionTraits?.[person.id]);
          resolvedAction = { ...action, companionId: person.id, companionName: person.name, companionTrait: profile.primary };
        } else {
          resolvedAction = { kind: "zodiac:start", gameId: action.gameId };
        }
        if (action.gameId === WEAPON_DUEL_TRIAL_ID) {
          resolvedAction.weaponSeed = randomBytes(4).readUInt32LE();
        }
      }
      const next = applyAction(normalizeWorld(world), resolvedAction) as StoredWorld;
      next.lastActionId = actionId;
      next.actionLog = [...(world.actionLog ?? []), { actionId, kind: action.kind, at: new Date().toISOString() }].slice(-50);
      return { world: next };
    }, { withPeople: loadPeople });
    return { world: publicWorld(result), replayed };
  }

  /** Save one turn and claim the provider call before leaving the transaction. */
  async talk(userId: string, value: unknown) {
    const input = object(value), companionId = text(input.companionId, 128), content = text(input.content, 500), rev = revision(input.revision), actionId = text(input.actionId, 128);
    const remote = input.remote === true;
    const people = await this.repository.people(userId);
    const person = people.find(p => p.id === companionId && p.userId === userId);
    if (!person) throw missing();
    const attemptId = randomUUID();
    const saved = await this.repository.mutate(userId, world => {
      const prior = world.talkTurns?.find(turn => turn.actionId === actionId);
      if (prior && (prior.companionId !== companionId || prior.content !== content)) throw conflict();
      if (prior?.status === "done") return { world };
      if (prior?.status === "pending" && Date.now() - prior.startedAt < TALK_LEASE_MS) {
        throw new WorldError(409, "world_talk_pending", "这条消息正在等待回应，稍后可以重试。");
      }
      if (!prior && world.revision !== rev) throw conflict();
      const roomId = prior?.roomId ?? world.roomId;
      if (!remote && !world.actors.some(a => a.companionId === companionId && a.roomId === roomId)) {
        throw new WorldError(403, "world_not_invited", "这位人物还没有来到这里。");
      }
      if (!prior) world.events.push({ id: randomUUID(), at: new Date().toISOString(), kind: "talked", text: `你：${content}`, roomId, companionIds: [companionId] });
      const turn: WorldTalkTurn = { actionId, roomId, content, companionId, attemptId, startedAt: Date.now(), status: "pending" };
      world.talkTurns = [...(world.talkTurns ?? []).filter(item => item.actionId !== actionId), turn];
      return { world };
    }, { withPeople: false });
    const turn = saved.talkTurns!.find(item => item.actionId === actionId)!;
    if (turn.status === "done") return { world: publicWorld(saved), reply: turn.reply };
    const generated = await this.generate(userId, { ...saved, roomId: turn.roomId }, person, content, {}, { remote }).catch(() => null);
    let executedAction: ReturnType<typeof validateActorAction> = null;
    const final = await this.repository.mutate(userId, (world, currentPeople) => {
      const pending = world.talkTurns?.find(item => item.actionId === actionId && item.attemptId === attemptId);
      if (!pending || !currentPeople.some(p => p.id === companionId)) throw missing();
      if (!generated) { pending.status = "failed"; return { world }; }
      const desiredAction = generated.action !== undefined ? generated.action : parseLocalActorIntent(content);
      let nextWorld = world;
      let actionNarration = "";
      if (desiredAction) {
        const outcome = applyActorAction(normalizeWorld(world), companionId, desiredAction);
        if (outcome.applied) {
          nextWorld = { ...world, ...outcome.state };
          executedAction = desiredAction;
          if (outcome.effectText && !generated.narration) actionNarration = `${person.name}${outcome.effectText}`;
        }
      }
      const nextPending = nextWorld.talkTurns?.find(item => item.actionId === actionId && item.attemptId === attemptId);
      if (nextPending) {
        nextPending.status = "done";
        nextPending.reply = { companionId, name: person.name, content: generated.content };
      }
      const entry = { at: new Date().toISOString(), kind: "talked" as const, roomId: pending.roomId, companionIds: [companionId] };
      nextWorld.events.push({ ...entry, id: randomUUID(), text: `${person.name}：${generated.content}` });
      const finalNarration = generated.narration || actionNarration;
      if (finalNarration) nextWorld.events.push({ ...entry, id: randomUUID(), text: finalNarration });
      return { world: nextWorld };
    }, { withPeople: true });
    if (!generated) throw failure();
    return {
      world: publicWorld(final),
      reply: {
        companionId,
        name: person.name,
        content: generated.content,
        ...(generated.narration ? { narration: generated.narration } : {}),
        ...(executedAction ? { action: executedAction } : {})
      }
    };
  }

  /** Only explicitly confirmed events become long-term memory, and only for real participants. */
  async remember(userId: string, value: unknown) {
    const input = object(value), eventIds = input.eventIds;
    if (!Array.isArray(eventIds) || eventIds.length < 1 || eventIds.length > 20) throw invalidInput();
    const ids = new Set(eventIds.map(id => text(id, 128)));
    let written = 0;
    const saved = await this.repository.mutate(userId, (world, people) => {
      const events = world.events.filter(event => ids.has(event.id));
      if (!events.length) throw missing();
      world.rememberedEventIds ??= [];
      const memories: MemoryRecord[] = [];
      const now = new Date().toISOString();
      for (const event of events) {
        if (world.rememberedEventIds.includes(event.id)) continue;
        const participants = people.filter(person => event.companionIds?.includes(person.id));
        if (!participants.length) continue;
        for (const person of participants) {
          memories.push({ id: `world:${event.id}:${person.id}`, userId, companionId: person.id, sourceMessageId: null, type: "relationship_event", status: "active", content: worldMemoryText(world, event, person.name), confidence: 1, createdAt: now, updatedAt: now });
        }
        world.rememberedEventIds.push(event.id);
      }
      written = memories.length;
      return { world, memories };
    });
    return { world: publicWorld(saved), memories: written };
  }
}

function invalidInput() { return new WorldError(400, "world_invalid", "请选择要记住的事件。"); }

function parseAction(value: unknown): WorldAction {
  const row = object(value), kind = text(row.kind, 40);
  switch (kind) {
    case "move": return { kind: "move", dir: direction(row.dir) };
    case "sync": return { kind: "sync", x: integer(row.x, 0, maxX), y: integer(row.y, 0, maxY), facing: direction(row.facing) };
    case "path": return {
      kind: "path",
      steps: list(row.steps, 1, MAX_PATH_STEPS).map(step => {
        const value = object(step);
        const facing = direction(value.facing);
        return { x: integer(value.x, 0, maxX), y: integer(value.y, 0, maxY), facing };
      })
    };
    case "awaken": {
      if (!isWorldAbility(row.ability)) throw invalidInput();
      return { kind: "awaken", ability: row.ability as WorldAbilityId };
    }
    case "origin": return { kind: "origin", itemId: "stone", x: integer(row.x, 0, maxX), y: integer(row.y, 0, maxY) };
    case "origin:material": {
      const itemId = row.itemId === "timber" ? "timber" : row.itemId === "stone" ? "stone" : null;
      if (!itemId) throw invalidInput();
      return { kind: "origin:material", itemId };
    }
    case "shift": return { kind: "shift", objectId: text(row.objectId, 128), x: integer(row.x, 0, maxX), y: integer(row.y, 0, maxY) };
    case "pick": return { kind: "pick", objectId: text(row.objectId, 128) };
    case "place": return { kind: "place", itemId: text(row.itemId, 64), x: integer(row.x, 0, maxX), y: integer(row.y, 0, maxY) };
    case "learn": {
      if (row.structure !== "lamp") throw invalidInput();
      return { kind: "learn", structure: "lamp" };
    }
    case "repair": return { kind: "repair", objectId: text(row.objectId, 128) };
    case "invite": return { kind: "invite", companionId: text(row.companionId, 128) };
    case "actor:action": {
      const actorAction = validateActorAction(row.actorAction);
      if (!actorAction) throw invalidInput();
      return { kind: "actor:action", companionId: text(row.companionId, 128), actorAction };
    }
    case "room:create": return { kind: "room:create", name: text(row.name, 32) };
    case "room:visit": return { kind: "room:visit", roomId: text(row.roomId, 128) };
    case "salvage": return { kind: "salvage", ...(row.objectId === undefined ? {} : { objectId: text(row.objectId, 128) }) };
    case "craft:table": return { kind: "craft:table" };
    case "craft:item": {
      if (row.itemId !== "fence" && row.itemId !== "lantern_post" && row.itemId !== "flower_box") throw invalidInput();
      return { kind: "craft:item", itemId: row.itemId };
    }
    case "verdant": return { kind: "verdant", x: integer(row.x, 0, maxX), y: integer(row.y, 0, maxY) };
    case "meal": return { kind: "meal", companionId: text(row.companionId, 128) };
    case "remember": return { kind: "remember", eventId: text(row.eventId, 128) };
    case "anchor:light": return { kind: "anchor:light", anchorId: text(row.anchorId, 64) };
    case "leap": return { kind: "leap", anchorId: text(row.anchorId, 64) };
    case "resident:summon": return { kind: "resident:summon", residentId: text(row.residentId, 64) };
    case "ally:meet": return { kind: "ally:meet", allyId: text(row.allyId, 64) };
    case "ally:select": return { kind: "ally:select", allyId: row.allyId === null ? null : text(row.allyId, 64) };
    case "trait:set": {
      if (!isCompanionTrait(row.primary)) throw invalidInput();
      if (row.secondary !== undefined && !isCompanionTrait(row.secondary)) throw invalidInput();
      return {
        kind: "trait:set",
        companionId: text(row.companionId, 128),
        primary: row.primary,
        ...(row.secondary ? { secondary: row.secondary } : {})
      };
    }
    case "vignette:trigger": return {
      kind: "vignette:trigger",
      vignetteId: text(row.vignetteId, 64),
      companionId: text(row.companionId, 128)
    };
    case "encounter:start": return { kind: "encounter:start" };
    case "encounter:leave": return { kind: "encounter:leave" };
    case "encounter:move": return { kind: "encounter:move", dir: direction(row.dir) };
    case "zodiac:start": return {
      kind: "zodiac:start",
      gameId: text(row.gameId, 64),
      ...(row.companionId ? { companionId: text(row.companionId, 128) } : {})
    };
    case "zodiac:choice": return { kind: "zodiac:choice", choiceId: text(row.choiceId, 64) };
    case "zodiac:echo": {
      if (!isWorldAbility(row.ability)) throw invalidInput();
      return { kind: "zodiac:echo", ability: row.ability as WorldAbilityId };
    }
    case "zodiac:assist": return { kind: "zodiac:assist" };
    case "zodiac:leave": return { kind: "zodiac:leave" };
    default: throw invalidInput();
  }
}

function direction(value: unknown): "up" | "down" | "left" | "right" {
  if (value !== "up" && value !== "down" && value !== "left" && value !== "right") throw invalidInput();
  return value;
}

export { WorldError } from "./rules";
