/**
 * 传送锚点。数据文件，不 import React/DOM/Node，进 `tests/world-areas.mjs`
 * 的裸 VM。锚点是区域地面上的一块标记：走到跟前点亮一次，之后就能用「跃迁」
 * 在已点亮的锚点之间移动。
 *
 * `(x, y)` 是锚点占地**底部**的格；画出来的立牌占 `(x, y-1)` 与 `(x, y)`，
 * 但两格都可走，锚点不挡路。
 */
export type WorldAnchor = {
  /** `<templateId>:<slug>`，存档里只记这个字符串。 */
  id: string;
  templateId: string;
  /** Bottom tile of the marker. */
  x: number;
  y: number;
  name: string;
  /** What the panel says under the name. */
  where: string;
};

export const ANCHORS: WorldAnchor[] = [
  { id: "oldcity:west", templateId: "oldcity", x: 6, y: 24, name: "西阶锚点", where: "旧城环 · 西阶" },
  { id: "oldcity:cabin", templateId: "oldcity", x: 14, y: 17, name: "小屋前锚点", where: "旧城环 · 起始小屋门前" },
  { id: "oldcity:station", templateId: "oldcity", x: 47, y: 13, name: "车站前锚点", where: "旧城环 · 旧车站门前" },
  { id: "oldcity:ring", templateId: "oldcity", x: 35, y: 23, name: "巨钟广场锚点", where: "旧城环 · 巨钟南" },
  { id: "oldcity:rail", templateId: "oldcity", x: 40, y: 10, name: "断轨月台锚点", where: "旧城环 · 北面月台" },
  { id: "oldcity:east", templateId: "oldcity", x: 60, y: 24, name: "候车亭锚点", where: "旧城环 · 东面" },
  { id: "oldcity:canal", templateId: "oldcity", x: 36, y: 38, name: "渠南锚点", where: "旧城环 · 水渠南岸" },
  { id: "rustyard:gate", templateId: "rustyard", x: 6, y: 26, name: "锈铁外域西门锚点", where: "外域一 · 锈铁仓库区西门" },
  { id: "rustyard:mid", templateId: "rustyard", x: 48, y: 26, name: "血锈集会锚点", where: "外域一 · 地羊集会坪西侧" },
  { id: "rustyard:furnace", templateId: "rustyard", x: 103, y: 39, name: "赤红熔炉锚点", where: "外域一 · 极东熔炉庭院" },
  { id: "rainport:pier", templateId: "rainport", x: 7, y: 27, name: "黄门雨棚锚点", where: "外域二 · 沉雨黄门镇西码头" },
  { id: "rainport:bridge", templateId: "rainport", x: 52, y: 27, name: "退水闸桥锚点", where: "外域二 · 沉雨镇东岸高架口" },
  { id: "rainport:lighthouse", templateId: "rainport", x: 110, y: 60, name: "深海灯塔锚点", where: "外域二 · 东南灯塔岬角" },
  { id: "mistport:quay", templateId: "mistport", x: 8, y: 50, name: "迷雾西码头锚点", where: "外域三 · 迷雾沉船港西口" },
  { id: "mistport:lighthouse", templateId: "mistport", x: 76, y: 50, name: "迷雾灯塔岛锚点", where: "外域三 · 中心灯塔岛" },
  { id: "mistport:drydock", templateId: "mistport", x: 118, y: 76, name: "风暴干船坞锚点", where: "外域三 · 东南干船坞" },
  { id: "mistport:altar", templateId: "mistport", x: 142, y: 50, name: "凌波高台锚点", where: "外域三 · 极东天马高台前" },
  { id: "ashpit:camp", templateId: "ashpit", x: 8, y: 50, name: "矿坑西营锚点", where: "外域四 · 炽灰矿坑西口" },
  { id: "ashpit:hub", templateId: "ashpit", x: 76, y: 50, name: "熔渣枢纽锚点", where: "外域四 · 炽灰矿坑中央" },
  { id: "ashpit:ring", templateId: "ashpit", x: 118, y: 76, name: "环形密室锚点", where: "外域四 · 东南环形矿道" },
  { id: "ashpit:hall", templateId: "ashpit", x: 142, y: 50, name: "四情赌厅锚点", where: "外域四 · 极东地下赌厅前" },
  { id: "deadwood:outpost", templateId: "deadwood", x: 8, y: 50, name: "枯林哨口锚点", where: "外域五 · 枯林猎场西口" },
  { id: "deadwood:canyon", templateId: "deadwood", x: 76, y: 50, name: "独木桥峡锚点", where: "外域五 · 中央独木桥峡谷" },
  { id: "deadwood:yard", templateId: "deadwood", x: 118, y: 76, name: "刑官拔河锚点", where: "外域五 · 东南道城刑官场" },
  { id: "deadwood:dais", templateId: "deadwood", x: 142, y: 50, name: "仓颉棋台锚点", where: "外域五 · 极东红门书台前" }
];

export function anchorsOf(templateId: string): WorldAnchor[] {
  return ANCHORS.filter(anchor => anchor.templateId === templateId);
}

export function anchorById(id: string): WorldAnchor | null {
  return ANCHORS.find(anchor => anchor.id === id) ?? null;
}

/** The marker covers its bottom tile and the tile above it. */
export function anchorAt(templateId: string, x: number, y: number): WorldAnchor | null {
  return anchorsOf(templateId).find(anchor =>
    anchor.x === x && (anchor.y === y || anchor.y - 1 === y)) ?? null;
}
