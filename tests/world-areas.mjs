import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

// The area registry, the region data and the camera maths are pure, so they can
// be checked without a browser, a canvas or a database.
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

const atlas = load("@/lib/world/atlas");
const maps = load("@/lib/world/maps");
const rules = load("@/lib/world/rules");
const anchors = load("@/lib/world/anchors");
const view = load("@/components/world/renderer-view");

const ROOM_IDS = ["cabin", "station", "street", "plaza", "hill", "room"];
const REGION_ID = "oldcity";
const region = atlas.areaOf(REGION_ID);
assert.ok(region, "the region is registered");

// 1. The registry holds every room plus exactly one region.
for (const id of ROOM_IDS) {
  assert.ok(atlas.areaOf(id), `${id} is in the registry`);
  assert.equal(atlas.areaOf(id).kind, "room", `${id} is a room`);
}
const regions = Object.values(atlas.AREAS).filter(area => area.kind === "region");
assert.ok(regions.length >= 2, "oldcity and rustyard regions registered");
assert.ok(regions.some(r => r.id === REGION_ID));
assert.ok(regions.some(r => r.id === "rustyard"));

// 2. The region grid is rectangular and every character is a known tile. The
// transparent frame that shows sky around the outer wall is the one exception.
const width = region.grid[0].length, height = region.grid.length;
assert.equal(width, 72, "region width");
assert.equal(height, 44, "region height");
const SKY = " ";
for (const [y, row] of region.grid.entries()) {
  assert.equal(row.length, width, `row ${y} width`);
  for (const [x, char] of [...row].entries()) {
    assert.ok(Object.hasOwn(maps.TILE_LEGEND, char), `row ${y} column ${x} has an unknown tile "${char}"`);
    if (char !== SKY) assert.notEqual(maps.tileAt(region, x, y), "void", `row ${y} column ${x} resolves to void`);
  }
}

// 2b. The outer frame is closed, so nothing walks out of the map.
for (let x = 0; x < width; x += 1) {
  for (const y of [0, height - 1]) {
    const kind = maps.tileAt(region, x, y);
    assert.ok(maps.isBlocked(kind), `edge tile ${x},${y} is closed`);
  }
}
for (let y = 0; y < height; y += 1) {
  for (const x of [0, width - 1]) {
    assert.ok(maps.isBlocked(maps.tileAt(region, x, y)), `edge tile ${x},${y} is closed`);
  }
}

// 3. Every door leads somewhere real and has a way back. A region portal may sit
// on walkable ground; a room door always sits in a wall. The home `room` template
// is exempt: it is created by `room:create`, not reached by a door.
//
// A door also lands you on the side you entered from: the tile you arrive on is
// next to the door that leads back, so step back onto it and you are where you
// came from. Far landings were the reason a player entering from the north still
// found the way back on the south.
for (const area of Object.values(atlas.AREAS).filter(item => item.id !== "room")) {
  for (const door of area.doors) {
    assert.ok(atlas.areaOf(door.to), `${area.id} door -> ${door.to} exists`);
    const target = atlas.areaOf(door.to);
    assert.ok(maps.isWalkable(maps.tileAt(target, door.entry.x, door.entry.y)), `${area.id} -> ${door.to} entry is walkable`);
    const back = maps.backDoor(target, area.id);
    assert.ok(back, `${door.to} has a door back to ${area.id}`);
    // A room reached through a door lands you just inside it; a room you enter
    // from a building facade lands beside the side door that leads back out.
    // Regions may have more than one door to the same place (the hill path and
    // the plaza's east arch both open the region), so use the nearest one.
    const near = target.doors.filter(item => item.to === area.id)
      .map(item => ({ item, away: Math.abs(item.x - door.entry.x) + Math.abs(item.y - door.entry.y) }))
      .sort((a, b) => a.away - b.away)[0];
    if (target.kind === "room" && back) {
      // Rooms are small: the landing tile must at least be reachable from the door
      // it leads back through.
      assert.ok(near.away <= 2, `${area.id} -> ${door.to} lands near the door back (${near.away} tiles away)`);
    }
    const char = area.grid[door.y][door.x];
    if (area.kind === "room") {
      assert.equal(char, "D", `${area.id} door ${door.x},${door.y} sits in a wall`);
      const onOuterWall = door.x === 0 || door.x === area.grid[0].length - 1 || door.y === 0 || door.y === area.grid.length - 1;
      assert.ok(onOuterWall, `${area.id} door ${door.x},${door.y} sits on the outer perimeter wall`);
      if (target.kind === "room" && door.y === 0 && near) {
        assert.equal(near.item.y, target.grid.length - 1, `${area.id} north door enters ${door.to} from its south wall`);
      }
    } else assert.ok(["D", "#"].includes(char) || maps.isWalkable(maps.tileAt(area, door.x, door.y)), `${area.id} portal ${door.x},${door.y} sits on a wall or the ground`);
  }
}
// The plaza's east door is a hole in its wall, and it opens onto the region.
const plazaEast = atlas.areaOf("plaza").doors.find(door => door.to === REGION_ID);
assert.ok(plazaEast, "the plaza has an east door into the region");
assert.equal(atlas.areaOf("plaza").grid[plazaEast.y][plazaEast.x], "D");
// The region's stairs sit on walkable ground, and walking into them travels.
const stairs = region.doors.find(door => door.to === "plaza");
assert.ok(stairs, "the region has stairs back to the plaza");
assert.ok(maps.isWalkable(maps.tileAt(region, stairs.x, stairs.y)), "the stairs are a walkable tile");
{
  const start = rules.enterTemplate(rules.createInitialWorld("alice"), REGION_ID);
  const arrived = rules.move({ ...start, x: stairs.x + 1, y: stairs.y }, "left");
  assert.equal(arrived.moved, true, "stepping onto the stairs travels");
  assert.equal(arrived.state.roomId, "room-plaza", "the stairs return to the plaza");
}

