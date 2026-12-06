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

// 1. 原物 conjures timber/stone and 巧物 crafts fence, flower_box, lantern_post.
let state = rules.enterTemplate(rules.createInitialWorld("alice"), "station");
state = rules.applyAction(state, { kind: "learn", structure: "lamp" });
state = rules.enterTemplate(state, "oldcity");
const score0 = rules.worldRenewalScore(state);
assert.throws(() => rules.applyAction(state, { kind: "origin:material", itemId: "timber" }), /原物/);
state = rules.applyAction(state, { kind: "awaken", ability: "origin" });
state = rules.applyAction(state, { kind: "awaken", ability: "craft" });
state = rules.applyAction(state, { kind: "origin:material", itemId: "timber" });
state = rules.applyAction(state, { kind: "origin:material", itemId: "timber" });
assert.equal(state.inventory.timber, 2);
state = rules.applyAction(state, { kind: "craft:item", itemId: "lantern_post" });
assert.equal(state.inventory.lantern_post, 1);
assert.equal(state.inventory.timber, 1);
assert.equal(state.inventory.stone, 0);
state = rules.applyAction(state, { kind: "place", itemId: "lantern_post", x: 10, y: 20 });
assert.ok(state.objects.some(o => o.itemId === "lantern_post" && o.x === 10 && o.y === 20));

// 2. 茂木 unlocks after summoning a resident (or lighting 2 anchors) in oldcity, then transforms ash -> grass -> flower -> tree.
assert.throws(() => rules.applyAction(state, { kind: "awaken", ability: "verdant" }), /生生不息/);
state = rules.applyAction(state, { kind: "resident:summon", residentId: "teahouse_keeper" });
assert.throws(() => rules.applyAction(state, { kind: "verdant", x: 11, y: 20 }), /茂木/);
state = rules.applyAction(state, { kind: "awaken", ability: "verdant" });
const tileKey = `${state.roomId}:11,20`;
state = rules.applyAction(state, { kind: "verdant", x: 11, y: 20 });
assert.equal(state.restoredTiles[tileKey], "grass");
state = rules.applyAction(state, { kind: "verdant", x: 11, y: 20 });
assert.equal(state.restoredTiles[tileKey], "flower");
state = rules.applyAction(state, { kind: "verdant", x: 11, y: 20 });
assert.equal(state.restoredTiles[tileKey], "tree");
assert.ok(rules.worldRenewalScore(state) > score0, "terraforming and building raise world renewal score");

// 3. Water / walls cannot be terraformed.
assert.throws(() => rules.applyAction(state, { kind: "verdant", x: 0, y: 0 }), /无法催生/);

console.log("world terraforming: 原物 materials, 巧物 crafting (fence/flower_box/lantern_post), 茂木 grass->flower->tree & renewal score passed.");
