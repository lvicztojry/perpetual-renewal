/**
 * Pure item catalog for `/world`. No React/DOM/Node imports so VM tests can load it.
 */
import type { WorldItemId } from "./types";

export type ItemCategory = "key" | "tool" | "material" | "furniture";
export type ItemRarity = "common" | "uncommon" | "rare";

export type WorldItemMeta = {
  id: WorldItemId;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  description: string;
  source: string;
  placeable: boolean;
};

export const ITEM_CATEGORIES: { id: "all" | ItemCategory; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "key", label: "关键" },
  { id: "tool", label: "工具" },
  { id: "material", label: "材料" },
  { id: "furniture", label: "家具" }
];

export const ITEM_CATALOG: Record<WorldItemId, WorldItemMeta> = {
  fixed_lamp: {
    id: "fixed_lamp",
    name: "修好的灯",
    category: "key",
    rarity: "rare",
    description: "重新点亮的旧站台灯，暖光稳稳照出前路。放到旧城广场中央的灯座上，可推开北面的山门。",
    source: "在旧车站用「巧物」修理坏掉的站台灯，或完成「旧车站的夜」遭遇获得。",
    placeable: true
  },
  broken_lamp: {
    id: "broken_lamp",
    name: "坏掉的站台灯",
    category: "key",
    rarity: "uncommon",
    description: "玻璃罩裂了一道缝，灯芯却还留着余温。看懂它的结构后，用零件与「巧物」就能修好。",
    source: "旧车站北侧站台角落。",
    placeable: true
  },
  parts: {
    id: "parts",
    name: "零件",
    category: "material",
    rarity: "uncommon",
    description: "从旧站台灯拆看结构时留下的铜片与灯丝，刚好够修好一盏灯。",
    source: "在旧车站调查坏掉的站台灯并「看懂它的结构」。",
    placeable: false
  },
  stone: {
    id: "stone",
    name: "石块",
    category: "tool",
    rarity: "common",
    description: "沉实平整的旧城石块，可铺在浅水或塌陷的断路上充当垫脚石。",
    source: "使用回响「原物」凭空造出，或在旧城残巷、旧城环地面拾取。",
    placeable: true
  },
  plank: {
    id: "plank",
    name: "桥板",
    category: "tool",
    rarity: "uncommon",
    description: "厚实的旧枕木板，铺在水沟或断桥缺口上就能稳稳走过去。",
    source: "旧车站南岸与旧城环水渠南岸。",
    placeable: true
  },
  timber: {
    id: "timber",
    name: "旧木料",
    category: "material",
    rarity: "uncommon",
    description: "带着木纹香气的干爽木料，配合箱盖内侧的图样，可在自己的房间里用「巧物」拼出一张木桌。",
    source: "在旧车站拆解回收木箱。",
    placeable: false
  },
  crate: {
    id: "crate",
    name: "木箱",
    category: "furniture",
    rarity: "common",
    description: "装过杂物的旧木箱。旧车站里的木箱盖子内侧还画着木桌结构图。",
    source: "起始小屋、旧车站与旧城残巷。",
    placeable: true
  },
  crafted_table: {
    id: "crafted_table",
    name: "拼好的木桌",
    category: "furniture",
    rarity: "rare",
    description: "亲手用旧木料拼合的木桌。摆在自己的房间里，就能请同行的人坐下来一起吃顿暖饭。",
    source: "在自建房间用「巧物」消耗旧木料制作。",
    placeable: true
  },
  table: {
    id: "table",
    name: "桌子",
    category: "furniture",
    rarity: "common",
    description: "起始小屋里留下的旧木桌，桌角磨得很圆润。",
    source: "起始小屋。",
    placeable: true
  },
  shelf: {
    id: "shelf",
    name: "木架",
    category: "furniture",
    rarity: "common",
    description: "靠墙立着的储物木架，摆着几本翻旧的册子。",
    source: "起始小屋。",
    placeable: true
  },
  bed: {
    id: "bed",
    name: "床",
    category: "furniture",
    rarity: "common",
    description: "一张铺着旧灰蓝被褥的木床，是你醒来的地方。",
    source: "起始小屋。",
    placeable: true
  },
  bench: {
    id: "bench",
    name: "长椅",
    category: "furniture",
    rarity: "common",
    description: "后山草坡上的木长椅，坐在这里能望见整座旧城。",
    source: "后山草坡。",
    placeable: true
  },
  fence: {
    id: "fence",
    name: "木篱笆",
    category: "furniture",
    rarity: "uncommon",
    description: "用旧木料搭起的温暖木篱笆，可以围出一片属于自己的院落。",
    source: "使用「原物」造出旧木料，再用「巧物」打造。",
    placeable: true
  },
  lantern_post: {
    id: "lantern_post",
    name: "暖光路灯",
    category: "tool",
    rarity: "rare",
    description: "木柱与石座托起的一盏暖光路灯，摆在废土与广场上能驱散暗沉。",
    source: "使用「原物」造出旧木料与石块，再用「巧物」打造。",
    placeable: true
  },
  flower_box: {
    id: "flower_box",
    name: "花木箱",
    category: "furniture",
    rarity: "uncommon",
    description: "盛着新泥与野花的木质花箱，让荒凉的石板街角焕发生机。",
    source: "使用「原物」造出旧木料，再用「巧物」打造。",
    placeable: true
  }
};

const FALLBACK_META = (itemId: string): WorldItemMeta => ({
  id: itemId as WorldItemId,
  name: "未知物件",
  category: "tool",
  rarity: "common",
  description: "在终焉之地拾起的一件寻常物件。",
  source: "终焉之地。",
  placeable: true
});

export function itemMeta(itemId: string): WorldItemMeta {
  return Object.hasOwn(ITEM_CATALOG, itemId)
    ? ITEM_CATALOG[itemId as WorldItemId]
    : FALLBACK_META(itemId);
}
