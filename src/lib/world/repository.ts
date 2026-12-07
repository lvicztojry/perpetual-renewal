import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { shouldUseMemoryFallback } from "@/lib/persistence/memory-fallback";
import type { CompanionRecord, MemoryRecord } from "@/lib/renewal/types";
import { lockWorkspaceOwner } from "@/lib/users/lock-workspace-owner";
import { conflict, missing } from "./rules";
import { viewWeaponDuel } from "./weapon-duel";
import type { StoredWorld, WorldState, WorldView } from "./types";

export type WorldPerson = CompanionRecord;
export type WorldChange = { world: StoredWorld; memories?: MemoryRecord[] };

export interface WorldRepository {
  read(userId: string): Promise<StoredWorld | null>;
  /** Create-if-missing with the same idempotency rules as scene creation. */
  ensure(userId: string, seed: () => StoredWorld): Promise<{ world: StoredWorld; created: boolean }>;
  mutate(
    userId: string,
    run: (world: StoredWorld, people: WorldPerson[]) => WorldChange,
    options?: { withPeople?: boolean }
  ): Promise<StoredWorld>;
  people(userId: string): Promise<WorldPerson[]>;
}

declare global { var renewalWorldStore: Map<string, StoredWorld> | undefined; }
const store = () => globalThis.renewalWorldStore ??= new Map<string, StoredWorld>();
const clone = <T>(v: T): T => structuredClone(v);

/** Memory-fallback companions live in the shared in-memory renewal store. */
const memoryPeople = (userId: string): WorldPerson[] =>
  clone((globalThis.renewalStore?.companions ?? []).filter(p => p.userId === userId));

export function publicWorld(world: StoredWorld): WorldView {
  const { clientRequestId, lastActionId, actionLog, talkTurns, zodiacGame, ...view } = clone(world);
  void clientRequestId; void lastActionId; void actionLog; void talkTurns;
  if (!zodiacGame) return { ...view, zodiacGame };
  const { weaponDuel, ...publicSession } = zodiacGame;
  return { ...view, zodiacGame: weaponDuel ? { ...publicSession, weaponDuelView: viewWeaponDuel(weaponDuel) } : publicSession };
}

function bumpRevision(before: StoredWorld, after: StoredWorld): StoredWorld {
  if (JSON.stringify(before) === JSON.stringify({ ...after, revision: before.revision, updatedAt: before.updatedAt })) return before;
  return { ...after, revision: before.revision + 1, updatedAt: new Date().toISOString() };
}

function createVol3TestWorld(userId: string, base: StoredWorld): StoredWorld {
  const iso = new Date().toISOString();
  return {
    ...base,
    userId,
    roomId: "room-ashpit",
    x: 10,
    y: 50,
    facing: "right",
    abilities: ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch", "blaze", "gale"],
    dao: 99,
    inventory: { stone: 12, plank: 8, timber: 12, parts: 12, lantern_post: 4, flower_box: 4, fence: 6 },
    rooms: [
      { id: "room-cabin", name: "起始小屋", templateId: "cabin", createdAt: iso },
      { id: "room-oldcity", name: "旧城环", templateId: "oldcity", createdAt: iso },
      { id: "room-rustyard", name: "锈铁仓库区", templateId: "rustyard", createdAt: iso },
      { id: "room-rainport", name: "沉雨黄门镇", templateId: "rainport", createdAt: iso },
      { id: "room-mistport", name: "迷雾沉船港", templateId: "mistport", createdAt: iso },
      { id: "room-ashpit", name: "炽灰矿坑", templateId: "ashpit", createdAt: iso },
      { id: "room-deadwood", name: "枯林猎场", templateId: "deadwood", createdAt: iso }
    ],
    anchors: [
      "oldcity:west", "oldcity:ring", "oldcity:canal", "oldcity:east",
      "rustyard:gate", "rustyard:mid", "rustyard:furnace",
      "rainport:pier", "rainport:bridge", "rainport:lighthouse",
      "mistport:quay", "mistport:lighthouse", "mistport:drydock", "mistport:altar",
      "ashpit:camp", "ashpit:hub", "ashpit:ring", "ashpit:hall",
      "deadwood:outpost", "deadwood:canyon", "deadwood:yard", "deadwood:dais"
    ],
    clearedGames: [
      "rustyard:ren_rat", "rustyard:ren_rabbit", "rustyard:di_goat", "rustyard:tian_goat",
      "rainport:ren_snake", "rainport:ren_pig", "rainport:di_horse",
      "mistport:ren_fog_snake", "mistport:ren_shadow_horse", "mistport:ren_harbor_snake",
      "mistport:di_iron_pig", "mistport:di_jade_snake", "mistport:di_gold_pig", "mistport:tian_horse"
    ],
    metAllies: [
      "ally:quiet_doctor", "ally:iron_guard", "ally:ash_scout",
      "ally:ferryman", "ally:bookkeeper", "ally:lighthouse_keeper", "ally:salvager"
    ],
    events: [
      {
        id: randomUUID(),
        kind: "anchor",
        text: "【第三卷测试存档就绪】已通关前四章、觉醒全部 9 回响并站在「炽灰矿坑」(10,50)，可随时按 M 跃迁至炽灰矿坑 / 枯林猎场任意锚点体验全部 10 场第三卷生肖局！",
        at: iso
      }
    ]
  };
}

