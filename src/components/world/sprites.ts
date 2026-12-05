/**
 * Hand-drawn pixel art, stored as colour-indexed character maps.
 *
 * No binary assets and no image downloads: every sprite is a grid of one
 * character per pixel, drawn at 1:1 into the canvas, which the CSS then upscales
 * with `image-rendering: pixelated`. Keeping the art as data also means the
 * build works identically in Next and in the Tauri bundle, and a test can assert
 * that every row is exactly as wide as the sprite claims.
 *
 * Each tile is lit from the north-west: a bright edge along the top and left, a
 * shadow along the bottom and right, plus a few darker tones inside the material
 * so large floors read as surfaces rather than flat colour.
 */

export type Sprite = {
  w: number;
  h: number;
  /** Single-character keys used by `rows`; '.' is always transparent. */
  colors: Record<string, string>;
  rows: string[];
};

const sprite = (colors: Record<string, string>, rows: string[]): Sprite => ({
  w: rows[0]?.length ?? 0,
  h: rows.length,
  colors,
  rows
});

// ---------------------------------------------------------------- palette --

const FLOOR_P = { Q: "#c8a06a", P: "#a9834f", p: "#8c6a3e", D: "#5f4628", d: "#43301d", k: "#33240f" };
const WALL_P = { K: "#1a1410", m: "#3b2b1e", B: "#ad7f55", b: "#8b6240", p: "#6d4c30" };
const WATER_P = { w: "#356f80", d: "#245263", W: "#7fc4d6", h: "#a9dbe6", H: "#4f93a8" };
const GRASS_P = { g: "#4b6236", m: "#3d5030", d: "#2f3f26", l: "#7f9a55" };
const COBBLE_P = { K: "#1f1a14", l: "#a09a89", S: "#8b8578", s: "#7a7468", e: "#5c574d", M: "#54663a" };
const PLATFORM_P = { K: "#26211b", Q: "#b3ab9b", P: "#948c7e", p: "#7d7568", d: "#5a5348" };
const GAP_P = { K: "#070909", k: "#111514", d: "#202624" };
const VOID_P = { K: "#070909", k: "#0d1110", d: "#161b19" };
const ASH_P = { a: "#7a7568", s: "#68645a", d: "#514e46", A: "#918c7d" };
const RAIL_P = { a: "#6e6a5f", d: "#524f46", A: "#8a8578", w: "#6a4a2d", W: "#8a6238", b: "#3a2a1b", s: "#b7ac93", r: "#8a4f2c" };
const FACADE_P = { K: "#211a13", k: "#2f271d", p: "#8a7a62", P: "#9c8b71", d: "#6e604c", w: "#6b4a2c", W: "#8a6238", s: "#4a3a26", S: "#a49a86" };
const WRECK_P = { K: "#191410", B: "#a87c55", b: "#875f3d", p: "#6a4a2d", d: "#3a2a1b", r: "#8a4f2c" };
const PLAYER_P = { K: "#1a1512", H: "#3f3023", h: "#6b5236", S: "#f2d3ab", s: "#cfa579", E: "#241c15", C: "#2f6a63", c: "#1f4a45", B: "#57a196", P: "#2c3a3c", D: "#141b1c" };
const COMPANION_P = { K: "#1d1620", H: "#e6e0ec", h: "#c2b9cf", S: "#f2d3ab", s: "#cfa579", E: "#241d17", C: "#a2606a", c: "#7a444e", B: "#e8b6b8", P: "#41323a", D: "#241a20" };
const WOOD_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22" };
const TABLE_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22", G: "#e6dfcd", g: "#b3a992", e: "#6f6656" };
const BED_P = { K: "#241a10", w: "#cfc5b2", W: "#f2ece0", L: "#c0955f", d: "#33414f", B: "#6b7f96", b: "#4a5b70" };
const LAMP_BROKEN_P = { K: "#211a12", G: "#8b8477", g: "#6d675b", d: "#4a463c", k: "#2a2b26", e: "#6a6a5e", Y: "#ffe2a0", W: "#fff6d8", L: "#fff6d8" };
const LAMP_FIXED_P = { K: "#211a12", G: "#8b8477", g: "#6d675b", d: "#4a463c", k: "#2a2b26", e: "#6a6a5e", Y: "#ffe2a0", W: "#fff6d8", L: "#fff6d8" };
const STONE_P = { K: "#1c1a16", l: "#c4bfb2", G: "#a8a49a", g: "#8a877d", d: "#5c594f" };
const SHELF_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22", r: "#a05a45", b: "#4e6b8a", y: "#c99a5b", g: "#6d8f4b" };
const WINDOW_P = { K: "#241b12", f: "#6b5030", F: "#8a6b3f", n: "#1d3348", m: "#a9c6d6", t: "#e4f0f6" };
const RUG_P = { K: "#2b1a17", R: "#a05a45", r: "#7d3f33", d: "#4a2320", y: "#c99a5b", Y: "#e0bb7d" };
const PLANT_P = { K: "#1f1a13", p: "#7a4f38", P: "#9a6a4b", g: "#4c6b39", G: "#6d8f4b", l: "#94b262" };
const LANTERN_P = { K: "#1b1510", m: "#5c4a33", M: "#7d6647", Y: "#ffe2a0", W: "#fff6d8" };
const STOOL_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22" };
const MAT_P = { K: "#241b14", d: "#5c4630", D: "#74583c", l: "#8a6b49" };
const BENCH_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22" };
// The stand must read against the cobble road it stands on: near-black iron, a
// brass rim and a hollow socket, none of which the paving uses.
const LAMP_STAND_P = { K: "#100c08", y: "#d9a84e", m: "#6e6355", d: "#332e26" };
const RUBBLE_P = { K: "#1c1712", b: "#6a4f37", B: "#866545", t: "#a17a52", d: "#4a3a2a", r: "#8a4f2c" };
const GATE_P = { K: "#171411", g: "#5f5a51", G: "#7d7768", l: "#9b9486" };
const DOOR_P = { K: "#151009", d: "#3a2c1c", w: "#6b4a2c", W: "#8a6238", Y: "#d9b25c" };
const ARCH_P = { K: "#1a1510", S: "#8d8474", s: "#736b5d", d: "#4b453b", k: "#141210" };
const STAIRS_P = { K: "#1a1510", S: "#a49a88", s: "#847b6b", d: "#544e43" };
const CLOCK_P = { K: "#141110", k: "#232019", G: "#b7b1a1", g: "#9a9384", h: "#7e786b", J: "#5a554b", D: "#3a3a34", d: "#2b2a25", Y: "#f3d79a", W: "#fff3d0", w: "#fff3d0", Ww: "#fff3d0" };
const SHELL_P = { K: "#1a1410", R: "#7a3b2c", r: "#5c2a20", T: "#8a4632", t: "#6d3627", L: "#a35a3f", d: "#3a2419", w: "#5b3a22", W: "#7c5230", p: "#8f8066", P: "#a3947a", q: "#736553", g: "#263a46", G: "#3d5c6e", n: "#7fa3b5", l: "#c8dbe2", Y: "#f2cf8a", X: "#fff2cf", S: "#8f8776", s: "#6d6658" };
const CARRIAGE_P = { K: "#141110", B: "#5b6672", b: "#464f59", L: "#8d9aa4", d: "#2e343b", g: "#26343d", G: "#4f7486", x: "#a9b4bb" };
const SHELTER_P = { K: "#141110", R: "#7a3b2c", L: "#a35a3f", d: "#3a2419", D: "#241810", g: "#263a46", G: "#3d5c6e", n: "#7fa3b5", w: "#6a4a2d", W: "#8a6238" };
const TREE_P = { d: "#4a3a2a", D: "#33261a" };
const LAMP_POST_P = { K: "#141110", d: "#4a4238", D: "#2e2922", Y: "#f0c877", W: "#fff2cc", L: "#fff2cc", k: "#2a2b26", x: "#3c3d35" };
const LAMP_POST_LIT_P = { K: "#141110", d: "#4a4238", D: "#2e2922", Y: "#f0c877", W: "#fff2cc", L: "#fff2cc", k: "#2a2b26", x: "#3c3d35" };
const POLE_P = { K: "#141110", d: "#4a4238", D: "#2e2922", G: "#8fa39a", g: "#6c7d76", k: "#232420" };
const YELLOW_DOOR_P = { K: "#141110", y: "#a8862f", Y: "#c6a340", d: "#7a5f1f", L: "#e2c979", G: "#f2e2a8" };
const DEAD_SCREEN_P = { K: "#141110", k: "#1d211d", G: "#7fd6a8", h: "#6d6658", d: "#4a4238", D: "#2e2922" };
const ANCHOR_P = { K: "#141110", S: "#a9a392", s: "#8a8578", e: "#5c574d", d: "#4a4238", D: "#2e2922", k: "#2a2b26", x: "#3c3d35", Y: "#f0c877", z: "#c79a4b", W: "#fff4d2", L: "#fff4d2" };
const ANCHOR_LIT_P = { K: "#141110", S: "#a9a392", s: "#8a8578", e: "#5c574d", d: "#4a4238", D: "#2e2922", k: "#2a2b26", x: "#3c3d35", Y: "#f0c877", z: "#c79a4b", W: "#fff4d2", L: "#fff4d2" };

// ---------------------------------------------------------------- helpers --