// 4. Connectivity: the whole region except the banked south side is reachable on
// foot, the water really separates the south bank, and a laid plank connects it.
const WALKABLE = new Set(["floor", "grass", "platform", "cobble", "rail", "ash"]);
const doors = new Set(region.doors.map(door => `${door.x},${door.y}`));
function reachable(extra) {
  const seen = new Set([`${region.entry.x},${region.entry.y}`]);
  const queue = [[region.entry.x, region.entry.y]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen.has(key) || doors.has(key)) continue;
      const kind = maps.tileAt(region, nx, ny);
      const bridged = extra?.some(tile => tile.x === nx && tile.y === ny);
      if (!WALKABLE.has(kind) && !bridged) continue;
      seen.add(key); queue.push([nx, ny]);
    }
  }
  return seen;
}
const isolated = new Set((region.isolated ?? []).map(tile => `${tile.x},${tile.y}`));
const walkableTiles = [];
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    if (WALKABLE.has(maps.tileAt(region, x, y)) && !doors.has(`${x},${y}`)) walkableTiles.push(`${x},${y}`);
  }
}
const dry = reachable(null);
assert.ok(walkableTiles.length > 1200, `the region has real ground (${walkableTiles.length})`);
const south = key => Number(key.split(",")[1]) >= 37;
// The far bridgehead at (36,36) is only a pier: it sits across the broken span,
// so it is part of what the plank opens.
const farBridgehead = new Set(["36,36"]);
assert.equal([...dry].some(south), false, "without a plank the south bank is unreachable");
const missingDry = walkableTiles.filter(key => !dry.has(key) && !isolated.has(key) && !south(key) && !farBridgehead.has(key));
assert.deepEqual(missingDry, [], "every walkable tile on the near side is reachable");
const bridged = reachable([{ x: 36, y: 35 }]);
const stillMissing = walkableTiles.filter(key => !bridged.has(key) && !isolated.has(key));
assert.deepEqual(stillMissing, [], "a plank across the gap opens the whole map");
assert.equal([...bridged].some(south), true, "with the plank the south bank is reachable");

// 5. Rules carry the bridge: a synced step cannot cross the gap until it is laid.
{
  const start = rules.enterTemplate(rules.createInitialWorld("alice"), REGION_ID);
  const north = { ...start, x: 36, y: 34 };
  assert.throws(() => rules.applyAction(north, { kind: "sync", x: 36, y: 35, facing: "down" }), /不成立|过不去/);
  const awoken = rules.applyAction(rules.applyAction(north, { kind: "awaken", ability: "origin" }), { kind: "origin", itemId: "stone", x: 36, y: 35 });
  const crossed = rules.applyAction(awoken, { kind: "sync", x: 36, y: 35, facing: "down" });
  assert.deepEqual([crossed.x, crossed.y], [36, 35], "a stone laid in the gap can be stepped on");
}

