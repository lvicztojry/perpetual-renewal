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
  { id: "rustyard:mid", templateId: "rustyard", x: 48, y: 26, name: "血锈集会锚点", where: "外域一 · 地羊集会坪西侧" }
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
