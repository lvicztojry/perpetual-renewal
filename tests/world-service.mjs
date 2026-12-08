import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

// The real service runs against an in-memory store; no database, network or provider.
const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number, Promise, console, process: { env: {} } });
const forbidden = () => { throw new Error("Unexpected external operation"); };
const cache = new Map();
const memories = [];
const people = new Map([
  ["alice", [{ id: "c1", userId: "alice", name: "甲", relationshipKind: "FRIEND", personality: ["安静"], speakingStyle: "短句", background: null, boundaries: null, userAddress: null, companionAddress: null, customKind: null }]],
  ["bob", []]
]);
const stubs = {
  "node:crypto": { randomUUID, randomBytes: () => Buffer.from([2, 0, 0, 0]) },
  "@/lib/prisma": { prisma: new Proxy({}, { get: forbidden }) },
  "@/lib/persistence/memory-fallback": { shouldUseMemoryFallback: () => true },
  "@/lib/llm/user-provider": { createUserLlmProvider: forbidden },
  "@/lib/usage": { recordModelUsage: async () => null }
};function load(id, parent = path.join(root, "entry.ts")) {
  if (Object.hasOwn(stubs, id)) return stubs[id];
  const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
  if (!base || !base.startsWith(root)) return forbidden();
  const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} }; cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, experimentalDecorators: true, fileName: filename }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(mod.exports, child => load(child, filename), mod);
  return mod.exports;
}

// Parameter properties need one constructor rewrite in this minimal loader.
const service = load("@/lib/world/service").WorldService;
const repoModule = load("@/lib/world/repository");
const rules = load("@/lib/world/rules");

const repository = new repoModule.MemoryWorldRepository();
// Shared in-memory renewal store: companions and the memories `saveMemories` appends to.
ctx.renewalStore = { companions: people.get("alice"), conversations: [], messages: [], memories, proactiveMessages: [], relationshipStates: [] };
const world = new service(repository, async () => ({ content: "好，我坐下了。", narration: "椅子被轻轻拉开。" }));
const fails = (fn, status) => assert.rejects(fn, error => error.status === status);

// 1. First read creates the document once; a second read never duplicates it.
const first = await world.read("alice");
assert.equal(first.created, true);
assert.equal(first.world.revision, 1);
const second = await world.read("alice");
assert.equal(second.created, false);

// 2. Step out to station to meet the awakening prerequisite, then test idempotent action ids.
const stepped = await world.act("alice", { actionId: "a0", revision: 1, action: { kind: "move", dir: "down" } });
assert.equal(stepped.world.roomId, "room-station");
const awaken = await world.act("alice", { actionId: "a1", revision: stepped.world.revision, action: { kind: "awaken", ability: "origin" } });
assert.equal(awaken.world.abilities.includes("origin"), true);
const replay = await world.act("alice", { actionId: "a1", revision: stepped.world.revision, action: { kind: "awaken", ability: "origin" } });
assert.equal(replay.replayed, true);
assert.equal(replay.world.revision, awaken.world.revision);

// 3. Stale revision is refused instead of overwriting newer state.
await fails(() => world.act("alice", { actionId: "a2", revision: 1, action: { kind: "awaken", ability: "shift" } }), 409);

// 4. Another account cannot act on this world.
await fails(() => world.act("bob", { actionId: "b1", revision: 1, action: { kind: "awaken", ability: "shift" } }), 404);

// 5. Unknown abilities and malformed coordinates are rejected before rules run.
await fails(() => world.act("alice", { actionId: "a3", revision: awaken.world.revision, action: { kind: "awaken", ability: "生生不息" } }), 400);
await fails(() => world.act("alice", { actionId: "a4", revision: awaken.world.revision, action: { kind: "origin", itemId: "stone", x: -1, y: 2 } }), 400);

// 6. An action without its ability reports a readable refusal.
const rev = awaken.world.revision;
await fails(() => world.act("alice", { actionId: "a5", revision: rev, action: { kind: "shift", objectId: "cabin-1", x: 2, y: 3 } }), 403);

// 7. Invite only accepts a companion owned by this account.
await fails(() => world.act("alice", { actionId: "a6", revision: rev, action: { kind: "invite", companionId: "outsider" } }), 404);