/** Mirror a sprite horizontally, so both profiles are always exact opposites. */
const mirror = (s: Sprite): Sprite => ({
  w: s.w,
  h: s.h,
  colors: s.colors,
  rows: s.rows.map(row => [...row].reverse().join(""))
});

// ------------------------------------------------------------------ tiles --

/** Indoor floorboards: four planks per tile, nail heads, seams and wear. */
export const FLOOR_SPRITE = sprite(FLOOR_P, [
  "dQQQQQQdQQQQQQQQ",
  "PPPPPPpdPPPPPPPp",
  "PPPPPPPdPPPPkkpp",
  "DDDDDDDdDDDDkDDD",
  "PdPPPPPPPPPPPPPd",
  "DpppppppppDppppp",
  "pppppppppppppDDp",
  "dddddddddddddddd",
  "QQQdQQQQQQQQQQdQ",
  "PPPdPPpPPPPPPPPp",
  "PpPdPkkPPPPPPPPP",
  "DDDdDDkDDDDDDDDD",
  "PPPPPPPPdPPdPPPP",
  "pppppDpppppdpppp",
  "pppppppppppdpppp",
  "dddddddddddddddd"
]);

/** The same floor with the seams offset, so a room does not look tiled. */
export const FLOOR_SPRITE_B = sprite(FLOOR_P, [
  "dQQQQQQQQQQQQQQQ",
  "PPPkkPPPpPPPPPPP",
  "pPPkpPPPpPPPPPPP",
  "DDDDDDDDDDDDDDDD",
  "PdPPPPPPPPPdPPPd",
  "pppppppppDpdpppp",
  "ppDpDppppppdpppp",
  "dddddddddddddddd",
  "QQQQQQdQQQQQQQdQ",
  "PPPPPPdPPpPPPPpP",
  "PPPPPPdPPPPpPPPP",
  "DDDDDDdDDDDDDDDD",
  "PPdPPPPPdPPPPPPP",
  "ppdppppppppppkkp",
  "ppdppppppDpppDkp",
  "dddddddddddddddd"
]);

/** Running-bond brick; every brick face is toned a little differently. */
export const WALL_SPRITE = sprite(WALL_P, [
  "KKKKKKKKKKKKKKKK",
  "BBBbKBBBBbBbKBbB",
  "BbBbKbBbBbBbKbpb",
  "mmmmmmmmmmmmmmmm",
  "KKKKKKKKKKKKKKKK",
  "KbbBBBBbKbBBBbbB",
  "KbpBBBBbKbBBBpbB",
  "mmmmmmmmmmmmmmmm",
  "KKKKKKKKKKKKKKKK",
  "bbBBKbbbbBBBKbbB",
  "ppBBKbpbpBBBKppB",
  "mmmmmmmmmmmmmmmm",
  "KKKKKKKKKKKKKKKK",
  "KBbBBBbbKBbBBBbB",
  "KbpbBBbbKBbbbbpb",
  "mmmmmmmmmmmmmmmm"
]);

/** Canal water: ripples, dark troughs and a highlight on each crest. */
export const WATER_SPRITE = sprite(WATER_P, [
  "wdwwhwwwwddwwddw",
  "wwwWWhwwwwwwwddw",
  "wwdwwdwdwwwwwwww",
  "wwdwwwwwwwdhwwww",
  "dwwwwwwddwWWhwwd",
  "dwdwdddwwdwddwww",
  "dwwddwdwwwdwwwww",
  "wwwwwwwwwwwwdwww",
  "wwwwdwwhwwwwwwwd",
  "wwwwwwWWhwdwwwdw",
  "wwwwwdwwdwdwwwdw",
  "wwdwwdddwdwwwdww",
  "dwhwwwwwwddwwdwd",
  "wWWhwwwwwwwwwwdw",
  "dwwdwdwwwwwwwwdw",
  "wwwwwwwwwwwwwdww"
]);

/** The second water phase, for the two-frame animation. */
export const WATER_SPRITE_B = sprite(WATER_P, [
  "wwwwddwwddwwwwww",
  "wwhwwwwwddwwwwww",
  "wWWhwwwwwwwwwdww",
  "dwwdwdwwwwwwwwdw",
  "wwddwwwdwhdwwdww",
  "ddwwwwdwWWhwwwww",
  "wdwwwdwdwwddwwww",
  "wwwwwwwdwwwwddwd",
  "wwdwwwwwwwdwwwww",
  "wdwwwdwwwdwdwdww",
  "wwwwwhwwwdwwwdww",
  "dddwWWhwdwwwwwww",
  "wwwddddwdwdwwhwd",
  "wwwwwwwwwdwwWWhd",
  "dwwwwwwwwdwdwwdw",
  "wwwwwwwwdwwdwwwd"
]);

/** Overgrown grass: noise base with blade tufts. */
export const GRASS_SPRITE = sprite(GRASS_P, [
  "gmmgmmmmggmgmmmm",
  "gggggggmgllgmggg",
  "gmllmmdmdlggmmgg",
  "mdlgmmgmmmmgmgll",
  "mgggmgmmgmdgddld",
  "mdmmmggllggmgmgm",
  "gmmgggdldgmmmmdg",
  "dmggmmmgmmmmllgg",
  "mdgmmllmggmdlgmg",
  "mgmgdlgmmggdggmd",
  "mmgmddggmmdgmmmg",
  "ggggdgmmmmllmgmg",
  "mdgllgmggdlmgmmg",
  "ggdlgmmggmggmggg",
  "gmgmmgmgmgmggggm",
  "mmmgmgdmmgmmdgmd"
]);

/** Old-city paving: eight bevelled stones, moss creeping into the joints. */
export const COBBLE_SPRITE = sprite(COBBLE_P, [
  "KKKKKKKKKKKKKKKK",
  "KllllllKlllllllK",
  "KlSeSSeMlSSSSeeK",
  "KlSSSSeKeeeeeeeK",
  "KeeeeeeKKKKKKKKK",
  "KKKKKKSSSSSKlllK",
  "KllllKSeeeeKlseM",
  "MlSSeKSeeeeKlseK",
  "KlSSeKSeeeeKeeeK",
  "KeeeeKSeeeMKKKKK",
  "KKKKKKeellllKSSK",
  "KSSSSSSKleSeKSeK",
  "KSeeeeeKlSSeKSeK",
  "KSeeeeeKlSSeKSeK",
  "KeeeeeeKeeeeMeeK",
  "KKKKKKMKKKKKKKKK"
]);

/** A station platform: planks on piles, shadowed at the edge. */
export const PLATFORM_SPRITE = sprite(PLATFORM_P, [
  "dQQQQQQQdQQQQQQQ",
  "dQPPPPPPdQPPPPPP",
  "dpppppppdpppdppp",
  "dpppppppddpppppp",
  "dpppppppdppppppp",
  "dpppppppdppppppp",
  "dpppppppdppppppp",
  "dpppppppdppppppp",
  "dpppppdpdppppppp",
  "dpppppppdppppppp",
  "ddpdppppdppppppp",
  "dpppppppddpppppd",
  "dppdppppdpdppppp",
  "dpppppppdppppppp",
  "dddddddddddddddd",
  "KKKKKKKKKKKKKKKK"
]);

/** A pit in the floor. */
export const GAP_SPRITE = sprite(GAP_P, [
  "KKKKKKKKKKKKKKKK",
  "KkkkkkkkkkkkkkkK",
  "KkkdkkkkdkkkkkkK",
  "KkkkkkkkkkkkkkkK",
  "KkdkkkkkkkkkkkkK",
  "KkkkkkkkkkkkkdkK",
  "KkkkkkkkkkkkdkkK",
  "KkkkkkkkkkkdkdkK",
  "KkkkkkkkkddkkkkK",
  "KkkkdkkkkkkkdkkK",
  "KkdddkkkkkkkkkkK",
  "KkkkkkkkkkkkkkkK",
  "KkdddddddddddddK",
  "KkkkkkkkkkkkdkkK",
  "KkkkkkkkdkkkkdkK",
  "KKKKKKKKKKKKKKKK"
]);

/** The darkness beyond the map edge. */
export const VOID_SPRITE = sprite(VOID_P, [
  "dkkkkkdkkkkkkkkk",
  "dkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "dkkkkkkkkkkkkkkk",
  "kkkkkkdkkkkkkkkk",
  "kkkkkkkkkkkkkkkd",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkdkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkdkkdkkkkkk",
  "kkkkkkkkkkkkkkkk",
  "kkkkkkkkkkkkkkkk"
]);

/** Ballast, sleepers and rusted rails, run through twice per tile. */
export const RAIL_SPRITE = sprite(RAIL_P, [
  "aaaAAaadAddadAdA",
  "aaddAdAAadadAdad",
  "AaddddAdaadddAad",
  "WWWWWWWWWWWWWWWW",
  "wbwwwbwwwbwwwbww",
  "bbbbbbbbbbbbbbbb",
  "ssssssssssssssss",
  "rrrrrrrrrrrrrrrr",
  "bbbbbbbbbbbbbbbb",
  "daAaaAdddAdaddAa",
  "dAaaddAddaaddAaa",
  "WWWWWWWWWWWWWWWW",
  "wbwwwbwwwbwwwbww",
  "bbbbbbbbbbbbbbbb",
  "ssssssssssssssss",
  "rrrrrrrrrrrrrrrr"
]);

