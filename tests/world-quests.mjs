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
const types = load("@/lib/world/types");
const items = load("@/lib/world/items");
const quests = load("@/lib/world/quests");
const sprites = load("@/components/world/sprites");

// 1. Every item in ITEM_LABELS has rich metadata in ITEM_CATALOG, and every placeable item has a sprite.
for (const id of Object.keys(types.ITEM_LABELS)) {
  const meta = items.itemMeta(id);
  assert.equal(meta.id, id, `catalog entry for ${id}`);
  assert.ok(meta.description.length >= 6, `${id} has description`);
  assert.ok(meta.source.length >= 3, `${id} has source`);
  if (meta.placeable && id !== "parts" && id !== "timber") {
    assert.ok(sprites.ITEM_SPRITES[id] || sprites.DECOR_SPRITES[id], `placeable item ${id} has a pixel sprite`);
  }
}

// 2. Fresh world starts with main quest active and tracked.
const start = rules.createInitialWorld("alice");
const q0 = quests.deriveQuests(start);
assert.equal(q0.length, 1, "only main story quest is shown before leaving cabin");
assert.equal(q0[0].category, "main");
assert.equal(q0[0].status, "active");
assert.equal(quests.selectTrackedQuest(q0, null)?.id, "main:oldcity-journey");

// 3. Visiting station unlocks the warm-meal side quest (and no longer shows redundant station encounter quest).
const inStation = rules.enterTemplate(start, "station");
const qStation = quests.deriveQuests(inStation);
assert.ok(qStation.some(q => q.id === "side:warm-meal" && q.category === "side"));
assert.equal(qStation.some(q => q.id === "side:station-night"), false);

// 4. Visiting oldcity unlocks canal side quest + anchor network & relics exploration quests.
const inCity = rules.enterTemplate(inStation, "oldcity");
const qCity = quests.deriveQuests(inCity, ["clockTower", "yellowDoor"]);
const relics = qCity.find(q => q.id === "explore:oldcity-relics");
assert.ok(relics, "relics exploration quest exists");
assert.equal(relics.progress, 2);
assert.equal(relics.total, 4);
const anchorsQ = qCity.find(q => q.id === "explore:anchor-network");
assert.ok(anchorsQ && anchorsQ.total >= 11 && anchorsQ.progress === 0);

// 5. Tracking a specific side quest works and falls back cleanly when completed.
assert.equal(quests.selectTrackedQuest(qCity, "side:south-canal")?.id, "side:south-canal");
const allRelics = quests.deriveQuests(inCity, quests.RELIC_LANDMARKS.map(r => r.key));
assert.equal(allRelics.find(q => q.id === "explore:oldcity-relics")?.status, "completed");

console.log(`world quests & items: ${Object.keys(items.ITEM_CATALOG).length} items, ${qCity.length} quests (main/side/explore) passed.`);
