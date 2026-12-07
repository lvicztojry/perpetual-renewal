import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

// Pure rules only: no DOM, no React, no network, no database in this VM.
const root = fileURLToPath(new URL("../", import.meta.url));
const ctx = vm.createContext({ structuredClone, JSON, Object, Array, Math, Date, Set, Map, Error, String, Number });
const forbidden = () => { throw new Error("Unexpected external operation"); };
const cache = new Map();
const stubs = { "node:crypto": { randomUUID: () => `id-${Math.random().toString(36).slice(2)}` } };
function load(id, parent = path.join(root, "entry.ts")) {
  if (Object.hasOwn(stubs, id)) return stubs[id];
  const base = id.startsWith("@/") ? path.join(root, "src", id.slice(2)) : id.startsWith(".") ? path.resolve(path.dirname(parent), id) : null;
  if (!base || !base.startsWith(root)) return forbidden();
  const filename = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  if (!filename) throw new Error(`Missing import ${id}`);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = { exports: {} }; cache.set(filename, mod);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename }).outputText;
  new vm.Script(`(function(exports,require,module){${compiled}\n})`, { filename }).runInContext(ctx)(mod.exports, child => load(child, filename), mod);
  return mod.exports;
}

const rules = load("@/lib/world/rules");
const maps = load("@/lib/world/maps");
const types = load("@/lib/world/types");
const atlas = load("@/lib/world/atlas");

function world() { return rules.createInitialWorld("alice"); }
const at = (state, x, y) => ({ ...state, x, y });
const expectError = (fn, code) => assert.throws(fn, error => error.code === code, code);
const clone = value => JSON.parse(JSON.stringify(value));

// 1. Initial world is deterministic and starts at the cabin door.
const start = world();
assert.equal(start.roomId, "room-cabin");
assert.equal(start.abilities.length, 0);
assert.deepEqual([start.x, start.y], [6, 7]);
assert.ok(start.objects.some(o => o.itemId === "table"));

// 2. Movement respects walls and the south door leads to the station.
const blocked = rules.move(at(start, 0, 0), "left");
assert.equal(blocked.moved, false);
assert.equal(blocked.state.x, 0);
const door = rules.move(start, "down");
assert.equal(door.moved, true);
assert.equal(door.state.roomId, "room-station");
assert.deepEqual([door.state.x, door.state.y], [6, 8], "arrives just inside the door you came through");
assert.equal(door.state.rooms.some(r => r.templateId === "station"), true);

// 2b. Every journey door is a real hole in a wall and its entry is walkable.
// Destinations are looked up in the whole area registry, because a room door may
// now lead out into a region.
for (const template of Object.values(maps.ROOM_TEMPLATES).filter(t => t.id !== "room")) {
  for (const door of template.doors) {
    assert.equal(template.grid[door.y][door.x], "D", `${template.id} door ${door.x},${door.y} sits in a wall`);
    const target = atlas.areaOf(door.to);
    assert.ok(target, `${template.id} -> ${door.to} exists`);
    assert.ok(maps.isWalkable(maps.tileAt(target, door.entry.x, door.entry.y)), `${template.id} -> ${door.to} entry is walkable`);
    assert.ok(maps.backDoor(target, template.id), `${door.to} has a door back to ${template.id}`);
  }
}

// 3. Abilities must be awakened before their actions are allowed.
expectError(() => rules.applyAction(start, { kind: "origin", itemId: "stone", x: 2, y: 2 }), "world_not_awake");
expectError(() => rules.applyAction(start, { kind: "shift", objectId: "cabin-1", x: 1, y: 1 }), "world_not_awake");

// 4. 原物 requires reaching the station first; once awakened it keeps making stones and refuses occupied tiles.
expectError(() => rules.applyAction(start, { kind: "awaken", ability: "origin" }), "world_awaken_locked");
const inStationOnce = rules.enterTemplate(rules.enterTemplate(start, "station"), "cabin");
const awoken = rules.applyAction(inStationOnce, { kind: "awaken", ability: "origin" });
assert.equal(awoken.inventory.stone, 1, "awakening leaves one sample stone in hand");
const built = rules.applyAction(awoken, { kind: "origin", itemId: "stone", x: 2, y: 2 });
assert.equal(built.inventory.stone, 1, "原物 does not spend the held stone");
assert.ok(built.objects.some(o => o.x === 2 && o.y === 2 && o.itemId === "stone"));
const builtAgain = rules.applyAction(built, { kind: "origin", itemId: "stone", x: 2, y: 3 });
assert.ok(builtAgain.objects.some(o => o.x === 2 && o.y === 3 && o.itemId === "stone"), "原物 can be used again");
expectError(() => rules.applyAction(built, { kind: "origin", itemId: "stone", x: 2, y: 2 }), "world_occupied");