export class MemoryWorldRepository implements WorldRepository {
  async people(userId: string) { return memoryPeople(userId); }
  async read(userId: string) { const found = store().get(userId); return found ? clone(found) : null; }
  async ensure(userId: string, seed: () => StoredWorld) {
    const existing = store().get(userId);
    if (existing) return { world: clone(existing), created: false };
    const base = seed();
    const created =
      process.env.NODE_ENV !== "production" && process.env.VOL3_TEST_SEED === "1"
        ? createVol3TestWorld(userId, base)
        : base;
    store().set(userId, clone(created));
    return { world: clone(created), created: true };
  }
  async mutate(userId: string, run: (world: StoredWorld, people: WorldPerson[]) => WorldChange) {
    const before = store().get(userId);
    if (!before) throw missing();
    const people = memoryPeople(userId);
    const result = run(clone(before), people);
    if (result.world.userId !== userId) throw conflict();
    const next = bumpRevision(before, result.world);
    const rows = result.memories ?? [];
    validateMemories(rows, userId, people);
    if (rows.length) {
      const shared = globalThis.renewalStore;
      if (!shared) throw missing();
      shared.memories.push(...clone(rows));
    }
    store().set(userId, clone(next));
    return clone(next);
  }
}

function validateMemories(rows: MemoryRecord[], userId: string, people: WorldPerson[]) {
  for (const row of rows) {
    if (row.userId !== userId || !people.some(person => person.id === row.companionId)) throw missing();
  }
}

export class PrismaWorldRepository implements WorldRepository {
  constructor(private readonly db = prisma) {}
  async people(userId: string) {
    const rows = await this.db.companion.findMany({ where: { userId } });
    return rows.map(p => ({ ...p, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), proactiveFrequencyPreset: p.proactiveFrequencyPreset as CompanionRecord["proactiveFrequencyPreset"] }));
  }
  async read(userId: string) { const row = await this.db.worldWorkspace.findUnique({ where: { userId } }); return row ? (row.state as unknown as StoredWorld) : null; }
  async ensure(userId: string, seed: () => StoredWorld) {
    return this.db.$transaction(async tx => {
      await lockWorkspaceOwner(tx, userId, { missing, conflict });
      const existing = await tx.worldWorkspace.findUnique({ where: { userId } });
      if (existing) return { world: existing.state as unknown as StoredWorld, created: false };
      const created = seed();
      await tx.worldWorkspace.create({ data: { userId, revision: created.revision, state: created as unknown as Prisma.InputJsonValue } });
      return { world: created, created: true };
    }, { maxWait: 10_000, timeout: 20_000 });
  }
  async mutate(
    userId: string,
    run: (world: StoredWorld, people: WorldPerson[]) => WorldChange,
    options?: { withPeople?: boolean }
  ) {
    const loadPeople = options?.withPeople ?? true;
    return this.db.$transaction(async tx => {
      await lockWorkspaceOwner(tx, userId, { missing, conflict });
      const [row, rawPeople] = await Promise.all([
        tx.worldWorkspace.findUnique({ where: { userId } }),
        loadPeople ? tx.companion.findMany({ where: { userId } }) : Promise.resolve([])
      ]);
      if (!row) throw missing();
      const people = rawPeople.map(p => ({ ...p, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), proactiveFrequencyPreset: p.proactiveFrequencyPreset as CompanionRecord["proactiveFrequencyPreset"] }));
      const before = row.state as unknown as StoredWorld;
      const result = run(clone(before), people);
      const next = bumpRevision(before, result.world);
      if (next === before) return before;
      const updated = await tx.worldWorkspace.updateMany({ where: { userId, revision: row.revision }, data: { revision: next.revision, state: next as unknown as Prisma.InputJsonValue } });
      if (updated.count !== 1) throw conflict();
      const rows = result.memories ?? [];
      if (rows.length) {
        validateMemories(rows, userId, people);
        await tx.memory.createMany({ data: rows.map(row => ({ ...row, type: "RELATIONSHIP_EVENT", status: "ACTIVE", createdAt: new Date(row.createdAt), updatedAt: new Date(row.updatedAt) })) });
      }
      return next;
    }, { maxWait: 10_000, timeout: 20_000 });
  }
}

export function createWorldRepository(): WorldRepository {
  return shouldUseMemoryFallback() ? new MemoryWorldRepository() : new PrismaWorldRepository();
}

export function newWorldShell(userId: string, state: WorldState): StoredWorld {
  return {
    ...state,
    userId,
    revision: 1,
    updatedAt: new Date().toISOString(),
    clientRequestId: randomUUID(),
    lastActionId: null,
    actionLog: []
  };
}

export function removeWorldMember(world: StoredWorld, companionId: string): StoredWorld {
  const next = clone(world);
  next.actors = next.actors.filter(a => a.companionId !== companionId);
  next.events = next.events.map(e => e.companionIds ? { ...e, companionIds: e.companionIds.filter(id => id !== companionId) } : e);
  if (next.talkTurns) next.talkTurns = next.talkTurns.filter(turn => turn.companionId !== companionId);
  next.revision += 1; next.updatedAt = new Date().toISOString();
  return next;
}

export function cleanupMemoryWorldMember(userId: string, companionId: string) {
  const found = store().get(userId);
  if (found) store().set(userId, removeWorldMember(found, companionId));
}

export function deleteMemoryWorldForAccount(userId: string) { store().delete(userId); }

export async function listWorldForExport(userId: string) {
  const world = await createWorldRepository().read(userId);
  return world ? publicWorld(world) : null;
}

export async function cleanupPrismaWorldMember(tx: Prisma.TransactionClient, userId: string, companionId: string) {
  const row = await tx.worldWorkspace.findUnique({ where: { userId } });
  if (!row) return;
  const world = row.state as unknown as StoredWorld;
  if (!world.actors.some(a => a.companionId === companionId) && !world.events.some(e => e.companionIds?.includes(companionId))) return;
  const next = removeWorldMember(world, companionId);
  await tx.worldWorkspace.update({ where: { userId }, data: { revision: next.revision, state: next as unknown as Prisma.InputJsonValue } });
}
