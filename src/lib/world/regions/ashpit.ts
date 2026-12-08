/**
 * 外域四 · 炽灰矿坑（160×100 格，第三卷《青龙舆图与八根「针」》第五章 · 七大差异化探索子区域）。
 *
 * 穿过外域三「迷雾沉船港」极东海门即可抵达。
 * 全图 16,000 格，涵盖 7 片地貌分明的大面积探索区、4 座传送锚点、5 场原著经典生肖局（前四根「针」+ 白羊徒弟地羊）与 24 个大世界探索点：
 *   1. 西区 · 矿坑西营地（入口安全区、锚点 (8,50)、猫队先遣官钱五 (15,50)）
 *   2. 西北 · 朔望月矿井（月相露天矿道、申猴·《朔望月》(28,18)）
 *   3. 北区 · 铁笼斗技场（双层玻璃房与铁丝擂台、酉鸡·《兵器牌》(76,18)）
 *   4. 中央 · 炽灰熔渣枢纽（四向矿轨交汇、锚点 (76,50)、天堂口情报点）
 *   5. 西南 · 玻璃房旧驿（四格隔音玻璃屋群、戌狗摆烂狗·《灾厄年》(30,80)）
 *   6. 东南 · 环形矿道密室（锚点 (118,76)、六房环形石廊、巳蛇·《少数与多数》(118,82)）
 *   7. 极东 · 地下四情赌厅（锚点 (142,50)、白羊徒弟地羊·《四情扇》(148,50)、东门通往枯林猎场）
 */
import type { AreaTemplate } from "../atlas";

function buildAshpitGrid(): string[] {
  const W = 160;
  const H = 100;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("a"));

  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
      }
    }
  };

  // Outer sky frame + perimeter canyon rock wall
  fill(0, 0, W - 1, 0, " ");
  fill(0, H - 1, W - 1, H - 1, " ");
  fill(0, 0, 0, H - 1, " ");
  fill(W - 1, 0, W - 1, H - 1, " ");
  fill(1, 1, W - 2, 1, "#");
  fill(1, H - 2, W - 2, H - 2, "#");
  fill(1, 1, 1, H - 2, "#");
  fill(W - 2, 1, W - 2, H - 2, "#");

  // ---- Main East-West Ore Rail Causeway (y 48..52, x 2..157) ----
  fill(2, 48, 157, 52, "c");
  // West Gate back to Mistport
  g[50][1] = "D";
  // East Gate forward to Deadwood (Chapter 6)
  g[50][158] = "D";

  // ---- Zone 1: West Ash Camp (x 3..26, y 38..62) ----
  fill(3, 40, 24, 60, "=");
  fill(5, 44, 22, 56, "c");
  fill(9, 42, 14, 43, "F");
  fill(9, 57, 14, 58, "F");

  // ---- Zone 2: NW Moonphase Pit (申猴 · 朔望月 at 28, 18) ----
  fill(16, 20, 20, 44, "c");
  fill(10, 8, 48, 32, "a");
  fill(14, 12, 44, 28, "c");
  fill(22, 14, 34, 22, "="); // Moonphase arena
  fill(12, 9, 16, 12, "W");
  fill(40, 24, 44, 28, "W");

  // ---- Zone 3: North Iron-Cage Arena (酉鸡 · 兵器牌 at 76, 18) ----
  fill(48, 18, 116, 21, "c");
  fill(58, 10, 96, 28, "=");
  fill(64, 13, 90, 25, ".");
  fill(72, 15, 80, 21, "c");
  fill(74, 27, 78, 42, "c"); // South road to central hub

  // ---- Zone 4: Central Slag Hub (x 56..96, y 36..64) ----
  fill(58, 38, 94, 62, "c");
  fill(64, 42, 88, 58, "=");
  fill(70, 46, 82, 54, "c");
  fill(60, 40, 63, 43, "F");
  fill(89, 57, 92, 60, "F");
  fill(74, 62, 78, 82, "c"); // South road to Zones 5 & 6

  // ---- Zone 5: SW Glass-Room Post (戌狗摆烂狗 · 灾厄年 at 30, 80) ----
  fill(16, 60, 20, 74, "c");
  fill(10, 68, 56, 92, "a");
  fill(14, 72, 52, 88, "c");
  fill(24, 76, 36, 84, "="); // 2x2 glass room compound
  fill(26, 78, 34, 82, ".");
  fill(56, 78, 76, 82, "c");

  // ---- Zone 6: SE Ring-Chamber Shaft (巳蛇 · 少数与多数 at 118, 82) ----
  fill(80, 68, 136, 92, "c");
  fill(88, 72, 130, 88, "=");
  fill(108, 74, 128, 88, "."); // Hex ring chamber
  fill(116, 29, 120, 72, "c"); // North-south shaft link
  fill(96, 12, 128, 28, "="); // NE overlook

  // ---- Zone 7: Far-East Four-Fan Hall (地羊 · 四情扇 at 148, 50) ----
  fill(134, 36, 156, 64, "c");
  fill(138, 40, 154, 60, "=");
  fill(142, 44, 152, 56, ".");
  fill(144, 47, 151, 53, "c");
  fill(120, 16, 148, 20, "c");
  fill(144, 20, 148, 36, "c");
  fill(134, 76, 150, 80, "c");
  fill(146, 64, 150, 78, "c");

  return g.map(row => row.join(""));
}

export const ASHPIT: AreaTemplate = {
  id: "ashpit",
  kind: "region",
  name: "炽灰矿坑",
  tease: "青龙舆图标记的前四根「针」与白羊徒弟地羊所在之地，炽灰翻涌的旧矿道与地下赌厅交错纵横。",
  ambience: "ash",
  grid: buildAshpitGrid(),
  spawns: [
    { itemId: "timber", x: 18, y: 50, state: "on-floor" },
    { itemId: "parts", x: 42, y: 19, state: "on-floor" },
    { itemId: "stone", x: 86, y: 78, state: "on-floor" },
    { itemId: "plank", x: 136, y: 50, state: "on-floor" }
  ],
  doors: [
    { x: 1, y: 50, to: "mistport", entry: { x: 155, y: 50 }, art: "arch" },
    { x: 158, y: 50, to: "deadwood", entry: { x: 3, y: 50 }, art: "arch" }
  ],
  entry: { x: 3, y: 50 }
};