// 4a. A held item can be set down: the sample stone leaves the hand onto free ground.
const laidStone = rules.applyAction(awoken, { kind: "place", itemId: "stone", x: 2, y: 3 });
assert.equal(laidStone.inventory.stone, 0, "放下 empties one held stone");
assert.ok(laidStone.objects.some(o => o.itemId === "stone" && o.x === 2 && o.y === 3));

// 4b. A click path is checked step by step and cannot jump a wall.
const pathOpen = rules.applyAction(start, { kind: "path", steps: [
  { x: 5, y: 7, facing: "left" }, { x: 5, y: 6, facing: "up" }, { x: 5, y: 5, facing: "up" }
] });
assert.deepEqual([pathOpen.x, pathOpen.y], [5, 5], "path walks tile by tile");
expectError(() => rules.applyAction(start, { kind: "path", steps: [{ x: 0, y: 7, facing: "left" }] }), "world_invalid");
const crossed = rules.applyAction(pathOpen, { kind: "move", dir: "down" });
assert.equal(crossed.y, 6, "a walked-to position keeps normal movement");

// 4c. A path into a door travels there and stops; it never replays the old map's steps.
const doorPath = rules.applyAction(start, { kind: "path", steps: [{ x: 6, y: 8, facing: "down" }] });
assert.equal(doorPath.roomId, "room-station");

// 4d. 原物 can drop a stone straight into the water, the second way across.
const originBridge = rules.applyAction(
  rules.applyAction(rules.enterTemplate(start, "station"), { kind: "awaken", ability: "origin" }),
  { kind: "origin", itemId: "stone", x: 4, y: 5 }
);
assert.equal(originBridge.inventory.stone, 1, "a stone raised into the water does not touch the hand");
assert.equal(rules.move(at(originBridge, 4, 6), "up").moved, true, "a stone dropped into the water is a crossing");
assert.equal(originBridge.objects.find(o => o.x === 4 && o.y === 5).state, "bridge");
expectError(() => rules.applyAction(rules.applyAction(inStationOnce, { kind: "awaken", ability: "origin" }), { kind: "awaken", ability: "origin" }), "world_conflict");

// 5. A reported step also walks over a bridge, not into the water.
const stationStart = rules.enterTemplate(start, "station");
const stationPlank = stationStart.objects.find(o => o.itemId === "plank").id;
const bridged = rules.applyAction(rules.applyAction(stationStart, { kind: "awaken", ability: "shift" }), { kind: "shift", objectId: stationPlank, x: 4, y: 5 });
assert.equal(rules.move(at(bridged, 5, 6), "up").moved, false, "open water still blocks walking");
const atBank = rules.applyAction(at(bridged, 4, 7), { kind: "path", steps: [
  { x: 4, y: 6, facing: "up" }
] });
assert.equal(atBank.y, 6, "the path stops at the water's edge");
const overBridge = rules.applyAction(atBank, { kind: "path", steps: [{ x: 4, y: 5, facing: "up" }] });
assert.equal(overBridge.y, 5, "a plank laid across the water can be stepped on");
const intoWater = rules.applyAction(at(bridged, 4, 7), { kind: "path", steps: [
  { x: 4, y: 6, facing: "up" }, { x: 4, y: 5, facing: "up" }, { x: 4, y: 4, facing: "up" }
] });
assert.equal(intoWater.y, 4, "the bridge carries the path across the water");

// 6. 挪移 keeps the object id, and a bridge opens the station water crossing.
let shifted = rules.applyAction(rules.applyAction(inStationOnce, { kind: "awaken", ability: "shift" }), { kind: "shift", objectId: "cabin-1", x: 2, y: 3 });
assert.equal(shifted.objects.find(o => o.id === "cabin-1").x, 2);
assert.equal(shifted.objects.find(o => o.id === "cabin-1").y, 3);

