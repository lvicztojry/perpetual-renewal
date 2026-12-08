/**
 * 外域五 · 枯林猎场与道城棋垒（160×100 格，第三卷《青龙舆图与八根「针」》第六章 · 七大差异化探索子区域）。
 *
 * 穿过外域四「炽灰矿坑」东门即可抵达。
 * 全图 16,000 格，涵盖 7 片地貌分明的大面积探索区、4 座传送锚点、5 场原著压轴生肖局与 24 个大世界探索点：
 *   1. 西区 · 枯林哨口（入口安全区、锚点 (8,50)、造反线接头人白九 (15,50)）
 *   2. 西北 · 蓬莱迷宫楼（4×4 十六宫格建筑、卯兔·《蓬莱》(28,18)）
 *   3. 北区 · 概率赌棚（双碗分球长桌、亥猪·《黑白概率局》(76,18)）
 *   4. 中央 · 独木桥峡谷（悬空独木桥与造反营地、锚点 (76,50)、地虎赔钱虎·《狭路相逢》(76,42)）
 *   5. 西南 · 蝼蚁暗道（第 761 章《蝼蚁说》夜探遗址与摩斯电码石碑 (30,80)）
 *   6. 东南 · 道城刑官拔河场（锚点 (118,76)、女地牛·《拔河》(118,82)）
 *   7. 极东 · 道城仓颉棋台（锚点 (142,50)、红门点将台与凤凰衔书台、辰龙道城地阴龙·《仓颉棋》(150,50)）
 */
import type { AreaTemplate } from "../atlas";

function buildDeadwoodGrid(): string[] {
  const W = 160;
  const H = 100;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("g"));

  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
      }
    }
  };

  // Outer sky frame + perimeter cliff wall
  fill(0, 0, W - 1, 0, " ");
  fill(0, H - 1, W - 1, H - 1, " ");
  fill(0, 0, 0, H - 1, " ");
  fill(W - 1, 0, W - 1, H - 1, " ");
  fill(1, 1, W - 2, 1, "#");
  fill(1, H - 2, W - 2, H - 2, "#");
  fill(1, 1, 1, H - 2, "#");
  fill(W - 2, 1, W - 2, H - 2, "#");

  // ---- Main East-West Hunter Road (y 48..52, x 2..155) ----
  fill(2, 48, 155, 52, "c");
  // West Gate back to Ashpit
  g[50][1] = "D";

  // ---- Zone 1: West Deadwood Outpost (x 3..26, y 38..62) ----
  fill(3, 40, 24, 60, "=");
  fill(5, 44, 22, 56, "c");
  fill(10, 41, 14, 43, "F");
  fill(10, 57, 14, 59, "F");

  // ---- Zone 2: NW Penglai 4x4 Manor (卯兔 · 蓬莱 at 28, 18) ----
  fill(16, 20, 20, 44, "c");
  fill(10, 8, 48, 32, "a");
  fill(14, 12, 44, 28, "=");
  fill(20, 14, 36, 24, ".");
  fill(24, 16, 32, 21, "c");

  // ---- Zone 3: North Probability Pavilion (亥猪 · 黑白概率局 at 76, 18) ----
  fill(48, 18, 116, 21, "c");
  fill(58, 10, 96, 28, "=");
  fill(64, 13, 90, 25, ".");
  fill(72, 15, 80, 21, "c");
  fill(74, 27, 78, 42, "c");

  // ---- Zone 4: Central Single-Plank Canyon (地虎 · 狭路相逢 at 76, 42) ----
  fill(56, 36, 96, 64, "c");
  fill(60, 38, 92, 62, "=");
  fill(68, 40, 84, 58, ".");
  fill(74, 62, 78, 82, "c");

  // ---- Zone 5: SW Ant Tunnel & Morse Tablet (《蝼蚁说》遗址 at 30, 80) ----
  fill(16, 60, 20, 74, "c");
  fill(10, 68, 56, 92, "a");
  fill(14, 72, 52, 88, "c");
  fill(24, 76, 36, 84, ".");
  fill(56, 78, 76, 82, "c");

  // ---- Zone 6: SE Dao-City Tug-of-War Yard (丑牛 · 拔河 at 118, 82) ----
  fill(80, 68, 136, 92, "c");
  fill(86, 72, 132, 88, "=");
  fill(106, 76, 128, 86, ".");
  fill(116, 29, 120, 72, "c");
  fill(96, 12, 128, 28, "=");

  // ---- Zone 7: Far-East Cangjie Chess Dais (辰龙道城地阴龙 · 仓颉棋 at 150, 50) ----
  fill(134, 34, 156, 66, "c");
  fill(138, 38, 154, 62, "=");
  fill(142, 42, 152, 58, ".");
  fill(146, 46, 152, 54, "c");
  fill(136, 35, 155, 36, "W");
  fill(136, 64, 155, 65, "W");
  fill(120, 16, 148, 20, "c");
  fill(144, 20, 148, 35, "c");
  fill(134, 76, 150, 80, "c");
  fill(146, 65, 150, 78, "c");

  return g.map(row => row.join(""));
}

export const DEADWOOD: AreaTemplate = {
  id: "deadwood",
  kind: "region",
  name: "枯林猎场",
  tease: "地虎造反队盘踞的枯林深处与道城棋垒，极东高台正是道城地阴龙主持《仓颉棋》的红门书台。",
  ambience: "crimson",
  grid: buildDeadwoodGrid(),
  spawns: [
    { itemId: "timber", x: 18, y: 50, state: "on-floor" },
    { itemId: "stone", x: 42, y: 19, state: "on-floor" },
    { itemId: "parts", x: 86, y: 78, state: "on-floor" },
    { itemId: "plank", x: 136, y: 50, state: "on-floor" }
  ],
  doors: [
    { x: 1, y: 50, to: "ashpit", entry: { x: 155, y: 50 }, art: "arch" }
  ],
  entry: { x: 3, y: 50 }
};
