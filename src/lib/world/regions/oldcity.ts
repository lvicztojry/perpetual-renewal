/**
 * 旧城环：一片可以自由探索的旧城区域（72×44 格）。
 *
 * 数据文件。地形字符见 `maps.ts` 的 `TILE_LEGEND`：
 * `#` 外墙、`W` 断墙、`a` 灰烬地、`r` 断轨、`c` 石板路、`=` 石阶与桥面、
 * `~` 水渠、`,` 荒草、`F` 封死的铺面与塔身、`D` 传送点。
 *
 * 布局：中央巨钟广场，一圈石板环廊把它围住，环廊四向各接一处小广场。
 * 西侧石阶通回旧城广场；北面是断轨月台与滞留车厢；东面是候车亭与一扇
 * 打不开的黄门；南面一道水渠，渠上石桥断了一跨。最外圈是封死全图的旧城
 * 断墙，灰烬从天而降。规则与渲染都只读这里的数据，地标画在 `landmarks.ts`。
 *
 * 两处外景建筑在灰烬地上：`F` 铺满占地，只有底部一格是 `D` 门，走进门就
 * 回到那间屋子的室内（小屋在南、旧车站在北）。建筑内部不留可走格——门是
 * 唯一的入口，图里也不会多出连不上的口袋。
 */
import type { AreaTemplate } from "../atlas";

export const OLD_CITY: AreaTemplate = {
  id: "oldcity",
  kind: "region",
  name: "旧城环",
  tease: "绕着一座巨钟的旧城",
  ambience: "ash",
  isolated: [],
  grid: [
    "                                                                        ",
    " ###################################################################### ",
    " #WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW# ",
    " #WaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #WrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrW# ",
    " #WrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrW# ",
    " #WWWWWW===========FFFFFF======================================aaaaaaW# ",
    " #WWWWWW===========FFFFFF======================================aaaaaaW# ",
    " #Waaaaaaaaaaa,,aaaaaaaaaaaaaaaaaaaccaaaaaaaFFFFFFaaaaaa,,aaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaccaaaaaaaFFFFFFaaaaaaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaccaaaaaaaFFFDFFaaaaaaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccccccccccccccccccccccccccccccccccccaaaaaaaaaaaaaaD# ",
    " #WaaaaaaaaaaFFFFacccccccccccccccccccccccccccccccccccccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaFFFFacccccccccccccccccccccccccccccccccccccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaFDFFacccaaaaaaaaaaaaaaccaaaaaaaaaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaaaaaaaaaccaaaaaaaaaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccFFFFFFccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccFFFFFFccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccFFFFFFccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #Wa====aaaaaaaaaacccaaaaaaacccccFFFFFFccccccaaaaaaac,,aaaaaaaaaaaaaaD# ",
    " #Wa===ccccccccccccccccccccccccccFFFFFFccccccccccccccccccccaaaaaaaaaaW# ",
    " #Wa===cccccccccccccccccccccccccccccccccccccccccccccccccccaaaaaaaaaaaW# ",
    " #Wa===cccccccccccccccccccccccccccccccccccccccccccccccccccaaaaaaaaaaaW# ",
    " #Wa===ccccaaaaaaacccaaaaaaacccccccccccccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccccccccccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccccccccccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaacccccccccccccccccaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccaaaaaaaaaaaaaaccaaaaaaaaaaaaaaacccaaaaaaaaaaaaaaW# ",
    " #Waaaaaaaaaaaaaaacccaaaaaaaaaaaaaaccaaaaaaaaaaa,aaacccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccccccccccccccccccccccccccccccccccccaaaaaaaaaaaaaaW# ",
    " #WaaaaaaaaaaaaaaacccccccccccccccccccccccccccccccccccccaaaaaaaaaaaaaaW# ",
    " #Waaaaaaaaaaaaaaacccccccccccccccccccccccccccccccccccccaaaaa,aaaaaaaaW# ",
    " #Waaaaaaaaaaaaaaaa,,,aaaaaaaaaaaaacccaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #W~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~W# ",
    " #W~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~W# ",
    " #W~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~W# ",
    " #W======aaaaaaaaaaaaaaaaaaaaaa===========aaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #W======aaaaaaaaaaaaaaaaaaaaaa===========aaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #W======aaaaaaaaaaaaaaaaaaaaaa===========aaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #W======aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaW# ",
    " #WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW# ",
    " ###################################################################### ",
    "                                                                        ",
  ],
  spawns: [
    // A plank already lies on the south bank: 挪移 can bring it to the gap.
    { itemId: "plank", x: 33, y: 38, state: "on-floor" },
    // Loose rubble by the west stair, for 原物's first lesson if wanted.
    { itemId: "stone", x: 12, y: 16, state: "on-floor" }
  ],
  // The bridge is missing one span. A stone or plank laid there is walked on.
  crossings: [{ from: { x: 36, y: 34 }, to: { x: 36, y: 36 } }],
  // The bell tower's door is a decoration, not a portal: nothing in this build
  // can open it, and a door that leads nowhere is not a door. Clicking it reads
  // out a line from `landmarks.ts` instead. The two building doors below ARE
  // portals: each walks into the interior the facade stands for.
  doors: [
    { x: 4, y: 22, to: "plaza", entry: { x: 12, y: 5 }, art: "stairs" },
    // A facade door lands you just inside the room's own side door, so the way
    // back out is the door behind you — the front door of the building.
    { x: 14, y: 15, to: "cabin", entry: { x: 1, y: 4 }, art: "door" },
    { x: 47, y: 11, to: "station", entry: { x: 12, y: 4 }, art: "door" },
    // The hill path opens in the east wall, between the ash field and the shelf
    // of ground by the dead screen.
    { x: 69, y: 20, to: "hill", entry: { x: 10, y: 4 }, art: "arch" },
    // North-east outer gate leading to Outer Region 1: Rustyard (Zodiac trials).
    { x: 69, y: 12, to: "rustyard", entry: { x: 3, y: 26 }, art: "arch" },
    // East shelter's solitary Yellow Door leading to Outer Region 2: Rainport (Volume 2 · Chapter 3).
    { x: 62, y: 21, to: "rainport", entry: { x: 3, y: 27 }, art: "door" },
    // Canon Faction HQ: Tiantangkou Council Hall entrance (west of central bell plaza).
    { x: 29, y: 22, to: "hq_tiantangkou", entry: { x: 7, y: 9 }, art: "door" }
  ],
  entry: { x: 5, y: 22 }
};