// 7. 巧物: learn a structure, take parts, repair exactly once.
let craft = rules.enterTemplate(start, "station");
const lamp = craft.objects.find(o => o.itemId === "broken_lamp");
craft = rules.applyAction(craft, { kind: "learn", structure: "lamp" });
assert.equal(craft.recipes.includes("lamp"), true);
assert.equal(craft.inventory.parts, 1);
const learnedAgain = rules.applyAction(craft, { kind: "learn", structure: "lamp" });
assert.equal(learnedAgain.inventory.parts, 1, "learning twice never farms parts");
expectError(() => rules.applyAction(craft, { kind: "repair", objectId: lamp.id }), "world_not_awake");
craft = rules.applyAction(craft, { kind: "awaken", ability: "craft" });
const repaired = rules.applyAction(craft, { kind: "repair", objectId: lamp.id });
assert.equal(repaired.objects.find(o => o.id === lamp.id).itemId, "fixed_lamp");
assert.equal(repaired.inventory.parts, 0);
expectError(() => rules.applyAction(repaired, { kind: "repair", objectId: lamp.id }), "world_missing");

// 8. Talking events only produce memory when a real companion participated.
let talk = rules.applyAction(rules.applyAction(start, { kind: "invite", companionId: "c1" }), { kind: "event", text: "你：一起坐会儿" });
const talked = talk.events.at(-1);
assert.deepEqual(clone(talked.companionIds), ["c1"]);
const remembered = rules.applyAction(talk, { kind: "remember", eventId: talked.id });
assert.deepEqual(clone(remembered.rememberedEventIds), [talked.id]);
assert.equal(rules.applyAction(start, { kind: "event", text: "你：安静待着" }).events.at(-1).companionIds, undefined);

// 9. The north door opens a bigger world; the hill gate needs the repaired lamp.
const toStreet = rules.move(at(stationStart, 7, 1), "up");
assert.equal(toStreet.state.roomId, "room-street", "the station's north door reaches the old street");
const street = toStreet.state;
const toPlaza = rules.move(at(street, 7, 1), "up");
assert.equal(toPlaza.state.roomId, "room-plaza", "the street leads to the plaza");
const plaza = toPlaza.state;
assert.equal(rules.move(at(plaza, 7, 1), "up").moved, false, "a gated door does not move you");
assert.match(rules.doorHint(at(plaza, 7, 1), "up") ?? "", /灯座/);
// Carry the repaired lamp to the plaza; carrying it is not enough, it has to stand on the stand.
const carriedLamp = rules.applyAction(repaired, { kind: "pick", objectId: lamp.id });
assert.equal(carriedLamp.inventory.fixed_lamp, 1);
const plazaWithLamp = rules.enterTemplate(carriedLamp, "plaza");
assert.equal(rules.move(at(plazaWithLamp, 7, 1), "up").moved, false, "a carried lamp alone does not open the gate");
const stand = maps.PLAZA_LAMP_STAND;
const lampInPlaza = rules.applyAction(plazaWithLamp, { kind: "place", itemId: "fixed_lamp", x: stand.x, y: stand.y });
assert.equal(lampInPlaza.inventory.fixed_lamp ?? 0, 0, "the lamp leaves the hand when it is set down");
assert.ok(lampInPlaza.objects.some(o => o.itemId === "fixed_lamp" && o.roomId === "room-plaza" && o.x === stand.x && o.y === stand.y));
const toHill = rules.move(at(lampInPlaza, 7, 1), "up");
assert.equal(toHill.state.roomId, "room-hill", "a lamp standing on the plaza opens the hill gate");
assert.deepEqual([toHill.state.x, toHill.state.y], [6, 8], "entering the hill from the north gate lands at its south entrance");
assert.equal(toHill.state.facing, "up", "entering from the south faces north into the hill");
// The hill's south gate returns to the plaza's north edge (facing south/down into the plaza),
// and the hill's east arch on the outer wall opens onto the free-exploration region.
const backToPlaza = rules.move(at(toHill.state, 6, 8), "down");
assert.equal(backToPlaza.state.roomId, "room-plaza", "the hill's south door leads back to the plaza");
assert.equal(backToPlaza.state.facing, "down", "returning from the north faces south into the plaza");
assert.equal(rules.move(at(toHill.state, 10, 4), "right").state.roomId, "room-oldcity", "the hill's east arch opens the region");

