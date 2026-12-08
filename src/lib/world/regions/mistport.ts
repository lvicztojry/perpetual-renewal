/**
 * 外域三 · 迷雾沉船港（160×100 格，第二卷《潮汐与黄门》第四章 · 七大差异化探索子区域）。
 *
 * 穿过外域二「沉雨黄门镇」东海防波堤尽头的雾港海门即可抵达。
 * 全图 16,000 格，涵盖 7 片地貌分明的大面积探索区、4 座传送锚点、7 场差异化生肖局与 24 个大世界探索点：
 *   1. 西区 · 迷雾西码头（入口安全区、锚点 (8,50)、守望者顾远 (15,50)）
 *   2. 西北 · 潮汐礁石滩（礁石连廊与退潮浅滩、人蛇·银环潮蛇 (28,16)）
 *   3. 北区 · 沉船坟场（三艘可登船探索的巨型沉船残骸、地猪·铁甲野猪 (76,18)）
 *   4. 中央 · 迷雾灯塔岛（四向跨海石堤、锚点 (76,50)、地蛇·青鳞水蛇 (76,42)）
 *   5. 西南 · 暗礁海蚀洞（曲折海蚀岩廊与晶石秘室、人马·暗影驹 (30,82)）
 *   6. 东南 · 风暴干船坞（锚点 (118,76)、重型船坞龙门架、人蛇·雾港哨蛇 (92,80)、地猪·贪金疣猪 (122,82)）
 *   7. 极东 · 天马凌波高台（锚点 (142,50)、惊涛石阶祭坛、天级终局·天马 (150,50)）
 */
import type { AreaTemplate } from "../atlas";