// 8. Talking requires the companion to be present, then records both lines.
const current = (await world.read("alice")).world;
const invited = await world.act("alice", { actionId: "a7", revision: current.revision, action: { kind: "invite", companionId: "c1" } });
const talked = await world.talk("alice", { actionId: "a8", revision: invited.world.revision, companionId: "c1", content: "我坐下了。" });
assert.equal(talked.reply.content, "好，我坐下了。");
assert.equal(talked.world.events.some(e => e.text === "甲：好，我坐下了。"), true);
await fails(() => world.talk("bob", { actionId: "b8", revision: 1, companionId: "c1", content: "越权" }), 404);

// 9. Remember writes one memory per real participant, and only for confirmed events.
const particip = talked.world.events.find(e => e.companionIds?.includes("c1"));
const remembered = await world.remember("alice", { eventIds: [particip.id] });
assert.equal(remembered.memories, 1);
assert.equal(memories.length, 1);
assert.match(memories[0].content, /终焉之地共同经历/);
const again = await world.remember("alice", { eventIds: [particip.id] });
assert.equal(again.memories, 0, "confirming the same event twice writes nothing new");
assert.equal(memories.length, 1);
const nobody = await world.remember("alice", { eventIds: [talked.world.events.find(e => !e.companionIds)?.id ?? "missing"] });
assert.equal(nobody.memories, 0, "an event without participants never becomes memory");

// A second tab retrying before a reply does not start another model call.
let replyCalls = 0, finishReply;
const pendingReply = new Promise(resolve => { finishReply = resolve; });
const idempotent = new service(repository, async () => { replyCalls++; return pendingReply; });
const repeatedTalk = { actionId: "pending-turn", revision: (await world.read("alice")).world.revision, companionId: "c1", content: "只应出现一条。" };
const activeTalk = idempotent.talk("alice", repeatedTalk);
await fails(() => idempotent.talk("alice", repeatedTalk), 409);
finishReply({ content: "只回应一次。", narration: "" });
await activeTalk;
const completed = await idempotent.talk("alice", repeatedTalk);
assert.equal(replyCalls, 1);
assert.equal(completed.reply.content, "只回应一次。");
assert.equal(completed.world.events.filter(event => event.text === "甲：只回应一次。").length, 1);

let timeoutCalls = 0;
const recoverable = new service(repository, async () => {
  if (++timeoutCalls === 1) throw new Error("fixture timeout");
  return { content: "现在听到了。", narration: "" };
});
const timedTalk = { ...repeatedTalk, actionId: "timed-turn", revision: completed.world.revision, content: "等到了再回答。" };
await fails(() => recoverable.talk("alice", timedTalk), 502);
const recovered = await recoverable.talk("alice", timedTalk);
assert.equal(recovered.reply.content, "现在听到了。");
assert.equal(recovered.world.events.filter(event => event.text === "你：等到了再回答。").length, 1);

const stored = ctx.renewalWorldStore.get("alice");
ctx.renewalStore.companions.push({ ...ctx.renewalStore.companions[0], id: "c2", name: "乙" });
stored.rooms.push({ id: "room-station", name: "旧车站", templateId: "station", createdAt: stored.updatedAt });
stored.events.push(
  { id: "mixed-a", roomId: "room-cabin", kind: "talked", at: stored.updatedAt, text: "只和甲喝了茶。", companionIds: ["c1"] },
  { id: "mixed-b", roomId: "room-station", kind: "talked", at: stored.updatedAt, text: "只和乙找了灯。", companionIds: ["c2"] }
);
const mixed = await world.remember("alice", { eventIds: ["mixed-a", "mixed-b", "mixed-a"] });
assert.equal(mixed.memories, 2);
const tea = memories.find(memory => memory.id === "world:mixed-a:c1");
const light = memories.find(memory => memory.id === "world:mixed-b:c2");
assert.match(tea.content, /起始小屋.*只和甲喝了茶/);
assert.doesNotMatch(tea.content, /只和乙找了灯/);
assert.match(light.content, /旧车站.*只和乙找了灯/);
assert.doesNotMatch(light.content, /只和甲喝了茶/);
const mixedReplay = await world.remember("alice", { eventIds: ["mixed-b"] });
assert.equal(mixedReplay.memories, 0);
assert.equal(mixedReplay.world.revision, mixed.world.revision);

