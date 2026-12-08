/** Map data. Data only: no rules, so a new room is one entry here plus art. */
import type { WorldAbilityId } from "./types";

/**
 * Ground kinds. The first eight are the old-city rooms; the last four are the
 * outdoor region (断轨、灰烬地、封死的铺面、断墙).
 */
export type TileKind =
  | "void" | "floor" | "wall" | "water" | "grass" | "platform" | "gap" | "cobble"
  | "rail" | "ash" | "facade" | "wreck";

/**
 * A door sits in a wall tile — or, in an outdoor region, on any tile. Walking
 * into it travels to `to` and lands on `entry`: the walkable tile in the
 * destination map, just inside the door on the side you come from.
 */
export type WorldDoor = {
  x: number;
  y: number;
  /** Template id in the area registry; may be a room or a region. */
  to: string;
  entry: { x: number; y: number };
  /** Presentational: how the renderer draws the portal tile. */
  art?: "door" | "arch" | "stairs";
  /**
   * Optional milestone gate, checked by the rules before travelling. `onTile`
   * means the item has to stand on that exact tile (a lamp on its stand), not
   * merely be carried. A `templateId` on that tile looks in another place, which
   * is how a door reached from elsewhere can still wait on the plaza's lamp.
   */
  requires?: {
    itemId?: string;
    ability?: WorldAbilityId;
    clearedGame?: string;
    onTile?: { x: number; y: number; templateId?: string };
  };
  /** Readable refusal when the gate is not met. */
  lockedHint?: string;
};

export type WorldRoomTemplate = {
  /** Rooms keep their literal ids; a region's id lives in `areas.ts`. */
  id: "cabin" | "station" | "street" | "plaza" | "hill" | "room" | "hq_tiantangkou" | "hq_jidao" | "hq_cat";
  name: string;
  /** What the guide calls this place before it has been visited. */
  tease: string;
  /** Row strings, one character per tile. */
  grid: string[];
  /** Fixed props that exist on every instance; `null` id means the template spawns it. */
  spawns: { itemId: string; x: number; y: number; state: string }[];
  /** Ground tiles that are crossable only while a bridge object sits there. */
  crossings?: { from: { x: number; y: number }; to: { x: number; y: number } }[];
  doors: WorldDoor[];
  /** Where the player starts when this map is first entered without a door. */
  entry: { x: number; y: number };
};

/** The plaza's lamp stand: the repaired lamp has to stand on this tile. */
export const PLAZA_LAMP_STAND = { x: 7, y: 4 };

