import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { loadLocalEnv } from "../scripts/load-local-env.mjs";
import { migrationDatabaseUrl } from "../scripts/database-url.mjs";

// Check before loading credentials, constructing a client, or doing any I/O to PG.
if (process.env.SCENES_DATABASE_QA !== "1") {
  console.log("Scenes PostgreSQL QA skipped: set SCENES_DATABASE_QA=1 to opt in.");
  process.exit(0);
}
loadLocalEnv();
const configured = migrationDatabaseUrl();
if (!configured) throw new Error("A direct PostgreSQL migration URL is required.");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const schema = `renewal_scenes_qa_${randomUUID().replaceAll("-", "")}`;
const pattern = /^renewal_scenes_qa_[a-f0-9]{32}$/;
assert.match(schema, pattern);
const url = new URL(configured);
assert.ok(["postgres:", "postgresql:"].includes(url.protocol));
assert.ok(!url.hostname.includes("-pooler"), "Use a direct migration connection.");
const bootstrapUrl=url.toString();
url.searchParams.set("schema", schema);
const isolatedUrl = url.toString();
let PrismaClient, prismaModule, bootstrap;
const observed = new Map(["User", "Companion", "SceneWorkspace", "WorldWorkspace", "Memory"].map(t => [t,new Set()]));
function newClient() {
  assert.equal(new URL(isolatedUrl).searchParams.get("schema"),schema);
  const client = new PrismaClient({ datasources:{ db:{ url:isolatedUrl } }, log:[{ emit:"event",level:"query" }] });
  client.$on("query", event => {
    // Retain qualification only, never SQL, parameters, credentials or model data.
    for (const m of event.query.matchAll(/"([^"]+)"\."(User|Companion|SceneWorkspace|WorldWorkspace|Memory)"/g)) observed.get(m[2]).add(m[1]);
  });
  return client;
}
function runtime(client) {
  const cache = new Map();
  const forbidden = () => { throw new Error("Unexpected external operation in scenes QA"); };
  const stubs = {
    "node:crypto":{ randomUUID }, "@prisma/client":prismaModule,
    "@/lib/prisma":{ prisma:client },
    "@/lib/persistence/memory-fallback":{ shouldUseMemoryFallback:() => false },
    "@/lib/llm/user-provider":{ createUserLlmProvider:forbidden },
    "@/lib/usage":{ recordModelUsage:forbidden }
  };
  function load(id,parent=resolve(root,"entry.ts")) {
    if (Object.hasOwn(stubs,id)) return stubs[id];
    const base = id.startsWith("@/") ? resolve(root,"src",id.slice(2)) : id.startsWith(".") ? resolve(dirname(parent),id) : null;
    assert.ok(base && base.startsWith(resolve(root,"src")+"\\") || base && base.startsWith(resolve(root,"src")+"/"), "Only repository source modules allowed");
    const filename = [`${base}.ts`,resolve(base,"index.ts")].find(existsSync);
    assert.ok(filename,"Module must exist");
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod={ exports:{} }; cache.set(filename,mod);
    const output=ts.transpileModule(readFileSync(filename,"utf8"),{ compilerOptions:{ module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 },fileName:filename }).outputText;
    new Function("exports","require","module",output)(mod.exports,child => load(child,filename),mod);
    return mod.exports;
  }
  const { SceneService }=load("@/lib/scenes/service");
  const repository=load("@/lib/scenes/repository");
  const make = generate => new SceneService(new repository.PrismaSceneRepository(client),generate);
  const { WorldService }=load("@/lib/world/service");
  const { PrismaWorldRepository }=load("@/lib/world/repository");
  return { make,repository,world:new WorldService(new PrismaWorldRepository(client)),renewal:new (load("@/lib/renewal/prisma-repository").PrismaRenewalRepository)() };
}
const fails=(fn,status) => assert.rejects(fn,e => e.status === status);
let left,right,created=false,step="generate isolated native Prisma client";
try {
  // The shared web client may be generated with --no-engine for Accelerate.
  // Generate locally from the same model into an ignored, unique directory instead
  // of regenerating node_modules/.prisma/client while other agents build the app.
  const artifacts=resolve(root,".tmp-native-build");
  mkdirSync(artifacts,{ recursive:true });
  const generated=mkdtempSync(resolve(artifacts,"scenes-prisma-"));
  const schemaFile=resolve(generated,"schema.prisma");
  const model=readFileSync(resolve(root,"prisma/schema.prisma"),"utf8");
  assert.match(model,/generator client\s*\{[^}]*\}/);
  writeFileSync(schemaFile,model.replace(/generator client\s*\{[^}]*\}/,
    'generator client {\n  provider = "prisma-client-js"\n  output = "./client"\n  engineType = "library"\n}'));
  const engineEnv={ ...process.env,DATABASE_URL:isolatedUrl,PRISMA_CLIENT_ENGINE_TYPE:"library" };
  delete engineEnv.PRISMA_GENERATE_NO_ENGINE;
  delete engineEnv.PRISMA_GENERATE_DATAPROXY;
  delete engineEnv.PRISMA_GENERATE_ACCELERATE;
  const generation=spawnSync(process.execPath,["node_modules/prisma/build/index.js","generate","--schema",schemaFile],{
    cwd:root,encoding:"utf8",windowsHide:true,timeout:120000,env:engineEnv
  });
  if (generation.status !== 0) {
    const codes=[...new Set(`${generation.stdout ?? ""}\n${generation.stderr ?? ""}`.match(/\bP\d{4}\b/g) ?? [])];
    console.error(`Isolated client generation failed; exit=${generation.status ?? "none"}; codes=${codes.join(",") || "none"}.`);
    throw new Error("Isolated client generation failed");
  }
  const clientEntry=resolve(generated,"client/index.js");
  assert.match(readFileSync(clientEntry,"utf8"),/"copyEngine":\s*true/);
  prismaModule=require(clientEntry); PrismaClient=prismaModule.PrismaClient;
  console.log("ok - isolated native Prisma client generated; shared web client untouched");
  // Bootstrap only creates/drops our own random schema. No public-schema fixtures.
  bootstrap=new PrismaClient({ datasources:{ db:{ url:bootstrapUrl } },log:[] });
  step="create temporary schema";
  await bootstrap.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`); created=true;
  step="deploy migrations to temporary schema";
  const migration=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{
    cwd:root,encoding:"utf8",windowsHide:true,timeout:120000,
    env:{ ...process.env,DATABASE_URL:isolatedUrl,DATABASE_URL_UNPOOLED:isolatedUrl,DIRECT_URL:isolatedUrl }
  });
  if (migration.status !== 0) {
    const codes=[...new Set(`${migration.stdout ?? ""}\n${migration.stderr ?? ""}`.match(/\bP\d{4}\b/g) ?? [])];
    console.error(`Isolated migration failed; exit=${migration.status ?? "none"}; codes=${codes.join(",") || "none"}.`);
    throw new Error("Isolated migration failed");
  }
  left=newClient(); right=newClient();
  const expected=readdirSync(resolve(root,"prisma/migrations")).filter(n => /^\d{14}_[a-z0-9_]+$/.test(n)).sort();
  const applied=await left.$queryRawUnsafe(`SELECT migration_name FROM "${schema}"."_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`);
  assert.deepEqual(applied.map(r => r.migration_name).sort(),expected);
  assert.equal(await left.sceneWorkspace.count(),0);
  console.log("ok - versioned migrations deployed into own empty random schema");

  const a=randomUUID(),b=randomUUID();
  await left.user.createMany({ data:[a,b].map(id => ({ id,email:`${id}@example.invalid`,nickname:"Scenes QA" })) });
  const person=async userId => left.companion.create({ data:{ userId,name:randomUUID(),relationshipKind:"FRIEND",personality:[],speakingStyle:"plain" } });
  const p=await person(a),q=await person(a),foreign=await person(b);
  const originalUser=await left.user.findUniqueOrThrow({ where:{ id:a } });
  const one=runtime(left),two=runtime(right);
  const reply=async (_u,_s,p,t) => ({ content:`${p.name}:${t.clientTurnId}`,narration:"",objectUpdates:[] });
  const s1=one.make(reply),s2=two.make(reply);
  const definition={ name:"吃饭",description:"窗边一起吃面",location:"房间",timeOfDay:"傍晚",weather:"雨",intention:"坐一会儿",objects:[{ id:"bowl",name:"碗",state:"桌上" }] };
  const input={ definition,companionIds:[p.id,q.id],clientRequestId:randomUUID() };
  step="concurrent create idempotence and ownership";
  const creates=await Promise.all([s1.create(a,input),s2.create(a,input)]);
  assert.equal(creates.filter(r => r.created).length,1);
  assert.equal(creates[0].scene.id,creates[1].scene.id);
  assert.equal(await left.sceneWorkspace.count({ where:{ userId:a } }),1);
  let scene=creates[0].scene;
  await fails(() => s1.create(a,{ ...input,definition:{ ...definition,name:"changed" } }),409);
  await fails(() => s1.create(a,{ ...input,clientRequestId:randomUUID(),companionIds:[foreign.id] }),404);
  await fails(() => s2.get(b,scene.id),404);
  await fails(() => s2.post(b,scene.id,{ action:"pause",revision:1 }),404);
  const foreignScene=(await s2.create(b,{ ...input,companionIds:[foreign.id] })).scene;
  console.log("ok - two-client create idempotence, conflicting payload and account isolation");

  // Barrier ensures both clients generate against the same revision before either writes.
  async function race(payload) {
    let count=0,release;
    const gate=new Promise(r => { release=r; });
    // If a regression prevents one client reaching generation, fail rather than hang.
    const timer=setTimeout(release,20000);
    const generate=async (...args) => { if (++count === 2) release(); await gate; return reply(...args); };
    let results;
    try { results=await Promise.allSettled([one.make(generate).post(a,scene.id,payload),two.make(generate).post(a,scene.id,payload)]); }
    finally { clearTimeout(timer); }
    assert.equal(count,2);
    assert.equal(results.filter(r => r.status === "fulfilled").length,1);
    assert.equal(results.find(r => r.status === "rejected").reason.status,409);
    scene=results.find(r => r.status === "fulfilled").value.scene;
    assert.deepEqual(await s2.get(a,scene.id),scene);
  }
  step="two-client turn and continue CAS";
  const turn={ action:"turn",revision:scene.revision,kind:"speak",content:"一起吃面",clientTurnId:randomUUID() };
  await race(turn);
  assert.equal(scene.turns.length,1); assert.equal(scene.turns[0].replies.length,1);
  assert.deepEqual(scene.turns[0].pendingCompanionIds,[q.id]);
  assert.deepEqual((await s1.post(a,scene.id,turn)).scene,scene);
  const cont={ action:"continue",revision:scene.revision,turnId:scene.turns[0].id };
  await fails(() => one.make(async () => { throw new Error("fixture failure"); }).post(a,scene.id,cont),502);
  assert.deepEqual(await s2.get(a,scene.id),scene);
  await race(cont);
  assert.equal(scene.turns[0].replies.length,2); assert.equal(scene.turns[0].pendingCompanionIds.length,0);
  assert.equal(new Set(scene.turns[0].replies.map(r => r.companionId)).size,2);
  await fails(() => s1.post(a,scene.id,{ action:"pause",revision:1 }),409);
  console.log("ok - independent clients enforce turn/continue CAS, one speaker and failed pending retry");

  step="remember rollback after second memory insert fails";
  // The first INSERT succeeds, then the second raises inside the real transaction.
  assert.match(q.id,/^[a-zA-Z0-9_-]+$/);
  await left.$executeRawUnsafe(`CREATE FUNCTION "${schema}".reject_scene_memory() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."companionId" = '${q.id}' THEN RAISE EXCEPTION 'injected QA failure'; END IF; RETURN NEW; END $$`);
  await left.$executeRawUnsafe(`CREATE TRIGGER reject_scene_memory BEFORE INSERT ON "${schema}"."Memory" FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_scene_memory()`);
  const remember={ action:"remember",revision:scene.revision,summary:"一起吃面并听雨" };
  await assert.rejects(() => s1.post(a,scene.id,remember));
  assert.deepEqual(await s2.get(a,scene.id),scene);
  assert.equal(await left.memory.count({ where:{ userId:a } }),0);
  await left.$executeRawUnsafe(`DROP TRIGGER reject_scene_memory ON "${schema}"."Memory"`);
  await left.$executeRawUnsafe(`DROP FUNCTION "${schema}".reject_scene_memory()`);
  const remembers=await Promise.all([s1.post(a,scene.id,remember),s2.post(a,scene.id,remember)]);
  assert.deepEqual(remembers[0],remembers[1]); scene=remembers[0].scene;
  assert.ok(scene.memoryRememberedAt); assert.equal(scene.memorySavedThroughTurn,1);
  const memories=await left.memory.findMany({ where:{ userId:a } });
  assert.equal(memories.length,2);
  assert.ok(memories.every(m => m.status === "ACTIVE" && m.content.includes(remember.summary) && !m.content.includes(scene.id)));
  const stored=await left.sceneWorkspace.findUniqueOrThrow({ where:{ id:scene.id } });
  assert.deepEqual(stored.state.memoryBatches[0].turnIds,[scene.turns[0].id]);
  assert.deepEqual(stored.state.memoryBatches[0].memoryIds.slice().sort(),memories.map(m => m.id).sort());
  assert.equal((await left.user.findUniqueOrThrow({ where:{ id:a } })).updatedAt.getTime(),originalUser.updatedAt.getTime());
  console.log("ok - real second-insert failure rolls back scene and both memories; concurrent remember is idempotent");

  step="production companion deletion rejects in-flight generation";
  let entered,release;
  const ready=new Promise(r => { entered=r; }),gate=new Promise(r => { release=r; });
  const pending=one.make(async (...args) => { entered(); await gate; return reply(...args); }).post(a,scene.id,{ ...turn,revision:scene.revision,clientTurnId:randomUUID() });
  await Promise.race([ready,pending.then(() => { throw new Error("Expected held generation"); })]);
  assert.equal(await two.renewal.deleteCompanion(a,q.id),true);
  release(); await fails(() => pending,409);
  scene=await s1.get(a,scene.id);
  assert.equal(scene.status,"paused"); assert.deepEqual(scene.companionIds,[p.id]);
  assert.equal(scene.turns.length,0); assert.equal(scene.memorySavedThroughTurn,0); assert.equal(scene.memoryRememberedAt,null);
  assert.equal(await left.memory.count({ where:{ userId:a } }),0);
  assert.deepEqual(await s2.get(b,foreignScene.id),foreignScene);
  await fails(() => s1.create(a,{ ...input,clientRequestId:randomUUID() }),404);
  // Remember racing the SAME production deletion lock cannot leave derived memories.
  const r=await person(a);
  let raceScene=(await s1.create(a,{ ...input,companionIds:[p.id,r.id],clientRequestId:randomUUID() })).scene;
  raceScene=(await s1.post(a,raceScene.id,{ ...turn,revision:1,clientTurnId:randomUUID() })).scene;
  raceScene=(await s1.post(a,raceScene.id,{ action:"continue",revision:raceScene.revision,turnId:raceScene.turns[0].id })).scene;
  const deletionRace=await Promise.allSettled([
    s1.post(a,raceScene.id,{ action:"remember",revision:raceScene.revision,summary:"删除竞争" }),
    two.renewal.deleteCompanion(a,r.id)
  ]);
  assert.equal(deletionRace[1].status,"fulfilled"); assert.equal(deletionRace[1].value,true);
  if (deletionRace[0].status === "rejected") assert.ok([400,409].includes(deletionRace[0].reason.status));
  assert.equal(await left.memory.count({ where:{ userId:a } }),0);
  assert.equal((await s1.get(a,raceScene.id)).turns.length,0);
  console.log("ok - production companion delete shares parent lock, clears derived history and blocks resurrection");

  step="world creation, legacy save and transaction rollback";
  const worlds=await Promise.all([one.world.read(a),two.world.read(a)]);
  assert.equal(worlds.filter(result => result.created).length,1);
  const initial=await left.worldWorkspace.findUniqueOrThrow({ where:{ userId:a } });
  const oldWorld={ ...initial.state, version:1, x:70, events:[...initial.state.events, {
    id:"postgres-world-meal", kind:"meal", text:"在木桌旁吃饭。", at:initial.state.updatedAt, roomId:"room-cabin", companionIds:[p.id]
  }] };
  await left.worldWorkspace.update({ where:{ userId:a }, data:{ state:oldWorld } });
  const beforeWorld=(await one.world.read(a)).world;
  assert.equal(beforeWorld.version,2);
  assert.equal(beforeWorld.x,6);
  assert.equal(beforeWorld.revision,initial.revision);
  await left.$executeRawUnsafe(`CREATE FUNCTION "${schema}".reject_world_memory() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected world QA failure'; END $$`);
  await left.$executeRawUnsafe(`CREATE TRIGGER reject_world_memory BEFORE INSERT ON "${schema}"."Memory" FOR EACH ROW EXECUTE FUNCTION "${schema}".reject_world_memory()`);
  const worldConfirmation={ eventIds:["postgres-world-meal"] };
  await assert.rejects(() => one.world.remember(a,worldConfirmation));
  assert.deepEqual((await two.world.read(a)).world,beforeWorld);
  assert.equal(await left.memory.count({ where:{ userId:a } }),0);
  await left.$executeRawUnsafe(`DROP TRIGGER reject_world_memory ON "${schema}"."Memory"`);
  await left.$executeRawUnsafe(`DROP FUNCTION "${schema}".reject_world_memory()`);
  const confirmations=await Promise.all([one.world.remember(a,worldConfirmation),two.world.remember(a,worldConfirmation)]);
  assert.deepEqual(confirmations.map(result => result.memories).sort(),[0,1]);
  const memory=await left.memory.findUniqueOrThrow({ where:{ id:`world:postgres-world-meal:${p.id}` } });
  assert.match(memory.content,/起始小屋.*在木桌旁吃饭/);
  assert.equal(await left.memory.count({ where:{ userId:b } }),0);
  console.log("ok - old WorldWorkspace can load; world confirmation rolls back atomically and concurrent retries add one memory");

  step="account cascade and configured-schema qualification";
  await left.user.delete({ where:{ id:a } });
  assert.equal(await right.sceneWorkspace.count({ where:{ userId:a } }),0);
  assert.equal(await right.worldWorkspace.count({ where:{ userId:a } }),0);
  assert.equal(await right.memory.count({ where:{ userId:a } }),0);
  assert.deepEqual(await s2.get(b,foreignScene.id),foreignScene);
  for (const schemas of observed.values()) assert.deepEqual([...schemas],[schema]);
  console.log("ok - account cascade preserves foreign scene; User/Companion/Scene/Memory queries use configured schema");
  console.log("Scenes PostgreSQL QA passed.");
} catch (error) {
  const code=/^P\d{4}$/.test(error?.code ?? "") ? error.code : "check_failed";
  console.error(`Scenes PostgreSQL QA failed at ${step}; code=${code}; status=${Number.isInteger(error?.status) ? error.status : "none"}.`);
  const line=error?.stack?.match(/scenes-postgres\.mjs:(\d+):\d+/)?.[1];
  if (line) console.error(`QA assertion/error line=${line}.`);
  process.exitCode=1;
} finally {
  try {
    await Promise.allSettled([left?.$disconnect(),right?.$disconnect()]);
    if (created) {
      assert.match(schema,pattern);
      assert.equal(new URL(isolatedUrl).searchParams.get("schema"),schema);
      await bootstrap.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
      console.log("ok - own temporary schema removed");
    }
  } finally { await bootstrap?.$disconnect(); }
}