// 9b. A path cannot skip straight to another map in one forged report.
const beforeDoor = (await world.read("alice")).world;
await fails(() => world.act("alice", { actionId: "a9", revision: beforeDoor.revision, action: { kind: "path", steps: [{ x: 2, y: 4, facing: "up" }] } }), 400);
assert.equal((await world.read("alice")).world.revision, beforeDoor.revision);

// 9c. A version-1 save on the old 10x9 cabin is lifted on read without a write.
ctx.renewalWorldStore.set("bob", {
  ...beforeDoor, userId: "bob", version: 1, roomId: "room-cabin", x: 4, y: 8, revision: 7,
  rooms: [{ id: "room-cabin", name: "起始小屋", templateId: "cabin", createdAt: new Date().toISOString() }],
  objects: [{ id: "cabin-1", roomId: "room-cabin", itemId: "table", x: 4, y: 2, state: "on-floor" }]
});
const lifted = (await world.read("bob")).world;
assert.equal(lifted.version, 2);
assert.equal(lifted.revision, 7, "reading never invents a revision");
assert.deepEqual([lifted.x, lifted.y], [6, 7], "the old position moves to the new entry");

// 9d. The region is a normal place: its whole grid is inside the accepted bounds,
// one tile past it is refused, and a long route still fits in one path action.
// Seeded directly into the store so the test does not depend on the journey walk.
ctx.renewalWorldStore.set("carol", {
  ...repoModule.newWorldShell("carol", rules.enterTemplate(rules.createInitialWorld("carol"), "oldcity")),
  revision: 3
});
{
  const at = (await world.read("carol")).world;
  assert.equal(at.roomId, "room-oldcity", "the seeded save is in the region");
  assert.deepEqual([at.x, at.y], [5, 22]);
  // The parser accepts the far corner; only the rules refuse it, because that
  // tile is the sky outside the region wall (a different error code proves it).
  const awoken = await world.act("carol", { actionId: "region-awake", revision: at.revision, action: { kind: "awaken", ability: "origin" } });
  await assert.rejects(
    () => world.act("carol", { actionId: "region-corner", revision: awoken.world.revision, action: { kind: "origin", itemId: "stone", x: 71, y: 43 } }),
    error => error.code !== "world_invalid",
    "the far corner passed request validation and was judged by the rules"
  );
  // One tile past the largest grid is rejected while parsing, before any rule runs.
  await fails(() => world.act("carol", { actionId: "region-over", revision: awoken.world.revision, action: { kind: "origin", itemId: "stone", x: 160, y: 0 } }), 400);
  // The parser's step cap is 320. A 320-step list is accepted and then judged by
  // the rules; a 321-step list is refused while parsing.
  const steps = Array.from({ length: 320 }, (_, index) => ({ x: index % 2 ? 5 : 6, y: 22, facing: index % 2 ? "left" : "right" }));
  const long = world.act("carol", { actionId: "region-long", revision: awoken.world.revision, action: { kind: "path", steps } });
  await long.then(() => undefined, error => assert.notEqual(error.code, "world_invalid", "320 steps reach the rules, not the parser"));
  await fails(() => world.act("carol", { actionId: "region-too-long", revision: awoken.world.revision, action: { kind: "path", steps: Array.from({ length: 321 }, () => ({ x: 5, y: 22, facing: "up" })) } }), 400);
}

// 10. Determinism: the same action sequence yields the same rules state.
const a = rules.enterTemplate(rules.createInitialWorld("x"), "station"), b = rules.enterTemplate(rules.createInitialWorld("x"), "station");
const seq = [{ kind: "awaken", ability: "origin" }, { kind: "origin", itemId: "stone", x: 3, y: 3 }];
const run = state => seq.reduce((acc, action) => rules.applyAction(acc, action), state);
assert.deepEqual(
  JSON.parse(JSON.stringify({ objects: run(a).objects, inventory: run(a).inventory })),
  JSON.parse(JSON.stringify({ objects: run(b).objects, inventory: run(b).inventory }))
);