/** Ash and grit with stones half buried in it. */
export const ASH_SPRITE = sprite(ASH_P, [
  "sdaadAdsaasdAsds",
  "AasAAdssddaddaaa",
  "sadaddsssddaAAds",
  "ssAssAdAsssdsdda",
  "adAAAadssaAssdas",
  "addddsdssdaaaAaa",
  "sdAdaAsssaaasdaA",
  "sssdddAsasadsAsd",
  "AddaaaddsAAAdsaa",
  "AssaAasadAAAAaAa",
  "addAsdAsddddddds",
  "aAssAsssdAssassa",
  "aaaasAasdsddassA",
  "sasaaAAsadsssdsd",
  "AAssdddAsAssdass",
  "dAAdssdAdAsdddds"
]);

/** A sealed shopfront: plaster, a boarded window and a stone sill. */
export const FACADE_SPRITE = sprite(FACADE_P, [
  "pKKKKKKKKKKKKKKp",
  "pdppKWwwwwwKpppp",
  "dpppKWwwwwwKPpPp",
  "ppKKKWwwwwwKKKpp",
  "pdKwwwwwwwwwwKdp",
  "dpKkkkkkkkkkkKpp",
  "ppKwwwwwwwwwwKPp",
  "ppKkkkkkkkkkkKpp",
  "pPKwwwwwwwwwwKpP",
  "PpKssssssssssKpp",
  "pPKKKKKKKKKKKKpp",
  "pSSSSSSSSSSSSSSp",
  "pddddddddddddddP",
  "ppppppppdppppppp",
  "pppPpppppppppppp",
  "dddppPppdpppppdd"
]);

/** A collapsed wall: broken brick courses with rebar in the break. */
export const WRECK_SPRITE = sprite(WRECK_P, [
  "KKKKKKKKKKKKKKKK",
  "KKKKKKKKbbbbbbbb",
  "BBBBBBBKbdppdppd",
  "BdbbdbdKdddddddd",
  "dddddddKKKKKKKKK",
  "KKKKKKKKKKKKKKKK",
  "KbbbbbKbbbbbbbbK",
  "KbdppdKbdrrrppdK",
  "KdddddKddrdddddK",
  "KKKKKKKKKrKKKKrK",
  "bbbbbbKBBrBKKKrK",
  "bdppddKBdrdKbbrb",
  "ddddddKddrdKbdrd",
  "KKKbbbbbbKKKdddd",
  "KKKddddddKKKKKKK",
  "KKKKKKKKKKKKKKKK"
]);

/** The door drawn over the wall tile a room's exit points at. */
export const DOOR_SPRITE = sprite(DOOR_P, [
  "................",
  "................",
  "...KKKKKKKKKK...",
  "..KddddddddddK..",
  "..KdwwwwwwwwdK..",
  "..KdwWWWWWWwdK..",
  "..KdwWwwwwWwdK..",
  "..KdwWwYYwWwdK..",
  "..KdwWwwwwWwdK..",
  "..KdwWWWWWWwdK..",
  "..KdwwwwwwwwdK..",
  "..KdwwwwwwwwdK..",
  "..KddddddddddK..",
  "..KKKKKKKKKKKK..",
  "................",
  "................"
]);

/** A lit window set into the top wall of the cabin. */
export const WINDOW_SPRITE = sprite(WINDOW_P, [
  "................",
  ".FFFFFFFFFFFFFF.",
  ".Fnnnnnnfnnnnnf.",
  ".Fnnnnnnfnmtnnf.",
  ".Fnnnnnnfmtnnnf.",
  ".Fnnnnnnftnnnnf.",
  ".Fnnnnnmfnnnnnf.",
  ".Fnnnnmtfnnnnnf.",
  ".Ffffffffffffff.",
  ".Fnnmtnnfnnnnnf.",
  ".Fnmtnnnfnnnnnf.",
  ".Fnnnnnnfnnnnnf.",
  ".Fnnnnnnfnnnnnf.",
  ".FFFFFFFFFFFFFf.",
  ".KKKKKKKKKKKKKK.",
  "................"
]);

/** A woven rug under the player; purely decorative. */
export const RUG_SPRITE = sprite(RUG_P, [
  "................",
  "................",
  ".RRRRRRRRRRRRRR.",
  ".Ryyyyyyyyyyyyd.",
  ".RyYrrrrrrrrryd.",
  ".RyrYYYYYYYYryd.",
  ".RyrYrrrrrrYryd.",
  ".RyrYrrrrrrYryd.",
  ".RyrYrrrrrrYryd.",
  ".RyrYrrrrrrYryd.",
  ".RyrYYYYYYYYryd.",
  ".RyrrrrrrrrrYyd.",
  ".Ryyyyyyyyyyyyd.",
  ".dddddddddddddd.",
  "................",
  "................"
]);

/** A small potted plant in the corner of the cabin. */
export const PLANT_SPRITE = sprite(PLANT_P, [
  "................",
  "................",
  ".......lGlG.....",
  ".......GgGg.....",
  ".....lG.Gg.lG...",
  ".....Gg....Gg...",
  "......lG..lG....",
  "......Ggg.Gg....",
  "........gG......",
  "........gg......",
  "....PPPPPPPP....",
  "....PppppppK....",
  "....PppppppK....",
  "....PppppppK....",
  "....KKKKKKKK....",
  "................"
]);

/** A wall lantern; it sits on the top brick row and lights the room. */
export const LANTERN_SPRITE = sprite(LANTERN_P, [
  ".......KK.......",
  ".......KK.......",
  "...KKKKKKKKKK...",
  "...KMmmmmmmMK...",
  "...KmYYYYYYmK...",
  "...KmYWWWWYmK...",
  "...KmYWWWWYmK...",
  "...KmYWWWWYmK...",
  "...KmYWWWWYmK...",
  "...KmYWWWWYmK...",
  "...KmYWWWWYmK...",
  "...KmYYYYYYmK...",
  "...KmmmmmmmmK...",
  "...KKKKKKKKKK...",
  ".......mM.......",
  "................"
]);

/** A wooden stool tucked beside the table. */
export const STOOL_SPRITE = sprite(STOOL_P, [
  "................",
  "................",
  "................",
  "................",
  "................",
  "...WWWWWWWWWW...",
  "...Lwwwwwwwwd...",
  "...Lwwwwwwwwd...",
  "...dddddddddd...",
  "....dK....dK....",
  "....dK....dK....",
  "....dK....dK....",
  "....dK....dK....",
  "....dddddddd....",
  "................",
  "................"
]);

/** A worn woven mat just inside the door. */
export const MAT_SPRITE = sprite(MAT_P, [
  "................",
  "................",
  "................",
  "................",
  "................",
  "..DDDDDDDDDDDD..",
  "..DlddlddlddlK..",
  "..DlddlddlddlK..",
  "..DlddlddlddlK..",
  "..DlddlddlddlK..",
  "..DlddlddlddlK..",
  "..KKKKKKKKKKKK..",
  "................",
  "................",
  "................",
  "................"
]);

/** A waiting bench for the station platform. */
export const BENCH_SPRITE = sprite(BENCH_P, [
  "................",
  "................",
  "................",
  ".LLLLLLLLLLLLLL.",
  ".Lwwwwwwwwwwwwd.",
  ".dddddddddddddd.",
  "................",
  ".WWWWWWWWWWWWWW.",
  ".Wwwwwwwwwwwwwd.",
  ".dddddddddddddd.",
  "..dK........Kd..",
  "..dK........Kd..",
  "..dK........Kd..",
  "..dK........Kd..",
  "................",
  "................"
]);

/**
 * The plaza's lamp stand: a dark iron pedestal with a brass rim and an empty
 * socket. It has to stay legible on the cobble road it stands on, so it borrows
 * none of the paving's greys and carries its own outline.
 */
export const LAMP_STAND_SPRITE = sprite(LAMP_STAND_P, [
  "................",
  "................",
  ".....KKKKKK.....",
  "....KymmmmyK....",
  "....KmmKKmmK....",
  "....KdKKKKdK....",
  ".....KmmmmK.....",
  ".....KmdmmK.....",
  ".....KmmmmK.....",
  ".....KmdmmK.....",
  ".....KmmmmK.....",
  "....KKmmmmKK....",
  "...KmmmmmmmmK...",
  "..KymmmmmmmmyK..",
  ".KKmmmmmmmmmmKK.",
  ".KKKKKKKKKKKKKK."
]);

/** Fallen bricks and broken paving for the ruined street. */
export const RUBBLE_SPRITE = sprite(RUBBLE_P, [
  "................",
  "................",
  "................",
  "................",
  "........rr......",
  "........r.r.....",
  "........r..BBB..",
  "....BBB....Bbd..",
  "....Bbd....ddd..",
  "....ddd...BBBBB.",
  "..BBBB....Bbbbd.",
  "..BbbdBBBBBbbbd.",
  "..BbbdBbbdBbbbd.",
  "..ddddddddddddd.",
  "................",
  "................"
]);

/** The hill gate: two stone posts and an open dark arch. */
export const GATE_SPRITE = sprite(GATE_P, [
  "llll........llll",
  "lGgK........lGgK",
  "lGgK........lGgK",
  "lGgK...GG...lGgK",
  "lGgK..GKKG..lGgK",
  "lGgK.KKKKKK.lGgK",
  "lGgKGKKKKKKGlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "lGgKKKKKKKKKlGgK",
  "KKKKKKKKKKKKKKKK"
]);


// ------------------------------------------------------------- characters --

