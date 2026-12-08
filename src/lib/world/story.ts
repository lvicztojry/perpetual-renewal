/**
 * Chapter 1 & Chapter 2 Interactive Story & Genshin-style Guidance Engine.
 *
 * Pure & deterministic — derives the current story beat, canvas waypoint beacon,
 * recommended echo highlight, and interactive dialogue script from `WorldState`.
 */
import type { WorldAbilityId, WorldState } from "./types";

export type StoryDialogueChoice = {
  label: string;
  reply: string;
};

export type StoryDialogue = {
  speaker: string;
  role: string;
  lines: string[];
  choices?: StoryDialogueChoice[];
};

export type StoryWaypoint = {
  areaId: string;
  x: number;
  y: number;
  label: string;
};

export type StoryBeat = {
  id: string;
  chapter: 1 | 2 | 3 | 4 | 5 | 6;
  chapterLabel: string;
  actTitle: string;
  objective: string;
  hint: string;
  waypoint: StoryWaypoint | null;
  recommendedAbility?: WorldAbilityId;
  dialogue?: StoryDialogue;
  completedAll?: boolean;
};

export function currentStoryBeat(state: WorldState, inspectedLandmarks: string[] = []): StoryBeat {
  const visited = (id: string) => state.rooms.some(r => r.templateId === id);
  const lit = new Set(state.anchors);
  const cleared = new Set(state.clearedGames ?? []);
  const allies = new Set(state.metAllies ?? []);
  const inspected = new Set(inspectedLandmarks);
  const restoredCount = Object.keys(state.restoredTiles ?? {}).length;
  const builtCount = state.objects.filter(o => ["fence", "lantern_post", "flower_box"].includes(o.itemId)).length;

  // ==================== CHAPTER 1: 余烬里的第一盏灯 ====================
  if (!visited("oldcity")) {
    const curTemplate = state.rooms.find(r => r.id === state.roomId)?.templateId ?? "cabin";
    const wp: StoryWaypoint =
      curTemplate === "cabin" ? { areaId: "cabin", x: 6, y: 8, label: "南门 · 前往旧车站" } :
      curTemplate === "station" ? { areaId: "station", x: 7, y: 0, label: "北门 · 前往旧城残巷" } :
      curTemplate === "street" ? { areaId: "street", x: 7, y: 0, label: "北门 · 前往旧城广场" } :
      curTemplate === "plaza" ? { areaId: "plaza", x: 13, y: 5, label: "东拱门 · 踏入旧城环" } :
      { areaId: "hill", x: 11, y: 4, label: "东拱门 · 踏入旧城环" };

    return {
      id: "ch1-act1-wake",
      chapter: 1,
      chapterLabel: "第一章 · 第一幕",
      actTitle: "醒来与微光",
      objective: "穿过旧车站与广场，踏入旧城环",
      hint: "点亮旧车站的灯、放上广场灯座，再由广场东拱门或后山草坡东门走向旧城环。",
      waypoint: wp,
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "醒来了？别急，先走两步确认脚下的木板是实的。",
          "南边的门通向旧车站。把站台灯修好、放上旧城广场的灯座，再穿过东侧山门——旧城环就在外面等着你。"
        ],
        choices: [
          { label: "这里是终焉之地吗？", reply: "是，但这里没有倒计时，也没有谁逼你重来。先往前走，我会一路替你指路。" },
          { label: "我这就出发。", reply: "好，遇到水沟或断路时，试试呼唤右下角的「原物」与「挪移」回响。" }
        ]
      }
    };
  }

  if (!lit.has("oldcity:west")) {
    return {
      id: "ch1-act2-west",
      chapter: 1,
      chapterLabel: "第一章 · 第二幕",
      actTitle: "静默的巨钟",
      objective: "点亮旧城环西阶锚点",
      hint: "走到西阶路旁的锚点石碑 (6, 24) 跟前点击点亮，记录你的第一处跃迁路标。",
      waypoint: { areaId: "oldcity", x: 6, y: 24, label: "西阶锚点" },
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "你走出来了。这片环着巨钟的废墟，就是旧城环。",
          "天空的暗红与红烬不是倒计时，只是这里太久没人愿意留下。先把脚边的西阶锚点点亮，再去中央广场看看那口巨钟。"
        ],
        choices: [
          { label: "广场中央那口巨钟为什么安静着？", reply: "它只在真正有回响觉醒时才会鸣响，旁边那块漆黑巨屏也会随之亮起。" },
          { label: "城墙外面还有别的区域吗？", reply: "东北铁门外是赤红废土外域。别急，先在旧城环立稳脚跟，认清路标再说。" }
        ]
      }
    };
  }

  if (!inspected.has("clockTower") && !visited("rustyard")) {
    return {
      id: "ch1-act2-bell",
      chapter: 1,
      chapterLabel: "第一章 · 第二幕",
      actTitle: "静默的巨钟",
      objective: "前往中央广场调查古铜巨钟",
      hint: "沿着石板环道向东走到中央巨钟广场 (33, 21)，点击调查悬在门架下的古铜巨钟与巨屏。",
      waypoint: { areaId: "oldcity", x: 35, y: 21, label: "中央古铜巨钟" }
    };
  }

  if (!lit.has("oldcity:canal") && !visited("rustyard")) {
    return {
      id: "ch1-act3-canal",
      chapter: 1,
      chapterLabel: "第一章 · 第三幕",
      actTitle: "断桥与外域铁门",
      objective: "铺通南岸水渠断桥并点亮渠南锚点",
      hint: "走到南岸水渠缺口 (36, 35)，用「原物」落石或「挪移」桥板过渠，点亮渠南锚点 (36, 38)。",
      waypoint: { areaId: "oldcity", x: 36, y: 35, label: "南岸水渠断桥" },
      recommendedAbility: "origin",
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "旧城环南面的水渠断了一跨。过去看看对岸，顺手点亮渠南锚点，顺便觉醒「跃迁」以后就能一步跨回广场。"
        ]
      }
    };
  }

  if (!visited("rustyard")) {
    const needRenewal = restoredCount < 2 && builtCount < 1;
    return {
      id: "ch1-act3-gate",
      chapter: 1,
      chapterLabel: "第一章 · 第三幕",
      actTitle: "断桥与外域铁门",
      objective: needRenewal ? "尝试开荒旧城环，然后前往东北外域铁门" : "穿过东北外域铁门，踏入锈铁仓库区",
      hint: "东北墙铁门 (69, 12) 通往外域一「锈铁仓库区」。动身前可觉醒「探囊」「灵闻」或用「茂木」先给旧城添一抹绿意。",
      waypoint: { areaId: "oldcity", x: 69, y: 12, label: "东北外域铁门" },
      recommendedAbility: state.abilities.includes("snatch") ? "keen_ear" : "snatch",
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "南岸已经走通了。东北角那道铁门 (69, 12) 之外，是十二生肖执局的「锈铁仓库区」。",
          "外域的试炼有潜行、限时逃脱，也有欺诈博弈。建议动身前觉醒「探囊」和「灵闻」，也可以叫上你创造的同行伙伴一起过去。"
        ],
        choices: [
          { label: "我会做好准备再推门。", reply: "别忘了也可以随时用「茂木」和「原物+巧物」把旧城环打理成你们的家园。" },
          { label: "现在就去外域看看！", reply: "一路小心，进了铁门先点亮门口的锚点，记住随时能跃迁回旧城。" }
        ]
      }
    };
  }

  // ==================== CHAPTER 2: 赤红铁幕与天羊终局 ====================
  if (!lit.has("rustyard:gate")) {
    return {
      id: "ch2-act1-enter",
      chapter: 2,
      chapterLabel: "第二章 · 第一幕",
      actTitle: "赤红铁幕",
      objective: "点亮锈铁仓库区西门锚点",
      hint: "先点亮入口大道旁的西门锚点 (6, 26)，打通旧城环与外域之间的跨区跃迁。",
      waypoint: { areaId: "rustyard", x: 6, y: 26, label: "锈铁西门锚点" },
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "你踏进了外域一 · 锈铁仓库区。暗红雾气会遮蔽远处视野，只有走过的地方才会显露在地图上。",
          "先把身旁的西门锚点点亮，前面检票亭附近似乎有人在等你。"
        ]
      }
    };
  }

  if (!allies.has("ally:quiet_doctor")) {
    return {
      id: "ch2-act1-shenzhi",
      chapter: 2,
      chapterLabel: "第二章 · 第一幕",
      actTitle: "初遇沈知",
      objective: "与大道检票亭前的旧院医师「沈知」交谈",
      hint: "沿赤红大道向东走几步，在 (11, 26) 与记录生肖局的沈知结识。",
      waypoint: { areaId: "rustyard", x: 11, y: 26, label: "旧院医师 · 沈知" }
    };
  }

  if (!cleared.has("rustyard:ren_rat")) {
    return {
      id: "ch2-act2-rat",
      chapter: 2,
      chapterLabel: "第二章 · 第二幕",
      actTitle: "潜行北仓与暗渠地库",
      objective: "前往西北废弃北仓，通过「人鼠」潜行试炼",
      hint: "顺着北侧岔路前往 (18, 8) 铁轨北仓，在 7×7 迷宫中躲避巡逻鼠、集齐 3 枚「道」碎片撤离（推荐【探囊】）。",
      waypoint: { areaId: "rustyard", x: 18, y: 8, label: "人鼠 · 铁轨北仓" },
      recommendedAbility: "snatch",
      dialogue: {
        speaker: "沈知",
        role: "旧院医师",
        lines: [
          "外域的十二生肖按人、地、天分级。西北北仓是「人鼠」的潜行搜查场，西南暗渠地库是「人兔」的限时逃脱室。",
          "先去北仓探探路吧——如果觉醒了「探囊」，关键时刻能隔空把碎片抓回来。"
        ],
        choices: [
          { label: "明白，先破人鼠北仓。", reply: "注意红框预警格，巡逻鼠每次只走固定路线，别贪步。" },
          { label: "我们一起行动。", reply: "好，需要时在试炼里喊我协助就行。" }
        ]
      }
    };
  }

  if (!cleared.has("rustyard:ren_rabbit")) {
    return {
      id: "ch2-act2-rabbit",
      chapter: 2,
      chapterLabel: "第二章 · 第二幕",
      actTitle: "潜行北仓与暗渠地库",
      objective: "前往西南沉陷地库，通过「人兔」限时逃脱并救出周铁",
      hint: "跨过西南锈水渠石桥前往 (20, 44)，抓准滑动指针连破 4 道机关救出退役守卫「周铁」。",
      waypoint: { areaId: "rustyard", x: 20, y: 44, label: "人兔 · 沉陷地库" },
      recommendedAbility: "snatch"
    };
  }

  if (!cleared.has("rustyard:di_goat")) {
    return {
      id: "ch2-act2-digoat",
      chapter: 2,
      chapterLabel: "第二章 · 第二幕",
      actTitle: "血锈赌桌",
      objective: "前往中东血锈集会坪，拆穿「地羊」的双重谎言",
      hint: "向东点亮血锈坪锚点 (48, 26)，在 (54, 26) 挑战兽首人身地羊（推荐【灵闻】+ 沈知洞察），通关后结识「陆明」。",
      waypoint: { areaId: "rustyard", x: 54, y: 26, label: "地羊 · 说谎者之桌" },
      recommendedAbility: "keen_ear",
      dialogue: {
        speaker: "周铁",
        role: "退役守卫",
        lines: [
          "谢了兄弟，刚才人兔那通电铁门差点把我烤熟！",
          "前面血锈集会坪坐着个兽首人身的家伙——「地羊」。那是玩心理博弈的局，我这粗人应付不来，但沈知的洞察加上你的「灵闻」肯定能掀翻它的桌子！"
        ]
      }
    };
  }

  if (!cleared.has("rustyard:tian_goat")) {
    return {
      id: "ch2-act3-tiangoat",
      chapter: 2,
      chapterLabel: "第二章 · 第三幕",
      actTitle: "天级时刻 · 天羊终局",
      objective: "登上极东赤红祭坛高台，迎战三阶段「天羊终局」",
      hint: "三场前置试炼全破，极东高台 (76, 26) 现已解封！做好准备迎接「躲雷走位 → 节奏反制 → 假面绝杀」三阶段大 BOSS 战。",
      waypoint: { areaId: "rustyard", x: 76, y: 26, label: "天级时刻 · 天羊高台" },
      recommendedAbility: "keen_ear",
      dialogue: {
        speaker: "陆明",
        role: "拾荒探路人",
        lines: [
          "地羊的桌子真让你给掀了！快看极东高台——暗红天幕撕开了一道口子，是「天级时刻」降临了！",
          "天羊就在护渠高台尽头等着我们。沈知、周铁和我都在你身后，带上「灵闻」和「探囊」，去把这片红幕彻底劈开吧！"
        ],
        choices: [
          { label: "大家一起上，终结这片红幕！", reply: "好！高台三阶段步步紧逼，稳住节奏，我们一定能赢！" },
          { label: "我先回锚点整备一下。", reply: "没问题，锚点随时能跃迁回来，高台会一直为你敞开。" }
        ]
      }
    };
  }

  // ==================== VOLUME 2 · CHAPTER 3: 黄门彼端的雨镇（10 幕深度连载） ====================
  if (!visited("rainport")) {
    return {
      id: "ch3-act1-yellowdoor",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第一幕",
      actTitle: "黄门异动",
      objective: "返回旧城环东侧候车亭，推开孤立的「黄门」",
      hint: "天羊假面残片里藏着一枚黄铜门把！跃迁回旧城环候车亭 (62, 21)，推开那扇一直紧闭的黄门。",
      waypoint: { areaId: "oldcity", x: 62, y: 21, label: "候车亭 · 黄门" },
      recommendedAbility: "leap",
      dialogue: {
        speaker: "沈知",
        role: "旧院医师",
        lines: [
          "天羊终局虽然破了，但终焉之地远不止锈铁仓库区这一片外域。",
          "你看我从天羊假面缝隙里摸出来的东西——一枚刻着潮汐纹路的黄铜门把，正好配旧城环东侧候车亭下那扇孤零零的「黄门」。",
          "刚才路过候车亭时，我听见黄门后面传来了倾盆暴雨和海浪拍岸的声音……要不要去门后看看？"
        ],
        choices: [
          { label: "走，去推开那扇黄门！", reply: "好！先按 M 跃迁回旧城环候车亭锚点，门后气候潮湿，别忘了多带几块木板和石料。" },
          { label: "先回旧城环种点树修整一下。", reply: "随时可以，旧城环永远是我们的落脚点。准备好了就去候车亭找那扇黄门。" }
        ]
      }
    };
  }

  if (!lit.has("rainport:pier")) {
    return {
      id: "ch3-act1-pier",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第一幕",
      actTitle: "暴雨初临",
      objective: "点亮沉雨黄门镇「黄门雨棚锚点」",
      hint: "推开黄门后便是永不停歇的暗红酸雨。先在西码头 (7, 27) 点亮锚点，稳固跨区跃迁路标。",
      waypoint: { areaId: "rainport", x: 7, y: 27, label: "黄门雨棚锚点" },
      dialogue: {
        speaker: "余念安",
        role: "引路人",
        lines: [
          "好大的雨……这里的天空不是灰烬，而是浸透了潮气的暗蓝与暗红。",
          "这片半淹在水里的旧港叫「沉雨黄门镇」。先把脚边的黄门雨棚锚点点亮，前面修船棚里好像有人躲在灯下。"
        ]
      }
    };
  }

  if (!allies.has("ally:ferryman")) {
    return {
      id: "ch3-act1-chenbo",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第一幕",
      actTitle: "渡船匠陈泊",
      objective: "与西码头修船棚前的渡船匠「陈泊」交谈",
      hint: "沿高架木栈道向东走几步，在 (13, 27) 结识熟悉雨港水文与潮汐的渡船匠「陈泊」。",
      waypoint: { areaId: "rainport", x: 13, y: 27, label: "渡船匠 · 陈泊" },
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "喂！那边的旅人，快进雨棚避一避，这雨淋久了衣裳会发锈！",
          "你是从黄门那边推门进来的？稀客啊……这镇子已经被酸雨和涨潮淹了大半，东岸高架口还被兽首人身的「地马」封死了。",
          "想往东边雾港走，得先解决北菜市的「人蛇水闸」和南雨巷的「人猪赌坊」。过来聊聊，我把水文情况画给你看。"
        ],
        choices: [
          { label: "正好，我们一起把镇子水路打通！", reply: "爽快！走近点和我搭个话，我就背上工具箱跟你一道走。" },
          { label: "东岸高架的「地马」很棘手吗？", reply: "那家伙快得像雷电，不先放低北边水位、摸清南巷消息，硬闯可吃亏。" }
        ]
      }
    };
  }

  if (!inspected.has("rainport:deadScreen:20,10") && !cleared.has("rainport:ren_snake")) {
    return {
      id: "ch3-act2-screen",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第二幕",
      actTitle: "暗渠密码",
      objective: "前往北菜市水闸房，调查发黑的水文监测屏",
      hint: "沿北侧木栈道进入沉水菜市，点击调查水闸房外的「水文监测屏」(20, 10)，读取前人留下的控流笔记。",
      waypoint: { areaId: "rainport", x: 20, y: 10, label: "水文监测屏" },
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "先去北边沉水菜市看看水闸房吧。我记得水闸房门口有块坏掉的水文监测屏，上一批逃出来的工人在玻璃上用粉笔留了暗渠走向。",
          "别踩进太深的积水区，顺着中间木栈道一路往北走就行。"
        ]
      }
    };
  }

  if (!cleared.has("rainport:ren_snake")) {
    return {
      id: "ch3-act2-snake",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第二幕",
      actTitle: "人蛇控流",
      objective: "通过北菜市水闸房「人蛇 · 暗渠控流」试炼",
      hint: "在 (26, 11) 开启 5×5 水道旋转解谜：将左侧清流引至右侧东口，同时彻底隔离顶中红浊毒水。",
      waypoint: { areaId: "rainport", x: 26, y: 11, label: "人蛇 · 暗渠控流" },
      recommendedAbility: "origin",
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "玻璃上的粉笔字还在——“先截毒源，再通清流”。",
          "「人蛇」就在前面水闸院子里守着总阀。转动弯管时先封死顶中那道红水口，稳扎稳打把左中清水接通东口，需要帮忙随时喊我校准！"
        ]
      }
    };
  }

  if (!inspected.has("rainport:deadScreen:20,40") && !cleared.has("rainport:ren_pig")) {
    return {
      id: "ch3-act2-alley",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第二幕",
      actTitle: "雨巷霓虹",
      objective: "前往南侧骑楼雨巷，调查当铺外的闪烁霓虹牌",
      hint: "北水闸已通！返回主街向南步入骑楼雨巷，点击调查当铺外「霓虹灯牌」(20, 40) 打探被困账房林素的下落。",
      waypoint: { areaId: "rainport", x: 20, y: 40, label: "雨巷霓虹招牌" },
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "干得漂亮！听见闸门落下的闷响了吗？主渠水位稳住了！",
          "接下来得去南边的骑楼雨巷。镇上的小账房「林素」三天前被「人猪」扣在霓虹当铺赌坊里，她手里有东岸防洪堤的闸门图纸——咱们得把她救出来。"
        ],
        choices: [
          { label: "去赌坊会会人猪！", reply: "记得带上【灵闻】，人猪那双铜骰最喜欢玩一明一暗的心理战。" },
          { label: "林素是个什么样的人？", reply: "嘴上爱算计、心里特仗义。救她出来后，往后无论闯关还是算账都多一个强力帮手。" }
        ]
      }
    };
  }

  if (!cleared.has("rainport:ren_pig")) {
    return {
      id: "ch3-act2-pig",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第二幕",
      actTitle: "贪婪天平",
      objective: "在南雨巷赌坊击败「人猪 · 贪婪天平」，救出林素",
      hint: "在 (26, 42) 展开 3 回合骰子筹码心理战：善用加注/跟注/弃牌止损赢光人猪筹码（推荐【灵闻】偷听暗骰区间）。",
      waypoint: { areaId: "rainport", x: 26, y: 42, label: "人猪 · 贪婪天平" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!lit.has("rainport:bridge")) {
    return {
      id: "ch3-act3-bridge",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第三幕",
      actTitle: "跨渠东岸",
      objective: "穿过中央退水闸桥，点亮东岸「退水闸桥锚点」",
      hint: "沿着主街向东跨过中央大石桥（也可在北岸 (39,13) 用木板铺捷径），在 (52, 27) 点亮东岸锚点。",
      waypoint: { areaId: "rainport", x: 52, y: 27, label: "退水闸桥锚点" },
      dialogue: {
        speaker: "林素",
        role: "雨巷账房",
        lines: [
          "呼——终于不用再听那头蠢猪摇骰子了！多谢你和陈师傅出手相救！",
          "我把东岸防洪堤的布防记下来了：跨过中央退水闸桥就是高架长堤，「地马」就在长堤尽头截击每一个想靠近雾港的人。",
          "先把桥东的「退水闸桥锚点」点亮，咱们在桥头整备好再冲上高架！"
        ],
        choices: [
          { label: "欢迎入队，林素！", reply: "客气什么，以后你的「道」和筹码我来帮你精打细算！" },
          { label: "地马的雷道怎么应对？", reply: "它只在三条车道里放红雷，注意看清车道空隙、抢先吃够 5 枚金色道光标就能反制它！" }
        ]
      }
    };
  }

  if (!cleared.has("rainport:di_horse")) {
    return {
      id: "ch3-act3-dihorse",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第三幕",
      actTitle: "雷道截击",
      objective: "登上东岸高架，击退「地马 · 雨夜折返跑」",
      hint: "沿东岸高架走至 (72, 27) 迎战兽首人身地马：在 3 条车道间实时闪避红雷⚡、集齐 5 枚金色道光标◆即可击退地马！",
      waypoint: { areaId: "rainport", x: 72, y: 27, label: "地马 · 雨夜折返跑" },
      recommendedAbility: "shift",
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "前面高架上的电光闪起来了，是「地马」察觉我们过桥了！",
          "别硬扛它的雷浪，顺着三条车道左右腾挪，我会在一旁替你压住节奏——上吧！"
        ]
      }
    };
  }

  if (!inspected.has("rainport:deadScreen:77,26")) {
    return {
      id: "ch3-act4-mistgate",
      chapter: 3,
      chapterLabel: "第二卷 · 第三章 第四幕",
      actTitle: "雾港伏笔",
      objective: "前往雾港渡口尽头，调查「潮汐时刻屏」",
      hint: "地马退入东侧浓雾！走到高架尽头 (77, 26) 点击调查潮汐时刻屏，查明第四章「迷雾沉船港」与天马的线索。",
      waypoint: { areaId: "rainport", x: 77, y: 26, label: "潮汐时刻屏" },
      dialogue: {
        speaker: "林素",
        role: "雨巷账房",
        lines: [
          "地马居然真被你逼退了！它跃进海雾前掉下了一枚「潮汐铜铃」……",
          "你看高架尽头那块潮汐时刻屏还在微弱闪光，过去看看上面记着什么，说不定藏着这场永不停歇的酸雨源头！"
        ]
      }
    };
  }

  // ==================== VOLUME 2 · CHAPTER 4: 迷雾沉船港 (15 幕长线主线) ====================
  if (!visited("mistport")) {
    return {
      id: "ch4-act1-enter",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第一幕",
      actTitle: "启航迷雾沉船港",
      objective: "沿沉雨镇东海防波堤走到尽头，穿过「雾港海门」进入第四章",
      hint: "潮汐时刻屏已指向正东深海！从沉雨黄门镇东岸高架继续向东走到 (126, 27) 穿过拱门进入「迷雾沉船港」。",
      waypoint: { areaId: "rainport", x: 126, y: 27, label: "雾港海门 → 迷雾沉船港" },
      dialogue: {
        speaker: "陈泊",
        role: "雨港渡船匠",
        lines: [
          "潮汐时刻屏指向正东方的「迷雾沉船港」——原来让整片雨镇淹水的滔天潮汐，正是那里的唯一天级生肖「天马」掀起的。",
          "东海防波堤尽头的雾港海门已经打开！那边足足有七大片海域与沉船坟场，盘踞着多只人级、地级生肖。整备好就出发吧！"
        ]
      }
    };
  }

  if (!lit.has("mistport:quay")) {
    return {
      id: "ch4-act1-quay",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第一幕",
      actTitle: "西岸落脚",
      objective: "点亮迷雾沉船港入口处的「迷雾西码头锚点」",
      hint: "在西码头安全区 (8, 50) 点亮首座锚点，建立退路与补给点。",
      waypoint: { areaId: "mistport", x: 8, y: 50, label: "迷雾西码头锚点" }
    };
  }

  if (!allies.has("ally:lighthouse_keeper")) {
    return {
      id: "ch4-act1-keeper",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第一幕",
      actTitle: "守望者的忠告",
      objective: "在西码头拜访老灯塔守望者「顾远」",
      hint: "走到 (15, 50) 与顾远交谈，摸清迷雾沉船港的潮汐规律与三座地级防线。",
      waypoint: { areaId: "mistport", x: 15, y: 50, label: "老灯塔守望者 · 顾远" },
      dialogue: {
        speaker: "顾远",
        role: "老灯塔守望者",
        lines: [
          "你们竟然真从沉雨镇一路杀过来了……迷雾沉船港比外域二凶险十倍。",
          "西北礁滩、西南海蚀洞、东南船坞外围各有「人级生肖」放哨，而北方的沉船坟场、中央灯塔岛和东南干船坞深处则盘踞着三只「地级生肖」。",
          "必须先清掉外围哨卡摸清地形，再逐一攻破三座地级局，极东高台上的「天马」才会现身！"
        ]
      }
    };
  }

  if (!cleared.has("mistport:ren_fog_snake")) {
    return {
      id: "ch4-act2-fogsnake",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第二幕",
      actTitle: "潮汐礁滩哨卡",
      objective: "前往西北「潮汐礁石滩」，击败「人蛇（银环潮蛇）」",
      hint: "沿西码头北栈道进入西北礁滩，在 (28, 16) 迎战银环潮蛇；沿途别忘了搜刮礁石宝箱与终焉光核！",
      waypoint: { areaId: "mistport", x: 28, y: 16, label: "人蛇 · 银环潮蛇" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!cleared.has("mistport:ren_shadow_horse")) {
    return {
      id: "ch4-act2-shadowhorse",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第二幕",
      actTitle: "海蚀洞迷踪",
      objective: "深入西南「暗礁海蚀洞」，揪出「人马（暗影驹）」",
      hint: "从西码头走南栈道深入暗礁海蚀洞，在 (30, 82) 识破暗影驹的蹄印迷局。",
      waypoint: { areaId: "mistport", x: 30, y: 82, label: "人马 · 暗影驹" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!lit.has("mistport:lighthouse")) {
    return {
      id: "ch4-act3-island",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第三幕",
      actTitle: "挺进灯塔岛",
      objective: "沿中央跨海长堤前往中心岛，点亮「迷雾灯塔岛锚点」",
      hint: "沿主干道向东跨越海堤抵达中央岛 (76, 50)，点亮锚点驱散中段海雾！",
      waypoint: { areaId: "mistport", x: 76, y: 50, label: "迷雾灯塔岛锚点" },
      dialogue: {
        speaker: "顾远",
        role: "老灯塔守望者",
        lines: [
          "好样的，西北与西南的外围哨卡已经打开！",
          "现在沿着中央跨海长堤去中心灯塔岛建立前线锚点——北边就是三艘巨型沉船连成的「沉船坟场」，打捞师苏晚就被铁甲野猪困在中间那艘大船上！"
        ]
      }
    };
  }

  if (!cleared.has("mistport:di_iron_pig")) {
    return {
      id: "ch4-act3-ironpig",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第三幕",
      actTitle: "沉船配重博弈",
      objective: "北上「沉船坟场」，击败「地猪（铁甲野猪）」救出苏晚",
      hint: "从灯塔岛向北跨过船桥登上中央沉船，在 (76, 18) 赢得沉船配重博弈，解救沉船打捞师「苏晚」！",
      waypoint: { areaId: "mistport", x: 76, y: 18, label: "地猪 · 铁甲野猪" },
      recommendedAbility: "shift"
    };
  }

  if (!cleared.has("mistport:di_jade_snake")) {
    return {
      id: "ch4-act4-jadesnake",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第四幕",
      actTitle: "灯塔风阀棋局",
      objective: "返回中央灯塔底座，击败「地蛇（青鳞水蛇）」重启灯塔",
      hint: "苏晚已加入同行！回到灯塔岛北坪 (76, 42) 识破青鳞水蛇的毒雾风阀欺诈。",
      waypoint: { areaId: "mistport", x: 76, y: 42, label: "地蛇 · 青鳞水蛇" },
      recommendedAbility: "keen_ear",
      dialogue: {
        speaker: "苏晚",
        role: "沉船打捞师",
        lines: [
          "谢啦！要不是你算准了船舱配重，我今天真得交代在铁甲野猪手里。",
          "灯塔岛上的青鳞水蛇把持着驱雾风阀，只要把它的棋局破掉，整座灯塔就能重新亮起来！"
        ]
      }
    };
  }

  if (!cleared.has("mistport:ren_harbor_snake")) {
    return {
      id: "ch4-act5-harborsnake",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第五幕",
      actTitle: "干船坞暗语",
      objective: "南下「风暴干船坞」，破译「人蛇（雾港哨蛇）」的信号灯语",
      hint: "从灯塔岛沿南堤进入东南风暴干船坞，在 (92, 80) 破解雾港哨蛇的暗语陷阱。",
      waypoint: { areaId: "mistport", x: 92, y: 80, label: "人蛇 · 雾港哨蛇" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!lit.has("mistport:drydock")) {
    return {
      id: "ch4-act5-drydock",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第五幕",
      actTitle: "船坞前线锚点",
      objective: "穿过干船坞双桥，点亮「风暴干船坞锚点」",
      hint: "跨过干船坞水道桥抵达 (118, 76) 点亮锚点，准备迎接最后一位地级生肖！",
      waypoint: { areaId: "mistport", x: 118, y: 76, label: "风暴干船坞锚点" }
    };
  }

  if (!cleared.has("mistport:di_gold_pig")) {
    return {
      id: "ch4-act5-goldpig",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第五幕",
      actTitle: "沉宝暗标拍卖",
      objective: "在干船坞深处击败「地猪（贪金疣猪）」，集齐三地级凭证",
      hint: "前往 (122, 82) 与贪金疣猪展开沉船秘宝暗标心理战，卡住贪婪爆仓线精准截胡！",
      waypoint: { areaId: "mistport", x: 122, y: 82, label: "地猪 · 贪金疣猪" },
      recommendedAbility: "snatch"
    };
  }

  if (!lit.has("mistport:altar")) {
    return {
      id: "ch4-act6-altar",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 第六幕",
      actTitle: "惊涛高台",
      objective: "前往极东「天马凌波高台」，点亮「凌波高台锚点」",
      hint: "三座地级局已全部击破，唯一天级生肖「天马」已在极东高台现身！先在 (142, 50) 点亮高台前锚点。",
      waypoint: { areaId: "mistport", x: 142, y: 50, label: "凌波高台锚点" },
      dialogue: {
        speaker: "顾远",
        role: "老灯塔守望者",
        lines: [
          "灯塔亮起来了，三座地级防线也全被你撕开了缺口！",
          "听见东边传来的狂风呼啸了吗？那是第二卷的最终考验——唯一天级生肖「天马」在极东惊涛高台等你！"
        ]
      }
    };
  }

  if (!cleared.has("mistport:tian_horse")) {
    return {
      id: "ch4-act6-tianhorse",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 终局",
      actTitle: "天马时刻",
      objective: "登上极东高台，直面唯一天级生肖「天马」",
      hint: "前往 (150, 50) 迎接「天马时刻」：破解天马老妇人的原著三大仙法【疯长】、【硬化】与【寻踪】！",
      waypoint: { areaId: "mistport", x: 150, y: 50, label: "天马时刻 · 天马" },
      recommendedAbility: "blaze"
    };
  }

  if (!state.abilities.includes("gale")) {
    return {
      id: "ch4-act7-gale",
      chapter: 4,
      chapterLabel: "第二卷 · 第四章 尾声",
      actTitle: "觉醒【劲风】",
      objective: "在右下角回响栏觉醒全新原著回响【劲风】",
      hint: "你已通过天马终局！点亮右下角【劲风】回响，吹散笼罩整片雨港与沉船港的酸雨迷雾。",
      waypoint: null,
      recommendedAbility: "gale"
    };
  }

  // ==================== VOLUME 3 CHAPTER 5: 炽灰矿坑与青龙舆图 ====================
  if (!visited("ashpit")) {
    return {
      id: "ch5-act0-qinglong-map",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 序幕",
      actTitle: "青龙抛图 · 八根「针」",
      objective: "穿过迷雾沉船港极东海门，踏入外域四「炽灰矿坑」",
      hint: "青龙现身抛出一张标有八位地级生肖的旧舆图（丑牛、卯兔、辰龙、巳蛇、申猴、酉鸡、戌狗、亥猪）！前往迷雾沉船港极东门 (158, 50) 进入「炽灰矿坑」。",
      waypoint: { areaId: "mistport", x: 158, y: 50, label: "极东海门 · 前往炽灰矿坑" },
      dialogue: {
        speaker: "青龙",
        role: "阴龙 · 试探者",
        lines: [
          "这张图原本是燕知春藏了四年的底牌，上面标着八位地级生肖的场地——据说他们曾是某位反抗者插在生肖里的「针」。",
          "去看看吧。熬了这么多年，有人摆烂、有人变了、有人守着绝命大局，你真以为他们还记得当初的暗语？"
        ],
        choices: [
          { label: "燕知春说必须先堂堂正正赢下游戏。", reply: "不错。赢了局再试探初心——我倒想看看你能唤醒几根「针」。" },
          { label: "猫队正好借这些地级局淬炼回响。", reply: "一石二鸟的算盘。去吧，炽灰矿坑就在东门之外。" }
        ]
      }
    };
  }

  if (!lit.has("ashpit:camp")) {
    return {
      id: "ch5-act1-camp",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第一幕",
      actTitle: "矿坑西营 · 猫队合流",
      objective: "点亮「矿坑西营锚点」并与猫队首领钱五碰头",
      hint: "在入口处 (8, 50) 点亮锚点，再去 (15, 50) 与猫队首领「钱五」制定带队觉醒计划。",
      waypoint: { areaId: "ashpit", x: 8, y: 50, label: "矿坑西营锚点" }
    };
  }

  if (!allies.has("ally:qian_wu")) {
    return {
      id: "ch5-act1-qianwu",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第一幕",
      actTitle: "猫队觉醒协定",
      objective: "与猫队首领「钱五」对话并结盟",
      hint: "走到西营 (15, 50) 与钱五会合：明面上带猫队成员闯地级生死局觉醒回响，暗地里逐一唤醒八根「针」。",
      waypoint: { areaId: "ashpit", x: 15, y: 50, label: "猫队首领 · 钱五" }
    };
  }

  if (!cleared.has("ashpit:di_monkey")) {
    return {
      id: "ch5-act1-monkey",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第一幕",
      actTitle: "第一根针 · 《朔望月》",
      objective: "前往西北朔望月矿井，破开申猴的《朔望月》",
      hint: "前往 (28, 18) 迎战矮胖叼烟的老头「申猴」：满月比大、朔月倒转比小，赢下筹码后用暗语唤醒第 1 根「针」！",
      waypoint: { areaId: "ashpit", x: 28, y: 18, label: "申猴 · 《朔望月》" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!cleared.has("ashpit:di_rooster")) {
    return {
      id: "ch5-act2-rooster",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第二幕",
      actTitle: "第二根针 · 《兵器牌》",
      objective: "携乔家劲与猫队前往北区铁笼斗技场，攻破酉鸡《兵器牌》",
      hint: "前往 (76, 18) 挑战酉鸡：在方桌暗出一张牌，再接管玻璃房里的搭档。第三拍结束前记得回自家半场归还道具。",
      waypoint: { areaId: "ashpit", x: 76, y: 18, label: "酉鸡 · 《兵器牌》" }
    };
  }

  if (!cleared.has("ashpit:di_dog")) {
    return {
      id: "ch5-act3-dog",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第三幕",
      actTitle: "第三根针 · 玻璃房《灾厄年》",
      objective: "携苏闪、林檎、秦丁冬前往西南旧驿，破开摆烂狗《灾厄年》",
      hint: "前往 (30, 80) 进入 2×2 隔音玻璃房：看清队友隔窗手势传签再插右侧小孔，通关后正式结识苏闪【灵视】！",
      waypoint: { areaId: "ashpit", x: 30, y: 80, label: "戌狗（摆烂狗）· 《灾厄年》" }
    };
  }

  if (!lit.has("ashpit:ring")) {
    return {
      id: "ch5-act4-ring-anchor",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第四幕",
      actTitle: "环形密室矿道",
      objective: "前往东南环形矿道点亮「环形密室锚点」",
      hint: "穿过中央熔渣枢纽向东南行进，在 (118, 76) 点亮锚点，准备挑战巳蛇的六房环形逻辑局。",
      waypoint: { areaId: "ashpit", x: 118, y: 76, label: "环形密室锚点" }
    };
  }

  if (!cleared.has("ashpit:di_snake")) {
    return {
      id: "ch5-act4-snake",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 第四幕",
      actTitle: "第四根针 · 《少数与多数》",
      objective: "在东南环形矿道破开巳蛇《少数与多数》",
      hint: "前往 (118, 82) 迎战巳蛇：透过左右邻房门缝灯光与【灵闻】隔墙听声，识破规则反转唤醒第 4 根「针」！",
      waypoint: { areaId: "ashpit", x: 118, y: 82, label: "巳蛇 · 《少数与多数》" },
      recommendedAbility: "keen_ear"
    };
  }

  if (!cleared.has("ashpit:di_goat")) {
    return {
      id: "ch5-act4-goat",
      chapter: 5,
      chapterLabel: "第三卷 · 第五章 尾声",
      actTitle: "白羊徒弟 · 《四情扇》",
      objective: "前往极东地下赌厅，挑战白羊徒弟地羊《四情扇》",
      hint: "前往 (148, 50) 结识昔日白羊门徒地羊：识破说谎掮客与稀缺「哀」扇垄断，在配对机各插 2 扇凑齐喜怒哀乐！",
      waypoint: { areaId: "ashpit", x: 148, y: 50, label: "地羊 · 《四情扇》" },
      recommendedAbility: "snatch",
      dialogue: {
        speaker: "楚天秋",
        role: "天堂口 1 号 · 良人王",
        lines: [
          "矿坑深处的法则裂缝里，我感应到了一股极怪异的回响涟漪……就像有人在暗中重塑一个几十年前就已经死去的名字。",
          "文巧云当年真正成为了生肖「金丝猴」，早已殒命于双龙之手。可不知为什么，我总觉得她还会回到这盘棋里。"
        ]
      }
    };
  }

  // ==================== VOLUME 3 CHAPTER 6: 枯林猎场与道城仓颉棋 ====================
  if (!visited("deadwood")) {
    return {
      id: "ch6-act0-enter",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 序幕",
      actTitle: "踏入枯林猎场",
      objective: "穿过炽灰矿坑东门，进入外域五「枯林猎场」",
      hint: "前四根「针」与白羊徒弟地羊全部就位！前往炽灰矿坑极东拱门 (158, 50) 踏入「枯林猎场」。",
      waypoint: { areaId: "ashpit", x: 158, y: 50, label: "矿坑东门 · 前往枯林猎场" }
    };
  }

  if (!allies.has("ally:bai_jiu")) {
    return {
      id: "ch6-act1-baijiu",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 第一幕",
      actTitle: "枯林哨口 · 会合白九",
      objective: "点亮「枯林哨口锚点」并会合猫队智将「白九」",
      hint: "在 (8, 50) 点亮锚点后前往 (15, 50) 与白九对接枯林造反小队（地虎、卯兔、亥猪）情报。",
      waypoint: { areaId: "deadwood", x: 15, y: 50, label: "猫队智将 · 白九" }
    };
  }

  if (!cleared.has("deadwood:di_rabbit")) {
    return {
      id: "ch6-act1-rabbit",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 第一幕",
      actTitle: "第五根针 · 十六宫格《蓬莱》",
      objective: "前往西北蓬莱迷宫楼，攻破卯兔《蓬莱》",
      hint: "前往 (28, 18) 挑战 4×4 十六宫格 3 AP 战棋：拿齐两把钥匙并反锁房门卡死地兔 AP，【劲风】可 0 AP 吹关房门！",
      waypoint: { areaId: "deadwood", x: 28, y: 18, label: "卯兔 · 《蓬莱》" },
      recommendedAbility: "gale"
    };
  }

  if (!cleared.has("deadwood:di_pig")) {
    return {
      id: "ch6-act1-pig",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 第一幕",
      actTitle: "第六根针 · 《黑白概率局》",
      objective: "前往北区概率赌棚，以数学最优解攻破亥猪《黑白概率局》",
      hint: "前往 (76, 18) 拖动左右双碗的黑白棋子数量，把单次抽中黑子的概率推向 74.75% 理论极限！",
      waypoint: { areaId: "deadwood", x: 76, y: 18, label: "亥猪 · 《黑白概率局》" }
    };
  }

  if (!cleared.has("deadwood:di_tiger")) {
    return {
      id: "ch6-act1-tiger",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 第一幕",
      actTitle: "赔钱虎 · 《狭路相逢》",
      objective: "前往中央独木桥峡谷，赢下地虎（赔钱虎）并收编造反小队",
      hint: "前往 (76, 42) 踏上 9 格独木桥，配合乔家劲硬撼与陈俊南卖破绽夺下虎旗，让地虎、卯兔、亥猪全员合流！",
      waypoint: { areaId: "deadwood", x: 76, y: 42, label: "地虎（赔钱虎）· 《狭路相逢》" }
    };
  }

  if (!cleared.has("deadwood:di_ox")) {
    return {
      id: "ch6-act2-ox",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 第二幕",
      actTitle: "第七根针 · 刑官《拔河》与对位击杀",
      objective: "前往东南道城刑官场，零牺牲赢下女地牛《拔河》",
      hint: "先在 (118, 76) 点亮锚点，再去 (118, 82) 直面女地牛：坚决撕碎「献祭队友翻倍奖励」血契，零牺牲拉过中线约定列车「对位击杀」！",
      waypoint: { areaId: "deadwood", x: 118, y: 82, label: "丑牛（女 · 刑官）· 《拔河》" },
      recommendedAbility: "gale",
      dialogue: {
        speaker: "无名蝼蚁（《蝼蚁说》）",
        role: "西南暗道 · 夜间警示",
        lines: [
          "（深夜休整时，一只没有五官的受罚蝼蚁爬上窗台，颤抖着在你掌心用力写下一个字——「逃」。）",
          "燕知春已让猫队周末用摩斯电码联络上了「蝼蚁王」。等砸碎巨钟、冲上列车，一定要把所有被剥夺五官的蝼蚁一同解放！"
        ]
      }
    };
  }

  if (!cleared.has("deadwood:di_dragon")) {
    return {
      id: "ch6-act3-dragon",
      chapter: 6,
      chapterLabel: "第三卷 · 第六章 压轴高潮",
      actTitle: "第八根针 · 道城《仓颉棋》破【隔断】",
      objective: "登上极东道城仓颉棋台，直面地阴龙打破【隔断】",
      hint: "先在 (142, 50) 点亮「仓颉棋台锚点」，再于 (150, 50) 落笔点将「文巧云」，在凤凰衔书台拖拽偏旁造字，见证全城记忆全面回归！",
      waypoint: { areaId: "deadwood", x: 150, y: 50, label: "辰龙（道城地阴龙）· 《仓颉棋》" },
      recommendedAbility: "keen_ear"
    };
  }

  return {
    id: "ch6-epilogue",
    chapter: 6,
    chapterLabel: "第三卷 · 完结",
    actTitle: "【隔断】已破 · 破钟号角吹响",
    objective: "第三卷《青龙舆图与八根「针」》已圆满通关 · 静候第四卷《破钟与屠神》",
    hint: "地阴龙赴死、【隔断】崩碎、全城记忆如暴雨回归，青龙犯规亦令玄武重伤！猫队 21 人、地虎造反队、地羊与丑牛全部就位——燕知春已发来总攻密讯！",
    waypoint: null,
    completedAll: true,
    dialogue: {
      speaker: "燕知春",
      role: "极道之王 · 紧急密讯",
      lines: [
        "【隔断】碎了，整座终焉之地的参与者全都想起来了！而且青龙在《仓颉棋》犯规，引得神兽玄武与它两败俱伤——这是七十年来唯一一次机会！",
        "猫队 21 人全员回响者已经锁定玄武与朱雀的位置，丑牛也在列车上备好了「对位击杀」。明天正午，极道全员动手——砸碎巨钟与显示屏！"
      ],
      choices: [
        { label: "极道、猫队、八根针全部就位——准备第四卷《破钟与屠神》！", reply: "好！先在炽灰矿坑与枯林猎场休整搜刮光核与宝箱，下一卷我们将亲自扮演极道与猫队砸钟屠神！" },
        { label: "刚才红门里走出的文巧云……为什么早已逝去的人会现身？", reply: "连青龙都为之变色……或许答案，就藏在砸碎巨钟之后那趟终焉列车的终点。" }
      ]
    }
  };
}
