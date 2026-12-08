/**
 * 外域一 · 锈铁仓库区（128×80 格，赤红终焉外域 · 六大差异化探索子区域）。
 *
 * 位于旧城环东北侧铁门之外，保留着原著终焉之地“暗红天空、赤红破败废墟、
 * 残垣断轨”的压抑原貌，并划分为六片地貌分明的区域：
 *   1. 西口 · 残轨编组站（双股分叉铁轨、装卸月台、沈知检票亭、人鼠北仓 18,8）
 *   2. 西南 · 锈水暗渠与沉陷地库（暗红锈水渠、主石桥与可铺捷径断桥、人兔地库 20,44）
 *   3. 中东 · 血锈集市与断壁环场（阶梯圆桌坪、坍塌拱廊、地羊赌桌 54,26）
 *   4. 极东 · 赤红祭坛高台（南北护渠、三级石阶、残柱灯阵、天羊终局 76,26）
 *   5. 南区 · 废弃机车坟场与地下铁道（x 10..84, y 52..75，纵横断轨与废旧维修库）
 *   6. 极东扩区 · 赤红熔炉高塔与悬崖栈道（x 84..124, y 6..74，环崖栈道与熔炉遗迹）
 */
import type { AreaTemplate } from "../atlas";

function buildRustyardGrid(): string[] {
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

  // ---- Zone 1: West Marshalling Yard (双股断轨 + 装卸站台 + 检票亭) ----
  fill(3, 4, W - 4, 5, "r");
  fill(5, 15, 31, 15, "r");
  fill(26, 6, 36, 7, "="); // North freight loading platform
  fill(5, 16, 13, 17, "="); // West siding platform

  // Main crimson-dusted east-west avenue from west gate (2,26) to Tian-Goat dais (76,26)
  fill(3, 25, 78, 27, "c");
  // West entrance arch back to oldcity
  g[26][2] = "D";
  // Ticket booth stone apron around West Anchor (6,26) & Shen Zhi (11,26)
  fill(5, 24, 13, 28, "=");
  fill(6, 25, 12, 27, "c");

  // North-south avenue connecting NW Warehouse (人鼠) & SW Sunken Vault (人兔)
  fill(17, 11, 19, 41, "c");

  // Secondary cross-roads & exploration loops
  fill(35, 12, 37, 40, "c");
  fill(19, 13, 37, 14, "c");
  fill(19, 38, 37, 39, "c");
  fill(37, 13, 55, 14, "c");
  fill(37, 38, 55, 39, "c");
  fill(53, 14, 55, 20, "c");
  fill(53, 32, 55, 39, "c");

  // ---- 1. NW Ruined Warehouse (人鼠 · 铁轨北仓 at 18, 8) ----
  fill(11, 6, 25, 11, "F");
  fill(12, 7, 24, 10, "c");
  fill(15, 8, 21, 9, "=");
  fill(17, 11, 19, 11, "c"); // Wide south opening

  // ---- Zone 2: SW Rust-Water Canal & Sunken Vault (人兔 · 沉陷地库 at 20, 44) ----
  // Winding rust-water canal across the southwest quadrant
  fill(4, 34, 34, 35, "~");
  // Main stone bridge on the north-south avenue (always passable)
  fill(17, 34, 19, 35, "=");
  // Broken east shortcut pier (bridgable with 原物 or 挪移 at 29,34-35)
  fill(28, 33, 30, 33, "=");
  fill(28, 36, 30, 36, "=");
  // Mossy damp banks beside the canal
  fill(6, 33, 14, 33, ",");
  fill(21, 33, 26, 33, ",");
  fill(7, 36, 15, 37, ",");
  fill(22, 36, 26, 37, ",");

  // SW Sealed Vault enclosure
  fill(13, 41, 27, 46, "F");
  fill(14, 42, 26, 45, "c");
  fill(17, 43, 23, 44, "=");
  fill(17, 41, 19, 41, "c"); // Wide north opening

  // ---- Zone 3: Mid-East Blood-Rust Bazaar & Colonnade (地羊 · 说谎者之桌 at 54, 26) ----
  fill(45, 19, 63, 33, "c");
  // Broken colonnade walls north & south with central gates
  fill(46, 20, 62, 20, "W");
  fill(46, 32, 62, 32, "W");
  fill(52, 20, 56, 20, "c");
  fill(52, 32, 56, 32, "c");
  // Stepped central dais for Di-Goat's table
  fill(49, 23, 59, 29, "=");
  fill(51, 24, 57, 28, "c");
  fill(53, 25, 55, 27, "=");

  // ---- Zone 4: Far-East Crimson Altar Dais (天羊 · 终焉高台 at 76, 26) ----
  // Twin ceremonial moats flanking the high altar
  fill(67, 17, 80, 18, "~");
  fill(67, 34, 80, 35, "~");
  // Three-tier stepped stone altar
  fill(67, 19, 80, 33, "c");
  fill(69, 20, 79, 32, "=");
  fill(70, 20, 79, 20, "W");
  fill(70, 32, 79, 32, "W");
  fill(72, 22, 78, 30, "=");
  fill(74, 24, 77, 28, "c");

  // Varied ruined shells & broken masonry (never blocking avenues or loops)
  fill(6, 8, 9, 11, "F");
  fill(26, 17, 31, 19, "F");
  fill(24, 29, 29, 31, "F");
  fill(40, 8, 46, 11, "F");
  fill(40, 41, 46, 44, "F");
  fill(58, 8, 64, 11, "F");
  fill(58, 41, 64, 44, "F");
  // Broken low walls for visual rhythm
  fill(39, 22, 41, 22, "W");
  fill(39, 30, 41, 30, "W");

  // Scattered withered grass patches & ruined alcoves
  fill(14, 19, 16, 20, "c");
  fill(39, 24, 41, 28, "c");
  fill(27, 22, 30, 23, ",");
  fill(44, 16, 47, 17, ",");
  fill(64, 21, 66, 23, ",");
  fill(64, 29, 66, 31, ",");
  fill(50, 41, 54, 43, ",");

  // ---- Zone 5 (Expanded South): Abandoned Locomotive Graveyard (y 47..75, x 8..84) ----
  fill(35, 39, 37, 68, "c"); // South arterial road from main loop into graveyard
  fill(53, 39, 55, 68, "c"); // Secondary south road from Bazaar
  fill(10, 56, 82, 58, "c"); // East-west graveyard avenue
  fill(10, 68, 82, 70, "c"); // Deep south perimeter track road
  // Abandoned rail lines & train car wrecks
  fill(12, 52, 78, 53, "r");
  fill(12, 62, 78, 63, "r");
  fill(16, 59, 28, 61, "F"); // Wrecked freight depot west
  fill(20, 61, 24, 61, "c");
  fill(42, 60, 50, 65, "="); // Sunken repair pit platform
  fill(62, 59, 74, 61, "F"); // East rail shed
  fill(66, 61, 70, 61, "c");
  fill(14, 71, 26, 74, ","); // Overgrown south tracks
  fill(60, 71, 76, 74, "="); // South signal yard

  // ---- Zone 6 (Expanded Far-East): Crimson Furnace Towers & Cliff Walkways (x 81..124, y 6..74) ----
  fill(78, 25, 118, 27, "c"); // Extended grand east avenue past Tian-Goat dais
  fill(92, 10, 94, 70, "c"); // Grand north-south cliff spine
  fill(112, 12, 114, 68, "c"); // Outer cliff boardwalk road
  fill(92, 10, 114, 12, "="); // North cliff overlook
  fill(92, 46, 118, 48, "c"); // Mid-south furnace avenue
  fill(82, 68, 114, 70, "c"); // Link from Zone 5 south road to Zone 6
  // Furnace Ruins & Cooling Canals
  fill(97, 16, 109, 22, "F"); // North Furnace Core
  fill(101, 22, 105, 22, "c");
  fill(98, 17, 108, 21, "=");
  fill(97, 32, 109, 34, "~"); // Cooling slag moat
  fill(102, 32, 104, 34, "="); // Moat footbridge
  fill(97, 36, 109, 43, "c"); // Furnace courtyard
  fill(100, 38, 106, 41, "=");
  fill(98, 53, 108, 63, "F"); // South Smelter Vault
  fill(102, 53, 104, 53, "c");
  fill(99, 54, 107, 62, "c");
  fill(116, 20, 123, 34, "="); // Far-east cliff observation deck
  fill(116, 52, 123, 66, "="); // Southeast watch bastion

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
    { itemId: "plank", x: 27, y: 33, state: "on-floor" },
    { itemId: "crate", x: 22, y: 9, state: "on-floor" },
    { itemId: "stone", x: 43, y: 25, state: "on-floor" },
    { itemId: "crate", x: 65, y: 28, state: "on-floor" }
  ],
  crossings: [{ from: { x: 29, y: 33 }, to: { x: 29, y: 36 } }],
  doors: [
    { x: 2, y: 26, to: "oldcity", entry: { x: 68, y: 12 }, art: "arch" },
    { x: 44, y: 24, to: "hq_jidao", entry: { x: 7, y: 9 }, art: "door" }
  ],
  entry: { x: 3, y: 26 }
};
