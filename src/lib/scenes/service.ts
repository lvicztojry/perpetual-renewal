import { randomUUID } from "node:crypto";
import { createSceneRepository, publicScene, sceneMemories, type SceneRepository, type StoredScene } from "./repository";
import { generateSceneReply, validateSceneGenerated } from "./generation";
import { conflict, definition, failure, ids, invalid, missing, object, revision, text, SceneError } from "./validation";
import type { SceneTurn } from "./types";
export { readSceneForJourney } from "./repository";

export class SceneService {
  constructor(private readonly repository: SceneRepository = createSceneRepository(), private readonly generate = generateSceneReply) {}
  async list(userId: string) { return (await this.repository.list(userId)).map(publicScene); }
  async get(userId: string, id: string) { return publicScene(await this.repository.read(userId,id)); }
  async create(userId: string, value: unknown) {
    const input = object(value), d = definition(input.definition), companionIds = ids(input.companionIds), clientRequestId = text(input.clientRequestId,128);
    const people = await this.repository.people(userId);
    if (companionIds.some(id => !people.some(p => p.id === id && p.userId === userId))) throw missing();
    const now = new Date().toISOString();
    const state: StoredScene = { id:randomUUID(),userId,clientRequestId,creationFingerprint:JSON.stringify({ definition:d,companionIds }),definition:d,companionIds,companions:companionIds.map(id => ({ id,name:people.find(p => p.id === id)!.name })),revision:1,status:"active",turns:[],memorySavedThroughTurn:0,memoryBatches:[],createdAt:now,updatedAt:now };
    const result = await this.repository.create(state); return { scene:publicScene(result.scene),created:result.created };
  }
  async post(userId: string, id: string, value: unknown) {
    const input = object(value), rev = revision(input.revision), action = input.action;
    const snapshot = await this.repository.read(userId,id);
    if (action === "turn" || action === "continue") {
      let turn: SceneTurn;
      if (action === "turn") {
        const clientTurnId = text(input.clientTurnId,128), content = text(input.content,1200);
        if (!["speak","act","observe"].includes(String(input.kind))) throw invalid();
        const existing = snapshot.turns.find(t => t.clientTurnId === clientTurnId);
        if (existing) { if (existing.content !== content || existing.kind !== input.kind) throw conflict(); return { scene:publicScene(snapshot) }; }
        if (snapshot.turns.length >= 64) throw new SceneError(409,"scene_capacity","本次场景已达64轮，请保存回顾并创建新场景。");
        if (snapshot.turns.some(t => t.pendingCompanionIds.length)) throw conflict();
        turn = { id:randomUUID(),clientTurnId,kind:input.kind as SceneTurn["kind"],content,narration:"",replies:[],pendingCompanionIds:[...snapshot.companionIds],createdAt:new Date().toISOString() };
      } else {
        const turnId = text(input.turnId,128), found = snapshot.turns.find(t => t.id === turnId);
        if (!found) throw missing();
        if (!found.pendingCompanionIds.length) return { scene:publicScene(snapshot) };
        if (snapshot.turns.at(-1)?.id !== turnId) throw conflict();
        turn = structuredClone(found);
      }
      if (snapshot.revision !== rev || snapshot.status !== "active") throw conflict();
      const people = await this.repository.people(userId), speakerId = turn.pendingCompanionIds[0];
      const person = people.find(p => p.id === speakerId && p.userId === userId); if (!person) throw missing();
      let generated;
      try { generated = validateSceneGenerated(await this.generate(userId,snapshot,person,turn),snapshot,person,turn); } catch { throw failure(); }
      const saved = await this.repository.mutate(userId,id,(s,currentPeople) => {
        if (s.revision !== rev || s.status !== "active") throw conflict();
        // Profile edits as well as deletion invalidate a result generated from older private settings.
        const current = currentPeople.find(p => p.id === speakerId);
        if (!current || JSON.stringify(current) !== JSON.stringify(person)) throw conflict();
        if (s.companionIds.some(cid => !currentPeople.some(p => p.id === cid && p.userId === userId))) throw missing();
        if (action === "turn") { if (s.turns.some(t => t.clientTurnId === turn.clientTurnId || t.pendingCompanionIds.length)) throw conflict(); s.turns.push(turn); }
        const target = s.turns.find(t => t.id === turn.id)!;
        if (target.pendingCompanionIds[0] !== speakerId || target.replies.some(r => r.companionId === speakerId)) throw conflict();
        target.replies.push({ companionId:speakerId,name:current.name,content:generated.content });
        target.pendingCompanionIds.shift();
        target.narration = [target.narration,generated.narration].filter(Boolean).join("\n").slice(0,1600);
        for (const update of generated.objectUpdates) { const o = s.definition.objects.find(o => o.id === update.id); if (!o) throw conflict(); o.state = update.state; }
        return { scene:s };
      });
      return { scene:publicScene(saved) };
    }
    if (!["pause","resume","end","remember"].includes(String(action))) throw invalid();
    const summary = action === "remember" ? text(input.summary,2000) : "";
    const saved = await this.repository.mutate(userId,id,(s,people) => {
      if (action === "remember") {
        const incomplete = s.turns.findIndex(t => t.pendingCompanionIds.length > 0), through = incomplete < 0 ? s.turns.length : incomplete;
        if (through > 0 && through === s.memorySavedThroughTurn) return { scene:s };
        if (s.revision !== rev) throw conflict();
        if (through <= s.memorySavedThroughTurn) throw invalid();
        const memories = sceneMemories(s,summary,through,people);
        if (!memories.length) throw missing();
        s.memoryBatches.push({ through,turnIds:s.turns.slice(s.memorySavedThroughTurn,through).map(t => t.id),memoryIds:memories.map(m => m.id),companionIds:memories.map(m => m.companionId) });
        s.memorySavedThroughTurn = through; s.memoryRememberedAt = new Date().toISOString(); return { scene:s,memories };
      }
      if (s.revision !== rev || s.status === "ended") throw conflict();
      if (action === "resume" && !s.companionIds.length) throw new SceneError(409,"scene_members_missing","参与人物已被删除。场景描述仍保留，请选择人物重新创造场景。");
      s.status = action === "pause" ? "paused" : action === "resume" ? "active" : "ended"; return { scene:s };
    });
    return { scene:publicScene(saved) };
  }
}