function buildMistportGrid(): string[] {
  const W = 160;
  const H = 100;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("~"));

  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
      }
    }
  };

  // Outer sky frame + perimeter seawall
  fill(0, 0, W - 1, 0, " ");
  fill(0, H - 1, W - 1, H - 1, " ");
  fill(0, 0, 0, H - 1, " ");
  fill(W - 1, 0, W - 1, H - 1, " ");
  fill(1, 1, W - 2, 1, "#");
  fill(1, H - 2, W - 2, H - 2, "#");
  fill(1, 1, 1, H - 2, "#");
  fill(W - 2, 1, W - 2, H - 2, "#");

  // ---- Main Grand East-West Sea Causeway (y 48..52, x 3..157) ----
  fill(3, 48, 157, 52, "c");
  // West Gate back to Rainport
  g[50][1] = "D";
  fill(2, 49, 3, 51, "c");
  // East Gate forward to Ashpit (Chapter 5)
  g[50][158] = "D";

  // ---- Zone 1: West Fog Quay (x 3..26, y 38..62) ----
  fill(3, 40, 24, 60, "=");
  fill(5, 44, 22, 56, "c");
  fill(10, 42, 14, 43, "F"); // Harbor master shed north
  fill(10, 57, 14, 58, "F"); // Fog lantern storehouse south

  // ---- Zone 2: NW Tidal Reef Flats (x 8..52, y 6..36) ----
  fill(16, 20, 20, 44, "="); // North boardwalk from Quay to Reefs
  fill(10, 8, 48, 32, "a"); // Wet tidal reef sandbar
  fill(14, 12, 44, 28, "c"); // Raised reef stones
  fill(18, 14, 24, 18, "~"); // Tide pool west
  fill(34, 22, 40, 26, "~"); // Tide pool east
  fill(24, 13, 33, 19, "="); // 人蛇 (28,16) tidal stone stage
  fill(12, 8, 16, 11, "g"); // Sea-moss patch
  fill(42, 9, 47, 13, "F"); // Stranded fishing trawler bow

  // ---- Zone 3: North Shipwreck Graveyard (x 54..116, y 6..34) ----
  fill(48, 18, 116, 21, "="); // Long shipwreck catwalk linking Zone 2 -> Zone 3 -> East
  // Shipwreck Hull A (West)
  fill(56, 10, 70, 26, "=");
  fill(58, 12, 68, 24, ".");
  // Shipwreck Hull B (Center — 地猪·铁甲野猪 at 76, 18)
  fill(72, 9, 92, 27, "=");
  fill(74, 11, 90, 25, ".");
  fill(75, 16, 82, 20, "c");
  // Shipwreck Hull C (East Cargo Liner)
  fill(96, 11, 114, 29, "=");
  fill(98, 13, 112, 27, ".");
  fill(106, 14, 110, 17, "F"); // Broken ship funnel
  // Causeway south from Shipwreck B down to Central Lighthouse Island
  fill(74, 27, 78, 42, "c");

  // ---- Zone 4: Central Mist Lighthouse Island (x 56..96, y 36..64) ----
  fill(58, 38, 94, 62, "c");
  fill(62, 40, 90, 60, "=");
  fill(68, 44, 84, 56, "c");
  // Lighthouse base plaza & 地蛇 (76, 42)
  fill(72, 39, 80, 45, ".");
  // Decorative island moss gardens
  fill(60, 42, 64, 46, "g");
  fill(88, 54, 92, 58, "g");
  // South causeway down to Zone 5 & 6
  fill(74, 62, 78, 82, "c");

  // ---- Zone 5: SW Sea-Cave Labyrinth (x 8..60, y 66..94) ----
  fill(16, 60, 20, 74, "="); // Boardwalk from Quay south to Sea-Cave entrance
  fill(10, 68, 56, 92, "a"); // Cavern floor
  fill(14, 72, 52, 88, "c"); // Inner cavern halls
  // Cavern rock pillars forming winding exploration corridors
  fill(22, 72, 25, 80, "W");
  fill(36, 78, 39, 88, "W");
  fill(46, 72, 49, 80, "W");
  // 人马·暗影驹 arena (30, 82)
  fill(26, 79, 35, 86, "=");
  // East tunnel linking Zone 5 to central south avenue
  fill(56, 78, 76, 82, "c");

  // ---- Zone 6: SE Storm Drydock (x 78..136, y 66..94) ----
  fill(80, 68, 134, 92, "c");
  fill(84, 72, 130, 88, "=");
  // Drydock slipways (water channels with footbridges)
  fill(96, 70, 102, 86, "~");
  fill(96, 77, 102, 80, "="); // Drydock bridge
  fill(108, 70, 114, 86, "~");
  fill(108, 77, 114, 80, "="); // Drydock bridge 2
  // 人蛇·雾港哨蛇 (92, 80) & 地猪·贪金疣猪 (122, 82)
  fill(86, 76, 95, 84, ".");
  fill(117, 74, 129, 86, ".");
  // Crane housings
  fill(84, 69, 90, 71, "F");
  fill(122, 69, 128, 71, "F");
  // North causeway from Drydock up to Far-East Altar & Shipwreck C
  fill(116, 29, 120, 72, "c");

  // ---- Zone 7: Far-East Celestial Sea Altar (x 134..156, y 34..66) ----
  fill(134, 36, 156, 64, "c");
  fill(138, 40, 154, 60, "=");
  fill(142, 44, 152, 56, "c");
  fill(146, 46, 152, 54, "."); // 天马·凌波逐风 altar dais (150, 50)
  // Storm moat borders north & south of the altar
  fill(136, 36, 155, 37, "W");
  fill(136, 63, 155, 64, "W");
  // Extra northern overlook & southern sea-cliff path
  fill(120, 16, 148, 20, "=");
  fill(144, 20, 148, 36, "=");
  fill(134, 76, 150, 80, "=");
  fill(146, 64, 150, 78, "=");

  return g.map(row => row.join(""));
}

export const MISTPORT: AreaTemplate = {
  id: "mistport",
  kind: "region",
  name: "迷雾沉船港",
  tease: "浓雾笼罩的深海沉船坟场与潮汐灯塔，天马盘踞在极东惊涛高台之上。",
  ambience: "rain",
  grid: buildMistportGrid(),
  spawns: [
    { itemId: "timber", x: 18, y: 50, state: "on-floor" },
    { itemId: "plank", x: 42, y: 19, state: "on-floor" },
    { itemId: "parts", x: 86, y: 78, state: "on-floor" },
    { itemId: "stone", x: 136, y: 50, state: "on-floor" }
  ],
  doors: [
    // West Sea Gate back to Rainport far-east breakwater
    { x: 1, y: 50, to: "rainport", entry: { x: 117, y: 27 }, art: "arch" },
    // East Ash Gate forward to Ashpit (Chapter 5)
    { x: 158, y: 50, to: "ashpit", entry: { x: 3, y: 50 }, art: "arch" }
  ],
  entry: { x: 3, y: 50 }
};