/** Facing the camera: hood, teal coat, step-down shadow at the feet. */
export const PLAYER_DOWN = sprite(PLAYER_P, [
  "................",
  ".....KKKKKK.....",
  "....KHHHHHHK....",
  "...KHHhhhhHHK...",
  "...KHhhhhhhHK...",
  "...KHSSSSSSHK...",
  "...KHSESSESHK...",
  "...KSSSSSSSSK...",
  "....KSSSSSSK....",
  ".....KKSSKK.....",
  "....KKCCCCKK....",
  "...KCCCCCCCCK...",
  "...KCcCCBBcCK...",
  "...KCCCCCCCBK...",
  "....KPPPPPPK....",
  "...KDDK..KDDK..."
]);

/** Facing away: the back of the hood and the coat's shoulder seams. */
export const PLAYER_UP = sprite(PLAYER_P, [
  "................",
  ".....KKKKKK.....",
  "....KHHHHHHK....",
  "...KHHhhhhHHK...",
  "...KHhhhhhhHK...",
  "...KHhhhhhhHK...",
  "...KHHhhhhHHK...",
  "...KHHHHHHHHK...",
  "....KHHHHHHK....",
  ".....KKHHKK.....",
  "....KKCCCCKK....",
  "...KCCCCCCCCK...",
  "...KCcCCCCcCK...",
  "...KCCCCCBCCK...",
  "....KPPPPPPK....",
  "...KDDK..KDDK..."
]);

/** A true profile facing left; the face and nose sit on the left edge. */
export const PLAYER_LEFT = sprite(PLAYER_P, [
  "................",
  "....KKKKKK......",
  "...KHHHHHHK.....",
  "..KHHhhhhHHK....",
  "..KHhhhhhhHK....",
  "..KHSSSSSHHK....",
  "..KSESSSSHHK....",
  "..KSSSSSSSHK....",
  "...KSSSSSK......",
  "....KKKKKK......",
  "...KCCCCCCK.....",
  "..KCCCCCCCCK....",
  "..KCcCCCCcCK....",
  "...KCCCBCCK.....",
  "...KPPPPPK......",
  "..KDDK.KDDK....."
]);

/** The same profile with a step: the trailing leg is lower and further back. */
export const PLAYER_LEFT_STEP = sprite(PLAYER_P, [
  "................",
  "...KKKKKK.......",
  "..KHHHHHHK......",
  ".KHHhhhhHHK.....",
  ".KHhhhhhhHK.....",
  ".KHSSSSSHHK.....",
  ".KSESSSSHHK.....",
  ".KSSSSSSSHK.....",
  "..KSSSSSK.......",
  "...KKKKKK.......",
  "..KCCCCCCK......",
  ".KCCCCCCCCK.....",
  ".KCcCCCCcCK.....",
  "..KCCCBCCK......",
  "..KPPPPPK.......",
  ".KDDK..KDDK....."
]);

/** One frame of walking towards the camera; the legs swap position. */
export const PLAYER_DOWN_STEP = sprite(PLAYER_P, [
  "................",
  ".....KKKKKK.....",
  "....KHHHHHHK....",
  "...KHHhhhhHHK...",
  "...KHhhhhhhHK...",
  "...KHSSSSSSHK...",
  "...KHSESSESHK...",
  "...KSSSSSSSSK...",
  "....KSSSSSSK....",
  ".....KKSSKK.....",
  "....KKCCCCKK....",
  "...KCCCCCCCCK...",
  "...KCcCCBBcCK...",
  "...KCCCCCCCBK...",
  "....KPPPPPPK....",
  "...KDDK...KDDK.."
]);


/** The companion shares the player's poses and only swaps the palette. */
export const COMPANION_DOWN = { ...PLAYER_DOWN, colors: COMPANION_P };
export const COMPANION_UP = { ...PLAYER_UP, colors: COMPANION_P };
export const COMPANION_LEFT = { ...PLAYER_LEFT, colors: COMPANION_P };

/**
 * A profile drawn once and mirrored is the only way both directions stay exact:
 * hand-drawing a second profile is what let the old pair look reversed.
 */
export const PLAYER_RIGHT = mirror(PLAYER_LEFT);
export const PLAYER_RIGHT_STEP = mirror(PLAYER_LEFT_STEP);
export const COMPANION_RIGHT = mirror(COMPANION_LEFT);

// ------------------------------------------------------------------ props --

/** The table the player mends in the cabin. */
export const TABLE_SPRITE = sprite(TABLE_P, [
  "................",
  "................",
  "................",
  ".WWWWWWWWWWWWWW.",
  ".LwwGGGwwGGGwwd.",
  ".LwweGewweGewwd.",
  ".Lwwwwwwwwwwwwd.",
  ".Lwwwwwwwwwwwwd.",
  ".dddddddddddddd.",
  "..WW........WW..",
  "..Wd........Wd..",
  "..Wd........Wd..",
  "..Wd........Wd..",
  "..Wd........Wd..",
  "..dd........dd..",
  "................"
]);

/** A narrow bed with a folded blanket. */
export const BED_SPRITE = sprite(BED_P, [
  "................",
  "................",
  ".BBBBBBBBBBBBBB.",
  ".BWwwwWWWWWWWWd.",
  ".BWwwwWWWWWWWWd.",
  ".BWwwwWWWWWWWWd.",
  ".Bwwwwwwwwwwwwd.",
  ".BBBBBBBBBBBBBd.",
  ".Bdbbdbbdbbdbbd.",
  ".Bdbbdbbdbbdbbd.",
  ".Bdbbdbbdbbdbbd.",
  ".Bdbbdbbdbbdbbd.",
  ".dddddddddddddd.",
  ".KKKKKKKKKKKKKK.",
  "................",
  "................"
]);

/** The cabin's lamp before it is mended: cracked glass, no light. */
export const LAMP_BROKEN_SPRITE = sprite(LAMP_BROKEN_P, [
  "................",
  "................",
  "....KKKKKKKK....",
  "....KekekkkK....",
  "....KkekekkK....",
  "....KkkkkkkK....",
  "....KKKKKKKK....",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  "....GGGGGGGG....",
  "....Gggggggd....",
  "....dddddddd....",
  "................"
]);

/** The same lamp once fixed: a warm glass and a bright wick. */
export const LAMP_FIXED_SPRITE = sprite(LAMP_FIXED_P, [
  "................",
  "................",
  "....KLKKKKLK....",
  "....KYWWWWYK....",
  "....KYWWWWYK....",
  "....KYYYYYYK....",
  "....KKKKKKKK....",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  ".......gd.......",
  "....GGGGGGGG....",
  "....Gggggggd....",
  "....dddddddd....",
  "................"
]);

/** A crate, braced across both faces. */
export const CRATE_SPRITE = sprite(WOOD_P, [
  "................",
  "................",
  "..LLLLLLLLLLLL..",
  "..LWddddddddWd..",
  "..LdWdwwwwwWdd..",
  "..LdwWdwwwWddd..",
  "..LdwwWdwWdwdd..",
  "..LdwwwWWdwwdd..",
  "..WWWWWWWWWWWW..",
  "..LdwwWdwWdwdd..",
  "..LdwWdwwwWddd..",
  "..LdWdwwwwwWdd..",
  "..LWddddddddWd..",
  "..dddddddddddd..",
  "................",
  "................"
]);

/** Two loose planks. */
export const PLANK_SPRITE = sprite(WOOD_P, [
  "................",
  "................",
  "................",
  "................",
  ".LLLLLLLLLLLLLL.",
  ".Lwdwdwdwdwdwddd",
  ".Lwwwwwwwwwwwwd.",
  ".dddddddddddddd.",
  "................",
  ".LLLLLLLLLLLLLL.",
  ".Lwwwwdwdwdwdwd.",
  ".dddddddddddddd.",
  "................",
  "................",
  "................",
  "................"
]);

/** A rounded stone, lit from the north-west like everything else. */
export const STONE_SPRITE = sprite(STONE_P, [
  "................",
  "................",
  "................",
  "................",
  "................",
  "......lllll.....",
  "....lllllllll...",
  "...lldllllllGG..",
  "..llllllllGGGGG.",
  "..llllllGGGGGgg.",
  "..lllllGGGdgggg.",
  "...llGGdGggggg..",
  "....GGGGggggg...",
  "......ggggg.....",
  "................",
  "................"
]);

/** A shelf of books and jars. */
export const SHELF_SPRITE = sprite(SHELF_P, [
  "................",
  "................",
  ".WWWWWWWWWWWWWW.",
  ".WwWwWwWwwWwWwW.",
  ".Wwrwbwywwgwrwb.",
  ".Wwrwbwywwgwrwb.",
  ".Wwrwbwywwgwrwb.",
  ".KKKKKKKKKKKKKK.",
  ".Wwgwrwbwrwbwwd.",
  ".Wwgwrwbwrwbwwd.",
  ".Wwgwrwbwrwbwwd.",
  ".Wwgwrwbwrwbwwd.",
  ".dWWddddddddWWd.",
  "..dd........dd..",
  "................",
  "................"
]);


export const ITEM_SPRITES: Record<string, Sprite> = {
  table: TABLE_SPRITE,
  crafted_table: TABLE_SPRITE,
  bed: BED_SPRITE,
  broken_lamp: LAMP_BROKEN_SPRITE,
  fixed_lamp: LAMP_FIXED_SPRITE,
  crate: CRATE_SPRITE,
  plank: PLANK_SPRITE,
  stone: STONE_SPRITE,
  shelf: SHELF_SPRITE
};

