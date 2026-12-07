/**
 * Structured quest system for `/world`: Main Story, Side Quests, and World Exploration.
 * Pure & deterministic — derived from `WorldState` plus optional local landmark inspection
 * state so existing saves require zero migration.
 */
import { ANCHORS } from "./anchors";
import { guideSteps } from "./rules";
import type { WorldState } from "./types";

export type QuestCategory = "main" | "side" | "explore";

export type QuestStep = {
  id: string;
  title: string;
  hint: string;
  done: boolean;
  room?: string | null;
};

export type WorldQuest = {
  id: string;
  category: QuestCategory;
  title: string;
  summary: string;
  region: string;
  status: "active" | "completed";
  progress: number;
  total: number;
  currentStep: QuestStep | null;
  steps: QuestStep[];
  rewardHint?: string;
};

export const QUEST_CATEGORIES: { id: "all" | QuestCategory; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "main", label: "主线" },
  { id: "side", label: "支线" },
  { id: "explore", label: "探索" }
];

export const RELIC_LANDMARKS = [
  { key: "clockTower", name: "中央巨钟", hint: "走到旧城环中央广场，点击调查悬在广场中央的古铜巨钟。" },
  { key: "carriage", name: "断轨滞留车厢", hint: "前往旧城环北侧断轨月台，调查停在铁轨上的旧车厢。" },
  { key: "yellowDoor", name: "孤零零的黄门", hint: "前往旧城环东侧候车亭，调查那扇推开只有砖墙的黄门。" },
  { key: "deadScreen", name: "残亮显示屏", hint: "前往旧城环西北角灰烬地，调查还亮着几个像素的旧显示屏。" }
] as const;

function buildQuest(
  meta: Omit<WorldQuest, "status" | "progress" | "total" | "currentStep">
): WorldQuest {
  const progress = meta.steps.filter(s => s.done).length;
  const total = meta.steps.length;
  const currentStep = meta.steps.find(s => !s.done) ?? null;
  return {
    ...meta,
    status: currentStep ? "active" : "completed",
    progress,
    total,
    currentStep
  };
}

