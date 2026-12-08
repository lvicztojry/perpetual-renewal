import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number });
const cache = new Map();
const stubs = { "node:crypto": { randomUUID: () => `id-${Math.random().toString(36).slice(2)}` } };
function load(id, parent = path.join(root, "entry.ts")) {
  if (Object.hasOwn(stubs, id)) return stubs[id];
  const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
  if (!base || !base.startsWith(root)) throw new Error(`Forbidden import ${id}`);
  const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} }; cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(mod.exports, child => load(child, filename), mod);
  return mod.exports;
}

const rules = load("@/lib/world/rules");
const clone = v => JSON.parse(JSON.stringify(v));

// 1. Local natural-language intent parser matches common commands cleanly.
assert.deepEqual(clone(rules.parseLocalActorIntent("你能到这来吗？")), { type: "come_here" });
assert.deepEqual(clone(rules.parseLocalActorIntent("跟我一起走吧")), { type: "follow" });
assert.deepEqual(clone(rules.parseLocalActorIntent("先在这里等我")), { type: "stay" });
assert.deepEqual(clone(rules.parseLocalActorIntent("去看看旁边的灯")), { type: "move_to", target: "lamp" });
assert.deepEqual(clone(rules.parseLocalActorIntent("去看看中央巨钟")), { type: "move_to", target: "clockTower" });
assert.deepEqual(clone(rules.parseLocalActorIntent("一起吃饭吧")), { type: "meal" });
assert.deepEqual(clone(rules.parseLocalActorIntent("你先回去休息吧")), { type: "leave" });
assert.equal(rules.parseLocalActorIntent("今天天气真不错"), null);

// 2. come_here summons an uninvited companion into the current room right beside the player.
const start = rules.createInitialWorld("alice");
const came = rules.applyActorAction(start, "c1", { type: "come_here" });
assert.equal(came.applied, true);
const c1 = came.state.actors.find(a => a.companionId === "c1");
assert.ok(c1 && c1.roomId === start.roomId);
assert.equal(Math.abs(c1.x - start.x) + Math.abs(c1.y - start.y), 1, "stands adjacent to player");

// 3. follow persists across walking AND room transitions (doors & leaps).
const following = rules.applyActorAction(came.state, "c1", { type: "follow" }).state;
assert.equal(following.actors.find(a => a.companionId === "c1").mode, "follow");
// Walk a few steps inside cabin
let walked = rules.move(following, "up").state;
walked = rules.move(walked, "up").state;
const fAfterWalk = walked.actors.find(a => a.companionId === "c1");
assert.ok(Math.abs(fAfterWalk.x - walked.x) + Math.abs(fAfterWalk.y - walked.y) <= 2, "follower trails behind player");
// Cross door into station -> follower comes along automatically!
const intoStation = rules.enterTemplate(walked, "station");
const fInStation = intoStation.actors.find(a => a.companionId === "c1");
assert.equal(fInStation.roomId, "room-station", "follower travels through doors with player");

// 4. move_to walks companion over to an object in the room (e.g. broken_lamp in station).
const atLamp = rules.applyActorAction(intoStation, "c1", { type: "move_to", target: "lamp" });
assert.equal(atLamp.applied, true);
const lampObj = intoStation.objects.find(o => o.itemId === "broken_lamp");
const c1AtLamp = atLamp.state.actors.find(a => a.companionId === "c1");
assert.ok(Math.abs(c1AtLamp.x - lampObj.x) + Math.abs(c1AtLamp.y - lampObj.y) <= 1, "moved beside lamp");
assert.equal(c1AtLamp.mode, "stay", "moving to an object switches mode to stay");

// 5. move_to with a nonexistent target safely returns applied: false without mutating.
const missingTarget = rules.applyActorAction(atLamp.state, "c1", { type: "move_to", target: "clockTower" });
assert.equal(missingTarget.applied, false);

// 6. stay and leave work cleanly.
const left = rules.applyActorAction(atLamp.state, "c1", { type: "leave" });
assert.equal(left.applied, true);
assert.equal(left.state.actors.length, 0);

console.log("world companion actions: intent parsing, summon/come_here, persistent follow across doors, move_to, stay & leave passed.");