// 10. The old street's gap can be bridged with a stone, keeping its id.
const gap = maps.STREET_GAP_TILE;
const streetGap = rules.applyAction(rules.applyAction(street, { kind: "awaken", ability: "shift" }), {
  kind: "shift", objectId: street.objects.find(o => o.itemId === "stone").id, x: gap.x, y: gap.y
});
const stone = streetGap.objects.find(o => o.itemId === "stone" && o.x === gap.x && o.y === gap.y);
assert.equal(stone.state, "bridge");
assert.equal(rules.move(at(streetGap, gap.x, gap.y + 1), "up").moved, true, "a stone on the broken road can be walked over");
assert.equal(rules.move(at(streetGap, gap.x, gap.y + 1), "up").state.y, gap.y);

// 11. Guide steps read from state and pick the current place.
const guideAtStart = rules.currentGuideStep(start);
assert.equal(guideAtStart.id, "wake");
assert.equal(rules.guideSteps(lampInPlaza).find(step => step.id === "plaza").done, true);
const guideAtPlaza = rules.currentGuideStep(lampInPlaza);
assert.equal(guideAtPlaza.id, "hill", "standing on the plaza, the next step is the hill");
const visited = clone(rules.visitedRooms(toHill.state));
assert.deepEqual(visited.map(r => r.id), ["cabin", "station", "plaza", "hill"], "the directory lists visited places in walking order");
assert.deepEqual(visited.map(r => r.name), ["起始小屋", "旧车站", "旧城广场", "后山草坡"]);

// 12. Older saves are lifted onto the new maps without changing a revision.
const legacy = { ...world(), version: 1, rooms: [{ id: "room-cabin", name: "起始小屋", templateId: "cabin", createdAt: new Date().toISOString() }], roomId: "room-cabin", x: 4, y: 8, objects: [{ id: "cabin-1", roomId: "room-cabin", itemId: "table", x: 4, y: 2, state: "on-floor" }] };
const lifted = rules.normalizeWorld(legacy);
assert.equal(lifted.version, 2);
assert.deepEqual([lifted.x, lifted.y], [6, 7], "an out-of-date position moves to the room entry");
assert.equal(rules.tileOpen(lifted, lifted.roomId, lifted.x, lifted.y), true);

// 13. Encounters need the water bridged (a 挪移 result) and are deterministic.
const encounterReady = rules.applyAction(
  rules.applyAction(rules.enterTemplate(start, "station"), { kind: "awaken", ability: "shift" }),
  { kind: "shift", objectId: "station-plank-3-8", x: 4, y: 5 }
);
const ENCOUNTER_DIRS = [["up", 0, -1], ["down", 0, 1], ["left", -1, 0], ["right", 1, 0]];
/** First direction of a shortest encounter route, using the same passability rules. */
function stepToward(worldState, target) {
  const template = maps.ROOM_TEMPLATES.station;
  const passable = (x, y) => {
    const kind = maps.tileAt(template, x, y);
    const bridge = worldState.objects.some(o => o.roomId === "room-station" && o.x === x && o.y === y && o.state === "bridge");
    if (maps.isBlocked(kind) && !bridge) return false;
    return !(worldState.encounter.blocked.some(b => b.x === x && b.y === y) &&
      !worldState.objects.some(o => o.roomId === "room-station" && o.x === x && o.y === y));
  };
  const from = { x: worldState.encounter.x, y: worldState.encounter.y };
  const first = new Map([[`${from.x},${from.y}`, null]]);
  const queue = [from];
  while (queue.length) {
    const node = queue.shift();
    if (node.x === target.x && node.y === target.y) {
      let step = first.get(`${node.x},${node.y}`);
      if (!step) return null;
      while (first.get(`${step.from.x},${step.from.y}`)) step = first.get(`${step.from.x},${step.from.y}`);
      return step.dir;
    }
    for (const [dir, dx, dy] of ENCOUNTER_DIRS) {
      const next = { x: node.x + dx, y: node.y + dy };
      if (first.has(`${next.x},${next.y}`) || !passable(next.x, next.y)) continue;
      first.set(`${next.x},${next.y}`, { dir, from: node });
      queue.push(next);
    }
  }
  return null;
}
let fight = rules.applyAction(encounterReady, { kind: "encounter:start" });
for (let index = 0; index < 60 && !fight.encounter.carrying; index += 1) {
  const dir = stepToward(fight, { x: 9, y: 2 });
  assert.ok(dir, "a route to the lamp exists once the water is bridged");
  fight = rules.applyAction(fight, { kind: "encounter:move", dir });
}
assert.equal(fight.encounter.carrying, true, "the route reaches the lamp once the water is bridged");
for (let index = 0; index < 60 && fight.encounter.status === "active"; index += 1) {
  const dir = stepToward(fight, { x: 1, y: 8 });
  assert.ok(dir, "a route back to the entrance exists");
  fight = rules.applyAction(fight, { kind: "encounter:move", dir });
}
assert.equal(fight.encounter.status, "won");
assert.equal(fight.inventory.fixed_lamp, 1);
// Without a bridge the water stops the encounter, so 挪移 really changes the route.
let dry = rules.applyAction(rules.enterTemplate(start, "station"), { kind: "encounter:start" });
for (let index = 0; index < 40; index += 1) dry = rules.applyAction(dry, { kind: "encounter:move", dir: index % 2 ? "left" : "up" });
assert.equal(dry.encounter.status, "active", "no bridge means no way across the water");
assert.equal(dry.encounter.carrying, false);
const replay = rules.applyAction(rules.enterTemplate(start, "station"), { kind: "encounter:start" });
assert.equal(replay.encounter.status, "active");
assert.equal(replay.encounter.turn, 0);

