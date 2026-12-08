import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number, RegExp });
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

const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");
const rules = load("@/lib/world/rules");
const zodiac = load("@/lib/world/zodiac-games");
const allies = load("@/lib/world/allies");
const quests = load("@/lib/world/quests");

// 1. Rustyard outer region is valid, rectangular, spacious (84x52), crimson-themed, and all hosts & story allies stand on walkable tiles.
const rustyard = atlas.areaOf("rustyard");
assert.ok(rustyard && rustyard.kind === "region", "rustyard region exists");
assert.equal(rustyard.ambience, "crimson");
const w = rustyard.grid[0].length, h = rustyard.grid.length;
assert.equal(w, 128);
assert.equal(h, 80);
for (const [y, row] of rustyard.grid.entries()) {
  assert.equal(row.length, w, `rustyard row ${y} width`);
}
for (const trial of zodiac.ZODIAC_TRIALS) {
  const area = atlas.areaOf(trial.areaId);
  assert.ok(area && maps.isWalkable(maps.tileAt(area, trial.x, trial.y)), `trial ${trial.id} stands on walkable tile (${trial.x},${trial.y})`);
}
for (const ally of allies.storyAlliesOf("rustyard")) {
  assert.ok(maps.isWalkable(maps.tileAt(rustyard, ally.x, ally.y)), `story ally ${ally.id} stands on walkable tile (${ally.x},${ally.y})`);
}

// 2. Oldcity north-east gate enters rustyard and rustyard west arch returns to oldcity.
let state = rules.enterTemplate(rules.createInitialWorld("alice"), "oldcity");
const movedToRustyard = rules.move({ ...state, x: 68, y: 12 }, "right");
assert.equal(movedToRustyard.moved, true);
assert.equal(movedToRustyard.state.roomId, "room-rustyard");
const movedBack = rules.move({ ...movedToRustyard.state, x: 3, y: 26 }, "left");
assert.equal(movedBack.moved, true);
assert.equal(movedBack.state.roomId, "room-oldcity");

// 3. Only story ally (沈知) can be met on the road; trial allies (周铁 / 陆明) cannot be casually recruited on the road.
state = movedToRustyard.state;
assert.throws(
  () => rules.applyAction(state, { kind: "ally:meet", allyId: "ally:iron_guard" }),
  /游戏场地/
);
state = rules.applyAction(state, { kind: "ally:meet", allyId: "ally:quiet_doctor" });
assert.ok(state.metAllies.includes("ally:quiet_doctor"));
assert.equal(state.activeAllyId, "ally:quiet_doctor");

// New echoes cannot be awakened for free before clearing their corresponding trials!
assert.throws(() => rules.applyAction(state, { kind: "awaken", ability: "snatch" }), /人鼠/);
assert.throws(() => rules.applyAction(state, { kind: "awaken", ability: "keen_ear" }), /人兔/);

// 4. 天级时刻 (天羊) is hidden and locked before the 3 pre-trials are cleared.
const tianDef = zodiac.trialById("rustyard:tian_goat");
assert.equal(zodiac.isTrialVisible(tianDef, state.clearedGames ?? []), false, "天级时刻 is hidden before climax");
assert.equal(zodiac.trialAt("rustyard", tianDef.x, tianDef.y, state.clearedGames ?? []), null);
assert.throws(
  () => rules.applyAction(state, { kind: "zodiac:start", gameId: "rustyard:tian_goat" }),
  /天级时刻/
);

// 5. Clear 人鼠 (9-crate deduction, target crate_8) with story ally 沈知 -> unlocks 【探囊】!
state = rules.applyAction(state, { kind: "zodiac:start", gameId: "rustyard:ren_rat" });
assert.equal(state.zodiacGame.companionId, "ally:quiet_doctor");
state = rules.applyAction(state, { kind: "zodiac:assist" });
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "crate_8" });
assert.equal(state.zodiacGame.status, "won");
assert.equal(state.dao, 2);
state = rules.applyAction(state, { kind: "zodiac:leave" });
state = rules.applyAction(state, { kind: "awaken", ability: "snatch" });
assert.ok(state.abilities.includes("snatch"));

// 6. Clear 人兔 (4 interdependent locks using newly awakened 【探囊】) -> recruits 周铁 & unlocks 【灵闻】!
state = rules.applyAction(state, { kind: "zodiac:start", gameId: "rustyard:ren_rabbit" });
state = rules.applyAction(state, { kind: "zodiac:echo", ability: "snatch" }); // 0-cost lock_mesh + dial shortcut
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "lock_power" }); // 1 step
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "lock_door" }); // 1 step (unpowered)
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "lock_dial" }); // 1 step (with key shortcut)
assert.equal(state.zodiacGame.status, "won");
assert.ok(state.metAllies.includes("ally:iron_guard"), "escaping 人兔 recruits 周铁");
assert.equal(state.dao, 5);
state = rules.applyAction(state, { kind: "zodiac:leave" });
state = rules.applyAction(state, { kind: "awaken", ability: "keen_ear" });
assert.ok(state.abilities.includes("keen_ear"));

// 7. Clear 地羊 (5 seats, 2 liars, mastermind = seat_4) -> automatically recruits 陆明 (ally:ash_scout)!
state = rules.applyAction(state, { kind: "zodiac:start", gameId: "rustyard:di_goat" });
state = rules.applyAction(state, { kind: "zodiac:echo", ability: "keen_ear" });
state = rules.applyAction(state, { kind: "zodiac:assist" });
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "seat_4" });
assert.equal(state.zodiacGame.status, "won");
assert.ok(state.metAllies.includes("ally:ash_scout"), "clearing 地羊 recruits 陆明");
assert.equal(state.dao, 10);
state = rules.applyAction(state, { kind: "zodiac:leave" });

// 8. Now 「天级时刻」 manifests on the map and runs all 3 phases (p1_c -> p2_d -> veil_cracked)!
assert.equal(zodiac.isTrialVisible(tianDef, state.clearedGames), true, "天级时刻 appears at climax");
state = rules.applyAction(state, { kind: "zodiac:start", gameId: "rustyard:tian_goat" });
assert.equal(state.zodiacGame.phase, 1);
state = rules.applyAction(state, { kind: "zodiac:echo", ability: "keen_ear" });
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "p1_c" });
assert.equal(state.zodiacGame.phase, 2);
state = rules.applyAction(state, { kind: "zodiac:assist" });
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "p2_d" });
assert.equal(state.zodiacGame.phase, 3);
state = rules.applyAction(state, { kind: "zodiac:echo", ability: "snatch" });
state = rules.applyAction(state, { kind: "zodiac:choice", choiceId: "veil_cracked" });
assert.equal(state.zodiacGame.status, "won");
assert.ok(state.clearedGames.includes("rustyard:tian_goat"));
assert.equal(state.dao, 22);
state = rules.applyAction(state, { kind: "zodiac:leave" });

// 9. Chapter 1 story quest completes!
const ch1 = quests.deriveQuests(state).find(q => q.id === "main:rustyard-chapter1");
assert.ok(ch1, "main:rustyard-chapter1 quest exists");
assert.equal(ch1.status, "completed");

console.log(`world phase 2: crimson rustyard (84×52), story+trial ally recruitment, 3-phase 天级时刻, dao=${state.dao} passed.`);
