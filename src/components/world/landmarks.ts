import type { Sprite } from "./sprites";
import { LANDMARK_SPRITES } from "./sprites";

/**
 * Where the big props of each region stand, and what the player reads when they
 * click one. Presentational only: nothing here reaches the saved state, the
 * rules or the event log — a landmark is scenery you can look at.
 *
 * `(x, y)` is the bottom-left tile the sprite is anchored to, so a 4×5 tower at
 * (34, 17) covers exactly the facade tiles the grid blocks.
 */
export type Landmark = {
  key: keyof typeof LANDMARK_SPRITES;
  /** Bottom-left tile. */
  x: number;
  y: number;
  /** One line shown when the player clicks it. */
  look: string;
  /** Draw a warm halo under it. */
  glow?: boolean;
};

export const REGION_LANDMARKS: Record<string, Landmark[]> = {
  oldcity: [
    { key: "clockTower", x: 33, y: 21, look: "巨钟悬在残破的石铁门架下，铜身生满青锈；一旁立着块漆黑的巨型显示屏，仿佛只在回响响起时才会亮起。" },
    { key: "cabinShell", x: 13, y: 15, look: "一栋矮房子的外景，墙上还留着挂过门牌的位置。门虚掩着，能进去。" },
    { key: "stationShell", x: 44, y: 11, look: "旧车站的外墙，站名牌上的字快被磨平了。侧门还开得动。" },
    { key: "carriage", x: 19, y: 7, look: "一列旧车厢停在断轨上，玻璃全碎了，座位里积着灰。" },
    { key: "shelter", x: 61, y: 20, look: "候车亭的顶还在，玻璃碎了一半。长椅上没有人等车。" },
    // The yellow door stands on the shelter's floor, not on its own blocked tile.
    { key: "yellowDoor", x: 62, y: 21, look: "一扇孤零零的黄门，推开只有砖墙。" },
    { key: "deadScreen", x: 9, y: 10, look: "一块旧显示屏，早就不亮了，只剩几个像素还固执地亮着。" },
    { key: "lampPostLit", x: 12, y: 17, look: "一盏还亮着的旧灯，灯罩里全是灰。" },
    { key: "lampPostLit", x: 49, y: 17, look: "灯还亮着，照着一圈空石阶。" },
    { key: "lampPost", x: 27, y: 30, look: "灯杆歪了，灯早就灭了。" },
    { key: "lampPost", x: 39, y: 30, look: "灯杆上的漆掉光了，露出锈。" },
    { key: "powerPole", x: 13, y: 10, look: "配电杆还立着，电线垂到了地上。" },
    { key: "powerPole", x: 57, y: 10, look: "一根配电杆，电线断在半空。" },
    { key: "powerPole", x: 30, y: 31, look: "电线从这里垂下去，掉进了水渠。" },
    { key: "deadTree", x: 6, y: 10, look: "枯树，枝干像伸出去的手。" },
    { key: "deadTree", x: 47, y: 33, look: "一棵枯树，树皮早掉光了。" },
    { key: "deadTree", x: 61, y: 33, look: "枯树在灰里站了很久。" }
  ],
  rustyard: [
    { key: "carriage", x: 28, y: 5, look: "一截倾覆在赤红灰烬里的旧车厢，铁皮早被红雾蚀透。" },
    { key: "deadScreen", x: 38, y: 21, look: "外域路边残破的旧显示屏，玻璃裂成蛛网，映出暗红的天空。" },
    { key: "lampPost", x: 10, y: 24, look: "熄灭的路灯歪斜在赤红尘土里，灯罩已经碎裂。" },
    { key: "lampPost", x: 31, y: 24, look: "锈蚀的铁灯杆上留着前人刻下的警告：“别信羊的话。”" },
    { key: "lampPost", x: 64, y: 24, look: "高台前的断灯杆，远处隐约能望见天羊的身影。" },
    { key: "powerPole", x: 21, y: 16, look: "倾斜的配电杆，断线在暗红风里微微晃动。" },
    { key: "powerPole", x: 22, y: 36, look: "锈死的高压杆，下面压着半块褪色的生肖告示牌。" },
    { key: "powerPole", x: 49, y: 17, look: "配电杆缠满干枯的铁丝。" },
    { key: "deadTree", x: 8, y: 30, look: "在赤红天幕下彻底枯死的树干，像焦黑的骨爪。" },
    { key: "deadTree", x: 32, y: 42, look: "枯树，树根埋在发暗发红的残土里。" },
    { key: "deadTree", x: 66, y: 35, look: "一棵枯死多年的老树，枝桠指向东端高台。" }
  ]
};

/** The landmark under a tile, if any. Used by clicks and the renderer. */
export function landmarkAt(regionId: string, x: number, y: number): Landmark | null {
  for (const landmark of REGION_LANDMARKS[regionId] ?? []) {
    const sprite: Sprite | undefined = LANDMARK_SPRITES[landmark.key];
    if (!sprite) continue;
    // Anchored at the bottom-left tile: the art grows up and to the right.
    const left = landmark.x;
    const right = landmark.x + Math.ceil(sprite.w / 16) - 1;
    const bottom = landmark.y;
    const top = landmark.y - Math.ceil(sprite.h / 16) + 1;
    if (x >= left && x <= right && y >= top && y <= bottom) return landmark;
  }
  return null;
}