// A second route uses an 原物 stepping stone. The patrol preview predicts its next tile.
let stoneRoute = rules.applyAction(rules.awaken(rules.enterTemplate(start, "station"), "origin"), { kind: "origin", itemId: "stone", x: 2, y: 5 });
stoneRoute = rules.startEncounter(stoneRoute);
const forecast = rules.encounterGuide(stoneRoute.encounter);
stoneRoute = rules.moveEncounter(stoneRoute, "right");
assert.deepEqual(clone(rules.encounterGuide(stoneRoute.encounter).at), clone(forecast.next));
for (let index = 0; index < 40 && stoneRoute.encounter.status === "active"; index++) {
  const target = stoneRoute.encounter.carrying ? forecast.exit : forecast.goal;
  const dir = stepToward(stoneRoute, target);
  assert.ok(dir, "a route exists with an 原物 stone");
  stoneRoute = rules.moveEncounter(stoneRoute, dir);
}
assert.equal(stoneRoute.encounter.status, "won");
assert.throws(() => rules.startEncounter(stoneRoute));
const caught = rules.moveEncounter({ ...replay, encounter: { ...replay.encounter, x: 9, y: 2 } }, "right");
assert.equal(caught.encounter.status, "lost");
assert.equal(caught.roomId, "room-cabin");
assert.match(caught.encounter.log.at(-1), /巡逻机关/);
const outOfTurns = rules.moveEncounter({ ...replay, encounter: { ...replay.encounter, turn: 39 } }, "right");
assert.equal(outOfTurns.roomId, "room-cabin");
assert.match(outOfTurns.encounter.log.at(-1), /步数用完/);

// A crafted table unlocks a meal only after placement and only for a present person.
let home = rules.applyAction(rules.enterTemplate(start, "station"), { kind: "salvage", objectId: "station-crate-10-3" });
home = rules.awaken(home, "craft");
assert.throws(() => rules.applyAction(home, { kind: "salvage", objectId: "station-crate-10-3" }));
home = rules.enterTemplate(home, "cabin");
home = rules.applyAction(home, { kind: "room:create", name: "听雨间" });
const roomId = home.roomId;
home = rules.applyAction(home, { kind: "craft:table" });
assert.equal(home.inventory.timber, 0);
assert.equal(rules.hasMealTable(home), false);
home = rules.applyAction(home, { kind: "place", itemId: "crafted_table", x: 2, y: 2 });
assert.throws(() => rules.applyAction(home, { kind: "meal", companionId: "fixture" }));
home = rules.applyAction(home, { kind: "invite", companionId: "fixture" });
home = rules.applyAction(home, { kind: "meal", companionId: "fixture" });
assert.deepEqual(clone(home.events.at(-1).companionIds), ["fixture"]);
home = rules.applyAction(rules.enterTemplate(home, "cabin"), { kind: "room:visit", roomId });
assert.equal(rules.hasMealTable(home), true);

// 14. Maps stay rectangular, so the renderer never reads a short row. Regions are
// held to the same rule, so a 72-column row cannot hide a typo.
for (const template of Object.values(atlas.AREAS)) {
  const width = template.grid[0].length;
  assert.ok(template.grid.every(row => row.length === width), template.id);
}