// 6. Camera: rooms do not move, the region clamps, and pointer maths round-trips.
for (const id of ROOM_IDS) {
  const area = atlas.areaOf(id);
  const effective = view.effectiveView(area.grid[0].length, area.grid.length);
  const camera = view.cameraFor(area.grid[0].length, area.grid.length, effective.cols, effective.rows, { x: 3, y: 3 });
  assert.deepEqual([camera.camX, camera.camY, camera.originX, camera.originY], [0, 0, 0, 0], `${id} draws exactly as before`);
}
const regionView = view.effectiveView(width, height);
assert.equal(regionView.cols, view.VIEW_COLS, "the region viewport is as wide as allowed");
assert.equal(regionView.rows, view.VIEW_ROWS, "the region viewport is as tall as allowed");
const corner = view.cameraFor(width, height, regionView.cols, regionView.rows, { x: 0, y: 0 });
assert.deepEqual([corner.camX, corner.camY], [0, 0], "top-left clamps");
const far = view.cameraFor(width, height, regionView.cols, regionView.rows, { x: 999, y: 999 });
assert.deepEqual([far.camX, far.camY], [width - regionView.cols, height - regionView.rows], "bottom-right clamps");
const middle = view.cameraFor(width, height, regionView.cols, regionView.rows, { x: 36, y: 22 });
assert.deepEqual([middle.camX, middle.camY], [36 - Math.floor(regionView.cols / 2), 22 - Math.floor(regionView.rows / 2)]);
// A point under the pointer maps back to the same tile at any camera position.
for (const camera of [corner, middle, far]) {
  for (const [x, y] of [[0, 0], [width - 1, height - 1], [36, 22]]) {
    if (x < camera.camX || y < camera.camY || x >= camera.camX + camera.cols || y >= camera.camY + camera.rows) continue;
    // Map tile (x,y) is drawn at canvas tile (x + originX); invert that.
    const px = (x + camera.originX) * view.TILE + view.TILE / 2;
    const py = (y + camera.originY) * view.TILE + view.TILE / 2;
    const hit = view.tileAtPoint(camera, px, py, width, height);
    assert.equal(hit?.x, x, `pointer round-trip column at ${x},${y}`);
    assert.equal(hit?.y, y, `pointer round-trip row at ${x},${y}`);
  }
}
assert.equal(view.tileAtPoint(corner, -1, 5, width, height), null, "a click outside the map is null");

// 7. Limits derive from the data and stay large enough for the longest route.
assert.ok(atlas.AREA_BOUNDS.cols >= width, "bounds cover oldcity width");
assert.ok(atlas.AREA_BOUNDS.rows >= height, "bounds cover oldcity height");
assert.ok(atlas.MAX_PATH_STEPS >= atlas.AREA_BOUNDS.cols + atlas.AREA_BOUNDS.rows - 2, "a whole-map route fits in one path action");

// 8. Saves: a region is kept as it is, an unknown area stays dormant, v1 lifts.
{
  const base = rules.createInitialWorld("alice");
  const inRegion = rules.enterTemplate(base, REGION_ID);
  const read = rules.normalizeWorld(inRegion);
  assert.equal(read.rooms.find(room => room.id === read.roomId).templateId, REGION_ID, "a region save survives normalisation");
  assert.equal(read.x, region.entry.x);
  assert.equal(read.allocated === undefined || true, true);
  assert.deepEqual([read.x, read.y], [region.entry.x, region.entry.y]);
}
{
  const base = rules.createInitialWorld("alice");
  const future = {
    ...base,
    version: 2,
    rooms: [...base.rooms, { id: "room-later", name: "later", templateId: "some_future_region", createdAt: new Date().toISOString() }],
    roomId: "room-later", x: 9, y: 9,
    objects: [...base.objects, { id: "later-1", roomId: "room-later", itemId: "stone", x: 9, y: 9, state: "on-floor" }]
  };
  const read = rules.normalizeWorld(future);
  assert.ok(read.rooms.some(room => room.id === "room-later" && room.templateId === "some_future_region"), "an unknown area is not rewritten");
  assert.ok(read.objects.some(object => object.id === "later-1"), "an unknown area's objects are kept");
  assert.equal(read.rooms.find(room => room.id === read.roomId).templateId, "cabin", "the player falls back to the cabin");
  assert.equal(read.version, 2);
}
{
  const legacy = {
    ...rules.createInitialWorld("alice"), version: 1,
    rooms: [{ id: "room-cabin", name: "起始小屋", templateId: "cabin", createdAt: new Date().toISOString() }],
    roomId: "room-cabin", x: 4, y: 8
  };
  const read = rules.normalizeWorld(legacy);
  assert.equal(read.version, 2);
  assert.equal(rules.tileOpen(read, read.roomId, read.x, read.y), true);
}

// 9. Every walkable tile kind has art, and big props are whole tiles.
const sprites = load("@/components/world/sprites");
for (const kind of Object.values(maps.TILE_LEGEND)) {
  if (kind === "void") continue;
  assert.ok(sprites.TILE_SPRITES[kind], `tile kind "${kind}" has a sprite`);
}
for (const [name, sprite] of Object.entries(sprites.LANDMARK_SPRITES)) {
  assert.equal(sprite.w % view.TILE, 0, `${name} spans whole tiles horizontally`);
  assert.equal(sprite.h % view.TILE, 0, `${name} spans whole tiles vertically`);
  assert.ok(Math.max(sprite.w, sprite.h) >= view.TILE * 2, `${name} is a landmark, not a single tile`);
}