// 11. Anchor payloads are parsed strictly: the id is a bounded string, and the
// coordinates are never taken from the request, so a leap cannot be pointed at
// an arbitrary tile.
{
  const state = (await world.read("carol")).world;
  await fails(() => world.act("carol", { actionId: "anchor-missing", revision: state.revision, action: { kind: "anchor:light" } }), 400);
  await fails(() => world.act("carol", { actionId: "leap-missing", revision: state.revision, action: { kind: "leap" } }), 400);
  await fails(() => world.act("carol", { actionId: "leap-long", revision: state.revision, action: { kind: "leap", anchorId: "x".repeat(65) } }), 400);
  await fails(() => world.act("carol", { actionId: "anchor-number", revision: state.revision, action: { kind: "anchor:light", anchorId: 7 } }), 400);
}

// 12. Weapon Cards rewards come from the saved duel, including after a reload or retry.
{
  const gameId = "ashpit:di_rooster";
  const userId = "weapon-trial";
  const entered = rules.enterTemplate(rules.createInitialWorld(userId), "ashpit");
  await repository.ensure(userId, () => repoModule.newWorldShell(userId, entered));
  let { world: state } = await world.read(userId);
  const submit = async action => {
    const result = await world.act(userId, { actionId: randomUUID(), revision: state.revision, action });
    state = result.world;
    return result;
  };
  const choose = choiceId => submit({ kind: "zodiac:choice", choiceId });
  const advance = command => choose(`wd:${state.zodiacGame.weaponDuelView.revision}:${command}`);
  await submit({ kind: "zodiac:start", gameId });
  assert.equal(state.zodiacGame.weaponDuel, undefined);
  assert.ok(state.zodiacGame.weaponDuelView.hand.length === 5);
  assert.ok((await repository.read(userId)).zodiacGame.weaponDuel.deck.length > 0);
  await fails(() => choose("minigame_win"), 400);
  await fails(() => choose("wd:1:play:c2"), 409);
  await advance("practice");
  await advance("play:c0");
  await advance("move:1");
  await advance("recover");
  const ground = state.zodiacGame.weaponDuelView.items.find(item => item.location === "ground");
  await advance(`pick:${ground.id}`);
  assert.equal(state.zodiacGame.weaponDuelView.outcome, "win");
  assert.equal(state.clearedGames.includes(gameId), false);

  await submit({ kind: "zodiac:start", gameId });
  const rounds = ["play:c2", "aim:3", "recover", "guard", "play:c10", "aim:3", "recover", "guard", "play:c0", "aim:3"];
  const startDao = state.dao;
  for (const step of rounds.slice(0, -1)) await advance(step);
  ({ world: state } = await world.read(userId));
  const last = { actionId: randomUUID(), revision: state.revision, action: { kind: "zodiac:choice", choiceId: `wd:${state.zodiacGame.weaponDuelView.revision}:aim:3` } };
  const won = await world.act(userId, last);
  assert.equal(won.world.zodiacGame.status, "won");
  assert.equal(won.world.dao, startDao + 8);
  assert.equal(won.world.clearedGames.includes(gameId), true);
  assert.equal((await world.act(userId, last)).replayed, true);
  assert.equal((await world.read(userId)).world.dao, startDao + 8);
  await world.claimCoopWeaponClear(userId);
  assert.equal((await world.read(userId)).world.dao, startDao + 8);

  const cooperator = "weapon-coop";
  const clearEligible = rules.enterTemplate(rules.createInitialWorld(cooperator), "ashpit");
  await repository.ensure(cooperator, () => repoModule.newWorldShell(cooperator, clearEligible));
  await world.claimCoopWeaponClear(cooperator);
  const claimed = (await world.read(cooperator)).world;
  assert.equal(claimed.dao, 8);
  assert.equal(claimed.clearedGames.includes(gameId), true);
  await world.claimCoopWeaponClear(cooperator);
  const retriedClaim = (await world.read(cooperator)).world;
  assert.equal(retriedClaim.dao, 8);
  assert.equal(retriedClaim.revision, claimed.revision);
  await fails(() => world.claimCoopWeaponClear("carol"), 403);
}

console.log("world service: create-once, idempotent retries, revision guard, ownership, invite/talk/remember, anchor payloads, Weapon Cards and determinism passed.");