export const TILE_SPRITES = {
  floor: FLOOR_SPRITE,
  wall: WALL_SPRITE,
  water: WATER_SPRITE,
  grass: GRASS_SPRITE,
  cobble: COBBLE_SPRITE,
  platform: PLATFORM_SPRITE,
  gap: GAP_SPRITE,
  void: VOID_SPRITE,
  rail: RAIL_SPRITE,
  ash: ASH_SPRITE,
  facade: FACADE_SPRITE,
  wreck: WRECK_SPRITE
} as const;

/** Room decorations: presentational only, never part of the rules state. */
export const DECOR_SPRITES = {
  window: WINDOW_SPRITE,
  rug: RUG_SPRITE,
  plant: PLANT_SPRITE,
  lantern: LANTERN_SPRITE,
  stool: STOOL_SPRITE,
  mat: MAT_SPRITE,
  bench: BENCH_SPRITE,
  lampStand: LAMP_STAND_SPRITE,
  rubble: RUBBLE_SPRITE,
  gate: GATE_SPRITE
} as const;

// ------------------------------------------------- multi-tile landmarks --

/** The great clock: stone courses, a pale dial and hands stopped at twelve. */
export const CLOCK_TOWER_SPRITE = sprite(CLOCK_P, [
  "................................................................",
  "................................................................",
  "................................................................",
  "................................................................",
  "..GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..",
  "..hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh..",
  "..hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh..",
  "..JJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ..",
  "......K.GGGGGGGGG.gggggggJJJJJJJJJJJJJggggggggg.GGGGGGGGGK......",
  "......K.GgggggggJ.ghhhhJJJJJJJJhJJJJJJJJhhhhhhJ.GgggggggJK......",
  "......K.GgggggggJ.ghhhJJJJJhhhhdhhhhJJJJJhhhhhJ.GgggggggJK......",
  "......K.GgggggggJ.ghhJJJJhhddddYddddhhJJJJhhhhJ.GgggggggJK......",
  "......K.JJJJJJJJJ.JJJJJJhdYdddddddddYdhJJJJJJJJ.JJJJJJJJJK......",
  "......K............JJJJhdddddddYdddddddhJJJJ.............K......",
  "......K.GGGGGGGGG.GJJJhdddddddddddddddddhJJJggg.gggggggggK......",
  "......K.GgggggggJ.JJJhdddddddddYWddddddddhJJJhJ.ghhhhhhhJK......",
  "......K.GgggggggJ.JJJhYddddddddYWdddddddYhJJJhJ.ghhhhhhhJK......",
  "......K.GgggggggJ.JJhddddddddddYWdddddddddhJJhJ.ghhhhhhhJK......",
  "......K.JJJJJJJJJJJJhddddddddddYWdddddddddhJJJJ.JJJJJJJJJK......",
  "......K..........JJJhddddddddddYWdddddddddhJJJ...........K......",
  "......K.GGGGGGGGGJJJhdddddddddDYWdddddddddhJJJG.GGGGGGGGGK......",
  "......K.GgggggggJJJhdYdYdddddDYYYDdddddYdYdhJJJ.GgggggggJK......",
  "......K.GgggggggJJJJhdddddddddYYYdddddddddhJJJJ.GgggggggJK......",
  "......K.GgggggggJJJJhddddddddddDddddddddddhJJJJ.GgggggggJK......",
  "......K.JJJJJJJJJJJJhdddddddddddddddddddddhJJJJ.JJJJJJJJJK......",
  "......K...........JJhdddddddddddddddddddddhJJ............K......",
  "......K.ggggggggg.JJJhYdddddddddddddddddYhJJJGG.gggggggggK......",
  "......K.ghhhhhhhJ.JJJhdddddddddddddddddddhJJJgJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.gJJJhdddddddddddddddddhJJJggJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.gJJJJhdddddddYdddddddhJJJJggJ.ghhhhhhhJK......",
  "......K.JJJJJJJJJ.JJJJJJhdYdddddddddYdhJJJJJJJJ.JJJJJJJJJK......",
  "......K..............JJJJhhddddYddddhhJJJJ...............K......",
  "......K.GGGGGGGGG.ggggJJJJJhhhhdhhhhJJJJJGGGGGG.GGGGGGGGGK......",
  "......K.GgggggggJ.ghhhhJJJJJJJJhJJJJJJJJggggggJ.GgggggggJK......",
  "....GGGGGGGGGGGGGGGGGGGGGJJJJJJJJJJJJJGGGGGGGGGGGGGGGGGGGGGG....",
  "....hhhhhhhhhhhhhhhhhhhhhhhhJJJJJJJhhhhhhhhhhhhhhhhhhhhhhhhh....",
  "....JJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....",
  "......K..................................................K......",
  "......K.ggggggggg.ggggggggg.ggggggggg.ggggggggg.gggggggggK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJK......",
  "......K..................................................K......",
  "......K.ggggggggg.GGGGGGGGG.ggggggggg.ggggggggg.gggggggggK......",
  "......K.ghhhhhhhJ.GgggggggJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.GgggggggJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.GgggggggJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJK......",
  "......K.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJK......",
  "......K..................................................K......",
  "......K.ggggggggg.ggggggggg.ggggggggg.ggggggggg.GGGGGGGGGK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.GgggggggJK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.GgggggggJK......",
  "......K.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.ghhhhhhhJ.GgggggggJK......",
  "......K.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJK......",
  "......K..................................................K......",
  "......K.GGGGGGGGG.gggggghhhhhhhhhhhhhhhhggggggg.GGGGGGGGGK......",
  "......K.GgggggggJ.ghhhhhKhJ.ghhhhhhhJ.gKhhhhhhJ.GgggggggJK......",
  "......K.GgggggggJ.ghhhhhKhkkkkkkkkkkkkgKhhhhhhJ.GgggggggJK......",
  "......K.GgggggggJ.ghhhhhKhkkkkkkkkkkkkgKhhhhhhJ.GgggggggJK......",
  "......K.JJJJJJJJJ.JJJJJJKJdkkkkkkkkkkkJKJJJJJJJ.JJJJJJJJJK......",
  "......K.................K.dkkkkkkkkkkk.K.................K......",
  "......K.ggggggggg.GGGGGGKGdkkkkkkkkkkkgKggggggg.gggggggggK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkgKhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkgKhhhhhhJ.ghhhhhhhJK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkgKhhhhhhJ.ghhhhhhhJK......",
  "......K.JJJJJJJJJ.JJJJJJKJdkkkkkkkkkkkJKJJJJJJJ.JJJJJJJJJK......",
  "......K.................K.dkkkkkkkkkkk.K.................K......",
  "......K.ggggggggg.GGGGGGKGdkkkkkkkkkkkGKGGGGGGG.GGGGGGGGGK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkGKggggggJ.GgggggggJK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkGKggggggJ.GgggggggJK......",
  "......K.ghhhhhhhJ.GgggggKgdkkkkkkkkkkkGKggggggJ.GgggggggJK......",
  "......K.JJJJJJJJJ.JJJJJJKJdkkkkkkkkkkkJKJJJJJJJ.JJJJJJJJJK......",
  "......K.................K.dkkkkkkkkkkk.K.................K......",
  "......K.ggggggggg.ggggggKgdkkkkkkkkkkkgKggggggg.GGGGGGGGGK......",
  "......K.ghhhhhhhJ.ghhhhhKhdkkkkkkkkkkkgKhhhhhhJ.GgggggggJK......",
  "......K.ghhhhhhhJ.ghhhhhKhkkkkkkkkkkkkgKhhhhhhJ.GgggggggJK......",
  "......K.ghhhhhhhJ.ghhhhhKKkkkkkkkkkkkkKKhhhhhhJ.GgggggggJK......",
  "......K.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJ.JJJJJJJJJK......",
  "......KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK......"
]);

/** A derailed carriage: riveted body, a row of windows, three wheels left. */
export const CARRIAGE_SPRITE = sprite(CARRIAGE_P, [
  "................................................................................................",
  "................................................................................................",
  "..KxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxK..",
  "..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..",
  "..LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL..",
  "..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBBBBBBBBb..",
  "..bBBBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBBBBBBBBb..",
  "..bBBBBBKgGGgggggKBBBKgGGgggggKBBBKgGGgggggKBBBKgGGgggggKBBBKgGGgggggKBBBKgGGgggggKBBBBBBBBBBb..",
  "..bBBBBBKgLggggggKBBBKgLggggggKBBBKgLggggggKBBBKgLggggggKBBBKgLggggggKBBBKgLggggggKBBBBBBBBBBb..",
  "..bBBBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBBBBBBBBb..",
  "..bBBBBBKggggggGgKBBBKggggggGgKBBBKggggggGgKBBBKggggggGgKBBBKggggggGgKBBBKggggggGgKBBBBBBBBBBb..",
  "..bBBBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBKggggggggKBBBBBBBBBBb..",
  "..bBBBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBKKKKKKKKKKBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBxBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..bBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBb..",
  "..ddddddddddddddddKKKKKKKKKKddddddddddddddddddKKKKKKKKKKddddddddddddddddddKKKKKKKKKKdddddddddd..",
  "..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..",
  "....ddddddddddddddKddddddddKddddddddddddddddddKddddddddKddddddddddddddddddKddddddddKdddddddd....",
  "..................K.dddddd.K..................K.dddddd.K..................K.dddddd.K............",
  "..................K.dddddd.K..................K.dddddd.K..................K.dddddd.K............",
  "..................K........K..................K........K..................K........K............",
  "..................KKKKKKKKKK..................KKKKKKKKKK..................KKKKKKKKKK............"
]);