// # wall, . floor, c cobble, ~ water, , grass, = platform, _ gap, D door (wall), ' ' void
export const ROOM_TEMPLATES: Record<WorldRoomTemplate["id"], WorldRoomTemplate> = {
  cabin: {
    id: "cabin",
    name: "起始小屋",
    tease: "你醒来的地方",
    grid: [
      "############",
      "#..........#",
      "#..........#",
      "#..........#",
      "D..........#",
      "#..........#",
      "#..........#",
      "#..........#",
      "######D#####"
    ],
    spawns: [
      { itemId: "table", x: 3, y: 2, state: "on-floor" },
      { itemId: "bed", x: 8, y: 2, state: "on-floor" },
      { itemId: "shelf", x: 10, y: 1, state: "on-floor" },
      { itemId: "crate", x: 1, y: 6, state: "on-floor" }
    ],
    crossings: [],
    // The south door keeps the old chain to the station; the west door goes back
    // out to the region's cabin facade.
    doors: [
      { x: 6, y: 8, to: "station", entry: { x: 6, y: 8 } },
      { x: 0, y: 4, to: "oldcity", entry: { x: 14, y: 16 }, art: "door" }
    ],
    entry: { x: 6, y: 7 }
  },
  station: {
    id: "station",
    name: "旧车站",
    tease: "有水沟和坏灯的车站",
    grid: [
      "#######D######",
      "#............#",
      "#............#",
      "#............#",
      "#............D",
      "#~~~~~~~~~~~~#",
      "#............#",
      "#............#",
      "#............#",
      "######D#######"
    ],
    spawns: [
      { itemId: "plank", x: 3, y: 8, state: "on-floor" },
      { itemId: "crate", x: 10, y: 3, state: "on-floor" },
      { itemId: "broken_lamp", x: 3, y: 2, state: "broken" }
    ],
    crossings: [{ from: { x: 4, y: 4 }, to: { x: 4, y: 4 } }],
    doors: [
      { x: 6, y: 9, to: "cabin", entry: { x: 6, y: 7 } },
      // North door: the old street is north of the station, so you arrive at its
      // south edge — and the street's south door brings you back to this one.
      { x: 7, y: 0, to: "street", entry: { x: 6, y: 8 } },
      // East door: back out to the region's station facade, onto its front step.
      { x: 13, y: 4, to: "oldcity", entry: { x: 47, y: 12 }, art: "door" }
    ],
    entry: { x: 6, y: 8 }
  },
  street: {
    id: "street",
    name: "旧城残巷",
    tease: "旧城塌了一半的巷子",
    grid: [
      "#######D######",
      "#.....ccc....#",
      "#..,,,ccc,...#",
      "#...,,ccc,...#",
      "#.....ccc....#",
      "######c_c#####",
      "#.....ccc....#",
      "#..,,,ccc,...#",
      "#.....ccc....#",
      "######D#######"
    ],
    spawns: [
      { itemId: "stone", x: 2, y: 2, state: "on-floor" },
      { itemId: "stone", x: 10, y: 7, state: "on-floor" },
      { itemId: "crate", x: 11, y: 8, state: "on-floor" }
    ],
    crossings: [],
    doors: [
      // South door: back to the station, arriving just inside the station's north
      // door — the edge of the station you actually left from.
      { x: 6, y: 9, to: "station", entry: { x: 7, y: 1 } },
      // North door: the plaza, arriving at the bottom of it so the way back is the
      // door you just came through.
      { x: 7, y: 0, to: "plaza", entry: { x: 6, y: 9 } }
    ],
    entry: { x: 6, y: 8 }
  },
  plaza: {
    id: "plaza",
    name: "旧城广场",
    tease: "广场中心的灯座",
    grid: [
      "#######D######",
      "#....ccc.....#",
      "#..,,ccc,,...#",
      "#....ccc.....#",
      "#.~~~ccc.....#",
      "#.~~~ccc.....D",
      "#....ccc.....#",
      "#....ccc.....#",
      "#..,,ccc,,...#",
      "#....ccc.....#",
      "######D#######"
    ],
    spawns: [],
    crossings: [],
    doors: [
      // The south door is the street's north door: the street is south of the
      // plaza, so you arrive at the bottom of the plaza, the side you came in by.
      { x: 6, y: 10, to: "street", entry: { x: 7, y: 1 } },
      {
        // The lamp on the stand is checked in the plaza, wherever the player now
        // stands: a door that waits for a milestone should not demand the walk back.
        x: 7, y: 0, to: "hill", entry: { x: 6, y: 8 },
        requires: { itemId: "fixed_lamp", onTile: { ...PLAZA_LAMP_STAND, templateId: "plaza" } },
        lockedHint: "北面的山门摸黑推不开。把修好的灯放到广场中央的灯座上，再试一次。"
      },
      // East wall: the way out into the free-exploration region.
      { x: 13, y: 5, to: "oldcity", entry: { x: 5, y: 22 }, art: "arch" }
    ],
    entry: { x: 6, y: 9 }
  },
  hill: {
    id: "hill",
    name: "后山草坡",
    tease: "能看见整座旧城的坡",
    grid: [
      "############",
      "#..,,,,,,..#",
      "#.,,,,,,,..#",
      "#.,,~cc,,,.#",
      "#.,,~ccccccD",
      "#.,,,cc,,,.#",
      "#..,,cc,,..#",
      "#..,,cc,,..#",
      "#....cc....#",
      "######D#####"
    ],
    spawns: [
      { itemId: "stone", x: 9, y: 7, state: "on-floor" },
      { itemId: "bench", x: 2, y: 2, state: "on-floor" }
    ],
    crossings: [],
    // You walk north out of the plaza, so you arrive at the south gate of the hill;
    // the cobble path winds up the slope and opens east through an arch into oldcity.
    doors: [
      { x: 6, y: 9, to: "plaza", entry: { x: 7, y: 1 } },
      { x: 11, y: 4, to: "oldcity", entry: { x: 68, y: 20 }, art: "arch" }
    ],
    entry: { x: 6, y: 8 }
  },
  room: {
    id: "room",
    name: "空房间",
    tease: "一间空房",
    grid: [
      "########",
      "#......#",
      "#......#",
      "#......#",
      "#......#",
      "#......#",
      "###D####"
    ],
    spawns: [],
    crossings: [],
    doors: [{ x: 3, y: 6, to: "cabin", entry: { x: 6, y: 7 } }],
    entry: { x: 3, y: 5 }
  },
  hq_tiantangkou: {
    id: "hq_tiantangkou",
    name: "天堂口 · 废弃学校",
    tease: "旧城环西侧一栋破败的废弃教学楼大教室，讲台、黑板与旧课桌仍在——楚天秋与天堂口众人以此为据点。",
    grid: [
      "##############",
      "#..========..#",
      "#..========..#",
      "#............#",
      "#..cc....cc..#",
      "#..cc....cc..#",
      "#............#",
      "#..cc....cc..#",
      "#.....cc.....#",
      "#.....cc.....#",
      "#######D######"
    ],
    spawns: [
      { itemId: "table", x: 7, y: 2, state: "on-floor" },
      { itemId: "bench", x: 3, y: 5, state: "on-floor" },
      { itemId: "bench", x: 10, y: 5, state: "on-floor" },
      { itemId: "shelf", x: 1, y: 1, state: "on-floor" },
      { itemId: "shelf", x: 12, y: 1, state: "on-floor" }
    ],
    crossings: [],
    doors: [{ x: 7, y: 10, to: "oldcity", entry: { x: 29, y: 23 }, art: "door" }],
    entry: { x: 7, y: 9 }
  },
  hq_jidao: {
    id: "hq_jidao",
    name: "极道 · 暗线接头室",
    tease: "极道成员向来单线潜伏、不设公开总舵；此处是燕知春与核心暗子在锈铁仓库深处留下的隐秘接头暗室。",
    grid: [
      "##############",
      "#............#",
      "#..========..#",
      "#..=......=..#",
      "#..=......=..#",
      "#..========..#",
      "#............#",
      "#............#",
      "#.....cc.....#",
      "#.....cc.....#",
      "#######D######"
    ],
    spawns: [
      { itemId: "table", x: 7, y: 4, state: "on-floor" },
      { itemId: "crate", x: 1, y: 2, state: "on-floor" },
      { itemId: "shelf", x: 12, y: 2, state: "on-floor" }
    ],
    crossings: [],
    doors: [{ x: 7, y: 10, to: "rustyard", entry: { x: 44, y: 25 }, art: "door" }],
    entry: { x: 7, y: 9 }
  },
  hq_cat: {
    id: "hq_cat",
    name: "猫队 · 废弃监狱",
    tease: "小说初期由钱五（钱多多）统筹的猫队大本营：废弃监狱六间牢房敞开，五号至二十一号共十七名成员齐聚于此，前四号床位空着等待故人归来。",
    grid: [
      "################",
      "#...#......#...#",
      "#...#......#...#",
      "#..............#",
      "#...#......#...#",
      "#...#......#...#",
      "#......cc......#",
      "#...#......#...#",
      "#...#......#...#",
      "#......==......#",
      "#......==......#",
      "########D#######"
    ],
    spawns: [
      { itemId: "table", x: 7, y: 5, state: "on-floor" },
      { itemId: "bed", x: 1, y: 1, state: "on-floor" },
      { itemId: "bed", x: 14, y: 1, state: "on-floor" },
      { itemId: "crate", x: 1, y: 7, state: "on-floor" },
      { itemId: "bench", x: 14, y: 8, state: "on-floor" }
    ],
    crossings: [],
    doors: [{ x: 8, y: 11, to: "rainport", entry: { x: 24, y: 35 }, art: "door" }],
    entry: { x: 8, y: 10 }
  }
};

