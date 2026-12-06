/**
 * Companion Exploration Vignettes (同行奇遇).
 *
 * Handcrafted, trait-reactive encounters placed across Old City. Each vignette
 * responds to the accompanying Companion's derived/overridden traits — rewarding
 * matching traits with richer outcomes while still letting any companion share
 * a memorable moment.
 */
import type { CompanionTraitId } from "./traits";

export type WorldVignette = {
  id: string;
  title: string;
  templateId: "oldcity";
  x: number;
  y: number;
  preferredTrait: CompanionTraitId;
  teaser: string;
  /** Narrative outcome when the accompanying companion has `preferredTrait` as primary or secondary. */
  matchedText: (companionName: string) => string;
  /** Narrative outcome when another companion helps in their own way. */
  fallbackText: (companionName: string) => string;
  /** Reward granted on matched trait resolution. */
  matchedReward: Record<string, number>;
  /** Reward granted on fallback resolution. */
  fallbackReward: Record<string, number>;
};

export const WORLD_VIGNETTES: WorldVignette[] = [
  {
    id: "vignette:rusted_gate",
    title: "锈死车厢门后的暗格",
    templateId: "oldcity",
    x: 22,
    y: 9,
    preferredTrait: "might",
    teaser: "断轨车厢的侧门被锈铁卡死，门缝里似乎压着一只完好的物资箱。",
    matchedText: name => `${name}让你退后半步，双手扣住锈死的车门边缘猛地一发力，“咔嚓”一声硬生生撬开了缝隙，从里面拖出了完好的木料与石块！`,
    fallbackText: name => `${name}和你一起拿碎石撬动门缝，费了些力气总算把里面的旧木料勾了出来。`,
    matchedReward: { timber: 2, stone: 1 },
    fallbackReward: { timber: 1 }
  },
  {
    id: "vignette:dead_screen_code",
    title: "残亮屏幕上的旧刻痕",
    templateId: "oldcity",
    x: 10,
    y: 11,
    preferredTrait: "insight",
    teaser: "旧显示屏边缘闪着几个断续的像素点，底座还刻着前人留下的暗记。",
    matchedText: name => `${name}凝神看了一会儿闪烁节奏，很快推演出规律：“这不是故障，是前人留下的生肖场地分布暗码——外域的局按天地人分级，绝不能贸然硬闯。”顺手还从机箱后摸出了一枚完好零件。`,
    fallbackText: name => `${name}蹲下来仔细辨认了半天，记下了底座上关于“十二生肖”的模糊划痕，并在旁边捡起一块可用的石料。`,
    matchedReward: { parts: 1, stone: 1 },
    fallbackReward: { stone: 1 }
  },
  {
    id: "vignette:shelter_stash",
    title: "候车亭长椅下的夹层",
    templateId: "oldcity",
    x: 61,
    y: 22,
    preferredTrait: "agility",
    teaser: "候车亭破损的广告牌后面似乎有风透出，像是藏着一道隐蔽卡扣。",
    matchedText: name => `${name}眼尖地发现长椅背板下的暗扣，手指一挑便打开夹层，取出一只保存完好的花木箱和一捆旧木料！`,
    fallbackText: name => `${name}沿着候车亭边缘摸索了一圈，在长椅底下找到了一捆还算结实的旧木料。`,
    matchedReward: { flower_box: 1, timber: 1 },
    fallbackReward: { timber: 1 }
  },
  {
    id: "vignette:canal_oath",
    title: "断桥边的约定",
    templateId: "oldcity",
    x: 36,
    y: 33,
    preferredTrait: "resolve",
    teaser: "南岸水渠的石桥塌了一跨，桥墩边散落着半截旧桥板与碎石。",
    matchedText: name => `${name}稳稳踩住松动的桥沿，替你把卡在石缝里的整块桥板拽了上来：“不管前面还有多少场试炼，我都站在你身边一起过。”`,
    fallbackText: name => `${name}和你一起试了试桥沿的承重，捡起一块趁手的石料，约定一定要跨过这道水渠。`,
    matchedReward: { plank: 1, stone: 1 },
    fallbackReward: { stone: 1 }
  },
  {
    id: "vignette:bell_resonance",
    title: "巨钟下的片刻安宁",
    templateId: "oldcity",
    x: 35,
    y: 22,
    preferredTrait: "empathy",
    teaser: "站在庞大的青铜巨钟与漆黑显示屏前，暮风卷着灰烬轻轻掠过石阶。",
    matchedText: name => `${name}轻轻站在你身旁，望向静止的巨钟低声说：“就算这里曾是让人绝望的终焉之地，只要我们还在彼此身边，这里就能长出新的日子。”暖意散开，你们在石阶旁留下一盏暖光路灯。`,
    fallbackText: name => `${name}陪你在巨钟下安静站了一会儿，说等把旧城再打理得暖和些，还要再一起回来看看。`,
    matchedReward: { lantern_post: 1 },
    fallbackReward: { timber: 1 }
  },
  {
    id: "vignette:ash_windfall",
    title: "灰烬里的意外之喜",
    templateId: "oldcity",
    x: 16,
    y: 17,
    preferredTrait: "fortune",
    teaser: "小屋前石板路旁堆着几只锈铁罐，看起来平平无奇。",
    matchedText: name => `${name}随手踢了一脚路边的锈铁罐，没想到底下竟压着一盏完好无损的暖光路灯和一把旧木料，得意地朝你眨了眨眼：“看吧，跟着我准没错！”`,
    fallbackText: name => `${name}翻了翻路边的旧铁罐，从里面扒拉出一块还算规整的石块。`,
    matchedReward: { lantern_post: 1, timber: 1 },
    fallbackReward: { stone: 1 }
  }
];

export function vignetteById(id: string): WorldVignette | null {
  return WORLD_VIGNETTES.find(v => v.id === id) ?? null;
}

export function vignettesOf(templateId: string): WorldVignette[] {
  return WORLD_VIGNETTES.filter(v => v.templateId === templateId);
}

export function vignetteAt(templateId: string, x: number, y: number): WorldVignette | null {
  return WORLD_VIGNETTES.find(v => v.templateId === templateId && v.x === x && v.y === y) ?? null;
}
