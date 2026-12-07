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
const PLAYER_P = { K: "#120e0e", H: "#3a271f", h: "#694836", l: "#91694f", S: "#f8d8b4", s: "#d9a980", E: "#171110", F: "#d65a44", f: "#943528", C: "#2d5c58", c: "#1d3d3b", B: "#4b8a82", P: "#2a2d34", D: "#16181c" };
const COMPANION_P = { K: "#140f16", H: "#7d6f8f", h: "#bfb4cf", l: "#ebe6f5", S: "#f8d8b4", s: "#d9a980", E: "#1c131f", F: "#f0d4b8", f: "#ba997b", C: "#a84a5b", c: "#732e3c", B: "#d47282", P: "#352836", D: "#1a131c" };
export const COMPANION_PALETTES: Record<string, string>[] = [
  COMPANION_P,
  { K: "#14100d", H: "#694528", h: "#a37043", l: "#d6a46e", S: "#f8d8b4", s: "#d9a980", E: "#1c140e", F: "#e8dec6", f: "#b0a386", C: "#466e50", c: "#2c4a35", B: "#6ea17a", P: "#2f2c26", D: "#171512" },
  { K: "#0f131c", H: "#2a3854", h: "#4d6794", l: "#85a4d1", S: "#f8d8b4", s: "#d9a980", E: "#141926", F: "#dce6f2", f: "#96acc4", C: "#475a85", c: "#2c3957", B: "#7088bd", P: "#222838", D: "#121620" },
  { K: "#170e0e", H: "#422424", h: "#753f39", l: "#ab665a", S: "#f8d8b4", s: "#d9a980", E: "#1f1212", F: "#f2d8b3", f: "#bd9c71", C: "#944438", c: "#612921", B: "#c26555", P: "#332524", D: "#1a1212" }
];
const WOOD_P = { K: "#241a10", w: "#7a5a36", W: "#a0744a", L: "#c0955f", d: "#553d22" };
const FENCE_P = { K: "#18120c", W: "#c29258", w: "#96693a", d: "#614122", l: "#e0b67e" };
const LANTERN_POST_ITEM_P = { K: "#16110c", w: "#7d5630", W: "#a87948", d: "#4d341c", S: "#8a8578", s: "#5c574d", Y: "#ffe299", L: "#fff7dc" };
const FLOWER_BOX_P = { K: "#18130e", w: "#8a5f36", W: "#b58550", d: "#593b1f", g: "#487538", G: "#75ab4f", r: "#e86874", y: "#ffe074", b: "#7ec4e8" };
const LUSH_TREE_P = { K: "#131c11", t: "#6b4728", T: "#8c5f36", d: "#244721", g: "#3d6e32", G: "#5e9944", l: "#8ec75b", y: "#c6e37d" };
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
const CLOCK_P = {"K":"#12100e","k":"#1d1a16","S":"#8e8679","s":"#6f685d","h":"#534e46","J":"#38342f","r":"#7c472d","b":"#463524","B":"#6e5134","c":"#9e7342","g":"#d99e4e","Y":"#f6d386","v":"#4b7c6d","V":"#6da491","e":"#141816","E":"#202622","f":"#2f3833","a":"#9e7a42","A":"#e6be72"};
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

/** Crisp Kenmi-style chibi protagonist (16x16): clean 1px outline, 2px dark eyes, crimson scarf, teal cloak. */
export const PLAYER_DOWN = sprite(PLAYER_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhhhhhhhhhK..",
  "..KhhHHhhHHhhK..",
  "..KHSSSSSSSSHK..",
  "..KHSESSSSESHK..",
  "..KHSESSSSESHK..",
  "...KsSSSSSSsK...",
  "...KKFFFFFFKK...",
  "..KBKfFFFFfKBK..",
  "..KBCKCCCCKCBK..",
  "..KSCCCCCCCCSK..",
  "...KCcCCCCcCK...",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const PLAYER_DOWN_STEP = sprite(PLAYER_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhhhhhhhhhK..",
  "..KhhHHhhHHhhK..",
  "..KHSSSSSSSSHK..",
  "..KHSESSSSESHK..",
  "..KHSESSSSESHK..",
  "...KsSSSSSSsK...",
  "...KKFFFFFFKK...",
  "..KBKfFFFFfKBK..",
  ".KSBCKCCCCKCBK..",
  "..KCCCCCCCCCSK..",
  "...KCcCCCCcCK...",
  "...KPPK..KPPK...",
  "...KDDK..KDDK...",
  "...KKKK..KKKK..."
]);