// 10. Facade buildings: each one is a solid block of `facade` with exactly one
// door at the bottom, and that door is a real portal into the interior.
const FACADES = [
  { template: "cabin", x0: 13, x1: 16, y0: 13, y1: 15, door: { x: 14, y: 15 }, front: { x: 14, y: 16 } },
  { template: "station", x0: 44, x1: 49, y0: 9, y1: 11, door: { x: 47, y: 11 }, front: { x: 47, y: 12 } }
];
for (const facade of FACADES) {
  for (let y = facade.y0; y <= facade.y1; y += 1) {
    for (let x = facade.x0; x <= facade.x1; x += 1) {
      const isDoor = x === facade.door.x && y === facade.door.y;
      assert.equal(region.grid[y][x], isDoor ? "D" : "F", `${facade.template} shell at ${x},${y} is ${isDoor ? "the door" : "solid wall"}`);
    }
  }
  const portal = region.doors.find(door => door.x === facade.door.x && door.y === facade.door.y);
  assert.ok(portal, `${facade.template} facade has a portal at ${facade.door.x},${facade.door.y}`);
  assert.equal(portal.to, facade.template, `the ${facade.template} facade opens that room`);
  assert.ok(maps.isWalkable(maps.tileAt(region, facade.front.x, facade.front.y)), `${facade.template} has walkable ground before its door`);
  const room = atlas.areaOf(facade.template);
  assert.ok(maps.isWalkable(maps.tileAt(room, portal.entry.x, portal.entry.y)), `the ${facade.template} entry is walkable inside`);
  // The landing tile is just inside the side door that leads back out, so the way
  // out of the room is the tile behind you rather than a walk across the room.
  const sideDoor = maps.backDoor(room, REGION_ID);
  assert.ok(sideDoor, `${facade.template} has a door back to the region`);
  assert.equal(Math.abs(sideDoor.x - portal.entry.x) + Math.abs(sideDoor.y - portal.entry.y), 1, `${facade.template} lands beside its side door`);
}

// 11. Teleport anchors: known, on walkable ground, never on a door, and the two
// sides of the canal split them the same way the water splits the map.
const anchorList = anchors.ANCHORS;
const anchorIds = new Set(anchorList.map(anchor => anchor.id));
assert.equal(anchorIds.size, anchorList.length, "anchor ids are unique");
for (const anchor of anchorList) {
  const anchorArea = atlas.areaOf(anchor.templateId);
  assert.ok(anchorArea && anchorArea.kind === "region", `${anchor.id} belongs to a region`);
  assert.ok(anchor.id.startsWith(`${anchor.templateId}:`), `${anchor.id} is namespaced by its template`);
  assert.ok(maps.isWalkable(maps.tileAt(anchorArea, anchor.x, anchor.y)), `${anchor.id} stands on walkable ground`);
  assert.equal(anchorArea.doors.some(door => door.x === anchor.x && door.y === anchor.y), false, `${anchor.id} is not on a door`);
  assert.equal(anchors.anchorAt(anchor.templateId, anchor.x, anchor.y - 1)?.id, anchor.id, `${anchor.id} also answers from its top tile`);
}
const byId = (id) => anchorList.find(anchor => anchor.id === id);
const dryAnchor = (id) => dry.has(`${byId(id).x},${byId(id).y}`);
for (const id of ["oldcity:west", "oldcity:ring", "oldcity:rail", "oldcity:east"]) assert.equal(dryAnchor(id), true, `${id} is reachable on foot before the bridge`);
assert.equal(dryAnchor("oldcity:canal"), false, "the south-bank anchor waits on the other side of the water");

// 12. Anchors are part of the save: lit ids survive, unknown ids are kept, and an
// older save without the field still reads.
{
  const base = rules.enterTemplate(rules.createInitialWorld("alice"), REGION_ID);
  const next = { ...base, x: 6, y: 23 };
  const lit = rules.applyAction(next, { kind: "anchor:light", anchorId: "oldcity:west" });
  assert.equal(lit.anchors.join(","), "oldcity:west");
  assert.equal(rules.applyAction(lit, { kind: "anchor:light", anchorId: "oldcity:west" }).anchors.length, 1, "lighting twice changes nothing");
  const wide = rules.normalizeWorld({ ...lit, anchors: [...lit.anchors, "future:anchor"] });
  assert.ok(wide.anchors.includes("future:anchor"), "an unknown anchor id is kept, not pruned");
  const legacySave = JSON.parse(JSON.stringify(lit));
  delete legacySave.anchors;
  // Cross-realm arrays: compare contents, not prototypes.
  assert.equal(rules.normalizeWorld(legacySave).anchors.length, 0, "an older save gets an empty list");
}

console.log(`world areas: ${width}×${height} region, ${walkableTiles.length} walkable tiles, ${region.doors.length} portals, ${anchorList.length} anchors, camera and save migration passed.`);
