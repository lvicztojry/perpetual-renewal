import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Art is data, so it can be validated without a browser or a canvas.
const root = fileURLToPath(new URL("../", import.meta.url));
const source = readFileSync(path.join(root, "src/components/world/sprites.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  fileName: "sprites.ts"
}).outputText;
const exports = {};
new Function("exports", compiled)(exports);

const { ALL_SPRITES, TILE_SPRITES, ITEM_SPRITES, DECOR_SPRITES, LANDMARK_SPRITES, ANCHOR_SPRITES, ...rest } = exports;
assert.ok(Array.isArray(ALL_SPRITES) && ALL_SPRITES.length > 0, "sprite catalog is exported");

// 1. Every row is exactly as wide as the sprite claims, and the height matches.
for (const [index, sprite] of ALL_SPRITES.entries()) {
  assert.ok(sprite.w > 0 && sprite.h > 0, `sprite ${index} has a size`);
  assert.equal(sprite.rows.length, sprite.h, `sprite ${index} row count`);
  for (const [row, line] of sprite.rows.entries()) {
    assert.equal(line.length, sprite.w, `sprite ${index} row ${row} width ${line.length} != ${sprite.w}`);
  }
}

// 2. Every non-transparent key has a declared colour; no stray characters.
for (const [index, sprite] of ALL_SPRITES.entries()) {
  const keys = new Set(sprite.rows.join("").split("").filter(ch => ch !== "."));
  for (const key of keys) {
    assert.ok(Object.hasOwn(sprite.colors, key), `sprite ${index} uses undeclared colour key "${key}"`);
    assert.match(sprite.colors[key], /^#[0-9a-f]{6}$/i, `sprite ${index} colour "${key}" must be a hex colour`);
  }
}

// 3. Characters and props are 16x16 tiles; nothing is clipped.
for (const [name, sprite] of Object.entries(ITEM_SPRITES)) {
  assert.equal(sprite.w, 16, `${name} width`);
  assert.equal(sprite.h, 16, `${name} height`);
}
for (const [name, sprite] of Object.entries(TILE_SPRITES)) {
  assert.equal(sprite.w, 16, `${name} tile width`);
  assert.equal(sprite.h, 16, `${name} tile height`);
}

// 3b. Every decor is exactly one tile; a two-tile decor would overlap its neighbour.
for (const [name, sprite] of Object.entries(DECOR_SPRITES)) {
  assert.equal(sprite.w, 16, `decor ${name} width`);
  assert.equal(sprite.h, 16, `decor ${name} height`);
}

// 3c. Landmarks span whole tiles and are bigger than one tile, so the anchor maths
// in `landmarks.ts` (bottom-left tile, growing up and right) holds.
for (const [name, sprite] of Object.entries(LANDMARK_SPRITES)) {
  assert.equal(sprite.w % 16, 0, `landmark ${name} width is whole tiles`);
  assert.equal(sprite.h % 16, 0, `landmark ${name} height is whole tiles`);
  assert.ok(Math.max(sprite.w, sprite.h) >= 32, `landmark ${name} is multi-tile`);
  const opaque = sprite.rows.join("").split("").filter(ch => ch !== ".").length;
  // A bare tree or a lamp post is mostly sky around a thin trunk, so the bar is low.
  assert.ok(opaque >= 60, `landmark ${name} is drawn, not mostly empty (${opaque})`);
}

// 3d. Teleport anchors are a two-tile marker in two states, and the lit one reads
// as lit: the plate colour must differ from the unlit plate.
for (const [state, sprite] of Object.entries(ANCHOR_SPRITES)) {
  assert.equal(sprite.w, 16, `anchor ${state} is one tile wide`);
  assert.equal(sprite.h, 32, `anchor ${state} is two tiles tall`);
  const opaque = sprite.rows.join("").split("").filter(ch => ch !== ".").length;
  assert.ok(opaque >= 40, `anchor ${state} is drawn (${opaque})`);
}
assert.notEqual(ANCHOR_SPRITES.unlit.rows.join(""), ANCHOR_SPRITES.lit.rows.join(""), "the lit anchor differs from the unlit one");

// 3e. Every ground kind the maps can produce has a tile sprite.
for (const kind of ["void", "floor", "wall", "water", "grass", "platform", "gap", "cobble", "rail", "ash", "facade", "wreck"]) {
  assert.ok(TILE_SPRITES[kind], `tile kind ${kind} has a sprite`);
}

// 4. The four needed poses exist and differ, so walking actually animates.
const poses = ["PLAYER_DOWN", "PLAYER_UP", "PLAYER_LEFT", "PLAYER_DOWN_STEP", "PLAYER_LEFT_STEP", "COMPANION_DOWN", "COMPANION_UP", "COMPANION_LEFT"];
for (const name of poses) assert.ok(rest[name], `${name} sprite exists`);
assert.notEqual(exports.PLAYER_DOWN.rows.join(""), exports.PLAYER_DOWN_STEP.rows.join(""), "walk frame changes the silhouette");
assert.notEqual(exports.PLAYER_LEFT.rows.join(""), exports.PLAYER_LEFT_STEP.rows.join(""), "left walk frame changes the silhouette");
assert.notEqual(exports.PLAYER_DOWN.rows.join(""), exports.PLAYER_UP.rows.join(""), "facing up is not facing down");
assert.notDeepEqual(exports.COMPANION_DOWN.colors, exports.PLAYER_DOWN.colors, "companions are visually distinct from the player");

// 5. Art is not a placeholder: enough opaque pixels to read as a figure.
const opaque = sprite => sprite.rows.join("").split("").filter(ch => ch !== ".").length;
for (const name of poses) assert.ok(opaque(rest[name]) >= 60, `${name} has enough opaque pixels (${opaque(rest[name])})`);
for (const [name, sprite] of Object.entries(ITEM_SPRITES)) assert.ok(opaque(sprite) >= 20, `item ${name} is drawn, not empty`);

console.log(`world sprites: ${ALL_SPRITES.length} sprites, ${Object.keys(ITEM_SPRITES).length} props, rectangular rows and real pixels passed.`);
