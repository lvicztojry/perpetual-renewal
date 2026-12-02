import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

// No process, credentials, network or real database is available inside this VM.
const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, TextEncoder, TextDecoder, AbortSignal, Request, Map, Date });
const forbidden = () => { throw new Error("Unexpected external operation"); };
const cache = new Map(), usage = [];
let session = { userId:"alice" };
const stubs = {
  "node:crypto": { randomUUID },
  "@/lib/prisma": { prisma:new Proxy({}, { get:forbidden }) },
  "@/lib/persistence/memory-fallback": { shouldUseMemoryFallback:() => true },
  "@/lib/llm/user-provider": { createUserLlmProvider:forbidden },
  "@/lib/usage": { recordModelUsage:async v => usage.push(structuredClone(v)) },
  "@/lib/auth/session": { getOptionalSession:async () => session, AuthenticationRequiredError:class extends Error {} },
  "@/lib/http/private-response": { privateJson:(data,options) => ({ data,status:options?.status ?? 200 }) },
  "@/lib/http/request-origin": { isTrustedMutationOrigin:req => req.headers.get("origin") === "https://fixture.test" }
};
function load(id, parent = path.join(root,"entry.ts")) {
  if (Object.hasOwn(stubs,id)) return stubs[id];
  const base = id.startsWith("@/") ? path.join(root,"src",id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent),id) : null;
  if (!base || !base.startsWith(root)) return forbidden();
  const filename = [`${base}.ts`,path.join(base,"index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports:{} }; cache.set(filename,mod);
  const compiled = ts.transpileModule(readFileSync(filename,"utf8"),{ compilerOptions:{ module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 },fileName:filename }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`,{ filename }).runInContext(ctx)(mod.exports,child => load(child,filename),mod);
  return mod.exports;
}
const plain = v => JSON.parse(JSON.stringify(v));
const fails = (fn,status) => assert.rejects(fn,e => e.status === status);
const { SceneService, readSceneForJourney } = load("@/lib/scenes/service");
const repo = load("@/lib/scenes/repository");
const generation = load("@/lib/scenes/generation");
const { InMemoryRenewalRepository } = load("@/lib/renewal/in-memory-repository");
const renewal = new InMemoryRenewalRepository();
const a = await renewal.createCompanion("alice",{ name:"甲",relationshipKind:"FRIEND",personality:["安静"],speakingStyle:"短句" });
const b = await renewal.createCompanion("alice",{ name:"乙",relationshipKind:"FAMILY",speakingStyle:"直接" });
const outsider = await renewal.createCompanion("bob",{ name:"外人",relationshipKind:"FRIEND",speakingStyle:"不要透露" });
await renewal.createMemory("alice",a.id,{ type:"user_fact",status:"active",content:"甲的私人暗号",confidence:1 });
await renewal.createMemory("alice",b.id,{ type:"user_fact",status:"active",content:"乙的私人暗号",confidence:1 });
await renewal.createMemory("bob",outsider.id,{ type:"user_fact",status:"active",content:"外人的秘密",confidence:1 });
const definition = { name:"一起吃饭",description:"傍晚的房间",location:"房间",timeOfDay:"傍晚",weather:"雨",intention:"坐一会儿",objects:[{ id:"bowl",name:"碗",state:"桌上" }] };
const input = { definition,companionIds:[a.id,b.id],clientRequestId:"create-1" };
let calls = 0, fail = false;
const generate = async (_u,_s,p,t) => { calls++; if (fail) throw new Error("secret provider payload"); return { content:`${p.name}第${t.clientTurnId}次回应`,narration:"雨声轻轻",objectUpdates:[{ id:"bowl",state:"面前" }] }; };
const service = new SceneService(new repo.MemorySceneRepository(),generate);
let scene = (await service.create("alice",input)).scene;
assert.equal(calls,0);
const retry = await service.create("alice",input); assert.equal(retry.created,false); assert.equal(retry.scene.id,scene.id);
await fails(() => service.create("alice",{ ...input,definition:{ ...definition,name:"改变" } }),409);
await fails(() => service.create("alice",{ ...input,companionIds:[outsider.id],clientRequestId:"foreign" }),404);
await fails(() => service.get("bob",scene.id),404);
assert.equal(await readSceneForJourney("bob",scene.id),null);
assert.equal((await readSceneForJourney("alice",scene.id)).id,scene.id);
assert.equal((await service.list("bob")).length,0);
console.log("ok - local creation, ownership, create idempotence and tutorial helper");

for (const companionIds of [[], [a.id,a.id], [a.id,b.id,outsider.id], [null]]) {
  await fails(() => service.create("alice",{ ...input,companionIds,clientRequestId:randomUUID() }),400);
}
for (const bad of [{ ...definition,objects:[definition.objects[0],definition.objects[0]] },{ ...definition,description:"x".repeat(4001) }]) {
  await fails(() => service.create("alice",{ ...input,definition:bad,clientRequestId:randomUUID() }),400);
}
for (const revision of [0,-1,1.5,"1",Number.MAX_SAFE_INTEGER+1]) await fails(() => service.post("alice",scene.id,{ action:"pause",revision }),400);
await fails(() => service.post("bob",scene.id,{ action:"end",revision:1 }),404);
assert.equal(calls,0);
console.log("ok - participant cardinality, duplicates, definition limits, revision types and foreign mutation");

const turn = { action:"turn",revision:1,kind:"speak",content:"一起吃面",clientTurnId:"t1" };
fail = true; const beforeFailure = await service.get("alice",scene.id);
await fails(() => service.post("alice",scene.id,turn),502);
assert.deepEqual(await service.get("alice",scene.id),beforeFailure);
fail = false; scene = (await service.post("alice",scene.id,turn)).scene;
assert.equal(scene.turns[0].replies.length,1); assert.deepEqual(plain(scene.turns[0].pendingCompanionIds),[b.id]);
const callsBeforeRetry = calls;
assert.equal((await service.post("alice",scene.id,turn)).scene.revision,scene.revision); assert.equal(calls,callsBeforeRetry);
await fails(() => service.post("alice",scene.id,{ ...turn,content:"另一个内容" }),409);
const cont = { action:"continue",revision:scene.revision,turnId:scene.turns[0].id };
fail = true; await fails(() => service.post("alice",scene.id,cont),502);
assert.deepEqual(await service.get("alice",scene.id),scene);
fail = false; scene = (await service.post("alice",scene.id,cont)).scene;
assert.equal(scene.turns[0].replies.length,2); assert.equal(scene.turns[0].pendingCompanionIds.length,0);
const callsAfter = calls;
assert.equal((await service.post("alice",scene.id,cont)).scene.revision,scene.revision); assert.equal(calls,callsAfter);
console.log("ok - one speaker, pending retry, failures unchanged, lost-response retries");

const stored = await new repo.MemorySceneRepository().read("alice",scene.id);
const people = await new repo.MemorySceneRepository().people("alice");
const contextTurn = { ...stored.turns[0],replies:stored.turns[0].replies.slice(0,1) };
const messages = generation.buildSceneContext("alice",stored,people.find(p => p.id === b.id),contextTurn);
const payload = JSON.stringify(messages);
assert.ok(payload.includes("甲第t1次回应")); assert.ok(payload.includes("乙的私人暗号"));
assert.ok(!payload.includes("甲的私人暗号")); assert.ok(!payload.includes("外人的秘密")); assert.ok(payload.length < 20000);
const provider = output => ({ name:"compatible",complete:async () => ({ provider:"compatible",model:"fixture",content:JSON.stringify(output),usage:{ inputTokens:10,outputTokens:5 } }) });
const valid = { content:"这面闻起来很好。",narration:"",objectUpdates:[] };
for (const output of [ { ...valid,objectUpdates:[{ id:"new",state:"出现" }] },{ ...valid,companions:["NPC"] },{ ...valid,content:"x".repeat(801) },{ ...valid,objectUpdates:[{ id:"bowl",state:"a" },{ id:"bowl",state:"b" }] } ]) {
  await fails(() => generation.generateSceneReply("alice",stored,people.find(p => p.id === b.id),contextTurn,{ provider:provider(output) }),502);
}
await fails(() => generation.generateSceneReply("alice",stored,people.find(p => p.id === b.id),contextTurn,{ provider:{ name:"mock",complete:forbidden } }),502);
assert.equal((await generation.generateSceneReply("alice",stored,people.find(p => p.id === b.id),contextTurn,{ provider:provider(valid) })).content,valid.content);
assert.ok(usage.some(u => u.status === "error" && u.usage?.inputTokens === 10)); assert.ok(usage.some(u => u.status === "success"));
console.log("ok - private context, preceding spoken reply, model schema, no mock quote, failed usage");

assert.equal(scene.memoryRememberedAt,null);
const remembered = await service.post("alice",scene.id,{ action:"remember",revision:scene.revision,summary:"我们一起吃面并听雨。" });
assert.equal(remembered.scene.memorySavedThroughTurn,1); assert.ok(remembered.scene.memoryRememberedAt);
const memories = ctx.renewalStore.memories.filter(m => m.userId === "alice" && m.type === "relationship_event"); assert.equal(memories.length,2);
assert.ok(memories.every(m => m.status === "active" && m.content.includes("虚构场景") && m.content.slice(0,100).includes("一起吃面")));
await service.post("alice",scene.id,{ action:"remember",revision:scene.revision,summary:"重复保存" });
assert.equal(ctx.renewalStore.memories.filter(m => m.userId === "alice" && m.type === "relationship_event").length,2);
assert.ok((await renewal.getCompanion("alice",a.id)).memories.some(m => m.content.includes("一起吃面")));
assert.ok(memories.every(m => !m.content.includes(scene.id) && !m.content.includes(scene.turns[0].id)));
const { buildRenewalPrompt } = load("@/lib/prompt-builder/builder");
const recalled = buildRenewalPrompt({ companion:await renewal.getCompanion("alice",a.id), memories:(await renewal.getCompanion("alice",a.id)).memories,
  recentMessages:[{ role:"user",content:"一起吃面听雨的事还记得吗？" }], contextBudget:{ maxActiveMemories:1,maxMemoryChars:300 } });
assert.equal(recalled.activeMemoryCount,1);
assert.ok(recalled.messages[0].content.includes("我们一起吃面并听雨。"));
assert.ok(recalled.messages[0].content.includes("非现实回忆"));
assert.ok((await repo.listScenesForExport("alice"))[0].memorySources[0].turnIds.includes(scene.turns[0].id));
const recallScene = { ...stored,turns:Array.from({ length:64 },() => ({ ...stored.turns[0],id:randomUUID() })),memorySavedThroughTurn:0 };
assert.ok(repo.sceneMemories(recallScene,"共同吃面关键词",64,people)[0].content.slice(0,100).includes("共同吃面关键词"));
scene = remembered.scene;
console.log("ok - atomic memory plan, active recall, source IDs, bounded source prefix and idempotence");

let release, entered;
const enteredPromise = new Promise(r => { entered=r; });
const delayed = new SceneService(new repo.MemorySceneRepository(),async (...args) => { entered(); await new Promise(r => { release=r; }); return generate(...args); });
const late = delayed.post("alice",scene.id,{ ...turn,revision:scene.revision,clientTurnId:"late" });
await enteredPromise;
await renewal.deleteCompanion("alice",b.id);
release(); await fails(() => late,409);
scene = await service.get("alice",scene.id);
assert.equal(scene.status,"paused"); assert.equal(scene.turns.length,0); assert.ok(!scene.companionIds.includes(b.id));
assert.equal(ctx.renewalStore.memories.filter(m => m.userId === "alice" && m.type === "relationship_event").length,0);
await renewal.deleteCompanion("alice",a.id); scene = await service.get("alice",scene.id);
assert.equal(scene.companionIds.length,0);
await fails(() => service.post("alice",scene.id,{ action:"resume",revision:scene.revision }),409);
console.log("ok - companion deletion removes quoted discussion and derived memories; late generation cannot resurrect");

// Transaction fake enforces that ALL mutation queries use the transaction connection.
let txInside = false, rollbackMemory = false, row, txMemories = [];
const sqlPeople = people.map(p => ({ ...p,createdAt:new Date(p.createdAt),updatedAt:new Date(p.updatedAt),memories:[] }));
const tx = {
  user:{ findUnique:async () => { assert.ok(txInside); return { updatedAt:new Date(0) }; },updateMany:async ({ data }) => { assert.ok(txInside); assert.equal(data.updatedAt.getTime(),0); return { count:1 }; } },
  companion:{ findMany:async () => { assert.ok(txInside); return sqlPeople; } },
  sceneWorkspace:{
    findUnique:async () => { assert.ok(txInside); return row ?? null; },
    findFirst:async () => { assert.ok(txInside); return row ?? null; },
    create:async ({ data }) => { assert.ok(txInside); row=structuredClone(data); },
    updateMany:async ({ where,data }) => { assert.ok(txInside); if (row.revision !== where.revision) return { count:0 }; row={ ...row,...structuredClone(data) }; return { count:1 }; }
  },
  memory:{ create:async ({ data }) => { assert.ok(txInside); txMemories.push(data); if (rollbackMemory) throw new Error("injected failure after state write"); } }
};
const db = new Proxy({ $transaction:async fn => { const before=structuredClone({ row,txMemories }); txInside=true; try { return await fn(tx); } catch(e) { row=before.row; txMemories=before.txMemories; throw e; } finally { txInside=false; } } },{ get:(target,key) => key in target ? target[key] : forbidden() });
const pgRepo = new repo.PrismaSceneRepository(db);
await pgRepo.create(stored);
assert.equal((await pgRepo.create(stored)).created,false);
const before = structuredClone(row);
rollbackMemory=true;
await assert.rejects(() => pgRepo.mutate("alice",stored.id,(s,p) => { const ms=repo.sceneMemories(s,"atomic",1,p); s.memorySavedThroughTurn=1; s.memoryBatches.push({ through:1,turnIds:[s.turns[0].id],memoryIds:ms.map(m => m.id),companionIds:ms.map(m => m.companionId) }); return { scene:s,memories:ms }; }));
assert.deepEqual(row,before); assert.equal(txMemories.length,0);
rollbackMemory=false;
await pgRepo.mutate("alice",stored.id,(s,p) => { s.memorySavedThroughTurn=1; return { scene:s,memories:repo.sceneMemories({ ...s,memorySavedThroughTurn:0 },"atomic",1,p) }; });
assert.equal(txMemories.length,2);
await fails(() => pgRepo.mutate("alice",stored.id,s => { if (s.revision !== stored.revision) throw load("@/lib/scenes/validation").conflict(); return { scene:s }; }),409);
console.log("ok - transaction connection confinement, timestamp-preserving lock, memory failure rollback and CAS");

// Hold both generators at the same revision, then release both into the CAS section.
const racer = await renewal.createCompanion("racer",{ name:"丙",relationshipKind:"FRIEND",speakingStyle:"短句" });
const raceMate = await renewal.createCompanion("racer",{ name:"丁",relationshipKind:"CUSTOM",customKind:"同伴",speakingStyle:"短句" });
let waits = [], arrivals = 0;
const raceService = new SceneService(new repo.MemorySceneRepository(),async (_u,_s,p,t) => {
  arrivals++; await new Promise(r => waits.push(r)); return { content:`${p.name}:${t.clientTurnId}`,narration:"",objectUpdates:[] };
});
let raceScene = (await raceService.create("racer",{ ...input,companionIds:[racer.id,raceMate.id],clientRequestId:"races" })).scene;
async function raceAt(payload) {
  arrivals=0; waits=[];
  const pending = [raceService.post("racer",raceScene.id,payload),raceService.post("racer",raceScene.id,payload)];
  while (arrivals < 2) await new Promise(r => setImmediate(r));
  waits.forEach(r => r());
  const outcomes = await Promise.allSettled(pending);
  assert.equal(outcomes.filter(r => r.status === "fulfilled").length,1);
  assert.equal(outcomes.find(r => r.status === "rejected").reason.status,409);
  return outcomes.find(r => r.status === "fulfilled").value.scene;
}
raceScene = await raceAt({ ...turn,revision:raceScene.revision });
assert.equal(raceScene.turns.length,1); assert.equal(raceScene.turns[0].replies.length,1);
await fails(() => raceService.post("racer",raceScene.id,{ ...turn,clientTurnId:"blocked",revision:raceScene.revision }),409);
await fails(() => raceService.post("racer",raceScene.id,{ action:"remember",revision:raceScene.revision,summary:"incomplete" }),400);
raceScene = await raceAt({ action:"continue",revision:raceScene.revision,turnId:raceScene.turns[0].id });
assert.equal(raceScene.turns[0].replies.length,2); assert.equal(raceScene.turns[0].pendingCompanionIds.length,0);
assert.equal(new Set(raceScene.turns[0].replies.map(r => r.companionId)).size,2);
raceScene = (await raceService.post("racer",raceScene.id,{ action:"pause",revision:raceScene.revision })).scene;
const frozenCalls=arrivals;
await fails(() => raceService.post("racer",raceScene.id,{ ...turn,revision:raceScene.revision,clientTurnId:"paused" }),409);
assert.equal(arrivals,frozenCalls);
raceScene = (await raceService.post("racer",raceScene.id,{ action:"resume",revision:raceScene.revision })).scene;
raceScene = (await raceService.post("racer",raceScene.id,{ action:"end",revision:raceScene.revision })).scene;
await fails(() => raceService.post("racer",raceScene.id,{ action:"resume",revision:raceScene.revision }),409);
raceScene = (await raceService.post("racer",raceScene.id,{ action:"remember",revision:raceScene.revision,summary:"结束后确认共同经历" })).scene;
assert.equal(raceScene.status,"ended"); assert.ok(raceScene.memoryRememberedAt);
const capped = await new repo.MemorySceneRepository().read("racer",raceScene.id);
capped.id=randomUUID(); capped.clientRequestId="capacity"; capped.status="active";
capped.turns=Array.from({ length:64 },(_,i) => ({ ...capped.turns[0],id:randomUUID(),clientTurnId:`cap-${i}` }));
ctx.renewalSceneStore.set(capped.id,capped);
await fails(() => raceService.post("racer",capped.id,{ ...turn,revision:capped.revision,clientTurnId:"65" }),409);
assert.equal(arrivals,frozenCalls);
console.log("ok - concurrent turn/continue CAS, pending gate, lifecycle, remember after end and 64-turn cap");

let profileRelease, profileEntered;
const profileReady = new Promise(r => { profileEntered=r; });
const profileService = new SceneService(new repo.MemorySceneRepository(),async () => {
  profileEntered(); await new Promise(r => { profileRelease=r; }); return valid;
});
const profileScene=(await profileService.create("racer",{ ...input,companionIds:[racer.id],clientRequestId:"profile" })).scene;
const profilePending=profileService.post("racer",profileScene.id,{ ...turn,revision:1 });
await profileReady;
await renewal.updateCompanion("racer",racer.id,{ speakingStyle:"已更改的表达" });
profileRelease(); await fails(() => profilePending,409);
assert.deepEqual(await profileService.get("racer",profileScene.id),profileScene);
const foreignBefore=await raceService.get("racer",raceScene.id);
repo.deleteMemoryScenesForAccount("alice");
assert.equal((await service.list("alice")).length,0);
assert.deepEqual(await raceService.get("racer",raceScene.id),foreignBefore);
console.log("ok - stale profile result rejected and account scene cleanup preserves foreign state");

const codec = load("./native/src/runtime/codec");
const encoded=codec.snapshot(); codec.hydrate(encoded); assert.ok(ctx.renewalSceneStore.size);
codec.hydrate(codec.encode({ renewalStore:ctx.renewalStore })); assert.equal(ctx.renewalSceneStore.size,0);
codec.hydrate(codec.emptyState()); assert.equal(ctx.renewalSceneStore.size,0);
console.log("ok - native snapshots round-trip scenes and old snapshots clear previous account scenes");

const routes = load("@/app/api/scenes/route");
const request = (body,origin="https://fixture.test") => new Request("https://fixture.test/api/scenes",{ method:"POST",headers:{ origin,"content-type":"application/json" },body });
session=null; assert.equal((await routes.GET(new Request("https://fixture.test/api/scenes"))).status,401);
session={ userId:"alice" }; assert.equal((await routes.POST(request("{}","https://evil.test"))).status,403);
assert.equal((await routes.POST(request("x".repeat(48001)))).status,400);
assert.equal((await routes.POST(request("{"))).status,400);
console.log("ok - API authentication, origin and streaming body caps");
console.log("Scene backend hermetic checks passed.");