// 15. Catalogue exposes the five world abilities alongside the original two.
assert.deepEqual(Object.keys(types.WORLD_ABILITIES), ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch", "blaze", "gale"]);
assert.equal(types.isWorldAbility("craft"), true);
assert.equal(types.isWorldAbility("leap"), true);
assert.equal(types.isWorldAbility("toString"), false);

// 16. 跃迁 needs the ability and a lit anchor; the jump lands beside the anchor,
// never in a wall, and is refused mid-encounter like any other move.
{
  const region = rules.enterTemplate(rules.createInitialWorld("alice"), "oldcity");
  const west = { ...region, x: 6, y: 23 };
  // Too far to light: the anchor at the clock tower is 29 tiles away.
  assert.throws(() => rules.applyAction(region, { kind: "anchor:light", anchorId: "oldcity:ring" }), /走近一点/);
  const lit = rules.applyAction(west, { kind: "anchor:light", anchorId: "oldcity:west" });
  assert.equal(lit.anchors.includes("oldcity:west"), true, "lighting near the anchor records it");
  assert.equal(rules.applyAction(lit, { kind: "anchor:light", anchorId: "oldcity:west" }), lit, "lighting twice is a no-op");
  // Not awakened yet: the leap is refused with the ability's own name.
  expectError(() => rules.applyAction(lit, { kind: "leap", anchorId: "oldcity:west" }), "world_not_awake");
  const awake = rules.applyAction(lit, { kind: "awaken", ability: "leap" });
  // A dark anchor cannot be a destination.
  assert.throws(() => rules.applyAction(awake, { kind: "leap", anchorId: "oldcity:east" }), /还没点亮/);
  // Standing beside it: nothing to do, and no revision spent.
  assert.equal(rules.applyAction(awake, { kind: "leap", anchorId: "oldcity:west" }), awake, "a leap to where you stand is a no-op");
  // From another map the leap re-enters the region and lands on a free neighbour.
  const elsewhere = rules.enterTemplate(awake, "cabin");
  const jumped = rules.applyAction(elsewhere, { kind: "leap", anchorId: "oldcity:west" });
  assert.equal(jumped.rooms.find(room => room.id === jumped.roomId).templateId, "oldcity", "the leap switches maps");
  assert.equal(Math.abs(jumped.x - 6) + Math.abs(jumped.y - 24) <= 2, true, "it lands beside the anchor");
  assert.equal(rules.canStand(jumped, jumped.roomId, jumped.x, jumped.y), true, "it never lands inside a wall");
  assert.equal(jumped.events.at(-1).kind, "leapt", "the jump is one event");
  // Mid-encounter the leap would be an escape hatch, so it is refused.
  const station = rules.enterTemplate(awake, "station");
  const fighting = { ...station, encounter: { status: "active", turn: 1, x: 1, y: 8, carrying: false, blocked: [], log: [] } };
  expectError(() => rules.applyAction(fighting, { kind: "leap", anchorId: "oldcity:west" }), "world_encounter_active");
}

// 17. The two facade doors lead into the interiors, landing beside the side door
// that leads back out of the building.
{
  let state = rules.enterTemplate(rules.createInitialWorld("alice"), "oldcity");
  const cabinDoor = { ...state, x: 14, y: 16 };
  const inside = rules.applyAction(cabinDoor, { kind: "sync", x: 14, y: 15, facing: "up" });
  assert.equal(inside.rooms.find(room => room.id === inside.roomId).templateId, "cabin", "the cabin facade opens the cabin");
  assert.deepEqual([inside.x, inside.y], [1, 4], "the facade lands beside the cabin's west door");
  const back = rules.applyAction(inside, { kind: "sync", x: 0, y: 4, facing: "left" });
  assert.equal(back.rooms.find(room => room.id === back.roomId).templateId, "oldcity", "the cabin's west door leads back out");
  state = rules.enterTemplate(state, "oldcity");
  const stationDoor = { ...state, x: 47, y: 12 };
  const station = rules.applyAction(stationDoor, { kind: "sync", x: 47, y: 11, facing: "up" });
  assert.equal(station.rooms.find(room => room.id === station.roomId).templateId, "station", "the station facade opens the station");
  assert.deepEqual([station.x, station.y], [12, 4], "the facade lands beside the station's east door");
}

console.log("world rules: doors across five places, pathing, bridging, abilities, guides, anchors, legacy saves, memory gate and encounter passed.");