/** The waiting shelter: roof, a glazed back wall, a bench and broken glass. */
export const SHELTER_SPRITE = sprite(SHELTER_P, [
  "................................",
  "................................",
  "................................",
  "................................",
  "LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL",
  "RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR",
  "RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR",
  "KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK",
  ".dddddddddddddddddddddddddddddd.",
  "..dD.........................dD.",
  "..dD.GGGGGGGGGGGGGGGGGGGGGG..dD.",
  "..dD.GGgggggggGgGggggGgGggG..dD.",
  "..dD.GggggggggggngggggggGgG..dD.",
  "..dD.GggggGgGgggnGggggggggG..dD.",
  "..dD.GggggggGGgggngggGggggG..dD.",
  "..dD.GgGgggggggggnggggggGgG..dD.",
  "..dD.GgggGggggggggnGGgggGgG..dD.",
  "..dD.GggggGgggggggngggggggG..dD.",
  "..dD.GggggggGggggggnggggggG..dD.",
  "..dD.GgggggggggggggnggggggG..dD.",
  "..dD.GgggggGgggggggGggggggG..dD.",
  "..dD.GggggggggGGggggGgGGGgG..dD.",
  "..dD.GGGggggggggggGgGgggggG..dD.",
  "..dD.GggGgggggGggggggGggggG..dD.",
  "..dD.........................dD.",
  "..dD..WWWWWWWWWWWWWWWWWWWW...dD.",
  "..dD..wwwwwwwwwwwwwwwwwwww...dD.",
  "........d..............d........",
  "........d..............d........",
  "........d..............d........",
  "..........n.........n...........",
  "...............n................"
]);

/** A dead tree: a leaning trunk with bare branches and roots. */
export const DEAD_TREE_SPRITE = sprite(TREE_P, [
  "................",
  "................",
  ".............dD.",
  ".............dD.",
  ".......dD...dD..",
  ".......dD...dd..",
  "........dD.dD.d.",
  "........dD......",
  ".........dD....d",
  ".........dD....d",
  ".........dD...dD",
  "..dD......dD.dD.",
  ".d.dD.....dDdD..",
  "...dD.....ddD...",
  "....dD....dD....",
  ".....dD...dD....",
  "......dD..dD....",
  ".......dD.dD....",
  ".......dDdD.....",
  "........dDD.....",
  ".........dD.....",
  ".........dD....d",
  ".........dD...dD",
  ".........dD..dDd",
  ".........dD.dDd.",
  "....d....dD.dD..",
  ".....ddDdD.dD...",
  "......dDdD......",
  ".......dDD......",
  ".......dDD......",
  "........dD......",
  "........dD......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "......dD........",
  "......dD........",
  "......dD........",
  "......dD........",
  "......dD........",
  "...d..dD.....d..",
  "....ddddddddd...",
  ".......dD......."
]);

/** A street lamp, unlit. */
export const LAMP_POST_SPRITE = sprite(LAMP_POST_P, [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".......dD.......",
  ".......dD.......",
  "....dddddddd....",
  "....d..dD..d....",
  "....KKKKKKKK....",
  "...KKKKKK.......",
  "...KkkkkK.......",
  "...KkxkkK.......",
  "...KkxkkK.......",
  "...KkxkkK.......",
  "...KkxkkK.......",
  "...KkxkkK.......",
  "...KkxkkK.......",
  "...KkkkkK.......",
  "...KkkkkK.......",
  "...KkkkkK.......",
  "...KKKKKK.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "................",
  ".......KKKK....."
]);

/** The same lamp lit: a warm lantern under the arm. */
export const LAMP_POST_LIT_SPRITE = sprite(LAMP_POST_LIT_P, [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".......dD.......",
  ".......dD.......",
  "....dddddddd....",
  "....d..dD..d....",
  "....KKKKKKKK....",
  "...KKKKKK.......",
  "...KLYYLK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYWWYK.......",
  "...KYYYYK.......",
  "...KKKKKK.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "................",
  ".......KKKK....."
]);

/** A power pole: crossarm, insulators and sagging wires. */
export const POWER_POLE_SPRITE = sprite(POLE_P, [
  "................",
  "................",
  "................",
  "................",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "..G..G.dD.G..G..",
  "..g..g.dD.g..g..",
  ".dddddddddddddd.",
  ".DDDDDDDDDDDDDD.",
  "......kkkk......",
  "..kkkk.dD.kkkk..",
  "kk.....dD.....kk",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "..dddddddddddd..",
  "..KKKKKKKKKKKK..",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  ".......dD.......",
  "...KKKKKKKKKK..."
]);

/** A yellow door standing alone in the ruins. */
export const YELLOW_DOOR_SPRITE = sprite(YELLOW_DOOR_P, [
  "................",
  "................",
  "................",
  "................",
  ".LLLLLLLLLLLLLL.",
  ".KyyyyyyyyyyyyK.",
  ".KyLLLLLLLLLLyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KyddddddddGdyK.",
  ".KyyyyyyyyyGyyK.",
  ".KyyyyyyyyyyyyK.",
  ".KyLLLLLLLLLLyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KydYYYYYYYYdyK.",
  ".KyddddddddddyK.",
  ".KyyyyyyyyyyyyK.",
  ".KyyyyyyyyyyyyK."
]);

/** A dead screen on a stand, still glimmering green. */
export const DEAD_SCREEN_SPRITE = sprite(DEAD_SCREEN_P, [
  "................",
  "................",
  "................",
  "hhhhhhhhhhhhhhhh",
  "KkkkkkkkGkkkkkkK",
  "KkkkkkkkkkkkkkkK",
  "KkkkGkkkkkkkkkkK",
  "KkkGGGGGGkGkkkkK",
  "KkGGGGGGGkkkkkkK",
  "KkkGkkkkkkkkkkkK",
  "KkkkkkkkkGkkkkkK",
  "KkkkkGkkkkGkkkkK",
  "KkkkkkkkkkkkkkkK",
  "KkkkkkkkkkkkkkkK",
  "KkkGkkkkkkkkkkkK",
  "KkkkkkkkkkkkkkkK",
  "dddddddddddddddd",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  ".......dd.......",
  "....dddddddd....",
  "....DDDDDDDD....",
  "................"
]);

