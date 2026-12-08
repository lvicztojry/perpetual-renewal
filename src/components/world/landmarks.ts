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
    // The yellow door stands on the shelter's floor — now opened to Outer Region 2 (Rainport).
    { key: "yellowDoor", x: 62, y: 21, look: "一扇孤零零的黄门，装上门把后门缝里渗出潮湿的雨气——门后通往「沉雨黄门镇」。" },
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
    { key: "carriage", x: 28, y: 5, look: "一截倾覆在赤红灰烬里的旧货运车厢，铁皮早被红雾蚀透。" },
    { key: "carriage", x: 52, y: 5, look: "北线断轨上的另一节货车，车门半敞着，里面空无一物。" },
    { key: "shelter", x: 7, y: 23, look: "西口残破的检票亭，顶棚挡住了一点漫天红烬，沈知常在这里整理笔记。" },
    { key: "shelter", x: 46, y: 18, look: "血锈集市边坍塌了一半的旧候车棚，石阶上刻着几道凌乱的划痕。" },
    { key: "deadScreen", x: 38, y: 21, look: "外域路边残破的旧显示屏，玻璃裂成蛛网，映出暗红的天空。" },
    { key: "deadScreen", x: 68, y: 22, look: "高台入口处立着一块发黑的警示屏，隐约残留着「天级时刻」的字迹。" },
    { key: "lampPostLit", x: 13, y: 24, look: "检票亭旁唯一还亮着的旧钨丝灯，在红雾里照出一小片安稳的光。" },
    { key: "lampPostLit", x: 48, y: 24, look: "血锈集会坪入口还亮着一盏孤灯，照亮通往地羊赌桌的石阶。" },
    { key: "lampPostLit", x: 71, y: 22, look: "赤红祭坛北侧的仪式灯柱，昏黄光晕在红雾中微微颤动。" },
    { key: "lampPostLit", x: 71, y: 30, look: "赤红祭坛南侧的仪式灯柱，映出高台尽头天羊的轮廓。" },
    { key: "lampPost", x: 31, y: 24, look: "锈蚀的铁灯杆上留着前人刻下的警告：“别信羊的话。”" },
    { key: "lampPost", x: 64, y: 24, look: "高台前的断灯杆，远处隐约能望见天羊的身影。" },
    { key: "powerPole", x: 21, y: 16, look: "倾斜的配电杆，断线在暗红风里微微晃动。" },
    { key: "powerPole", x: 22, y: 36, look: "锈死的高压杆，下面压着半块褪色的生肖告示牌。" },
    { key: "powerPole", x: 49, y: 17, look: "配电杆缠满干枯的铁丝。" },
    { key: "deadTree", x: 8, y: 31, look: "在赤红天幕下彻底枯死的树干，像焦黑的骨爪。" },
    { key: "deadTree", x: 24, y: 37, look: "锈水渠南岸的枯树，根系缠在发暗的石缝里。" },
    { key: "deadTree", x: 33, y: 42, look: "枯树，树根埋在发暗发红的残土里。" },
    { key: "deadTree", x: 66, y: 36, look: "一棵枯死多年的老树，枝桠指向东端祭坛高台。" }
  ],
  rainport: [
    { key: "yellowDoor", x: 3, y: 25, look: "退回旧城环东侧候车亭的黄门，门框被酸雨淋得泛起暗金水痕。" },
    { key: "shelter", x: 6, y: 24, look: "黄门码头的高架遮雨棚，雨点敲在锈铁皮顶上噼啪作响。" },
    { key: "shelter", x: 14, y: 24, look: "陈泊搭起来的修船雨棚，地上堆着桐油桶与湿透的杉木板。" },
    { key: "lampPostLit", x: 10, y: 25, look: "码头雨雾里一盏暖黄旧灯，光晕在水洼里拉出长长的倒影。" },
    { key: "lampPostLit", x: 25, y: 24, look: "通往沉水菜市的木栈道口，一盏防雨灯顽强亮着。" },
    { key: "lampPostLit", x: 25, y: 31, look: "骑楼雨巷北口的暖灯，照出地面积水里的霓虹残影。" },
    { key: "lampPostLit", x: 48, y: 24, look: "退水闸桥东端的界灯，照亮高架防洪堤的石阶。" },
    { key: "lampPostLit", x: 66, y: 24, look: "高架赛场入口的警示灯柱，雨水在灯罩上蒸起白汽。" },
    { key: "lampPostLit", x: 66, y: 31, look: "高架赛场南侧灯柱，远处雾海深处隐约传来铜铃余音。" },
    { key: "lampPost", x: 34, y: 24, look: "熄灭的铸铁灯杆，底座已被涨潮水位淹过半尺。" },
    { key: "lampPost", x: 58, y: 24, look: "锈蚀的防洪堤路灯，杆身绑着一根旧水位标尺。" },
    { key: "deadScreen", x: 20, y: 10, look: "水闸房外发黑的水文监测屏，玻璃上用粉笔写着：“先拉蓝闸，再堵红渠。”" },
    { key: "deadScreen", x: 20, y: 40, look: "骑楼当铺外闪烁不定的旧霓虹牌，残存着「赌坊 · 借道」几个字。" },
    { key: "deadScreen", x: 77, y: 26, look: "雾港渡口尽头的潮汐时刻屏，再往东便是被浓雾封锁的「迷雾沉船港」（第四章）。" },
    { key: "powerPole", x: 18, y: 17, look: "浸在浅水里的配电杆，电线垂进菜市水渠，冒出细碎蓝光。" },
    { key: "powerPole", x: 33, y: 17, look: "北岸水闸旁的旧电线杆，悬着半截生锈的闸门铁链。" },
    { key: "powerPole", x: 34, y: 36, look: "雨巷拐角的电杆，挂着一串褪色的防雨纸灯笼。" },
    { key: "powerPole", x: 54, y: 21, look: "东岸防洪堤的孤杆，海风卷着雨丝在这里发出呜咽。" },
    { key: "carriage", x: 30, y: 5, look: "半截被洪水冲进北菜市的旧公交车壳，车顶长满湿滑青苔。" },
    { key: "deadTree", x: 49, y: 16, look: "泡在雨雾里的老榕树残干，气根垂进青苔草地。" },
    { key: "deadTree", x: 53, y: 37, look: "被酸雨蚀空的枯木，枝桠间挂着一截破渔网。" },
    { key: "deadTree", x: 78, y: 22, look: "雾港尽头的海堤枯树，指向浓雾深处的迷雾沉船港。" }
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