export function deriveQuests(state: WorldState, inspectedLandmarks: string[] = []): WorldQuest[] {
  const visited = (id: string) => state.rooms.some(r => r.templateId === id);
  const hasRoom = state.rooms.some(r => r.templateId === "room");
  const hasMeal = state.events.some(e => e.kind === "meal");
  const hasTimberOrTable =
    (state.inventory.timber ?? 0) > 0 ||
    (state.inventory.crafted_table ?? 0) > 0 ||
    state.objects.some(o => o.itemId === "crafted_table") ||
    state.recipes.includes("table");
  const hasCraftedTable =
    (state.inventory.crafted_table ?? 0) > 0 ||
    state.objects.some(o => o.itemId === "crafted_table");
  const tablePlaced = state.objects.some(o => {
    const room = state.rooms.find(r => r.id === o.roomId);
    return room?.templateId === "room" && o.itemId === "crafted_table";
  });
  const canalBridged = state.objects.some(o => {
    const room = state.rooms.find(r => r.id === o.roomId);
    return room?.templateId === "oldcity" && o.x === 36 && o.y === 35 && o.state === "bridge";
  });
  const litSet = new Set(state.anchors);
  const inspectedSet = new Set(inspectedLandmarks);

  const quests: WorldQuest[] = [];

  // 1. Main Story Quest (always visible)
  const mainSteps: QuestStep[] = [
    ...guideSteps(state).map(s => ({ id: s.id, title: s.title, hint: s.hint, done: s.done, room: s.room })),
    {
      id: "enter-oldcity",
      title: "踏入旧城环",
      hint: "从旧城广场东门或后山草坡东侧石拱门走出去，进入广阔的旧城环。",
      done: visited("oldcity"),
      room: "hill"
    }
  ];
  quests.push(buildQuest({
    id: "main:oldcity-journey",
    category: "main",
    title: "终焉之地的路",
    summary: "从起始小屋醒来，修好站台灯、点亮旧城广场的灯座，翻过后山草坡，走向灰烬飘落的旧城环。",
    region: "起始小屋 → 旧城环",
    steps: mainSteps,
    rewardHint: "解锁整片旧城环自由探索与全部区域入口"
  }));

  // 2. Side Quest: Warm Meal at Home (unlocked once station is visited)
  if (visited("station")) {
    quests.push(buildQuest({
      id: "side:warm-meal",
      category: "side",
      title: "一桌暖饭",
      summary: "在旧车站拆出旧木料与木桌图样，在起始小屋开辟一间属于自己的房间，亲手拼好木桌，邀约一位同行者吃一顿饭。",
      region: "旧车站 · 起始小屋",
      steps: [
        {
          id: "salvage-timber",
          title: "回收旧木料与图样",
          hint: "在旧车站选中木箱，点击「回收旧木料」并记住箱盖里的木桌结构。",
          done: hasTimberOrTable,
          room: "station"
        },
        {
          id: "create-home-room",
          title: "开辟自己的房间",
          hint: "回到起始小屋，打开右上角「家园」菜单，命名并开辟一间新房间。",
          done: hasRoom,
          room: "cabin"
        },
        {
          id: "craft-table",
          title: "用巧物拼好木桌",
          hint: "进入自建房间，确保已觉醒「巧物」，在「家园」菜单里制作木桌。",
          done: hasCraftedTable,
          room: "room"
        },
        {
          id: "share-meal",
          title: "放下木桌并邀人共餐",
          hint: "从「背包」把拼好的木桌放到自建房间里，再在「同行」里邀约人物一起吃饭。",
          done: hasMeal || (tablePlaced && hasMeal),
          room: "room"
        }
      ],
      rewardHint: "留下可铭记进共同记忆的温暖经历"
    }));
  }

  // 4. Side Quest & Exploration Quests in Old City (unlocked once oldcity is visited)
  if (visited("oldcity")) {
    const cleared = new Set(state.clearedGames ?? []);
    quests.push(buildQuest({
      id: "main:rustyard-chapter1",
      category: "main",
      title: "外域一 · 锈铁仓库与天级时刻",
      summary: "走出旧城环东北侧铁门，踏入暗红废墟笼罩的锈铁仓库区。在剧情与生肖试炼中结识同行的良人，攻克人鼠、人兔与地羊三场试炼，最终在高潮「天级时刻」直面天羊。",
      region: "外域一 · 锈铁仓库区",
      steps: [
        {
          id: "enter-rustyard",
          title: "踏入赤红锈铁仓库区",
          hint: "从旧城环东北侧铁门（东墙北段）走出去，踏入天地呈暗红色的外域一「锈铁仓库区」。",
          done: visited("rustyard"),
          room: "oldcity"
        },
        {
          id: "meet-outer-ally",
          title: "剧情结识引路良人「沈知」",
          hint: "沿西门主路向前不远，在废墟路口遇见正在记录生肖规则的医师「沈知」，点击对话结识并邀请同行。",
          done: (state.metAllies ?? []).includes("ally:quiet_doctor"),
          room: "rustyard"
        },
        {
          id: "clear-rat-and-snatch",
          title: "通关「人鼠」并觉醒【探囊】",
          hint: "前往西北北仓攻克「人鼠 · 仓库寻道」（9 箱推理），通关后右下角可觉醒原著回响【探囊】。",
          done: cleared.has("rustyard:ren_rat") && state.abilities.includes("snatch"),
          room: "rustyard"
        },
        {
          id: "clear-rabbit-and-keen-ear",
          title: "通关「人兔」结识周铁并觉醒【灵闻】",
          hint: "前往西南地库，善用【探囊】与「配电总闸」攻克「人兔 · 锁死密室」，脱险后结识周铁并可觉醒【灵闻】。",
          done: cleared.has("rustyard:ren_rabbit") && state.abilities.includes("keen_ear"),
          room: "rustyard"
        },
        {
          id: "clear-di-goat",
          title: "通关「地羊 · 说谎者之桌」并结识陆明",
          hint: "前往中东集会坪，借助【灵闻】与搭档推理拆穿地羊桌上的双重谎言，通关后结识同桌幸存者陆明。",
          done: cleared.has("rustyard:di_goat"),
          room: "rustyard"
        },
        {
          id: "defeat-tian-goat",
          title: "「天级时刻」降临：破开天羊三重终局",
          hint: "三场试炼全部通过后，剧情高潮「天级时刻」将在极东高台降临。带上你的搭档，破开天羊的三阶段纯挑战终局！",
          done: cleared.has("rustyard:tian_goat"),
          room: "rustyard"
        }
      ],
      rewardHint: "获得大量「道」与第一章「天级时刻」通关纪念，开启更深处外域"
    }));

    const residentCount = state.residents?.length ?? 0;
    const vignetteCount = state.completedVignettes?.length ?? 0;
    quests.push(buildQuest({
      id: "side:oldcity-hearth",
      category: "side",
      title: "旧城烟火",
      summary: "在已点亮的旧城环里以「生生不息」唤出街坊居民，并带上同行人物一起触发旧城奇遇，让这片土地重新热闹起来。",
      region: "旧城环",
      steps: [
        {
          id: "summon-residents",
          title: "以「生生不息」唤出 2 位旧城居民",
          hint: "在旧城环打开右上角「烟火」菜单，使用「生生不息」在广场、西阶或候车亭唤出茶摊掌柜、守灯人等居民。",
          done: residentCount >= 2,
          room: "oldcity"
        },
        {
          id: "companion-vignette",
          title: "与同行人物触发 1 次旧城奇遇",
          hint: "在「同行」里让一位人物跟随在身旁，走向旧城环中闪着星光的奇遇点并点击调查。",
          done: vignetteCount >= 1,
          room: "oldcity"
        }
      ],
      rewardHint: "解锁街角烟火生态，并留下可写入长期记忆的并肩经历"
    }));

    quests.push(buildQuest({
      id: "side:south-canal",
      category: "side",
      title: "南岸断桥",
      summary: "旧城环南面的水渠石桥塌了一跨。把断口补上，渡过水渠，点亮南岸孤立的锚点。",
      region: "旧城环 · 南岸水渠",
      steps: [
        {
          id: "bridge-canal",
          title: "修通水渠断桥",
          hint: "走到旧城环南侧石桥缺口 (36, 35)，用「原物」放一块石头或用「挪移」搬来桥板。",
          done: canalBridged || litSet.has("oldcity:canal"),
          room: "oldcity"
        },
        {
          id: "light-south-anchor",
          title: "点亮渠南锚点",
          hint: "跨过修好的桥走到水渠南岸，靠近并点击「渠南锚点」将其点亮。",
          done: litSet.has("oldcity:canal"),
          room: "oldcity"
        }
      ],
      rewardHint: "打通水渠南岸跃迁点，随时跨渠往返"
    }));

    quests.push(buildQuest({
      id: "explore:anchor-network",
      category: "explore",
      title: "旧城锚点网",
      summary: "走遍旧城环的七处路标，逐一点亮锚点，织成随时可达的跃迁网络。",
      region: "旧城环全境",
      steps: ANCHORS.map(anchor => ({
        id: `anchor:${anchor.id}`,
        title: `点亮${anchor.name}`,
        hint: `前往${anchor.where} (${anchor.x}, ${anchor.y})，走近后点击锚点点亮。`,
        done: litSet.has(anchor.id),
        room: "oldcity"
      })),
      rewardHint: "七处地标均可一键「跃迁」直达"
    }));

    quests.push(buildQuest({
      id: "explore:oldcity-relics",
      category: "explore",
      title: "旧城拾遗",
      summary: "在灰烬飘落的旧城环中，近距离观察四处留存着旧日痕迹的地标。",
      region: "旧城环全境",
      steps: RELIC_LANDMARKS.map(relic => ({
        id: `relic:${relic.key}`,
        title: `调查${relic.name}`,
        hint: relic.hint,
        done: inspectedSet.has(relic.key),
        room: "oldcity"
      })),
      rewardHint: "记录旧城环的遗迹见闻"
    }));

    const restoredCount = Object.keys(state.restoredTiles ?? {}).length;
    const treeCount = Object.values(state.restoredTiles ?? {}).filter(v => v === "tree").length;
    const builtCount = state.objects.filter(o => ["fence", "lantern_post", "flower_box"].includes(o.itemId)).length;
    quests.push(buildQuest({
      id: "explore:world-renewal",
      category: "explore",
      title: "终焉开荒 · 改造世界",
      summary: "用「原物」造出石块与旧木料，用「巧物」打造暖光路灯、木篱笆与花木箱，再用「茂木」把焦黑灰烬地一点点改造成生生不息的绿意家园。",
      region: "旧城环全境",
      steps: [
        {
          id: "awaken-verdant",
          title: "觉醒回响「茂木」",
          hint: "在右下角回响技能栏点选「茂木」完成觉醒。",
          done: state.abilities.includes("verdant"),
          room: "oldcity"
        },
        {
          id: "green-five-tiles",
          title: "用「茂木」绿化 5 块荒地",
          hint: `选中「茂木」点击灰烬地催生青草、野花与绿树（当前 ${Math.min(5, restoredCount)}/5）。`,
          done: restoredCount >= 5,
          room: "oldcity"
        },
        {
          id: "grow-a-tree",
          title: "催生 1 棵饱满绿树",
          hint: "在同一块草地/花丛上继续施展「茂木」，即可长出一棵绿树。",
          done: treeCount >= 1,
          room: "oldcity"
        },
        {
          id: "build-two-props",
          title: "用「原物」+「巧物」打造并摆放 2 件设施",
          hint: `打开背包 (B) 切到「工坊」用原物造木料/石块、巧物打造木篱笆/暖光路灯/花木箱，再放到地图上（当前 ${Math.min(2, builtCount)}/2）。`,
          done: builtCount >= 2,
          room: "oldcity"
        }
      ],
      rewardHint: "随着复苏度提升，天空与大地将从猩红终焉逐步蜕变为生机家园"
    }));
  }

  return quests;
}

export function selectTrackedQuest(quests: WorldQuest[], preferredId: string | null): WorldQuest | null {
  if (preferredId) {
    const exact = quests.find(q => q.id === preferredId && q.status === "active");
    if (exact) return exact;
  }
  return quests.find(q => q.category === "main" && q.status === "active")
    ?? quests.find(q => q.status === "active")
    ?? null;
}