export const PLAYER_UP = sprite(PLAYER_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhhhhhhhhhK..",
  "..KhhhhhhhhhhK..",
  "..KHHhhhhhhHHK..",
  "..KHHHHHHHHHHK..",
  "..KHHHHHHHHHHK..",
  "...KHHHHHHHHK...",
  "...KKFFFFFFKK...",
  "..KBKfFFFFfKBK..",
  "..KBCKCCCCKCBK..",
  "..KCCCCCCCCCCK..",
  "...KCcCCCCcCK...",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const PLAYER_UP_STEP = sprite(PLAYER_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhhhhhhhhhK..",
  "..KhhhhhhhhhhK..",
  "..KHHhhhhhhHHK..",
  "..KHHHHHHHHHHK..",
  "..KHHHHHHHHHHK..",
  "...KHHHHHHHHK...",
  "...KKFFFFFFKK...",
  "..KBKfFFFFfKBK..",
  "..KBCKCCCCKCBK..",
  "..KCCCCCCCCCCK..",
  "...KCcCCCCcCK...",
  "...KPPK..KPPK...",
  "...KDDK..KDDK...",
  "...KKKK..KKKK..."
]);

export const PLAYER_LEFT = sprite(PLAYER_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhhhhhhhhhK..",
  "..KhhHHHHhhhhK..",
  "..KSSSSSSHHHHK..",
  "..KSESSSSHHHHK..",
  "..KSESSSSHHHHK..",
  "...KsSSSSHHHK...",
  "...KKFFFFFfKK...",
  "...KBCFFFFfCK...",
  "...KBCSSCCCCK...",
  "...KCCCCCCCCK...",
  "...KCcCCCCcCK...",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const PLAYER_LEFT_STEP = sprite(PLAYER_P, [
  "...KKKKKKKK.....",
  "..KhhllllhhK....",
  ".KhhhhhhhhhhK...",
  ".KhhHHHHhhhhK...",
  ".KSSSSSSHHHHK...",
  ".KSESSSSHHHHK...",
  ".KSESSSSHHHHK...",
  "..KsSSSSHHHK....",
  "..KKFFFFFfKK....",
  "..KBCFFFFfCK....",
  "..KBCSSCCCCK....",
  "..KCCCCCCCCK....",
  "..KCcCCCCcCK....",
  "..KPPK..KPPK....",
  "..KDDK..KDDK....",
  "..KKKK..KKKK...."
]);

/** Crisp Kenmi-style chibi companion (16x16): flowing long hair, warm shawl & rose cloak. */
export const COMPANION_DOWN = sprite(COMPANION_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhllllllhhK..",
  "..KhhHHhhHHhhK..",
  "..KHSSSSSSSSHK..",
  "..KHSESSSSESHK..",
  "..KHSESSSSESHK..",
  "..KHsSSSSSSsHK..",
  "..KHFFFFFFFFHK..",
  ".KhhBFfFFfFBhhK.",
  ".KHHBCCCCCCBHHK.",
  ".KHKSCCCCCCSKHK.",
  "..KHKCcCCcCKHK..",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const COMPANION_UP = sprite(COMPANION_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhllllllhhK..",
  "..KhhhhhhhhhhK..",
  "..KhhhhhhhhhhK..",
  "..KHHhhhhhhHHK..",
  "..KHHhhhhhhHHK..",
  "..KHHHHHHHHHHK..",
  "..KHFFFFFFFFHK..",
  ".KhhBFFFFFFBhhK.",
  ".KHHBCCCCCCBHHK.",
  ".KHHCCCCCCCCCHK.",
  "..KHKCcCCcCKHK..",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const COMPANION_LEFT = sprite(COMPANION_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhllllllhhK..",
  "..KhhHHHHhhhhK..",
  "..KSSSSSShhhhK..",
  "..KSESSSShhhhK..",
  "..KSESSSShhhhK..",
  "...KsSSSShhhhK..",
  "...KKFFFFhhhhK..",
  "...KBCFFFhhhhK..",
  "...KBCSSChhhhK..",
  "...KCCCCChhhK...",
  "...KCcCCChhK....",
  "....KPPKKPPK....",
  "....KDDKKDDK....",
  "....KKKKKKKK...."
]);

export const COMPANION_DOWN_STEP = sprite(COMPANION_P, [
  "....KKKKKKKK....",
  "...KhhllllhhK...",
  "..KhhllllllhhK..",
  "..KhhHHhhHHhhK..",
  "..KHSSSSSSSSHK..",
  "..KHSESSSSESHK..",
  "..KHSESSSSESHK..",
  "..KHsSSSSSSsHK..",
  "..KHFFFFFFFFHK..",
  ".KhhBFfFFfFBhhK.",
  ".KHHBCCCCCCBHHK.",
  ".KHKSCCCCCCSKHK.",
  "..KHKCcCCcCKHK..",
  "...KPPK..KPPK...",
  "...KDDK..KDDK...",
  "...KKKK..KKKK..."
]);

export const COMPANION_LEFT_STEP = sprite(COMPANION_P, [
  "...KKKKKKKK.....",
  "..KhhllllhhK....",
  ".KhhllllllhhK...",
  ".KhhHHHHhhhhK...",
  ".KSSSSSShhhhK...",
  ".KSESSSShhhhK...",
  ".KSESSSShhhhK...",
  "..KsSSSShhhhK...",
  "..KKFFFFhhhhK...",
  "..KBCFFFhhhhK...",
  "..KBCSSChhhhK...",
  "..KCCCCChhhK....",
  "..KCcCCChhK.....",
  "..KPPK..KPPK....",
  "..KDDK..KDDK....",
  "..KKKK..KKKK...."
]);

export const PLAYER_RIGHT = mirror(PLAYER_LEFT);
export const PLAYER_RIGHT_STEP = mirror(PLAYER_LEFT_STEP);
export const COMPANION_RIGHT = mirror(COMPANION_LEFT);
export const COMPANION_RIGHT_STEP = mirror(COMPANION_LEFT_STEP);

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


/** Warm timber picket fence crafted with 巧物 (16x16). */
export const FENCE_SPRITE = sprite(FENCE_P, [
  "................",
  "................",
  "..KK...KK...KK..",
  ".KllK.KllK.KllK.",
  ".KWWK.KWWK.KWWK.",
  "KKKKKKKKKKKKKKKK",
  "KWWWWWWWWWWWWWWK",
  "KwwwwwwwwwwwwwwK",
  ".KWWK.KWWK.KWWK.",
  ".KwwK.KwwK.KwwK.",
  "KKKKKKKKKKKKKKKK",
  "KwwwwwwwwwwwwwwK",
  "KddddddddddddddK",
  ".KddK.KddK.KddK.",
  ".KKKK.KKKK.KKKK.",
  "................"
]);

/** Crafted warm street lantern on a stone base (16x16). */
export const LANTERN_POST_ITEM_SPRITE = sprite(LANTERN_POST_ITEM_P, [
  ".....KKKKKK.....",
  "....KWWWWWWK....",
  "....KYYLLYYK....",
  "....KYLLLLYK....",
  "....KYYLLYYK....",
  ".....KKKKKK.....",
  "......KWWK......",
  "......KwwK......",
  "......KwwK......",
  "......KddK......",
  ".....KKddKK.....",
  "....KSSSSSSK....",
  "....KssssssK....",
  "...KSSSSSSSSK...",
  "...KKKKKKKKKK...",
  "................"
]);

/** Wooden flower box with vibrant wildflowers (16x16). */
export const FLOWER_BOX_SPRITE = sprite(FLOWER_BOX_P, [
  "................",
  "....KK....KK....",
  "...KrrK..KyyK...",
  "..KgGGgKKgGGgK..",
  "..KGGbbGGrrGGK..",
  "..KggGGggGGggK..",
  ".KKKKKKKKKKKKKK.",
  ".KWWWWWWWWWWWWK.",
  ".KwwwwwwwwwwwwK.",
  ".KWWwWWWWWWwWWK.",
  ".KwwwwwwwwwwwwK.",
  ".KddddddddddddK.",
  "..KddK....KddK..",
  "..KKKK....KKKK..",
  "................",
  "................"
]);

/** Wildflower cluster sprouted on restored grass by 「茂木」 (16x16). */
export const LUSH_FLOWER_SPRITE = sprite(FLOWER_BOX_P, [
  "................",
  "................",
  "....KK..........",
  "...KyyK....KK...",
  "....KgK...KrrK..",
  "...KgGK....KgK..",
  "....Kg....KgGK..",
  ".........KbbK...",
  "..KK......Kg....",
  ".KrrK........... ",
  "..KgK...KK......",
  ".KgGK..KyyK.....",
  "........KgK.....",
  ".......KgGK.....",
  "................",
  "................"
].map(r => r.slice(0, 16)));

/** Cute-Fantasy-style lush green tree grown by 「茂木」 (16x24). */
export const LUSH_TREE_SPRITE = sprite(LUSH_TREE_P, [
  "....KKKKKKKK....",
  "..KKGGllllGGKK..",
  ".KGlllyyylllGGK.",
  ".KGllllyyllllGK.",
  "KGllllGGGGllllGK",
  "KGlllGGGGGGlllGK",
  "KgGGGGGGGGGGGGgK",
  "KgGGllGGGGllGGgK",
  "KgGGGGGggGGGGGgK",
  "KdgGGGGggGGGGgdK",
  "KddggggggggggddK",
  ".KdddggggggdddK.",
  ".KKddddddddddKK.",
  "..KKKddddddKKK..",
  ".....KKttKK.....",
  ".....KtTTtK.....",
  ".....KtTTtK.....",
  ".....KtTTtK.....",
  ".....KttttK.....",
  "....KKtTTtKK....",
  "....KttttttK....",
  "....KKKKKKKK....",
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
  shelf: SHELF_SPRITE,
  fence: FENCE_SPRITE,
  lantern_post: LANTERN_POST_ITEM_SPRITE,
  flower_box: FLOWER_BOX_SPRITE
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

/** The Central Great Bell: a weathered bronze bell hanging from a stone-iron gantry beside a giant dark LED display screen. */
export const CLOCK_TOWER_SPRITE = sprite(CLOCK_P, [
  "................................................................................................",
  "................................................................................................",
  "................................................................................................",
  "................................................................................................",
  "...KKKKKKKKKKK..........................KKKKKKKKKKK.............................................",
  "...KSSSSSSSSSK..........................KSSSSSSSSSK.............................................",
  "...KsssssssssK..........................KsssssssssK.............................................",
  "...KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.............................................",
  "....KSSssshKSSSSKSSSSKSSSSKSSSSKSSSSKSSSSKKSssshJK..............................................",
  "....KSSssshKssssKssssKssssKssssKssssKssssKKSssshJK..............................................",
  "....KhhhhhhKJJSJKJJSJKJJSKKKKKJKJJSJKJJSJKKhhhhhJK..............................................",
  "....KSSssshKJJrJKJJrJKJJKhhhccKKJJrJKJJrJKKSssshJK..............................................",
  "....KcSssshKkkkkKkkkkKkKhhKkkccKkkkkKkkkkKKSssshJK..............................................",
  "....KSSssshKKKKKKKKKKKKhhKKKKKccKKKKKKKKKKKSssshJK..............................................",
  "....KSSssshJK.........KhhKhhhKccK........KSSssshJK..............................................",
  "....KSSssshJK.........KhhKhShKccK........KSSssshJK..............................................",
  "....KcSssshJK..........hhKhhcKcc.........KcSssshJK..............................................",
  "....KhhhhhhJK..........KhKhhhKcK.........KhhhhhhJK..............................................",
  "....KSSssshJK...........KKhhhKK..........KSSssshJK..............................................",
  "....KSSssshJK..........KKKKKKKKK.........KSSssshJK..............................................",
  "....KcSssshJK.........KkbbBBccgYK........KcSssshJK......KKKK......................KKKK..........",
  "....KSSssshJK........KkbbbBBccggYK.......KSSssshJK......KssK......................KssK..........",
  "....KSSssshJK.......KkkbbbBBBccggYK......KSSssshJK......KssK......................KssK..........",
  "....KSSssshJK......KkkbbbbBBBccggYYK.....KSSssshJKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..",
  "....KchhhhhJK......KKKKKKcccccYYYYYK.....KchhhhhJKSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSkK..",
  "....KSSssshJK......KkkkkkkkkkkkkgggK.....KSSssshJKSssKsssssKsssssKsssssKsssssKsssssKsssssKsskK..",
  "....KSSssshJK......KkkbbbBBBBccggYYK.....KSSssshJKSJKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKJkK..",
  "....KSSssshJK......KkkbbbBBBBccggYYK.....KSSssshJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KcSssshJK......KkkvbbBBBBccgggYK.....KcSssshJKSJKefefeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJK.....KkkkVbbBBBBccgggYYK....KSSssshJKSJKeefefeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KSSssshJK.....KkkkVbbBBBBccgggYYK....KSSssshJKSJKeEefefeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KhhhhhhJK.....KkkbVvbBBBBccgggYYK....KhhhhhhJKSJKeeeefefeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KcSssshJK.....KkkbVbbBBBBcccggYYK....KcSssshJKSJKeEeEefeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJK.....KkkbbbbBBBBcccggYYK....KSSssshJKSJKeeeeeefeeefefefefeeefefefefeeeeeeeeeeKJkK..",
  "....KSSssshJK.....KkkbbbbBBBBcccggYYK....KSSssshJKSJKeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJK....KkkkbbbbBBvBcccggYYYK...KSSssshJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KcSssshJK....KkkkbbbbBvVBcccgggYYK...KcSssshJKSJKeEeEeEeEaaaEeEeEeEeEeEeEeEaaaEeEeEeEeKJkK..",
  "....KSSssshJK....KkkkbbbbBBVBcccgggYYK...KSSssshJKSJKeeeeeeeeaeeeeeeeeeeeeeeeeeeeaeeeeeeeeKJkK..",
  "....KhhhhhhJK....KkkkbbbbBvVBcccgggYYK...KhhhhhhJKSJKeEeEeEeEaEeEeEeEeEaEeEeEeEeEaEeEeEeEeKJkK..",
  "....KSSssshJK...KkkkbbbbbBBVBcccgggYYYK..KSSssshJKSJKeeeeeeeeaeeeeeeeeaAaeeeeeeeeaeeeeeeeeKJkK..",
  "....KcSssshJK...KkkkbbbbbBBBBcccgggYYYK..KcSssshJKSJKeEeEeEeEAEeEeEaaaAYAaaaEeEeEAEeEeEeEeKJkK..",
  "....KSSssshJK...KKKKKKKKccccccYYYYYYYYK..KSSssshJKSJKeeeeeeeeaeeeeeeeeaAaeeeeeeeeaeeeeeeeeKJkK..",
  "....KSSssshJK...KkkkkkkkkkkkkkkkkgggggK..KSSssshJKSJKeEeEeEeEaEeEeEeEeEaEeEeEeEeEaEeEeEeEeKJkK..",
  "....KSSssshJK..KkkkkbbbbbBBBBccccgggYYYK.KSSssshJKSJKeeeeeeeeaeeeeeeeeeeeeeeeeeeeaeeeeeeeeKJkK..",
  "....KcSssshJK..KkkkbbbbbbBBBBccccgggYYYK.KcSssshJKSJKeEeEeEeEaaaEeEeEeEeEeEeEeEaaaEeEeEeEeKJkK..",
  "....KhhhhhhJK..KkkkbbbbvBBBBBccccgggYYYK.KhhhhhhJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KSSssshJK.KkkkkbvvVVVBBBBccccggggYYYKKSSssshJKSJKeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJK.KkkkkbbVVVVvBBBccccggggYYYKKSSssshJKSJKeeeeeeeeeefefefefeeefefefefeeeeeeeeeeKJkK..",
  "....KcSssshJK.KBBBBBBBBBgggggggYYYYYYYYYKKcSssshJKSJKeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJKKbbbbbbbbcccccccccccggggggggKSSssshJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KSSssshJKKkkkkkkkkkkkkkkkkkkkkkkkkkkkKSSssshJKSJKeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJKKkkkkkkkkkkkkkkkkkkkkkkkkkkkKSSssshJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KchhhhhJKKccccccccckkkJJJkkkYYYYYYYYYKKhhhhhJKSJKeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeEeKJkK..",
  "....KSSssshJKKkkkkkkkkkcggJbJgggkkkkkkkkkKSSssshJKSJKeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeKJkK..",
  "....KSSssshJK.KkkkkkkkkkkkJJckkkkkkkkkkkKKSSssshJKSJKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKJkK..",
  "....KSSssshJK..KbbbbbbkkkkJJJkcccccccccK.KSSssshJKSJJrJJJJJrJJJJJrJJJJJrJJJJJrJJJJJrJJJJJrJJkK..",
  "....KcSssshJK....KbbbbkkkkJKJkcccccccK...KcSssshJKkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkK..",
  "....KSSssshJK........KKKKKbcgKKKKK.......KSSssshJKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..",
  "....KSSssshJK............bbcgg...........KSSssshJKJJrJJJJJrJJJJJrJJJJJrJJJJJrJJJJJrJJJJJrJJJK...",
  "....KhhhhhhJK...........KbbcggK..........KhhhhhhJKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK...",
  "....KcSssshJK............bbccc...........KcSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK............KbccK...........KSSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK..............K.............KSSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK..............K.............KSSssshJK..........KShhJK...............KShhJK.........",
  "....KcSssshJK............................KcSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK............................KSSssshJK..........KShhJK...............KShhJK.........",
  "....KhhhhhhJK............................KhhhhhhJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK............................KSSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK............................KSSssshJK..........KShhJK...............KShhJK.........",
  "....KSSssshJK............................KSSssshJK..........KShhJK...............KShhJK.........",
  "..KKKKKKKKKKKKK........................KKKKKKKKKKKKK........KShhJK...............KShhJK.........",
  "..KSSSSSSSSSSSK........................KSSSSSSSSSSSK.......KKKKKKKK.............KKKKKKKK........",
  "..KsssssssssssK........................KsssssssssssK.......KSSSSSSK.............KSSSSSSK........",
  "..KhhhhhhhhhhhK........................KhhhhhhhhhhhK.......KssssssK.............KssssssK........",
  "..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK....",
  "..KSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSJSSSSSSSSSSK....",
  "..KsssssssJsssssssssJsssssssssJsssssssssJsssssssssJsssssssssJsssssssssJsssssssssJssssssssssK....",
  "..KJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJK....",
  "..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK....",
  "................................................................................................"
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


const RESIDENT_TEA_P = { K: "#14100d", H: "#a8a095", h: "#d8d0c4", S: "#f5d4b0", s: "#d4a47c", E: "#1a1410", C: "#7d4f32", c: "#54331f", A: "#e6dbc4", P: "#2b2722", Y: "#ffe299" };
const RESIDENT_WATCH_P = { K: "#121114", H: "#525866", h: "#858e9e", S: "#f2d0ac", s: "#cfa078", E: "#18181f", G: "#d9b466", C: "#3a4d5c", c: "#25333d", P: "#23262c" };
const RESIDENT_LAMP_P = { K: "#14100e", H: "#5c3b28", h: "#8f5f42", S: "#f8d8b4", s: "#d6a67e", E: "#1a1210", C: "#446e5a", c: "#2a4739", Y: "#ffe299", W: "#fff7dc", P: "#282b2e" };
const RESIDENT_BUSKER_P = { K: "#141016", H: "#362a3d", h: "#634f70", S: "#f5d4b0", s: "#d4a47c", E: "#1a131f", C: "#8c4654", c: "#5c2b35", W: "#c4945a", w: "#8a6234", P: "#26232b" };

export const RESIDENT_SPRITES = {
  teahouse_keeper: sprite(RESIDENT_TEA_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHHHHHHHHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KCCCCCCCCK...",
    "..KCAAAAAAAAcK..",
    "..KCAAYAAAAAcK..",
    "..KCAAAAAAAAcK..",
    "..KCCAAAAAAccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  watchmaker: sprite(RESIDENT_WATCH_P, [
    "...KKKKKKKKKK...",
    "..KHHHHHHHHHHK..",
    ".KHHHHHHHHHHHHK.",
    "..KhhKKKKKKhhK..",
    "..KSSGSSSSGSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KCCCCCCCCK...",
    "..KCCCCGGCCCCK..",
    "..KCCCCGGCCCcK..",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  lamplighter: sprite(RESIDENT_LAMP_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KCCCCCCCCK...",
    "..KCCCCCCCCcKYK.",
    "..KCCCCCCCCcKWK.",
    "..KCCCCCCCCcKYK.",
    "..KCCCccccccKKK.",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  busker: sprite(RESIDENT_BUSKER_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KCCCCCCCCK...",
    "..KCCCWWCCCCcK..",
    "..KCCWWwWCCCcK..",
    "..KCCWwWWCCccK..",
    "..KCCCWWccccKK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ])
} as const;

const ZODIAC_RAT_P = { K: "#121012", M: "#a8a39b", m: "#7a756e", E: "#1c1214", C: "#4a4642", c: "#2e2c29", Y: "#e5c176", P: "#201e1c" };
const ZODIAC_RABBIT_P = { K: "#121014", M: "#ece6dc", m: "#bfb6a8", E: "#b53c48", C: "#46525c", c: "#2b343b", Y: "#e5c176", P: "#1e2226" };
const ZODIAC_DI_GOAT_P = { K: "#140c0e", M: "#dcd2c2", m: "#9c907f", H: "#8c6b42", E: "#e64a4a", C: "#7d262b", c: "#4d1519", Y: "#e8be74", P: "#1c1416" };
const ZODIAC_SNAKE_P = { K: "#0e1412", M: "#7cb89a", m: "#4a7a63", E: "#f5d76e", C: "#243b38", c: "#152422", Y: "#9be8c2", P: "#141c1c" };
const ZODIAC_PIG_P = { K: "#181014", M: "#e8b4b8", m: "#b87c82", E: "#241418", C: "#6e3b46", c: "#45222a", Y: "#f2ca74", P: "#24181c" };
const ZODIAC_DI_HORSE_P = { K: "#121016", M: "#c79e72", m: "#8c6540", H: "#36241c", E: "#7ad6ff", C: "#2c3d59", c: "#1a2538", Y: "#ffe08a", P: "#181c26" };

const ALLY_SCOUT_P = { K: "#121010", H: "#4a3c2e", h: "#7d654d", S: "#f5d4b0", s: "#d4a47c", E: "#1a1410", C: "#4e6b58", c: "#2f4537", F: "#d6a45c", P: "#26282a" };
const ALLY_GUARD_P = { K: "#101014", H: "#2a2b30", h: "#4e525c", S: "#f0cca6", s: "#c7986e", E: "#141418", C: "#6e4236", c: "#452720", F: "#9ba3ab", P: "#202229" };
const ALLY_DOC_P = { K: "#121418", H: "#2c384a", h: "#526785", S: "#f8dcc0", s: "#d6ae8a", E: "#181d26", C: "#cfd8de", c: "#8f9ca6", F: "#6496b8", P: "#242c36" };
const ALLY_FERRY_P = { K: "#101418", H: "#384654", h: "#5c7084", S: "#ecc49c", s: "#c29268", E: "#141820", C: "#c79a44", c: "#8f6928", F: "#4a6c82", P: "#1e262e" };
const ALLY_BOOK_P = { K: "#141018", H: "#3a2942", h: "#644873", S: "#f8dec4", s: "#d6ae8e", E: "#1c1420", C: "#6e4b7d", c: "#472e52", F: "#e8c87a", P: "#241c2a" };

export const ALLY_SPRITES = {
  "ally:ash_scout": sprite(ALLY_SCOUT_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KFFFFFFFFK...",
    "..KCCCCCCCCCCK..",
    "..KCCFFCCCCCCK..",
    "..KCCCCCCCCCcK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "ally:iron_guard": sprite(ALLY_GUARD_P, [
    "...KKKKKKKKKK...",
    "..KHHHHHHHHHHK..",
    "..KHhhhhhhhhHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "..KCCCCCCCCCCK..",
    ".KCCCCCCCCCCCCK.",
    ".KCCCFFCCCCCCFK.",
    ".KCCCFFCCCCCCFK.",
    ".KCCCCCCCCCCcFK.",
    "..KCCcccccccKKK.",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ]),
  "ally:quiet_doctor": sprite(ALLY_DOC_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KCCCCCCCCK...",
    "..KCCCCFFCCCCK..",
    "..KCCCCFFCCCcK..",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "..KCCCCCCCCCCK..",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "ally:ferryman": sprite(ALLY_FERRY_P, [
    "...KKKKKKKKKK...",
    "..KHHHHHHHHHHK..",
    ".KHHhhhhhhhhHHK.",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "..KCCCCCCCCCCK..",
    ".KCCCCFFFFCCCCK.",
    ".KCCCCFFFFCCCcK.",
    ".KCCCCCCCCCCccK.",
    "..KCCcccccccccK.",
    "..KCCCCCCCCCCK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "ally:bookkeeper": sprite(ALLY_BOOK_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KFFFFFFFFK...",
    "..KCCCCCCCCCCK..",
    "..KCCCFFCCCCCcK.",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ])
} as const;

// Canon Celestial Zodiacs (天级生肖) are PURE HUMANS — no animal heads or masks!
const TIAN_GOAT_HUMAN_P = { K: "#121014", H: "#1f1d24", h: "#383440", S: "#f5dbc4", s: "#d1ae90", E: "#1c1824", C: "#ece8e0", c: "#bfb8aa", Y: "#e6be68", P: "#26232b" };
const TIAN_HORSE_HUMAN_P = { K: "#141016", H: "#c8cbd4", h: "#e8ebf2", S: "#ebd5c3", s: "#c4a790", E: "#2b1620", C: "#3a283d", c: "#241826", F: "#6b4b70", P: "#1a141c" };

export const ZODIAC_HOST_SPRITES = {
  "rustyard:ren_rat": sprite(ZODIAC_RAT_P, [
    "..KK........KK..",
    ".KMMK..KK..KMMK.",
    ".KmMMKMMMMKMMmK.",
    "..KMMMMMMMMMMK..",
    "..KMMEMMMMEMMK..",
    "..KMMMMMMMMMMK..",
    "...KmMMMMMMmK...",
    "...KCCCCCCCCK...",
    "..KCCCCYYCCCCK..",
    "..KCCCCYYCCCcK..",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "rustyard:ren_rabbit": sprite(ZODIAC_RABBIT_P, [
    "...KK......KK...",
    "...KMK....KMK...",
    "...KMK....KMK...",
    "...KMmKKKKmMK...",
    "..KMMMMMMMMMMK..",
    "..KMMEMMMMEMMK..",
    "..KMMMMMMMMMMK..",
    "...KCCCCCCCCK...",
    "..KCCCCYYCCCCK..",
    "..KCCCCCCCCCCK..",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "rustyard:di_goat": sprite(ZODIAC_DI_GOAT_P, [
    ".KKK........KKK.",
    "KHHHK..KK..KHHHK",
    ".KHHKMMMMMMKHHK.",
    "..KMMMMMMMMMMK..",
    "..KMMEMMMMEMMK..",
    "..KmMMMMMMMMmK..",
    "...KmmMMMMmmK...",
    "..KCCCCCCCCCCK..",
    ".KCCCCYYYYCCCCK.",
    ".KCCCCYCCYCCCcK.",
    ".KCCCCCCCCCCccK.",
    "..KCCcccccccccK.",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ]),
  // 天羊（纯人形 · 冷峻白衣青年，无羊角无兽首）
  "rustyard:tian_goat": sprite(TIAN_GOAT_HUMAN_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHHhhhhhhHHK..",
    "..KHSSSSSSSSHK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KSSssssSSK...",
    "..KCCYYYYYYCCK..",
    ".KCCCYCCCCYCCCK.",
    ".KCCCCCCCCCCccK.",
    ".KCCCCYCCYCCccK.",
    "..KCCccccccCCK..",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ]),
  // 天马（纯人形 · 银发老妇人，深紫暗纹长袍，无马头无面具）
  "mistport:tian_horse": sprite(TIAN_HORSE_HUMAN_P, [
    ".....KKKKKK.....",
    "....KHHHHHHK....",
    "...KHHhhhhHHK...",
    "..KHHSSSSSSHHK..",
    "..KSSESSSSESsK..",
    "..KSSsSSSSsSsK..",
    "...KFFFFFFFFK...",
    "..KCFCCCCCCFCK..",
    ".KCCFCCCCCCFCCK.",
    ".KCCCCCCCCCCccK.",
    ".KCCCccccccCCCK.",
    ".KCCCCCCCCCCccK.",
    "..KCCccccccCCK..",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ]),
  "rainport:ren_snake": sprite(ZODIAC_SNAKE_P, [
    "....KKKKKKKK....",
    "...KMMMMMMMMK...",
    "..KMmMMMMMMmMK..",
    "..KMMEMMMMEMMK..",
    "..KMMMMMMMMMMK..",
    "...KmMMMMMMmK...",
    "....KYY..YYK....",
    "...KCCCCCCCCK...",
    "..KCCCCYYCCCCK..",
    "..KCCCCYYCCCcK..",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  "rainport:ren_pig": sprite(ZODIAC_PIG_P, [
    "..KK........KK..",
    ".KMMKKKKKKKKMMK.",
    ".KMMMMMMMMMMMMK.",
    ".KMMEMMMMMMEMMK.",
    ".KMMMMmMMmMMMMK.",
    "..KMMmMMMMmMMK..",
    "...KmMMMMMMmK...",
    "..KCCCCCCCCCCK..",
    ".KCCCCYYYYCCCCK.",
    ".KCCCCYYYYCCCcK.",
    ".KCCCCCCCCCCccK.",
    "..KCCcccccccccK.",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ]),
  "rainport:di_horse": sprite(ZODIAC_DI_HORSE_P, [
    "..KK..KKKK..KK..",
    "..KMKHHHHHHKMK..",
    "...KMMMMMMMMK...",
    "..KMMEMMMMEMMK..",
    "..KMMMMMMMMMMK..",
    "..KmMMMMMMMMmK..",
    "...KmmMMMMmmK...",
    "..KCCCCCCCCCCK..",
    ".KCCCCYYYYCCCCK.",
    ".KCCCCYCCYCCCcK.",
    ".KCCCCCCCCCCccK.",
    "..KCCcccccccccK.",
    "..KCCCCCCCCCCK..",
    "...KPPP..PPPK...",
    "...KPPP..PPPK...",
    "...KKKK..KKKK..."
  ])
} as const;

export const ANCHOR_SPRITES = {
  unlit: ANCHOR_SPRITE,
  lit: ANCHOR_LIT_SPRITE
} as const;

const FACTION_JIDAO_P = { K: "#140a0c", H: "#2c1618", h: "#592226", S: "#f2cfb0", s: "#c99b78", E: "#ff5c4a", C: "#8f2222", c: "#541112", F: "#f0b458", P: "#1c1214" };
const FACTION_TTK_P = { K: "#101614", H: "#d9e3dc", h: "#f2f7f4", S: "#f7dcc4", s: "#d4ae90", E: "#24473b", C: "#dce8e0", c: "#9eb8a8", F: "#7fd4b4", P: "#263630" };
const FACTION_CAT_P = { K: "#121018", H: "#362b4a", h: "#5b487d", S: "#f2d8c2", s: "#c9a68b", E: "#e6c665", C: "#2d263b", c: "#1a1524", F: "#b896e8", P: "#181420" };

export const FACTION_NPC_SPRITES = {
  jidao: sprite(FACTION_JIDAO_P, [
    "...KKKKKKKKKK...",
    "..KHHHHHHHHHHK..",
    "..KHhhhhhhhhHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "..KCCCCCCCCCCK..",
    ".KCCCCFFFFCCCCK.",
    ".KCCFFCCCCFFCCK.",
    ".KCCCCCCCCCCccK.",
    "..KCCcccccccccK.",
    "..KCCCCCCCCCCK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  tiantangkou: sprite(FACTION_TTK_P, [
    "....KKKKKKKK....",
    "...KHHHHHHHHK...",
    "..KHhhhhhhhhHK..",
    "..KHHSSSSSSHHK..",
    "..KSSSSSSSSSSK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KFFFFFFFFK...",
    "..KCCCCCCCCCCK..",
    "..KCCCCFFCCCCK..",
    "..KCCCCFFCCCcK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ]),
  cat_guild: sprite(FACTION_CAT_P, [
    "..KK........KK..",
    ".KHHKKKKKKKKHHK.",
    ".KHhhhhhhhhhhHK.",
    "..KHHSSSSSSHHK..",
    "..KSSESSSSESsK..",
    "..KSSSSSSSSSsK..",
    "...KFFFFFFFFK...",
    "..KCCCCCCCCCCK..",
    "..KCCCFFCCCCCcK.",
    "..KCCCCCCCCccK..",
    "..KCCCcccccccK..",
    "...KCCCCCCCCK...",
    "...KCCCCCCCCK...",
    "....KPP..PPK....",
    "....KPP..PPK....",
    "....KKK..KKK...."
  ])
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
  ...Object.values(RESIDENT_SPRITES),
  ...Object.values(ALLY_SPRITES),
  ...Object.values(FACTION_NPC_SPRITES),
  ...Object.values(ZODIAC_HOST_SPRITES),
  FLOOR_SPRITE_B,
  DOOR_SPRITE,
  ARCH_DOOR_SPRITE,
  STAIRS_DOOR_SPRITE,
  WATER_SPRITE_B,
  LUSH_FLOWER_SPRITE,
  LUSH_TREE_SPRITE,
  PLAYER_DOWN, PLAYER_UP, PLAYER_LEFT, PLAYER_DOWN_STEP, PLAYER_LEFT_STEP,
  PLAYER_RIGHT, PLAYER_RIGHT_STEP,
  COMPANION_DOWN, COMPANION_UP, COMPANION_LEFT, COMPANION_RIGHT
];
