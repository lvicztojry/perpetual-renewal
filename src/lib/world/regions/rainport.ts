/**
 * 外域二 · 沉雨黄门镇（128×80 格，第二卷《潮汐与黄门》第三章 · 六大差异化探索子区域）。
 *
 * 穿过旧城环东侧候车亭下孤立的「黄门」即可抵达。永不停歇的暗红酸雨与涨潮洪水
 * 淹没了半座旧港镇，地图划分为六片地貌分明的区域：
 *   1. 西区 · 黄门雨棚码头（木栈道、雨棚安全区、锚点 (7,27)、渡船匠陈泊 (13,27)）
 *   2. 北区 · 沉水菜市与水闸房（浅水渠与红蓝水闸、人蛇试炼 (26,11)）
 *   3. 南区 · 骑楼雨巷与霓虹当铺（遮雨柱廊与旧当铺庭院、人猪试炼 (26,42)）
 *   4. 东区 · 退水闸桥与雾港渡口（主石桥 + 北侧可铺捷径断渠、锚点 (52,27)、地马试炼 (72,27)）
 *   5. 南扩区 · 沉没旧街与水下钟楼遗迹（x 10..84, y 52..76，半淹没商店街与木栈迷廊）
 *   6. 极东扩区 · 深海灯塔堤坝与搁浅货轮（x 82..124, y 6..74，超长防波堤与可登船货轮甲板）
 */
import type { AreaTemplate } from "../atlas";

