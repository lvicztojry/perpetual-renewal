/**
 * Open-World Exploration System (大世界探索：宝箱 / 回响机关解谜 / 终焉光核 / 残响记忆碑).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 * Populates Old City, Rustyard, and Rainport with dense discoverable points of interest,
 * Echo-powered environmental puzzles, collectible End-Land Shards, and region exploration
 * percentage milestones (30% / 60% / 100%).
 */
import type { CropId } from "./homestead";
import type { WorldAbilityId } from "./types";

export type ExplorationPoiKind = "chest" | "puzzle" | "shard" | "lore";
export type ChestTier = "common" | "exquisite" | "precious";

export type ExplorationReward = {
  tokens: number;
  xp: number;
  trainingPoints?: number;
  conviction?: number;
  seed?: CropId;
};

export type ExplorationPoi = {
  id: string;
  areaId: "oldcity" | "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood";
  x: number;
  y: number;
  kind: ExplorationPoiKind;
  tier?: ChestTier;
  name: string;
  /** Optional Echo required to solve a puzzle POI. */
  requiredEcho?: WorldAbilityId;
  prompt: string;
  successText: string;
  reward: ExplorationReward;
};

export type ExplorationState = {
  collectedIds: string[];
  claimedMilestones: string[]; // `${areaId}:30` | `${areaId}:60` | `${areaId}:100`
};

export function createInitialExploration(): ExplorationState {
  return {
    collectedIds: [],
    claimedMilestones: []
  };
}

