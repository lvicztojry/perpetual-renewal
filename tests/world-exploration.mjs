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
  const mod = { exports: {} };
  cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename
  }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(
    mod.exports,
    child => load(child, filename),
    mod
  );
  return mod.exports;
}

const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");
const exp = load("@/lib/world/exploration");

const bad = [];
for (const poi of exp.EXPLORATION_POIS) {
  const area = atlas.areaOf(poi.areaId);
  assert.ok(area, `area ${poi.areaId} exists`);
  if (!maps.isWalkable(maps.tileAt(area, poi.x, poi.y))) {
    // Find nearest walkable tile within radius 8
    let fix = null;
    for (let r = 1; r <= 8 && !fix; r++) {
      for (let dy = -r; dy <= r && !fix; dy++) {
        for (let dx = -r; dx <= r && !fix; dx++) {
          const nx = poi.x + dx;
          const ny = poi.y + dy;
          if (maps.isWalkable(maps.tileAt(area, nx, ny))) fix = { x: nx, y: ny };
        }
      }
    }
    bad.push({ id: poi.id, areaId: poi.areaId, x: poi.x, y: poi.y, fix });
  }
}

if (bad.length > 0) {
  console.error("Non-walkable POIs found:", JSON.stringify(bad, null, 2));
  process.exit(1);
}

// Test Echo Puzzle gating + collection + region %
let st = exp.createInitialExploration();
const blazePuzzle = exp.EXPLORATION_POIS.find(p => p.id === "ry:puzzle_blaze");
const blocked = exp.tryInteractPoi(blazePuzzle, st, ["origin", "shift"]);
assert.equal(blocked.ok, false, "blaze puzzle requires blaze Echo");
assert.equal(blocked.missingEcho, "blaze");

const solved = exp.tryInteractPoi(blazePuzzle, st, ["origin", "blaze"]);
assert.equal(solved.ok, true, "blaze puzzle succeeds with blaze Echo");
st = solved.next;

const dup = exp.tryInteractPoi(blazePuzzle, st, ["origin", "blaze"]);
assert.equal(dup.ok, false, "already collected puzzle cannot be claimed twice");
assert.equal(dup.alreadyCollected, true);

const prog = exp.regionExplorationProgress("rustyard", st);
assert.equal(prog.found, 1);
assert.equal(prog.total, 20);
assert.equal(prog.pct, 5);

console.log(`world-exploration.mjs: ALL ${exp.EXPLORATION_POIS.length} POIs WALKABLE & TESTS PASSED`);