function buildRainportGrid(): string[] {
  const W = 128;
  const H = 80;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("a"));

  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
      }
    }
  };

  // Outer sky frame + perimeter walls & seawall ruins
  fill(0, 0, W - 1, 0, " ");
  fill(0, H - 1, W - 1, H - 1, " ");
  fill(0, 0, 0, H - 1, " ");
  fill(W - 1, 0, W - 1, H - 1, " ");
  fill(1, 1, W - 2, 1, "#");
  fill(1, H - 2, W - 2, H - 2, "#");
  fill(1, 1, 1, H - 2, "#");
  fill(W - 2, 1, W - 2, H - 2, "#");
  fill(2, 2, W - 3, 2, "W");
  fill(2, H - 3, W - 3, H - 3, "W");
  fill(2, 2, 2, H - 3, "W");
  fill(W - 3, 2, W - 3, H - 3, "W");

  // ---- Central Flood Canal dividing West Town from East Viaduct & Mist Harbor ----
  fill(42, 3, 46, H - 4, "~");

  // ---- Zone 1: West Yellow-Door Rain Pier (x 3..22, y 18..36) ----
  fill(3, 22, 19, 32, "="); // wooden pier deck
  fill(3, 25, 41, 29, "c"); // main west-to-bridge stone avenue
  // Shelter pillars on pier
  g[23][6] = "#";
  g[23][11] = "#";
  g[31][6] = "#";
  g[31][11] = "#";
  // West Yellow Door back to oldcity shelter
  g[27][1] = "D";
  g[27][2] = "c";
  g[26][2] = "c";
  g[28][2] = "c";

  // ---- Zone 2: North Flooded Market & Sluice House (x 14..41, y 4..20) ----
  fill(16, 4, 39, 19, "c");
  // Shallow flooded market channels
  fill(16, 15, 22, 16, "~");
  fill(30, 15, 39, 16, "~");
  // North boardwalk connecting Zone 1 to Zone 2
  fill(23, 14, 28, 25, "=");
  // Sluice House stone yard (人蛇 at 26, 11)
  fill(21, 7, 32, 13, ".");
  // Market stall ruin walls
  fill(17, 6, 19, 7, "#");
  fill(34, 6, 37, 7, "#");
  fill(17, 11, 18, 12, "#");
  fill(35, 11, 37, 12, "#");
  // North canal shortcut landing (x 40..41, y 12..14 -> players can bridge x 42..46, y 13)
  fill(38, 12, 41, 14, "=");

  // ---- Zone 3: South Arcade Rain Alley & Neon Pawnshop (x 14..41, y 34..49) ----
  fill(16, 35, 39, 49, "c");
  // South arcade walkway from Zone 1
  fill(23, 29, 28, 39, ".");
  // Arcade colonnade pillars
  for (let x = 18; x <= 36; x += 4) {
    g[36][x] = "#";
    g[47][x] = "#";
  }
  // Pawnshop courtyard (人猪 at 26, 42)
  fill(21, 39, 32, 45, ".");
  // Rain runoff puddles in alley corners
  fill(16, 40, 18, 43, "~");
  fill(35, 40, 38, 43, "~");

  // ---- Main Floodgate Stone Bridge (x 42..46, y 25..29) ----
  fill(42, 25, 46, 29, "c");
  fill(42, 24, 46, 24, "W");
  fill(42, 30, 46, 30, "W");

  // ---- Zone 4: East Floodgate Plaza, Elevated Viaduct & Mist Harbor Pier (x 47..80) ----
  fill(47, 11, 61, 42, "c");
  // North & south tide basins flanking the east viaduct
  fill(62, 5, 79, 20, "~");
  fill(62, 34, 79, 48, "~");
  // East viaduct causeway leading to 地马 (72, 27) and Mist Harbor Gate (79, 27)
  fill(47, 24, 79, 30, "c");
  fill(66, 22, 77, 32, "."); // elevated arena dais for 地马
  // North shortcut landing on east side of canal
  fill(47, 12, 50, 14, "=");
  // Seawall columns along viaduct
  g[23][56] = "#";
  g[31][56] = "#";
  g[21][67] = "#";
  g[33][67] = "#";
  g[21][76] = "#";
  g[33][76] = "#";
  // Mossy rain-soaked grass patches near the east seawall
  fill(50, 15, 57, 19, "g");
  fill(50, 34, 57, 38, "g");

  // ---- Zone 5 (Expanded South): Sunken Old Street & Flooded Bell Plaza (y 48..76, x 10..84) ----
  fill(25, 46, 28, 70, "="); // South boardwalk descending from Pawnshop alley
  fill(52, 42, 55, 70, "c"); // East-side seawall road down to sunken plaza
  fill(12, 56, 84, 59, "="); // Long raised wooden canal walkway
  fill(12, 68, 84, 71, "c"); // Deep south breakwater street
  // Flooded street channels & islands
  fill(12, 60, 40, 67, "~");
  fill(25, 60, 28, 67, "="); // Bridge over sunken street
  fill(14, 50, 22, 55, "."); // West dry island market
  fill(58, 52, 76, 66, "c"); // Sunken Bell Plaza
  fill(63, 56, 71, 62, "="); // Central sunken bell dais
  fill(42, 56, 46, 59, "="); // Bridge across central canal at y=56..59
  fill(42, 68, 46, 71, "c"); // South stone bridge across central canal

  // ---- Zone 6 (Expanded Far-East): Deep-Sea Breakwater, Stranded Freighter & Lighthouse (x 80..124, y 6..74) ----
  fill(78, 25, 125, 29, "c"); // Extended east sea causeway to Mistport Sea Gate (126,27)
  g[27][126] = "D";
  fill(88, 10, 92, 70, "c"); // Breakwater north-south spine
  fill(84, 68, 114, 71, "c"); // Link from Zone 5 to Lighthouse cape
  // Sea basins around the stranded freighter
  fill(93, 6, 124, 24, "~");
  fill(93, 30, 124, 48, "~");
  // Stranded Freighter Deck (walkable steel/wood ship deck in NE sea! x 98..120, y 9..21)
  fill(92, 14, 98, 16, "="); // Gangplank onto freighter
  fill(98, 9, 120, 21, "="); // Main ship deck
  fill(102, 11, 116, 19, "."); // Cargo hold walkway
  fill(115, 12, 119, 18, "F"); // Ship bridge cabin
  fill(115, 14, 115, 16, ".");
  // Lighthouse Cape in SE (x 96..122, y 50..72)
  fill(92, 54, 120, 68, "c");
  fill(104, 56, 116, 64, "="); // Lighthouse plaza
  fill(108, 58, 112, 62, ".");
  fill(96, 50, 102, 53, "g"); // Sea-cliff grass

  return g.map(row => row.join(""));
}

export const RAINPORT: AreaTemplate = {
  id: "rainport",
  kind: "region",
  name: "沉雨黄门镇",
  tease: "推开候车亭下孤立的黄门，门后是永不停歇的暗红酸雨、淹没半城的旧水闸与浓雾深港。",
  ambience: "rain",
  grid: buildRainportGrid(),
  spawns: [
    // Spare planks & timber near the north canal shortcut and east pier
    { itemId: "plank", x: 39, y: 13, state: "on-floor" },
    { itemId: "plank", x: 40, y: 14, state: "on-floor" },
    { itemId: "timber", x: 11, y: 29, state: "on-floor" },
    { itemId: "parts", x: 34, y: 41, state: "on-floor" },
    { itemId: "stone", x: 51, y: 25, state: "on-floor" }
  ],
  doors: [
    // West Yellow Door back to oldcity east shelter
    { x: 1, y: 27, to: "oldcity", entry: { x: 62, y: 22 }, art: "door" },
    // Canon Faction HQ: Cat Squad Alley Safehouse
    { x: 24, y: 34, to: "hq_cat", entry: { x: 8, y: 10 }, art: "door" },
    // Far-East Sea Gate leading to Chapter 4: Mistport (迷雾沉船港)
    { x: 126, y: 27, to: "mistport", entry: { x: 3, y: 50 }, art: "arch" }
  ],
  entry: { x: 3, y: 27 }
};