export const EXPLORATION_POIS: ExplorationPoi[] = [
  // ==================== OLD CITY (旧城环 · 12 POIs) ====================
  {
    id: "oc:chest_alley",
    areaId: "oldcity",
    x: 12, y: 14,
    kind: "chest", tier: "common",
    name: "旧巷补给箱",
    prompt: "角落里蒙尘的铁皮补给箱，似乎还能撬开。",
    successText: "你打开了旧巷补给箱，翻出了一批完好的电玩代币与麦种！",
    reward: { tokens: 18, xp: 25, seed: "starwheat" }
  },
  {
    id: "oc:chest_north",
    areaId: "oldcity",
    x: 34, y: 10,
    kind: "chest", tier: "exquisite",
    name: "北街精致木箱",
    prompt: "藏在北街旧屋檐下的精致锁箱，隐约泛着微光。",
    successText: "打开北街精致木箱！收获代币、修行感悟与番茄种子。",
    reward: { tokens: 30, xp: 40, trainingPoints: 1, seed: "sun_tomato" }
  },
  {
    id: "oc:chest_east",
    areaId: "oldcity",
    x: 56, y: 20,
    kind: "chest", tier: "common",
    name: "东广场遗落箱",
    prompt: "广场东侧长椅后方半掩的旅行箱。",
    successText: "你收拾好箱内物资，顺带稳固了些许心神。",
    reward: { tokens: 20, xp: 25, conviction: 10 }
  },
  {
    id: "oc:chest_south",
    areaId: "oldcity",
    x: 41, y: 33,
    kind: "chest", tier: "precious",
    name: "南环珍贵秘匣",
    prompt: "旧城南环深处一只雕花铜匣，似是昔日行者留下的馈赠。",
    successText: "开启南环珍贵秘匣！获得丰厚代币、修行点与萤火浆果种子！",
    reward: { tokens: 45, xp: 60, trainingPoints: 1, seed: "firefly_berry" }
  },
  {
    id: "oc:puzzle_origin",
    areaId: "oldcity",
    x: 24, y: 20,
    kind: "puzzle",
    name: "残缺石台机关",
    requiredEcho: "origin",
    prompt: "一座缺了一角的石质机关台，似需以【原物】补全形制。",
    successText: "你以【原物】重塑缺角，石台咔哒弹开暗格，露出藏匿的修行笔记！",
    reward: { tokens: 28, xp: 45, trainingPoints: 1 }
  },
  {
    id: "oc:puzzle_verdant",
    areaId: "oldcity",
    x: 48, y: 14,
    kind: "puzzle",
    name: "枯萎古树坛",
    requiredEcho: "verdant",
    prompt: "花坛中的古树早已枯死，若以【茂木】灌注生机或许会有奇遇。",
    successText: "翠绿枝芽瞬间抽发，树洞中滚出一枚温润的补给胶囊！",
    reward: { tokens: 32, xp: 50, conviction: 15, seed: "moon_mint" }
  },
  {
    id: "oc:puzzle_keen",
    areaId: "oldcity",
    x: 20, y: 32,
    kind: "puzzle",
    name: "残响低语墙",
    requiredEcho: "keen_ear",
    prompt: "斑驳砖墙后隐约传来极细微的回音，需以【灵闻】辨听密码。",
    successText: "你凭【灵闻】捕捉到隐藏的叩击节奏，墙内暗格应声开启！",
    reward: { tokens: 35, xp: 50, trainingPoints: 1 }
  },
  {
    id: "oc:shard_west",
    areaId: "oldcity",
    x: 10, y: 24,
    kind: "shard",
    name: "终焉光核 · 旧西",
    prompt: "悬浮在旧城西巷的青金色结晶，散发着令人安心的暖意。",
    successText: "吸收「终焉光核 · 旧西」！信念涌动，对终焉之地的感知更敏锐了。",
    reward: { tokens: 15, xp: 35, conviction: 15 }
  },
  {
    id: "oc:shard_center",
    areaId: "oldcity",
    x: 36, y: 24,
    kind: "shard",
    name: "终焉光核 · 环心",
    prompt: "在旧城广场微风中缓缓旋转的青金光核。",
    successText: "吸收「终焉光核 · 环心」！体内的回响共鸣愈发清晰。",
    reward: { tokens: 15, xp: 35, conviction: 15 }
  },
  {
    id: "oc:shard_southeast",
    areaId: "oldcity",
    x: 58, y: 32,
    kind: "shard",
    name: "终焉光核 · 东南",
    prompt: "隐匿在东南角残垣之间的微光核心。",
    successText: "吸收「终焉光核 · 东南」！历练与信念双双提升。",
    reward: { tokens: 15, xp: 35, conviction: 15 }
  },
  {
    id: "oc:lore_1",
    areaId: "oldcity",
    x: 28, y: 14,
    kind: "lore",
    name: "旧城残碑 · 参与者手记",
    prompt: "石碑上刻着歪斜的字迹：『记住，不要在信念低迷时强行催动回响……』",
    successText: "『记住，不要在信念低迷时强行催动回响。心神不稳，回响便会反噬或失灵。先稳住呼吸，哪怕只用最朴素的拳脚。』——无名行者",
    reward: { tokens: 10, xp: 30, conviction: 10 }
  },
  {
    id: "oc:lore_2",
    areaId: "oldcity",
    x: 50, y: 28,
    kind: "lore",
    name: "旧城残碑 · 东门告示",
    prompt: "一块被烟熏黑的铁牌，记载着通往外域一的警告。",
    successText: "『出了旧城环便不再安全。外域一锈铁区游荡着人级与地级生肖的眼线，唯有磨砺回响与同伴羁绊，方能直面天级。』",
    reward: { tokens: 10, xp: 30 }
  },

  // ==================== RUSTYARD (外域一 · 锈铁仓库区 · 12 POIs) ====================
  {
    id: "ry:chest_gate",
    areaId: "rustyard",
    x: 12, y: 18,
    kind: "chest", tier: "common",
    name: "门岗军需箱",
    prompt: "锈铁区入口岗亭旁的废弃军需箱。",
    successText: "撬开军需箱，收获代币与一批暖阳番茄种子！",
    reward: { tokens: 24, xp: 35, seed: "sun_tomato" }
  },
  {
    id: "ry:chest_north",
    areaId: "rustyard",
    x: 36, y: 12,
    kind: "chest", tier: "exquisite",
    name: "仓库高架精致箱",
    prompt: "堆叠货箱深处藏着的精致铁匣。",
    successText: "打开精致铁匣！获得代币、修行点与薄荷种子！",
    reward: { tokens: 36, xp: 50, trainingPoints: 1, seed: "moon_mint" }
  },
  {
    id: "ry:chest_south",
    areaId: "rustyard",
    x: 52, y: 38,
    kind: "chest", tier: "exquisite",
    name: "南厂房暗藏箱",
    prompt: "南侧废弃传送带下方藏着的加密箱。",
    successText: "破解卡扣，收获丰厚物资与历练！",
    reward: { tokens: 38, xp: 55, trainingPoints: 1 }
  },
  {
    id: "ry:chest_east",
    areaId: "rustyard",
    x: 72, y: 22,
    kind: "chest", tier: "precious",
    name: "极东高台珍贵宝箱",
    prompt: "逼近天羊高台边缘的鎏金宝箱，守望者曾在此驻足。",
    successText: "开启极东珍贵宝箱！获得大量代币、修行点与萤火浆果种子！",
    reward: { tokens: 55, xp: 75, trainingPoints: 1, seed: "firefly_berry" }
  },
  {
    id: "ry:puzzle_blaze",
    areaId: "rustyard",
    x: 26, y: 26,
    kind: "puzzle",
    name: "封死锈铁火盆",
    requiredEcho: "blaze",
    prompt: "一座熄灭的赤铁火盆，锁死了旁边的机关暗匣，需以【爆燃】引燃。",
    successText: "轰！赤红烈焰瞬间吞没火盆，融断锈锁，暗匣应声弹开！",
    reward: { tokens: 42, xp: 65, trainingPoints: 1, conviction: 12 }
  },
  {
    id: "ry:puzzle_craft",
    areaId: "rustyard",
    x: 44, y: 18,
    kind: "puzzle",
    name: "断电配电机关",
    requiredEcho: "craft",
    prompt: "外域一的旧式配电箱零件散落，需以【巧物】重组电路。",
    successText: "你以【巧物】精准接通齿轮与导线，应急宝库门轰然滑开！",
    reward: { tokens: 40, xp: 60, trainingPoints: 1 }
  },
  {
    id: "ry:puzzle_shift",
    areaId: "rustyard",
    x: 62, y: 30,
    kind: "puzzle",
    name: "重力铁块机关",
    requiredEcho: "shift",
    prompt: "沉重的压板旁散落着实心铁块，需以【挪移】将其归位。",
    successText: "铁块稳稳落入凹槽，地下传出清脆回响，吐出一份秘藏补给！",
    reward: { tokens: 40, xp: 60, seed: "firefly_berry" }
  },
  {
    id: "ry:shard_west",
    areaId: "rustyard",
    x: 18, y: 34,
    kind: "shard",
    name: "终焉光核 · 锈西",
    prompt: "在锈迹斑斑的铁架间闪烁的青金光核。",
    successText: "吸收「终焉光核 · 锈西」！周身回响更加凝实。",
    reward: { tokens: 20, xp: 45, conviction: 18 }
  },
  {
    id: "ry:shard_mid",
    areaId: "rustyard",
    x: 48, y: 28,
    kind: "shard",
    name: "终焉光核 · 厂心",
    prompt: "悬浮在仓库区中央空地上的耀眼光核。",
    successText: "吸收「终焉光核 · 厂心」！信念显著恢复。",
    reward: { tokens: 20, xp: 45, conviction: 18 }
  },
  {
    id: "ry:shard_east",
    areaId: "rustyard",
    x: 70, y: 36,
    kind: "shard",
    name: "终焉光核 · 东崖",
    prompt: "靠近东面崖壁的稀世光核。",
    successText: "吸收「终焉光核 · 东崖」！距离外域探索圆满更近一步。",
    reward: { tokens: 20, xp: 45, conviction: 18 }
  },
  {
    id: "ry:lore_1",
    areaId: "rustyard",
    x: 31, y: 33,
    kind: "lore",
    name: "极道暗线密笺",
    prompt: "藏在铁管里的油纸便条，落款是一枚暗红棋子。",
    successText: "『极道暗桩留：地级生肖可不止一位，莫把外貌相似的敌人当成同一人。观察弱点，集火破韧方为上策。』",
    reward: { tokens: 15, xp: 40, conviction: 10 }
  },
  {
    id: "ry:lore_2",
    areaId: "rustyard",
    x: 60, y: 16,
    kind: "lore",
    name: "猫队涂鸦铁板",
    prompt: "铁板上画着一只咧嘴笑的黑猫，旁边写着歪歪扭扭的字。",
    successText: "『二娃到此一游！谁要是能穿过东边那扇大黄门，记得替我们看看沉雨镇的码头还在不在！——乔』",
    reward: { tokens: 15, xp: 40 }
  },
  // Expanded South & Far-East Wings of Rustyard (Zones 5 & 6)
  {
    id: "ry:chest_graveyard",
    areaId: "rustyard",
    x: 22, y: 57,
    kind: "chest", tier: "exquisite",
    name: "机车坟场维修箱",
    prompt: "报废火车头旁半掩的重型铁皮工具箱。",
    successText: "开启机车坟场维修箱，收获代币、修行点与暖阳番茄种子！",
    reward: { tokens: 42, xp: 60, trainingPoints: 1, seed: "sun_tomato" }
  },
  {
    id: "ry:chest_furnace",
    areaId: "rustyard",
    x: 103, y: 19,
    kind: "chest", tier: "precious",
    name: "熔炉核心珍贵秘匣",
    prompt: "赤红熔炉北塔内残留余温的鎏金秘匣。",
    successText: "开启熔炉核心秘匣！获得巨额代币、修行点与萤火浆果种子！",
    reward: { tokens: 65, xp: 85, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "ry:chest_cliff",
    areaId: "rustyard",
    x: 120, y: 27,
    kind: "chest", tier: "exquisite",
    name: "东崖栈道遗宝箱",
    prompt: "高悬于东面断崖观景台尽头的精致锁箱。",
    successText: "在断崖狂风中打开宝箱，收获丰厚物资与信念鼓舞！",
    reward: { tokens: 48, xp: 65, conviction: 15 }
  },
  {
    id: "ry:puzzle_smelter",
    areaId: "rustyard",
    x: 103, y: 58,
    kind: "puzzle",
    name: "南熔炉熄火炉芯",
    requiredEcho: "blaze",
    prompt: "南侧炼钢地库中央的巨型熄火炉芯，需以【爆燃】重新引燃。",
    successText: "炽焰冲天而起！炉芯底部暗槽弹开，滚出珍贵修行秘卷！",
    reward: { tokens: 55, xp: 80, trainingPoints: 1, conviction: 15 }
  },
  {
    id: "ry:puzzle_pit",
    areaId: "rustyard",
    x: 46, y: 62,
    kind: "puzzle",
    name: "检修坑道压重闸",
    requiredEcho: "origin",
    prompt: "机车检修坑道的铁闸缺了配重块，需以【原物】凝石压实。",
    successText: "石块落位，检修坑暗门缓缓升起，露出尘封的应急物资！",
    reward: { tokens: 45, xp: 65, trainingPoints: 1 }
  },
  {
    id: "ry:shard_graveyard",
    areaId: "rustyard",
    x: 68, y: 69,
    kind: "shard",
    name: "终焉光核 · 铁冢",
    prompt: "悬浮在南侧铁道尽头信号坪上的青金光核。",
    successText: "吸收「终焉光核 · 铁冢」！回响脉络愈发宽广。",
    reward: { tokens: 25, xp: 55, conviction: 20 }
  },
  {
    id: "ry:shard_bastion",
    areaId: "rustyard",
    x: 119, y: 59,
    kind: "shard",
    name: "终焉光核 · 东堡",
    prompt: "东南哨堡废墟上空微微脉动的稀世光核。",
    successText: "吸收「终焉光核 · 东堡」！信念瞬间充盈。",
    reward: { tokens: 25, xp: 55, conviction: 20 }
  },
  {
    id: "ry:lore_furnace",
    areaId: "rustyard",
    x: 93, y: 26,
    kind: "lore",
    name: "熔炉石碑 · 天级之影",
    prompt: "矗立在通往熔炉区悬崖路口的残破警示碑。",
    successText: "『越过天羊高台往东，便是旧日炼铸生肖面具的赤红熔炉。火虽已熄，余烬犹存。』",
    reward: { tokens: 18, xp: 45 }
  },

  // ==================== RAINPORT (外域二 · 沉雨黄门镇 · 12 POIs) ====================
  {
    id: "rp:chest_pier",
    areaId: "rainport",
    x: 14, y: 20,
    kind: "chest", tier: "common",
    name: "码头防水箱",
    prompt: "淋满雨水却依然密封完好的橡胶补给箱。",
    successText: "打开防水箱，收获代币与夜光薄荷种子！",
    reward: { tokens: 30, xp: 45, seed: "moon_mint" }
  },
  {
    id: "rp:chest_north",
    areaId: "rainport",
    x: 38, y: 12,
    kind: "chest", tier: "exquisite",
    name: "雨巷精致银匣",
    prompt: "沉雨北巷霓虹灯牌下闪闪发亮的银边锁箱。",
    successText: "打开雨巷银匣！获得丰厚代币与修行点！",
    reward: { tokens: 45, xp: 65, trainingPoints: 1 }
  },
  {
    id: "rp:chest_bridge",
    areaId: "rainport",
    x: 58, y: 34,
    kind: "chest", tier: "exquisite",
    name: "桥墩暗藏箱",
    prompt: "东岸高架桥墩阴影里的防潮铁箱。",
    successText: "开启桥墩暗箱，获得代币与萤火浆果种子！",
    reward: { tokens: 48, xp: 70, seed: "firefly_berry" }
  },
  {
    id: "rp:chest_east",
    areaId: "rainport",
    x: 72, y: 24,
    kind: "chest", tier: "precious",
    name: "黄门秘藏珍匣",
    prompt: "沉雨黄门镇极东端一只流光溢彩的珍贵秘匣。",
    successText: "开启黄门秘藏珍匣！收获巨额代币、2 点修行点与稀世种子！",
    reward: { tokens: 70, xp: 95, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "rp:puzzle_leap",
    areaId: "rainport",
    x: 28, y: 34,
    kind: "puzzle",
    name: "断桥孤台机关",
    requiredEcho: "leap",
    prompt: "水洼另一侧的孤立石台上有共振装置，需以【跃迁】瞬身触发。",
    successText: "青光一闪，你借【跃迁】瞬踏孤台，隐藏宝匣从水雾中浮现！",
    reward: { tokens: 50, xp: 75, trainingPoints: 1, conviction: 15 }
  },
  {
    id: "rp:puzzle_snatch",
    areaId: "rainport",
    x: 47, y: 19,
    kind: "puzzle",
    name: "铁笼悬钥机关",
    requiredEcho: "snatch",
    prompt: "铁笼内悬着一枚铜钥，伸手够不到，需以【探囊】隔空取物。",
    successText: "你抬手施展【探囊】，铜钥瞬间落入掌心，顺利开启铁笼秘宝！",
    reward: { tokens: 50, xp: 75, trainingPoints: 1 }
  },
  {
    id: "rp:puzzle_blaze",
    areaId: "rainport",
    x: 61, y: 13,
    kind: "puzzle",
    name: "暴雨灯塔火盆",
    requiredEcho: "blaze",
    prompt: "大雨浇灭了港口信号盆，唯有【爆燃】的炽焰能将其重新点亮。",
    successText: "赤焰冲破雨幕直照长空！灯塔暗舱自动弹开，露出珍贵回响残页！",
    reward: { tokens: 55, xp: 80, trainingPoints: 1, conviction: 20 }
  },
  {
    id: "rp:shard_pier",
    areaId: "rainport",
    x: 16, y: 36,
    kind: "shard",
    name: "终焉光核 · 雨港",
    prompt: "在积水倒影中格外醒目的青金光核。",
    successText: "吸收「终焉光核 · 雨港」！信念在雨夜中愈发澄明。",
    reward: { tokens: 25, xp: 55, conviction: 20 }
  },
  {
    id: "rp:shard_mid",
    areaId: "rainport",
    x: 48, y: 30,
    kind: "shard",
    name: "终焉光核 · 黄门",
    prompt: "悬浮在沉雨镇中心街道上空的耀眼光核。",
    successText: "吸收「终焉光核 · 黄门」！回响脉络随之拓宽。",
    reward: { tokens: 25, xp: 55, conviction: 20 }
  },
  {
    id: "rp:shard_east",
    areaId: "rainport",
    x: 65, y: 33,
    kind: "shard",
    name: "终焉光核 · 东堤",
    prompt: "东堤尽头在雷雨中屹立不散的结晶光核。",
    successText: "吸收「终焉光核 · 东堤」！",
    reward: { tokens: 25, xp: 55, conviction: 20 }
  },
  {
    id: "rp:lore_1",
    areaId: "rainport",
    x: 29, y: 15,
    kind: "lore",
    name: "沉雨镇碑文 · 黄门秘闻",
    prompt: "刻在防潮铜碑上的古老记录，提及各域之间的通道。",
    successText: "『每一扇黄门背后，都是一座独立的试炼回廊。越往深处，越能听见某种仿佛「生生不息」的心跳声。』",
    reward: { tokens: 18, xp: 50, conviction: 12 }
  },
  {
    id: "rp:lore_ship",
    areaId: "rainport",
    x: 90, y: 27,
    kind: "lore",
    name: "防波堤航海日志",
    prompt: "绑在东堤系缆桩上的防水航海簿。",
    successText: "『暴风雨把巨型货轮推上了东北海礁，而东南角的旧灯塔早已熄灭。若能走遍整座沉雨镇，或许能看清终焉海域的边界。』",
    reward: { tokens: 20, xp: 55 }
  },

  // ==================== MISTPORT (外域三 · 迷雾沉船港 · 24 POIs) ====================
  {
    id: "mp:chest_quay", areaId: "mistport", x: 12, y: 46, kind: "chest", tier: "common",
    name: "西码头防雾补给箱", prompt: "码头发电棚旁的密封补给箱。",
    successText: "撬开防雾补给箱，收获代币与夜光薄荷种子！",
    reward: { tokens: 35, xp: 55, seed: "moon_mint" }
  },
  {
    id: "mp:chest_reef", areaId: "mistport", x: 16, y: 12, kind: "chest", tier: "exquisite",
    name: "潮汐礁滩沉箱", prompt: "退潮后露出的锈蚀铜皮沉箱。",
    successText: "开启潮汐沉箱，收获丰厚代币、修行点与暖阳番茄种子！",
    reward: { tokens: 50, xp: 75, trainingPoints: 1, seed: "sun_tomato" }
  },
  {
    id: "mp:chest_hull_a", areaId: "mistport", x: 63, y: 16, kind: "chest", tier: "exquisite",
    name: "西沉船甲板箱", prompt: "沉船坟场西舰舱口旁的加固木箱。",
    successText: "打开甲板箱，收获代币与修行感悟！",
    reward: { tokens: 52, xp: 80, trainingPoints: 1 }
  },
  {
    id: "mp:chest_hull_c", areaId: "mistport", x: 103, y: 21, kind: "chest", tier: "precious",
    name: "东巨轮船长秘匣", prompt: "沉船坟场最大货轮深处的鎏金秘匣。",
    successText: "开启东巨轮秘匣！收获巨额代币、2 点修行点与萤火浆果种子！",
    reward: { tokens: 80, xp: 105, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "mp:chest_cave_w", areaId: "mistport", x: 16, y: 84, kind: "chest", tier: "exquisite",
    name: "海蚀洞走私铁匣", prompt: "潮湿岩壁凹槽里藏着的防潮铁匣。",
    successText: "开启走私铁匣，收获代币与信念补给！",
    reward: { tokens: 55, xp: 80, conviction: 15 }
  },
  {
    id: "mp:chest_cave_e", areaId: "mistport", x: 50, y: 85, kind: "chest", tier: "common",
    name: "东岩廊遗落箱", prompt: "海蚀洞东出口旁的旅行箱。",
    successText: "拾取箱中物资，获得代币与历练！",
    reward: { tokens: 38, xp: 60 }
  },
  {
    id: "mp:chest_drydock", areaId: "mistport", x: 126, y: 74, kind: "chest", tier: "precious",
    name: "干船坞金库暗匣", prompt: "风暴干船坞龙门架下锁死的重型金匣。",
    successText: "撬开金库暗匣！获得大量代币、修行点与萤火浆果种子！",
    reward: { tokens: 75, xp: 100, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "mp:chest_altar_n", areaId: "mistport", x: 146, y: 24, kind: "chest", tier: "precious",
    name: "北崖观涛珍贵宝箱", prompt: "极东北悬崖栈道尽头迎风而立的鎏金宝箱。",
    successText: "开启观涛珍贵宝箱！获得丰厚代币与修行点！",
    reward: { tokens: 85, xp: 110, trainingPoints: 2, conviction: 20 }
  },
  {
    id: "mp:puzzle_gale_1", areaId: "mistport", x: 64, y: 48, kind: "puzzle", requiredEcho: "gale",
    name: "灯塔驱雾风车阵", prompt: "灯塔岛西侧停转的巨型青铜风车，需以【劲风】重新吹动。",
    successText: "【劲风】呼啸而过！青铜风车飞速旋转，吹开迷雾露出隐藏宝库！",
    reward: { tokens: 70, xp: 95, trainingPoints: 2, conviction: 20 }
  },
  {
    id: "mp:puzzle_gale_2", areaId: "mistport", x: 148, y: 72, kind: "puzzle", requiredEcho: "gale",
    name: "南崖风帆共鸣柱", prompt: "极东南海崖上的古老风帆石柱，唯有【劲风】能令其齐鸣。",
    successText: "狂风鼓满石帆，崖底暗格吐出一份稀世修行秘宝！",
    reward: { tokens: 75, xp: 100, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "mp:puzzle_blaze", areaId: "mistport", x: 38, y: 15, kind: "puzzle", requiredEcho: "blaze",
    name: "搁浅渔船烽火盆", prompt: "西北礁滩渔船残骸上的湿冷烽火盆，需以【爆燃】强行点燃。",
    successText: "烈焰冲破海雾！船舱暗格弹开，露出完好的历练补给！",
    reward: { tokens: 55, xp: 80, trainingPoints: 1 }
  },
  {
    id: "mp:puzzle_snatch", areaId: "mistport", x: 84, y: 22, kind: "puzzle", requiredEcho: "snatch",
    name: "沉船吊笼铜钥", prompt: "沉船桅杆高处悬着的铁笼里有枚钥匙，需以【探囊】隔空取物。",
    successText: "你施展【探囊】凌空取下铜钥，顺利打开桅杆下的船长暗箱！",
    reward: { tokens: 60, xp: 85, trainingPoints: 1 }
  },
  {
    id: "mp:puzzle_keen", areaId: "mistport", x: 42, y: 74, kind: "puzzle", requiredEcho: "keen_ear",
    name: "海蚀洞回声密壁", prompt: "海蚀洞深处岩壁回音异常，需以【灵闻】听出空心暗门。",
    successText: "你凭【灵闻】敲开空心岩壁，发现前人藏匿的宝匣！",
    reward: { tokens: 55, xp: 80, trainingPoints: 1, conviction: 15 }
  },
  {
    id: "mp:puzzle_craft", areaId: "mistport", x: 105, y: 78, kind: "puzzle", requiredEcho: "craft",
    name: "干船坞绞盘机关", prompt: "干船坞栈桥旁的生锈绞盘齿轮脱落，需以【巧物】修好。",
    successText: "你以【巧物】装回齿轮，绞盘从水底拉起一只密封防水箱！",
    reward: { tokens: 60, xp: 85, trainingPoints: 1 }
  },
  {
    id: "mp:shard_reef", areaId: "mistport", x: 20, y: 26, kind: "shard",
    name: "终焉光核 · 潮礁", prompt: "悬浮在西北潮汐浅滩上的青金光核。",
    successText: "吸收「终焉光核 · 潮礁」！信念与感知双双跃升。",
    reward: { tokens: 30, xp: 65, conviction: 20 }
  },
  {
    id: "mp:shard_ship", areaId: "mistport", x: 90, y: 14, kind: "shard",
    name: "终焉光核 · 沉舰", prompt: "在沉船坟场高耸船尾闪烁的光核。",
    successText: "吸收「终焉光核 · 沉舰」！",
    reward: { tokens: 30, xp: 65, conviction: 20 }
  },
  {
    id: "mp:shard_island", areaId: "mistport", x: 88, y: 46, kind: "shard",
    name: "终焉光核 · 灯塔", prompt: "灯塔岛东侧礁坪上悬浮的璀璨光核。",
    successText: "吸收「终焉光核 · 灯塔」！",
    reward: { tokens: 30, xp: 65, conviction: 20 }
  },
  {
    id: "mp:shard_cave", areaId: "mistport", x: 32, y: 74, kind: "shard",
    name: "终焉光核 · 海蚀", prompt: "海蚀洞幽暗岩柱间微微发光的核心。",
    successText: "吸收「终焉光核 · 海蚀」！",
    reward: { tokens: 30, xp: 65, conviction: 20 }
  },
  {
    id: "mp:shard_dock", areaId: "mistport", x: 118, y: 86, kind: "shard",
    name: "终焉光核 · 船坞", prompt: "干船坞南侧堤坝尽头的稀世光核。",
    successText: "吸收「终焉光核 · 船坞」！",
    reward: { tokens: 30, xp: 65, conviction: 20 }
  },
  {
    id: "mp:shard_altar", areaId: "mistport", x: 148, y: 42, kind: "shard",
    name: "终焉光核 · 凌波", prompt: "天马高台北翼在狂风中纹丝不动的光核。",
    successText: "吸收「终焉光核 · 凌波」！",
    reward: { tokens: 35, xp: 75, conviction: 25 }
  },
  {
    id: "mp:lore_1", areaId: "mistport", x: 20, y: 54, kind: "lore",
    name: "迷雾港灯塔志", prompt: "刻在西码头石碑上的古老港口记录。",
    successText: "『灯塔熄灭的那一天，三艘远洋货轮同时触礁。从那以后，迷雾港便成了蛇、猪、马三系生肖的猎场。』",
    reward: { tokens: 20, xp: 55 }
  },
  {
    id: "mp:lore_2", areaId: "mistport", x: 76, y: 24, kind: "lore",
    name: "沉船残页 · 极道海路", prompt: "压在船舱罗盘下的油纸密信。",
    successText: "『燕老大交代：迷雾港的水太深，单凭一人之力绝难同时应对三只地级。若遇同行良人，务必携手破局。』",
    reward: { tokens: 20, xp: 55, conviction: 10 }
  },
  {
    id: "mp:lore_3", areaId: "mistport", x: 84, y: 82, kind: "lore",
    name: "干船坞警示牌", prompt: "半块生锈的铁皮警示牌，上面用粉笔补了几行小字。",
    successText: "『记住！地级生肖每种可以有很多位，外表不同、脾气也不同；唯有极东高台上的「天马」，才是这片海域唯一的天级主宰。』",
    reward: { tokens: 20, xp: 55 }
  },
  {
    id: "mp:lore_4", areaId: "mistport", x: 138, y: 50, kind: "lore",
    name: "凌波古碑", prompt: "立于天马高台入口处的风化巨碑。",
    successText: "『唯有历经礁滩、沉船、灯塔与干船坞的试炼，方能听懂狂风的节拍，唤醒沉睡的【劲风】。』",
    reward: { tokens: 25, xp: 65, conviction: 15 }
  },
  // Expanded South & Far-East Wings of Rainport (Zones 5 & 6)
  {
    id: "rp:chest_sunken",
    areaId: "rainport",
    x: 18, y: 52,
    kind: "chest", tier: "exquisite",
    name: "孤岛旧市精致箱",
    prompt: "西南沉水孤岛上完好无损的防水铜箱。",
    successText: "打开孤岛铜箱，收获丰厚代币、修行点与薄荷种子！",
    reward: { tokens: 50, xp: 70, trainingPoints: 1, seed: "moon_mint" }
  },
  {
    id: "rp:chest_freighter",
    areaId: "rainport",
    x: 112, y: 15,
    kind: "chest", tier: "precious",
    name: "搁浅货轮船长珍匣",
    prompt: "登上巨型搁浅货轮后在船桥前发现的鎏金密封匣。",
    successText: "开启船长珍匣！获得巨额代币、2 点修行点与萤火浆果种子！",
    reward: { tokens: 80, xp: 100, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "rp:chest_lighthouse",
    areaId: "rainport",
    x: 116, y: 60,
    kind: "chest", tier: "precious",
    name: "深海灯塔守望箱",
    prompt: "东南灯塔岬角边缘的珍贵守望者补给箱。",
    successText: "打开灯塔守望箱！收获丰厚补给与强烈信念共鸣！",
    reward: { tokens: 65, xp: 85, trainingPoints: 1, conviction: 20 }
  },
  {
    id: "rp:puzzle_bell",
    areaId: "rainport",
    x: 67, y: 59,
    kind: "puzzle",
    name: "沉没钟台共鸣机关",
    requiredEcho: "keen_ear",
    prompt: "半淹没的旧钟台下传来水底低频震动，需以【灵闻】捕捉共鸣频率。",
    successText: "你凭【灵闻】校准水下钟摆，石台轰然开启露出秘藏！",
    reward: { tokens: 55, xp: 80, trainingPoints: 1, conviction: 15 }
  },
  {
    id: "rp:puzzle_cargo",
    areaId: "rainport",
    x: 104, y: 15,
    kind: "puzzle",
    name: "货轮甲板锁舱",
    requiredEcho: "snatch",
    prompt: "甲板铁栅栏内掉着一枚货舱密钥，需以【探囊】隔空取出。",
    successText: "你施展【探囊】隔空取回货舱密钥，顺利打开甲板暗舱！",
    reward: { tokens: 60, xp: 85, trainingPoints: 1, seed: "firefly_berry" }
  },
  {
    id: "rp:shard_sunken",
    areaId: "rainport",
    x: 27, y: 69,
    kind: "shard",
    name: "终焉光核 · 沉街",
    prompt: "南堤尽头雨雾中熠熠生辉的青金光核。",
    successText: "吸收「终焉光核 · 沉街」！信念与历练双双跃升。",
    reward: { tokens: 28, xp: 60, conviction: 20 }
  },
  {
    id: "rp:shard_cape",
    areaId: "rainport",
    x: 100, y: 55,
    kind: "shard",
    name: "终焉光核 · 岬角",
    prompt: "悬在灯塔海崖草坡上的澄澈光核。",
    successText: "吸收「终焉光核 · 岬角」！",
    reward: { tokens: 28, xp: 60, conviction: 20 }
  },
  {
    id: "rp:lore_ship",
    areaId: "rainport",
    x: 90, y: 27,
    kind: "lore",
    name: "防波堤航海日志",
    prompt: "绑在东堤系缆桩上的防水航海簿。",
    successText: "『暴风雨把巨型货轮推上了东北海礁，而东南角的旧灯塔早已熄灭。若能走遍整座沉雨镇，或许能看清终焉海域的边界。』",
    reward: { tokens: 20, xp: 55 }
  },

  // ==================== ASHPIT (炽灰矿坑 · 12 POIs) ====================
  {
    id: "ap:chest_west_camp",
    areaId: "ashpit", x: 14, y: 46,
    kind: "chest", tier: "common", name: "矿坑西营补给箱",
    prompt: "猫队先遣营帐旁的加固物资箱。",
    successText: "你打开补给箱，收获电玩代币与暖阳番茄种子！",
    reward: { tokens: 28, xp: 40, seed: "sun_tomato" }
  },
  {
    id: "ap:lore_qinglong_map",
    areaId: "ashpit", x: 20, y: 54,
    kind: "lore", name: "残碑 · 青龙舆图注记",
    prompt: "矿柱上刻着八枚地级生肖的暗语方位。",
    successText: "碑文残字：「八根针，十二载。先赢其局，再问初心——丑牛、卯兔、辰龙、巳蛇、申猴、酉鸡、戌狗、亥猪。」",
    reward: { tokens: 20, xp: 55, conviction: 8 }
  },
  {
    id: "ap:shard_moonpit",
    areaId: "ashpit", x: 36, y: 18,
    kind: "shard", name: "朔望矿井光核",
    prompt: "矿井北壁泛着银白月相光晕的终焉光核。",
    successText: "吸收朔望矿井光核！修行点 +1，信念大幅稳固。",
    reward: { tokens: 35, xp: 60, trainingPoints: 1, conviction: 12 }
  },
  {
    id: "ap:puzzle_cage_lock",
    areaId: "ashpit", x: 68, y: 18,
    kind: "puzzle", requiredEcho: "snatch", name: "铁笼机关箱",
    prompt: "锁在双层铁栅后的兵器箱，伸手够不到。",
    successText: "【探囊】隔空取物！拿到精致兵器箱内的丰厚代币与感悟。",
    reward: { tokens: 45, xp: 65, trainingPoints: 1 }
  },
  {
    id: "ap:chest_cage_east",
    areaId: "ashpit", x: 88, y: 18,
    kind: "chest", tier: "exquisite", name: "斗技场东侧铁箱",
    prompt: "酉鸡擂台东边观众席下藏着的铁箱。",
    successText: "打开铁箱！收获代币与夜光薄荷种子。",
    reward: { tokens: 40, xp: 55, seed: "moon_mint" }
  },
  {
    id: "ap:lore_wen_qiaoyun",
    areaId: "ashpit", x: 72, y: 46,
    kind: "lore", name: "天堂口旧档 · 金丝猴残页",
    prompt: "中央熔渣枢纽石桌上压着半页泛黄的天堂口档案。",
    successText: "残页记载：「文巧云，数十年前反叛先驱，曾真正成为生肖『金丝猴』，早已殒命于双龙之手——可矿坑深处的法则裂缝里，为何隐约有异样的回响涟漪？」",
    reward: { tokens: 25, xp: 65, conviction: 10 }
  },
  {
    id: "ap:puzzle_slag_vent",
    areaId: "ashpit", x: 84, y: 54,
    kind: "puzzle", requiredEcho: "gale", name: "炽灰风阀密匣",
    prompt: "滚烫矿灰封死了风阀，需要强风吹散。",
    successText: "【劲风】呼啸吹散炽灰，露出珍贵密匣！",
    reward: { tokens: 50, xp: 75, trainingPoints: 1, seed: "firefly_berry" }
  },
  {
    id: "ap:chest_glass_post",
    areaId: "ashpit", x: 20, y: 80,
    kind: "chest", tier: "exquisite", name: "玻璃房外木签匣",
    prompt: "摆烂狗场地外散落着一匣未启封的旧木签与补给。",
    successText: "清点木签匣，获得丰厚代币与信念恢复。",
    reward: { tokens: 38, xp: 55, conviction: 10 }
  },
  {
    id: "ap:shard_glass_south",
    areaId: "ashpit", x: 44, y: 84,
    kind: "shard", name: "旧驿静默光核",
    prompt: "西南隔音走廊尽头悬浮的澄明光核。",
    successText: "吸收旧驿静默光核！修行点 +1。",
    reward: { tokens: 35, xp: 60, trainingPoints: 1 }
  },
  {
    id: "ap:puzzle_ring_wall",
    areaId: "ashpit", x: 104, y: 80,
    kind: "puzzle", requiredEcho: "keen_ear", name: "环形暗壁回声匣",
    prompt: "六面石壁中只有一面背后是空的，敲击声音细微难辨。",
    successText: "【灵闻】听穿空壁回声，取出暗藏的珍贵宝箱！",
    reward: { tokens: 55, xp: 75, trainingPoints: 1 }
  },
  {
    id: "ap:chest_fan_hall",
    areaId: "ashpit", x: 140, y: 44,
    kind: "chest", tier: "precious", name: "四情赌厅珍贵宝箱",
    prompt: "地下赌厅配对机旁锁着一只烫金宝箱。",
    successText: "开启珍贵宝箱！收获大量代币、修行点与萤火浆果种子。",
    reward: { tokens: 65, xp: 85, trainingPoints: 2, seed: "firefly_berry" }
  },
  {
    id: "ap:lore_cat_squad",
    areaId: "ashpit", x: 136, y: 56,
    kind: "lore", name: "猫队手记 · 二十一人名册",
    prompt: "墙角留着白九工整记录的猫队觉醒进度表。",
    successText: "手记写着：「钱五【双生花】、宋七【爆燃】、白九【液化】、苏闪【灵视】、林檎【激发】……待全员跨越地级生死局，猫队二十一人终将屠神。」",
    reward: { tokens: 25, xp: 60, conviction: 10 }
  },

  // ==================== DEADWOOD (枯林猎场 · 12 POIs) ====================
  {
    id: "dw:chest_outpost",
    areaId: "deadwood", x: 14, y: 46,
    kind: "chest", tier: "common", name: "枯林哨口补给箱",
    prompt: "造反小队留下的弹药与干粮补给箱。",
    successText: "打开枯林哨口补给箱，收获代币与星麦种子！",
    reward: { tokens: 32, xp: 45, seed: "starwheat" }
  },
  {
    id: "dw:puzzle_penglai_gate",
    areaId: "deadwood", x: 20, y: 18,
    kind: "puzzle", requiredEcho: "gale", name: "蓬莱风锁暗阁",
    prompt: "十六宫格门廊上方的暗阁需借强风撞开插销。",
    successText: "【劲风】撞开插销！获得珍贵修行感悟与代币。",
    reward: { tokens: 50, xp: 75, trainingPoints: 1 }
  },
  {
    id: "dw:shard_penglai",
    areaId: "deadwood", x: 38, y: 20,
    kind: "shard", name: "蓬莱迷楼光核",
    prompt: "蓬莱迷宫东窗畔闪烁着微光的终焉光核。",
    successText: "吸收蓬莱迷楼光核！修行点 +1，信念 +12。",
    reward: { tokens: 40, xp: 65, trainingPoints: 1, conviction: 12 }
  },
  {
    id: "dw:chest_pig_pavilion",
    areaId: "deadwood", x: 66, y: 18,
    kind: "chest", tier: "exquisite", name: "概率赌棚筹码箱",
    prompt: "亥猪长桌底下一只沉甸甸的筹码箱。",
    successText: "打开筹码箱！收获丰厚代币与夜光薄荷种子。",
    reward: { tokens: 48, xp: 60, seed: "moon_mint" }
  },
  {
    id: "dw:lore_tiger_rebel",
    areaId: "deadwood", x: 70, y: 46,
    kind: "lore", name: "地虎造反营 · 盟誓木牌",
    prompt: "独木桥峡谷口钉着一块粗糙却滚烫的木牌。",
    successText: "木牌刻着赔钱虎歪歪扭扭的大字：「老子赔钱虎今天带着卯兔、亥猪干一票大的！谁敢拦路就上独木桥！」",
    reward: { tokens: 25, xp: 60, conviction: 12 }
  },
  {
    id: "dw:puzzle_canyon_rope",
    areaId: "deadwood", x: 86, y: 54,
    kind: "puzzle", requiredEcho: "blaze", name: "焦木封锁箱",
    prompt: "峡谷东坡被枯藤死死缠住的铁皮箱。",
    successText: "【爆燃】烧断枯藤，取出箱内的修行感悟与代币！",
    reward: { tokens: 55, xp: 75, trainingPoints: 1 }
  },
  {
    id: "dw:lore_ant_morse",
    areaId: "deadwood", x: 30, y: 80,
    kind: "lore", name: "《蝼蚁说》· 摩斯刻痕石碑",
    prompt: "西南暗道窗台下满是颤抖手指划出的刻痕与点划节奏。",
    successText: "你辨认出那道绝望而清醒的笔迹——一个深深的「逃」字，以及燕知春与猫队周末约定的摩斯联络暗号。它们不是怪物，是被剥夺五官的受罚者。",
    reward: { tokens: 30, xp: 75, conviction: 15 }
  },
  {
    id: "dw:chest_ant_tunnel",
    areaId: "deadwood", x: 46, y: 82,
    kind: "chest", tier: "exquisite", name: "暗道遗留行囊",
    prompt: "暗道石阶角落里遗落的旧行囊。",
    successText: "整理行囊，获得代币与暖阳番茄种子。",
    reward: { tokens: 42, xp: 60, seed: "sun_tomato" }
  },
  {
    id: "dw:shard_tug_yard",
    areaId: "deadwood", x: 102, y: 82,
    kind: "shard", name: "刑官铁垒光核",
    prompt: "道城刑官拔河场西侧石柱顶端的赤红光核。",
    successText: "吸收刑官铁垒光核！修行点 +1，信念 +12。",
    reward: { tokens: 42, xp: 70, trainingPoints: 1, conviction: 12 }
  },
  {
    id: "dw:chest_tug_east",
    areaId: "deadwood", x: 128, y: 82,
    kind: "chest", tier: "precious", name: "丑牛调度铁匣",
    prompt: "女地牛场边留给通过零牺牲考验者的铁匣。",
    successText: "开启调度铁匣！收获大量代币与萤火浆果种子。",
    reward: { tokens: 65, xp: 85, trainingPoints: 1, seed: "firefly_berry" }
  },
  {
    id: "dw:puzzle_cangjie_seal",
    areaId: "deadwood", x: 140, y: 44,
    kind: "puzzle", requiredEcho: "keen_ear", name: "凤凰衔书台暗印",
    prompt: "红门石阶旁的暗印发出微弱的汉字共鸣声。",
    successText: "【灵闻】捕捉古字共鸣，解锁棋台前的珍贵秘藏！",
    reward: { tokens: 65, xp: 90, trainingPoints: 2 }
  },
  {
    id: "dw:lore_geduan_sky",
    areaId: "deadwood", x: 140, y: 56,
    kind: "lore", name: "残碑 · 【隔断】之穹",
    prompt: "极东高台前矗立着一块仰望天穹的断碑。",
    successText: "碑文写道：「地阴龙不死，【隔断】不碎，十日之记忆永悬天穹。唯有在仓颉棋局里赌上一切，方能令全城醒来。」",
    reward: { tokens: 35, xp: 85, conviction: 15 }
  }
];

export function poisInArea(areaId: string): ExplorationPoi[] {
  return EXPLORATION_POIS.filter(p => p.areaId === areaId);
}

export function poiAt(areaId: string, x: number, y: number): ExplorationPoi | null {
  return EXPLORATION_POIS.find(p => p.areaId === areaId && p.x === x && p.y === y) ?? null;
}

export function regionExplorationProgress(
  areaId: "oldcity" | "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood",
  state: ExplorationState
): { found: number; total: number; pct: number } {
  const list = poisInArea(areaId);
  const set = new Set(state.collectedIds);
  const found = list.filter(p => set.has(p.id)).length;
  const total = list.length;
  const pct = total > 0 ? Math.round((found / total) * 100) : 0;
  return { found, total, pct };
}

export type MilestoneTier = 30 | 60 | 100;

export const EXPLORATION_MILESTONES: Record<MilestoneTier, { label: string; tokens: number; trainingPoints: number; seed: CropId }> = {
  30: { label: "探索度 30%", tokens: 40, trainingPoints: 1, seed: "sun_tomato" },
  60: { label: "探索度 60%", tokens: 75, trainingPoints: 2, seed: "moon_mint" },
  100: { label: "探索度 100% 圆满", tokens: 150, trainingPoints: 3, seed: "firefly_berry" }
};

export function tryInteractPoi(
  poi: ExplorationPoi,
  state: ExplorationState,
  abilities: WorldAbilityId[]
): { ok: boolean; alreadyCollected?: boolean; missingEcho?: WorldAbilityId; next: ExplorationState; message: string } {
  if (state.collectedIds.includes(poi.id)) {
    return {
      ok: false,
      alreadyCollected: true,
      next: state,
      message: poi.kind === "lore" ? poi.successText : `「${poi.name}」已经探索过了。`
    };
  }
  if (poi.requiredEcho && !abilities.includes(poi.requiredEcho)) {
    return {
      ok: false,
      missingEcho: poi.requiredEcho,
      next: state,
      message: `${poi.prompt}（尚未觉醒所需回响，可先推进剧情觉醒后再来解开！）`
    };
  }
  return {
    ok: true,
    next: {
      ...state,
      collectedIds: [...state.collectedIds, poi.id]
    },
    message: poi.successText
  };
}
