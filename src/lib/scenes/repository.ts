import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { shouldUseMemoryFallback } from "@/lib/persistence/memory-fallback";
import { InMemoryRenewalRepository } from "@/lib/renewal/in-memory-repository";
import type { CompanionRecord, MemoryRecord } from "@/lib/renewal/types";
import type { SceneView } from "./types";
import { conflict, missing } from "./validation";

export type ScenePerson = CompanionRecord & { memories: MemoryRecord[] };
export type StoredScene = SceneView & {
  userId: string; clientRequestId: string; creationFingerprint: string;
  memoryBatches: { through: number; turnIds: string[]; memoryIds: string[]; companionIds: string[] }[];
};
export type SceneChange = { scene: StoredScene; memories?: MemoryRecord[] };
export interface SceneRepository {
  list(userId: string): Promise<StoredScene[]>;
  read(userId: string, id: string): Promise<StoredScene>;
  people(userId: string): Promise<ScenePerson[]>;
  create(scene: StoredScene): Promise<{ scene: StoredScene; created: boolean }>;
  mutate(userId: string, id: string, run: (scene: StoredScene, people: ScenePerson[]) => SceneChange): Promise<StoredScene>;
}
declare global { var renewalSceneStore: Map<string, StoredScene> | undefined; }
const store = () => globalThis.renewalSceneStore ??= new Map<string, StoredScene>();
const clone = <T>(v: T): T => structuredClone(v);
export function publicScene(s: StoredScene): SceneView {
  const { userId, clientRequestId, creationFingerprint, memoryBatches, ...view } = clone(s);
  void userId; void clientRequestId; void creationFingerprint; void memoryBatches; return { ...view, memoryRememberedAt: view.memoryRememberedAt ?? null };
}
function owned(s: StoredScene, people: ScenePerson[]) {
  if (s.companionIds.some(id => !people.some(p => p.id === id && p.userId === s.userId))) throw missing();
}
function prior(s: StoredScene, rows: StoredScene[]) {
  const found = rows.find(r => r.userId === s.userId && r.clientRequestId === s.clientRequestId);
  if (found && found.creationFingerprint !== s.creationFingerprint) throw conflict(); return found;
}
function changed(before: StoredScene, result: SceneChange) {
  if (result.scene.id !== before.id || result.scene.userId !== before.userId) throw conflict();
  if (JSON.stringify(before) === JSON.stringify(result.scene)) return before;
  return { ...result.scene, revision: before.revision + 1, updatedAt: new Date().toISOString() };
}
function memoryPeople(userId: string): ScenePerson[] {
  const s = globalThis.renewalStore;
  return clone((s?.companions ?? []).filter(p => p.userId === userId).map(p => ({ ...p, memories: (s?.memories ?? []).filter(m => m.userId === userId && m.companionId === p.id && m.status === "active") })));
}
export class MemorySceneRepository implements SceneRepository {
  async people(userId: string) { await new InMemoryRenewalRepository().listCompanions(userId); return memoryPeople(userId); }
  async list(userId: string) { return clone([...store().values()].filter(s => s.userId === userId).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))); }
  async read(userId: string, id: string) { const s = store().get(id); if (!s || s.userId !== userId) throw missing(); return clone(s); }
  async create(s: StoredScene) {
    const existing = prior(s, [...store().values()]); if (existing) return { scene: clone(existing), created: false };
    owned(s, memoryPeople(s.userId)); store().set(s.id, clone(s)); return { scene: clone(s), created: true };
  }
  async mutate(userId: string, id: string, run: (s: StoredScene, p: ScenePerson[]) => SceneChange) {
    const before = store().get(id); if (!before || before.userId !== userId) throw missing();
    const people = memoryPeople(userId), result = run(clone(before), people), next = changed(before, result);
    owned(next, people);
    // One synchronous critical section. Validate all effects before publishing either store.
    for (const m of result.memories ?? []) if (m.userId !== userId || !people.some(p => p.id === m.companionId)) throw missing();
    const memories = [...(globalThis.renewalStore?.memories ?? []), ...clone(result.memories ?? [])];
    if (globalThis.renewalStore) globalThis.renewalStore.memories = memories;
    store().set(id, clone(next)); return clone(next);
  }
}
async function dbPeople(tx: Prisma.TransactionClient, userId: string): Promise<ScenePerson[]> {
  const rows = await tx.companion.findMany({ where: { userId }, include: { memories: { where: { userId, status: "ACTIVE" } } } });
  return rows.map(p => ({ ...p, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(), proactiveFrequencyPreset: p.proactiveFrequencyPreset as CompanionRecord["proactiveFrequencyPreset"],
    memories: p.memories.map(m => ({ ...m, type: m.type.toLowerCase() as MemoryRecord["type"], status: "active", createdAt: m.createdAt.toISOString(), updatedAt: m.updatedAt.toISOString() })) }));
}
/** Prisma qualifies the configured schema. Explicit timestamp prevents @updatedAt evidence changes. */
export async function lockSceneUser(tx: Prisma.TransactionClient, userId: string) {
  const user = await tx.user.findUnique({ where: { id:userId }, select: { updatedAt:true } });
  if (!user) throw missing();
  const locked = await tx.user.updateMany({ where: { id:userId,updatedAt:user.updatedAt }, data: { updatedAt:user.updatedAt } });
  if (locked.count !== 1) throw conflict();
}
export class PrismaSceneRepository implements SceneRepository {
  constructor(private readonly db = prisma) {}
  people(userId: string) { return this.db.$transaction(tx => dbPeople(tx, userId)); }
  async list(userId: string) { return (await this.db.sceneWorkspace.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } })).map(r => r.state as unknown as StoredScene); }
  async read(userId: string, id: string) { const r = await this.db.sceneWorkspace.findFirst({ where: { id, userId } }); if (!r) throw missing(); return r.state as unknown as StoredScene; }
  async create(s: StoredScene) {
    return this.db.$transaction(async tx => {
      await lockSceneUser(tx, s.userId);
      const row = await tx.sceneWorkspace.findUnique({ where: { userId_clientRequestId: { userId: s.userId, clientRequestId: s.clientRequestId } } });
      const existing = prior(s, row ? [row.state as unknown as StoredScene] : []);
      if (existing) return { scene: existing, created: false };
      owned(s, await dbPeople(tx, s.userId));
      await tx.sceneWorkspace.create({ data: { id: s.id, userId: s.userId, clientRequestId: s.clientRequestId, revision: s.revision, state: s as unknown as Prisma.InputJsonValue } });
      return { scene: s, created: true };
    });
  }
  async mutate(userId: string, id: string, run: (s: StoredScene, p: ScenePerson[]) => SceneChange) {
    return this.db.$transaction(async tx => {
      await lockSceneUser(tx, userId);
      const row = await tx.sceneWorkspace.findFirst({ where: { id, userId } }); if (!row) throw missing();
      const before = row.state as unknown as StoredScene, people = await dbPeople(tx, userId);
      const result = run(clone(before), people), next = changed(before, result); owned(next, people);
      if (next === before) return before;
      const updated = await tx.sceneWorkspace.updateMany({ where: { id, userId, revision: row.revision }, data: { revision: next.revision, state: next as unknown as Prisma.InputJsonValue } });
      if (updated.count !== 1) throw conflict();
      for (const m of result.memories ?? []) {
        if (m.userId !== userId || !people.some(p => p.id === m.companionId)) throw missing();
        await tx.memory.create({ data: { ...m, type: "RELATIONSHIP_EVENT", status: "ACTIVE", createdAt: new Date(m.createdAt), updatedAt: new Date(m.updatedAt) } });
      }
      return next;
    });
  }
}
export function createSceneRepository(): SceneRepository { return shouldUseMemoryFallback() ? new MemorySceneRepository() : new PrismaSceneRepository(); }
export async function readSceneForJourney(userId: string, sceneId: string): Promise<SceneView | null> {
  try { return publicScene(await createSceneRepository().read(userId, sceneId)); } catch (e) { if (e instanceof Error && "status" in e && e.status === 404) return null; throw e; }
}
export async function listScenesForExport(userId: string) { return (await createSceneRepository().list(userId)).map(s => ({ ...publicScene(s), memorySources: clone(s.memoryBatches) })); }
export function deleteMemoryScenesForAccount(userId: string) { for (const [id,s] of store()) if (s.userId === userId) store().delete(id); }
/** Remove the whole discussion, since other people's lines can quote the removed member. */
export function removeSceneMember(s: StoredScene, companionId: string): StoredScene {
  const next = clone(s); next.companionIds = next.companionIds.filter(id => id !== companionId); next.companions = next.companions.filter(p => p.id !== companionId);
  next.turns = []; next.memorySavedThroughTurn = 0; next.memoryRememberedAt = null; next.memoryBatches = []; next.status = "paused";
  next.revision++; next.updatedAt = new Date().toISOString(); return next;
}
export function cleanupMemorySceneMember(userId: string, companionId: string) {
  for (const [id,s] of store()) if (s.userId === userId && s.companionIds.includes(companionId)) {
    const memoryIds = new Set(s.memoryBatches.flatMap(b => b.memoryIds));
    if (globalThis.renewalStore) globalThis.renewalStore.memories = globalThis.renewalStore.memories.filter(m => !memoryIds.has(m.id));
    if (globalThis.renewalMemoryRevisionStore) globalThis.renewalMemoryRevisionStore = globalThis.renewalMemoryRevisionStore.filter(r => r.userId !== userId || !memoryIds.has(r.memoryId));
    store().set(id, removeSceneMember(s, companionId));
  }
}
export async function cleanupPrismaSceneMember(tx: Prisma.TransactionClient, userId: string, companionId: string) {
  const rows = await tx.sceneWorkspace.findMany({ where: { userId } });
  for (const row of rows) { const s = row.state as unknown as StoredScene; if (!s.companionIds.includes(companionId)) continue;
    const memoryIds = s.memoryBatches.flatMap(b => b.memoryIds);
    await tx.memory.deleteMany({ where: { userId, id: { in: memoryIds } } });
    const next = removeSceneMember(s, companionId);
    await tx.sceneWorkspace.update({ where: { id: row.id }, data: { revision: next.revision, state: next as unknown as Prisma.InputJsonValue } });
  }
}
export function sceneMemories(s: StoredScene, summary: string, through: number, people: ScenePerson[]) {
  const completed = s.turns.slice(s.memorySavedThroughTurn, through);
  const participants = s.companionIds.filter(id => completed.some(t => t.replies.some(r => r.companionId === id)) && people.some(p => p.id === id && p.userId === s.userId));
  const now = new Date().toISOString();
  return participants.map(companionId => ({ id: randomUUID(), userId: s.userId, companionId, sourceMessageId: null, type: "relationship_event" as const, status: "active" as const,
    // Source IDs live in memoryBatches; keep the recall text about the experience.
    content: `【虚构场景共同经历；用户确认；非现实回忆】${summary}（场景「${s.definition.name}」；第${s.memorySavedThroughTurn + 1}—${through}轮）`, confidence: 1, createdAt: now, updatedAt: now }));
}