export const TILE_LEGEND: Record<string, TileKind> = {
  "#": "wall",
  ".": "floor",
  "~": "water",
  ",": "grass",
  "=": "platform",
  "_": "gap",
  D: "wall",
  c: "cobble",
  G: "gap",
  T: "floor",
  B: "floor",
  P: "floor",
  // The outdoor region.
  r: "rail",
  a: "ash",
  F: "facade",
  W: "wreck",
  " ": "void"
};

/** Anything with a grid can be read, so regions borrow the same helpers. */
type Gridded = { grid: string[] };
type Doored = { doors: WorldDoor[] };

export function tileAt(template: Gridded, x: number, y: number): TileKind {
  const row = template.grid[y];
  if (!row) return "void";
  return TILE_LEGEND[row[x]] ?? "void";
}

export function doorAt(template: Doored, x: number, y: number): WorldDoor | null {
  return template.doors.find(door => door.x === x && door.y === y) ?? null;
}

/** The door in `template` that leads back to `from`, for arrival placement. */
export function backDoor(template: Doored, from: string): WorldDoor | null {
  return template.doors.find(door => door.to === from) ?? null;
}

export function isWalkable(kind: TileKind): boolean {
  return kind === "floor" || kind === "grass" || kind === "platform" || kind === "cobble" ||
    kind === "rail" || kind === "ash";
}

/** Water and gaps are walkable only across a placed bridge. */
export function isBlocked(kind: TileKind): boolean {
  return kind === "wall" || kind === "water" || kind === "gap" || kind === "void" ||
    kind === "facade" || kind === "wreck";
}

/** Walls and the outside of the map can never hold anything, nor can a facade. */
export function holdsObjectsOn(kind: TileKind): boolean {
  return kind !== "wall" && kind !== "void" && kind !== "facade" && kind !== "wreck";
}

/** Room order for the guide and the "走过的路" directory. */
export const ROOM_ORDER: WorldRoomTemplate["id"][] = ["cabin", "station", "street", "plaza", "hill"];

/** The station's water must be bridged to reach the north door. */
export const STATION_GAP = { x: 4, y: 4 };
export const STATION_LAKE = [
  { x: 3, y: 4 },
  { x: 5, y: 4 }
];

/** The dry gap in the old street that a stone or a plank can bridge. */
export const STREET_GAP_TILE = { x: 7, y: 5 };