/** The cabin seen from the region: shingled roof, two lit windows and a door. */
export const CABIN_SHELL_SPRITE = sprite(SHELL_P, [
  "................................................................................................",
  ".......................................d.......d.......d........................................",
  "...................................LLLLLLLLLLLLLLLLLLLLLLLLLL...................................",
  ".................................LLLLLLLLLLLLLLLLLLLLLLLLLLLLLL.................................",
  "................................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTT................................",
  ".............................d.dddddddddddddddddddddddddddddddddd...............................",
  ".............................dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLL.............................",
  "............................dtttttttdtttttttdtttttttdtttttttdttttttt............................",
  "...........................dtttttttdtttttttdtttttttdtttttttdtttttttdt...........................",
  "..........................dddddddddddddddddddddddddddddddddddddddddddd..........................",
  "........................LLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLL........................",
  ".......................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTT.......................",
  "......................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTT......................",
  "...................ddddddddddddddddddddddddddddddddddddddddddddddddddddddddd....................",
  "...................dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdL...................",
  "..................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttt..................",
  "................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttttttt................",
  "...............dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd...............",
  "..............LLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLL..............",
  "............TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTT............",
  "...........TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTT...........",
  ".........ddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd..........",
  ".........dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLL.........",
  ".......dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdt.......",
  "......dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttt......",
  ".....dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd.....",
  "...LLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLL...",
  "..TTTTKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKTTTT..",
  "......ddwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwdd......",
  "........WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW........",
  "........wWpPPPppPppPPppqwWqppppqqqqqPpqPwWpPpqqqqpppqPppwWPPppqPPPpqqqPpwWpPqqqqPppqpppq........",
  "........wWqpPPPpqPqqppPPwWpppqpqPPppqppPwWpqPPpPPpppqpPqwWppqppqqPqppPPqwWPPpqPqPpppPqpp........",
  "........wWqqpPPppPPqpqPPwWppqppPqPpPpqpqwWpqqpPppppPpPpqwWqqPpPPqqpqppqPwWPPPpppPppqpqPP........",
  "........wWqpqqppPpppPpppwWPpppqpppppqqqqwWpqPqPqPppqpppqwWPqpqPqqpPppqppwWppPPqpPpqPpqPq........",
  "........wWPpppPppqpPpqpqwWPqPpppPpPPpqpPwWpPPpqpppppqpqqwWppqpPPqpppPpppwWqpqpqpPpqppppq........",
  "........wWPqpwwwwwwwwwwwwwwpPPpqqpPqPPppwWPqpPppqppppPPqwWqPppppPPqPpwwwwwwwwwwwwwwqPppP........",
  "........wWPqPwggggggwgggglwpqpqpPPPPPqpqwWqPqpPpPqqppqqPwWpqPppppPpPpwggggggwgggglwppppp........",
  "........wWqqPwgWggggwggglgwqqpPqqpppqPppwWqpqqpPpPpPpPPpwWPqPpppPPpPpwgWggggwggglgwqqqqq........",
  "........wWppPwggggggwgglggwPPqppPqpqpqqpwWpPpqPpPpppppppwWppPPqPqpqpPwggggggwgglggwPPqqP........",
  "........wWppqwggggggwglgggwpppqqpPppPqpqwWpppPpppppqqqqpwWqppqpPpqqPqwggggggwglgggwqpqpp........",
  "........wWPPPwggggggwlggggwpppqpppqpppWWWWWWWWWWWWWWWWWWWWqPqpqpqPppqwggggggwlggggwPqPpP........",
  "........wWppPwggggggwgggggwqppppqpqpqqwPwWppqPPpppqqqpPpwwppppPqqqqppwggggggwgggggwPqppP........",
  "........wWPPPwwwwwwwwwwwwwwPqPpPpPPpqpwPqqqqqqqqqqqqqqqqwwPpPqqPpPpPqwwwwwwwwwwwwwwqpPpP........",
  "........wWqpqwgggglgwgggggwqPpqppqqpPpwqqqqqqqqqqqqqqqqqwwqqPPPpPPPPPwgggglgwgggggwPppqP........",
  "........wWpqPwggglggwgggggwqpPPqPqpppqwwqqYqqqqqqqqqqYqqwwPPPpqpqqqqqwggglggwgggggwpqqPP........",
  "........wWPPpwgglgggwgggggwppqpqPPpPpqwWqqqqqqqqqqqqqqqqwwpppppPPPpqpwgglgggwgggggwppqPP........",
  "........wWqPqwglggggwgggggwqpqpqpPPPwwwqqqqqqqqqqqqqqqqqwwpqpqpqPPPpwwglggggwgggggwPwpqp........",
  "........wWppPwYgggggwgggggwqqqPqPPwwWWwqqqqqqqqqqqqqqqqqwwPpqqqpqpwwWwYgggggwgggggwwWqPq........",
  "........wWqpPwddddddddddddwpPqqqpwWWPPwPqqqqqqqqqqqqqqqqwwpPppPqpwWWPwddddddddddddwWPpPp........",
  "........wWqqqqpwwWPPqPppwWPpppPwwWppqqwpqqqqqqqqqqqqqqqqwwPPPqqwwWppppPpwWPqpPPwwWPpqppq........",
  "........wWPqqwwWWppPPPppwWPPqwwWWpqppPwpqqqqqqqqqqqqqqqqwwppqwwWWPPPppPqwWqppwwWWpPqqqpq........",
  "........wWppwWWqpqqpPpPqwWqpwWWPPPpPqpwpqqqqqqqqqqqqqqqqwwpqwWWpPqPPppqpwWppwWWPPPppPPPP........",
  "........wWwwWqqppqqpPPpqwWwwWqPPPppPqqwpqqqqqqqqqqqqqqqqwwwwWppPPqqpPqPqwWwwWppqPpPpppPp........",
  "........wWWWPqqpppPpqpppwwWWPpPpPPPqppwqqqqqqqqqqqqqqqqqwwWWpPPqqPppPqPpwwWWqqqqpqPqppqp........",
  "........wwwwwwwwwwwwwwwwWWwwwwwwwwwwwwwwqqqqqqqqqqqqqqqqWwwwwwwwwwwwwwwwWWwwwwwwwwwwwwww........",
  "........wWpPPpqpPpPpqPppwWPqqqPqqPpPppwpqqqqqqqqqqqqqqqqwwpPPqqpqqppPPPPwWpPPppqqpPpPqpq........",
  "........wWdqdqdqqqqddqqqwWqddqddqdqddqwdqqqqqqqqqqqqqqqqwwqqqqqqdqdqqqqdwWqdqdqdqdddqddq........",
  "........wWqqdqdqdqdddqdqwWddddddqqdqqqwdqqqqqqqqqqqqqqqqwwqqdqqqqqqdqqqdwWdqqqqddqdqddqd........",
  "....SSSSSSSqSSSSSSSdSSSSSSSdSSSSSSSdSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSS.....",
  "....SsssssKqSsssssKqSsssssKdSsssssKdSsssssKqSsssssKqSsssssKdSsssssKqSsssssKdSsssssKdSsssssK.....",
  "....SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.....",
  "....SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.....",
  "....KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.....",
  "................................................................................................"
]);

/** The station seen from the region: a long roof, a name board, arched windows and steps. */
export const STATION_SHELL_SPRITE = sprite(SHELL_P, [
  "................................................................................................................................",
  "..................................................d.......d.......d.......d.....................................................",
  "..............................................LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL..............................................",
  "............................................LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL............................................",
  "..........................................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTT..........................................",
  "......................................d.dddddddddddddddddddddddddddddddddddddddddddddddd........................................",
  "......................................dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLL......................................",
  "....................................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttttttt....................................",
  "..................................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttt..................................",
  "................................dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd................................",
  "..............................LLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLL..............................",
  "............................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTT............................",
  "...........................TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTT...........................",
  ".......................d.ddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd........................",
  ".......................dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdL.......................",
  ".....................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttttt.....................",
  "...................dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdt...................",
  ".................dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd.................",
  "...............LLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLL...............",
  ".............TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdT.............",
  "...........TTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTTTTdTTTTT...........",
  "........d.dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd..........",
  "........dLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLLdLLLLLLL........",
  "......dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttt......",
  "....dtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdtttttttdttttttt....",
  "..ddddKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKdddd..",
  "......wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww......",
  "......WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW......",
  "......wWpPqqPPPPqpqqpPwWppPqpqpqppqPpqwWpppqPPpppqPqpPwWqqqqpqpppPpqqPwWqqPppPpPqPqpqqwWqqqqqqPqPpPpPqwWqPPPpPpqPpppqqwWpP......",
  "......wWPqppqppppqPPPpwWqPppqpPqpqqpPpwWPPPppPpPqpPPppwWppPppPpqPPqpqPwWppqpqpqPqpqppPwWPppqPPPqpPpPPPwWPppqppPqpppPPPwWPp......",
  "......wWqppPPPppPppPPpwWppqppppqqqSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSpqpppqqqwWpPqPpPqqqpppqpwWpp......",
  "......wWPpqpPPPpqPqqppwWqPpppqpqPPSpqpwWqppqPPpPPpppqpwWqqppqppqqPqppPwWqqPPpqPqPpppPqwWPqpPqSqpPqPppqwWpppPppqPpqpPqpwWPp......",
  "......wWppqqpPPppPPqpqwWppppqppPqPSPSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSPSppppPqpqwWpppppqpqpqqpPpwWqp......",
  "......wWPpqpqqppPpppPpwWPPPpppqpppSpssssssssssssssssssssssssssssssssssssssssssssssssssssssssPSqPPPqPPqwWqqqppPppqpqppPwWpP......",
  "......wWqqPpppPppqpPpqwWqqPqPpppPpSPssssssssssssssssssssssssssssssssssssssssssssssssssssssssqSqqqqqqpqwWppqqqpqpqqqPppwWqp......",
  "......wWqqPqpppPPqpqpqwWqpPpPPpqqpSqsssssssssssssssssssssssssssssssssssssssssssssssssssssssspSPqPppPPpwWqqPpqqqppppPqpwWPp......",
  "......wWPPPqPppqqppqqqwWppPpqpqpPPSPssKssssssssssssssssssssssssssssssssssssssssssssssssssKsspSPpqpPpqPwWqpPPPpPqqPPpPqwWqp......",
  "......wWppqqPqPPpqpqqqwWPqqqqpPqqpSpsssssssssssssssssssssssssssssssssssssssssssssssssssssssspSqpPpPppqwWPPqqpPqpqpppPqwWPq......",
  "......wWqqpKKKKKKKKKKKKKKKKKKqppPqSqssssssssssssssssssssssssssssssssssssssssssssssssssssssssPSqKKKKKKKKKKKKKKKKKKpPpPpwWPp......",
  "......wWpPpKGGGGGGGGwGGGGGGGKpqqpPSpPqwWPqpppPpppppqqqwWpPqppqpPpqqPqPwWqppqPppPqpqqpqwWpqPPPSPKGGGGGGGGwGGGGGGGKqPpqpwWpq......",
  "......wWPpPKgGGGGGGGwGGGGGGgKpqpppSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSPKgGGGGGGGwGGGGGGgKPppqPwWPq......",
  "......wWpppKggGGGGGGwGGGGGggKpppqpqpqqwWppppqPPpppqqqpwWpPppppPqqqqppPwWpqppPPppppqPqpwWPPpppPPKggGGGGGGwGGGGGggKPPpPqwWqp......",
  "......wWqPPKgggGGGGGwGGGGgggKPpPpPPpqpwWpppqpPpqPqqpppwWppPpPqqPpPpPqpwWPqqPqPpppPpqpPwWPpPpqpPKgggGGGGGwGGGGgggKppqppwWpp......",
  "......wWppqKggggGGGGwGGGggggKpqppqqpPpwWPqPpqqqPPpqqpPwWPPqqPPPpPPPPPpwWpPPppqpPPpPPppwWPppPqpqKggggGGGGwGGGggggKpPppPwWpp......",
  "......wWpppKggggggggwgggggggKPPqPqpppwwWpPqpPPpqqqqqPwWWWWWWWWWWWWWWWWWWWWpqppPqqqqpqwwWpPpPPpPKggggggggwgggggggKPPqpwwWpq......",
  "......wWqPPKggggggggwgggggggKqpqPPpPwWwWPqPqqPpqPqqpwWwWqppppppPPPpqwWwWPwpPppqppPppwWwWpPqppPpKggggggggwgggggggKPqPwWwWpq......",
  "......wWPPqKwwwwwwwwwwwwwwwwKqpqpPwwWpwWPPpqpppqqpwwWqwWqqqqqqqqqqqqqqqqqwqpqqqPqPwwWpwWqPqppPqKwwwwwwwwwwwwwwwwKPwwWPwWqP......",
  "......wWpPpKggggggggngggggggKqPqwwWWppwWpPqpqpppwwWWpPwWqqqqqqqqqqqqqqqqqwpqpppPwwWWqqwWpPppPqqKggggggggngggggggKwWWqPwWPP......",
  "......wWPqqKggggggnnwgggggggKqqwWWPPPPwWpPpPqqpwWWqPqpwWqqqqqqqqqqqqqqqqpwqPqPpwWWPpPpwWpqPPpqpKggggggnnwgggggggKWPqpqwWPq......",
  "......wWpPqKggggnnggwgggggggKwwWqPppqqwWPppPqwwWpppqPpwWqqqqqqqqqqqqqqqqpwPqpwwWqpPpqpwWqppPqwwKggggnnggwgggggggKqqpqPwWpp......",
  "......wWppPKggnnggggwgggggggKWWpppqppPwWpPpwwWWppPpPpqwWqqqqqqqqqqqqqqqqPwqwwWWpppPqqqwWqPpwwWWKggnnggggwgggggggKqpPpqwWqP......",
  "......wWpPwKggggggggwgggggggKPqPPPpPqpwWpPwWWPPpppPqqPwWqqqqqqqqqqqqqqqqpwwWWqpPPPppPPwWPPwWWPpKggggggggwgggggggKqqPqpwWpp......",
  "......wWwwWKggggggggwgggggggKqPPPppPqqwWwwWqpppqpPpppqwWqqqqqqqqqqqqqqqqwwWppppqPpPpppwWwwWqpqpKggggggggwgggggggKqPPqpwWPq......",
  "......wWWWpKKKKKKKKKKKKKKKKKKpPpPPPqppwwWWppppPPppPqppwwqqqqqqqqqqqqqqqqWwqpqqqqpqPqppwwWWPPqPpKKKKKKKKKKKKKKKKKKPpqqqwWpP......",
  "......wwwwSSSSSSSSSSSSSSSSSSSSwwwwwwwwWWwwwwwwwwwwwwwwwWqqqqqqqqqqqqqqqqwwwwwwwwwwwwwwWWwwwwwwSSSSSSSSSSSSSSSSSSSSwwwwWwww......",
  "......wWPpddddddddddddddddddddPqqPpPppwWppqPpPPqpPqpPpwWqqqqqqqqqqqqqqqqPwpPPppqqpPpPqwWpPPPpPddddddddddddddddddddPpqpwWqq......",
  "......wWdqdqdqdqqqqddqwWddqddqddqdqddqwWdqdddqqqqdddqdwWqqqqqqqqqqqqqqqqdwqdqdqdqdddqdwWdqqqdqddqddqqdwWdqdqqqqdqddddqwWqd......",
  "......wWdqqqdqdqdqdddqwWqqddddddqqdqqqwWqddqddddqqdqqdwWqqqqqqqqqqqqqqqqdwdqqqqddqdqddwWqqddqqdqdqddqdwWqddddddddqqqdqwWqq......",
  "......SSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSdSSSSSSSqSSSSSSSdSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqSSSSSSSqwWdd......",
  "......SsssssKdSsssssKqSsssssKdSsssssKqSsssssKqSsssssKqSsssssKqSsssssKqSsssssKdSsssssKqSsssssKqSsssssKdSsssssKqSsssssKqwWqd......",
  "......SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK...........",
  "......SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK.SsssssK...........",
  "......KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK.KKKKKKK...........",
  "................................................................................................................................"
]);


