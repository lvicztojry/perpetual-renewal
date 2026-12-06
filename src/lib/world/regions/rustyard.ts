/**
 * 外域一 · 锈铁仓库区（84×52 格，破败赤红终焉外域）。
 *
 * 位于旧城环东北侧铁门之外，保留着原著终焉之地“暗红天空、赤红破败废墟、
 * 残垣断轨”的压抑原貌。四座十二生肖场地遥遥相望（彼此相距 30–50+ 格）：
 *   - 西门入口：(2, 26) 与 锚点 (6, 26)
 *   - 西北废弃北仓（人鼠 · 寻找）：(18, 8)
 *   - 西南封锁地库（人兔 · 逃脱）：(20, 44)
 *   - 中东血锈集会坪（地羊 · 欺诈）：(54, 26) 与 锚点 (48, 26)
 *   - 极东赤红高台（天羊 · 终章 BOSS）：(76, 26)
 *
 * 沿途废墟中可遇见仅存在于像素世界的落单良人（陆明 / 周铁 / 沈知），
 * 结识后可并肩同行并一起参与生肖游戏。
 */
import type { AreaTemplate } from "../atlas";

function buildRustyardGrid(): string[] {
  const W = 84;
  const H = 52;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("a"));

  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
      }
    }
  };

  // Outer sky frame + perimeter walls & broken ruins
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

  // Broken north rail line stretching across the wasteland
  fill(3, 4, W - 4, 5, "r");

  // Main crimson-dusted east-west avenue from west gate (2,26) to Tian-Goat dais (76,26)
  fill(3, 25, 78, 27, "c");
  // West entrance arch back to oldcity
  g[26][2] = "D";

  // North-south road connecting West Avenue -> NW Warehouse (人鼠) & SW Vault (人兔)
  fill(17, 11, 19, 41, "c");

  // Secondary cross-roads & ruined plazas for exploration depth
  fill(35, 13, 37, 39, "c");
  fill(19, 13, 37, 14, "c");
  fill(19, 38, 37, 39, "c");

  // ---- 1. NW Ruined Warehouse (人鼠 · 仓库寻道 at 18, 8) ----
  fill(11, 6, 25, 11, "F");
  fill(12, 7, 24, 10, "c");
  // Wide south opening
  fill(17, 11, 19, 11, "c");

  // ---- 2. SW Sealed Vault (人兔 · 锁死密室 at 20, 44) ----
  fill(13, 41, 27, 46, "F");
  fill(14, 42, 26, 45, "c");
  // Wide north opening
  fill(17, 41, 19, 41, "c");

  // ---- 3. Mid-East Blood-Rust Square (地羊 · 说谎者之桌 at 54, 26) ----
  fill(46, 20, 62, 32, "c");
  fill(47, 21, 61, 21, "W");
  fill(47, 31, 61, 31, "W");
  fill(53, 21, 55, 21, "c");
  fill(53, 31, 55, 31, "c");
  fill(51, 24, 57, 28, "=");

  // ---- 4. Far-East Crimson High Dais (天羊 · 终焉假面终局 at 76, 26) ----
  fill(69, 19, 80, 33, "=");
  fill(70, 20, 79, 20, "W");
  fill(70, 32, 79, 32, "W");
  fill(71, 22, 78, 30, "=");

  // Scattered ruined building shells & broken walls across the wasteland (never blocking roads)
  fill(7, 15, 12, 18, "F");
  fill(7, 33, 12, 36, "F");
  fill(24, 17, 30, 20, "F");
  fill(24, 31, 30, 34, "F");
  fill(41, 9, 48, 13, "F");
  fill(41, 38, 48, 42, "F");
  fill(56, 8, 63, 12, "F");
  fill(56, 40, 63, 44, "F");

  // Sparse withered grass patches & ruined alcoves along the road
  fill(14, 19, 16, 20, "c"); // Ally 1 alcove (陆明 at 15, 19)
  fill(15, 34, 16, 36, "c"); // Ally 2 alcove (周铁 at 16, 35)
  fill(39, 24, 41, 28, "c"); // Ally 3 crossroads (沈知 at 40, 26)
  fill(27, 23, 29, 24, ",");
  fill(44, 16, 46, 17, ",");
  fill(64, 21, 66, 22, ",");

  return g.map(row => row.join(""));
}

export const RUSTYARD: AreaTemplate = {
  id: "rustyard",
  kind: "region",
  name: "锈铁仓库区",
  tease: "赤红天幕下生肖执局的破败外域",
  ambience: "crimson",
  isolated: [],
  grid: buildRustyardGrid(),
  spawns: [
    { itemId: "stone", x: 12, y: 26, state: "on-floor" },
    { itemId: "crate", x: 22, y: 9, state: "on-floor" },
    { itemId: "stone", x: 43, y: 25, state: "on-floor" },
    { itemId: "crate", x: 65, y: 28, state: "on-floor" }
  ],
  crossings: [],
  doors: [
    { x: 2, y: 26, to: "oldcity", entry: { x: 68, y: 12 }, art: "arch" }
  ],
  entry: { x: 3, y: 26 }
};