// ------------------------------------------------------------- objective --

/** An unlit teleport anchor: a stone plinth with a dark lamp on top. */
export const ANCHOR_SPRITE = sprite(ANCHOR_P, [
  "................",
  "................",
  ".....KKKKKK.....",
  ".....KxxxxK.....",
  ".....KxxxxK.....",
  ".....KxxxxK.....",
  ".....KxxxxK.....",
  ".....KxxxxK.....",
  ".....KKKKKK.....",
  "................",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "....KKKKKKKK....",
  "....KxxxKxxK....",
  "....KxxxKxxK....",
  "....KxxxKxxK....",
  "....KxxxKxxK....",
  "....KKKKKKKK....",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "..SSSSSSSSSSSS..",
  "..Sskkkkkkkkse..",
  "..Sskkkkkkkkse..",
  "..Sskkkkkkkkse..",
  "..Sskkkkkkkkse..",
  "..Sskkkkkkkkse..",
  "..eeeeeeeeeeee..",
  "................"
]);

/** The same anchor lit: the lamp and the lattice ring glow warm yellow. */
export const ANCHOR_LIT_SPRITE = sprite(ANCHOR_LIT_P, [
  "................",
  "................",
  ".....KKKKKK.....",
  ".....KWWWWK.....",
  ".....KWWWWK.....",
  ".....KWWWWKz....",
  "....zKWWWWKzz...",
  "....zKWWWWKzz...",
  "....zKKKKKKzz...",
  ".....zYYYYYz....",
  "......zzzzz.....",
  "......dzzz......",
  "......dDdd......",
  "......dDdd......",
  "....KKKKKKKK....",
  "....KYYYKYYK....",
  "....KYYYKYYK....",
  "....KYYYKYYK....",
  "....KYYYKYYK....",
  "....KKKKKKKK....",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "......dDdd......",
  "..SSSSSSSSSSSS..",
  "..SsLYYYYYYYse..",
  "..SsYWWWWWWYse..",
  "..SsYWWWWWWYse..",
  "..SsYWWWWWWYse..",
  "..SsYYYYYYYYse..",
  "..eeeeeeeeeeee..",
  "................"
]);

/** The plaza's east gate: a stone arch over a dark passage. */
export const ARCH_DOOR_SPRITE = sprite(ARCH_P, [
  "................",
  ".SSSSSSSSSSSSSS.",
  ".SssssssssssssK.",
  ".SsddddddddddsK.",
  ".SsKkkkkkkkkKsK.",
  ".SsdkkkkkkkkdsK.",
  ".SKdkkkkkkkkdKK.",
  ".SsdkkkkkkkkdsK.",
  ".SssdkkkkkkdssK.",
  ".KssdkkkkkkdssK.",
  ".SssdkkkkkkdssK.",
  ".SssdkkkkkkdssK.",
  ".SssdkkkkkkdssK.",
  ".SssdkkkkkkdssK.",
  ".SssdkkkkkkdssK.",
  ".KKKdkkkkkkdKKK."
]);

/** The west steps: a short flight of stone treads leading down. */
export const STAIRS_DOOR_SPRITE = sprite(STAIRS_P, [
  "................",
  "................",
  ".SSSSSSSSSSSSSS.",
  ".ssssssssssssss.",
  ".dddddddddddddd.",
  "..SSSSSSSSSSSS..",
  "..ssssssssssss..",
  "..dddddddddddd..",
  "...SSSSSSSSSS...",
  "...ssssssssss...",
  "...dddddddddd...",
  "....SSSSSSSS....",
  "....ssssssss....",
  "....dddddddd....",
  "................",
  "................"
]);


export const ANCHOR_SPRITES = {
  unlit: ANCHOR_SPRITE,
  lit: ANCHOR_LIT_SPRITE
} as const;

export const LANDMARK_SPRITES = {
  clockTower: CLOCK_TOWER_SPRITE,
  carriage: CARRIAGE_SPRITE,
  shelter: SHELTER_SPRITE,
  deadTree: DEAD_TREE_SPRITE,
  lampPost: LAMP_POST_SPRITE,
  lampPostLit: LAMP_POST_LIT_SPRITE,
  powerPole: POWER_POLE_SPRITE,
  yellowDoor: YELLOW_DOOR_SPRITE,
  deadScreen: DEAD_SCREEN_SPRITE,
  cabinShell: CABIN_SHELL_SPRITE,
  stationShell: STATION_SHELL_SPRITE
} as const;

/** Every sprite the renderer can reach, for the shape test. */
export const ALL_SPRITES = [
  ...Object.values(TILE_SPRITES),
  ...Object.values(ITEM_SPRITES),
  ...Object.values(DECOR_SPRITES),
  ...Object.values(LANDMARK_SPRITES),
  ...Object.values(ANCHOR_SPRITES),
  FLOOR_SPRITE_B,
  DOOR_SPRITE,
  ARCH_DOOR_SPRITE,
  STAIRS_DOOR_SPRITE,
  WATER_SPRITE_B,
  PLAYER_DOWN, PLAYER_UP, PLAYER_LEFT, PLAYER_DOWN_STEP, PLAYER_LEFT_STEP,
  PLAYER_RIGHT, PLAYER_RIGHT_STEP,
  COMPANION_DOWN, COMPANION_UP, COMPANION_LEFT, COMPANION_RIGHT
];
