/**
 * Pixel-World-Only Meetable Allies (像素世界专属可结识良人).
 *
 * Allies are NOT scattered casually along roads. Each is earned through a
 * meaningful story beat or by surviving a Zodiac trial together:
 *   - 沈知 (story): met at the entrance of Rustyard during the Chapter 1 story intro.
 *   - 周铁 (in-trial): fellow prisoner trapped inside 「人兔 · 锁死密室」; recruited upon escaping together.
 *   - 陆明 (in-trial): fellow survivor at 「地羊 · 说谎者之桌」; recruited upon exposing the liars together.
 */
import type { CompanionTraitId } from "./traits";

export type WorldAllyId =
  | "ally:quiet_doctor"
  | "ally:iron_guard"
  | "ally:ash_scout"
  | "ally:ferryman"
  | "ally:bookkeeper"
  | "ally:lighthouse_keeper"
  | "ally:salvager"
  | "ally:qian_wu"
  | "ally:su_shan"
  | "ally:bai_jiu"
  | "ally:di_tiger";

export type AllyMeetSource =
  | { kind: "story"; areaId: "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood"; x: number; y: number }
  | { kind: "trial"; gameId: string };

export type WorldAlly = {
  id: WorldAllyId;
  name: string;
  title: string;
  trait: CompanionTraitId;
  areaId: "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood";
  source: AllyMeetSource;
  /** First-meeting or post-trial recruitment line. */
  meetLine: string;
  bio: string;
  trialHint: string;
};

export const WORLD_ALLIES: WorldAlly[] = [
  {
    id: "ally:quiet_doctor",
    name: "沈知",
    title: "旧院医师",
    trait: "insight",
    areaId: "rustyard",
    source: { kind: "story", areaId: "rustyard", x: 11, y: 26 },
    meetLine: "“你是从旧城环过来的？外面的天地已经彻底红透了……我一直在记录这片仓库区的生肖局。如果你要往里走，算我一个。”",
    bio: "在锈铁外域入口剧情中结识的冷静医师，习惯在灰烬纸片上拆解十二生肖的逻辑破绽。",
    trialHint: "擅长「地羊 / 天级时刻」欺诈推理局（洞察特质）"
  },
  {
    id: "ally:iron_guard",
    name: "周铁",
    title: "退役守卫",
    trait: "might",
    areaId: "rustyard",
    source: { kind: "trial", gameId: "rustyard:ren_rabbit" },
    meetLine: "“多亏刚才在人兔密室里配合得够快，不然咱俩都得交代在那道通电铁门里！以后再遇上硬茬，喊我周铁就行！”",
    bio: "在「人兔 · 锁死密室」中同处一室并合力脱困的退役守卫，体格魁梧、为人仗义。",
    trialHint: "擅长强力破障与高压对抗（武力特质）"
  },
  {
    id: "ally:ash_scout",
    name: "陆明",
    title: "拾荒探路人",
    trait: "agility",
    areaId: "rustyard",
    source: { kind: "trial", gameId: "rustyard:di_goat" },
    meetLine: "“好家伙，地羊桌上的双重谎言你居然真给拆穿了！我陆明服气——接下来要是撞上「天级时刻」，算我一份！”",
    bio: "在「地羊 · 说谎者之桌」同桌幸存后结识的探路人，眼尖手快、极擅搜查破绽。",
    trialHint: "擅长寻找暗格、排除陷阱与高难搜查（灵巧特质）"
  },
  {
    id: "ally:ferryman",
    name: "陈泊",
    title: "雨港渡船匠",
    trait: "resolve",
    areaId: "rainport",
    source: { kind: "story", areaId: "rainport", x: 13, y: 27 },
    meetLine: "“居然有人从黄门那边推门进来……这镇子下了太久酸雨，北边水闸被「人蛇」把持，南边雨巷是「人猪」的赌坊。你要往东岸高架走，我陪你一道！”",
    bio: "守在沉雨黄门镇西码头的沉稳渡船匠，熟悉潮汐水位与修船木工，在高压局面下从不慌乱。",
    trialHint: "擅长在雨港试炼中稳住局面、替你顶住一次失误惩罚（担当特质）"
  },
  {
    id: "ally:bookkeeper",
    name: "林素",
    title: "雨巷账房",
    trait: "fortune",
    areaId: "rainport",
    source: { kind: "trial", gameId: "rainport:ren_pig" },
    meetLine: "“多谢你把人猪的筹码赢了个精光！那家伙用灌铅骰子困了我三天。往后无论赌局还是赶路，我来替你算账看风向！”",
    bio: "在「人猪 · 贪婪天平」赌坊被解救的精明账房，对概率、筹码与时机有着惊人直觉。",
    trialHint: "擅长概率博弈、改运重投与发掘隐藏收益（机变特质）"
  },
  {
    id: "ally:lighthouse_keeper",
    name: "顾远",
    title: "老灯塔守望者",
    trait: "insight",
    areaId: "mistport",
    source: { kind: "story", areaId: "mistport", x: 15, y: 50 },
    meetLine: "“终于有人穿过沉雨东堤来到迷雾沉船港了……三只地级生肖封死了灯塔、沉船坟场和干船坞，唯有逐一破局、点亮四座锚点，才能直面极东高台上的天马！”",
    bio: "独守迷雾沉船港多年的老灯塔守望者，熟知潮汐规律与暗礁航道。",
    trialHint: "擅长在潮汐、灯语与风阀局中洞察关键破绽（洞察特质）"
  },
  {
    id: "ally:salvager",
    name: "苏晚",
    title: "沉船打捞师",
    trait: "agility",
    areaId: "mistport",
    source: { kind: "trial", gameId: "mistport:di_iron_pig" },
    meetLine: "“好险！差点就被那头铁甲野猪连人带船压进海底了！多亏你算准了重心——走吧，沉船坟场和天马高台的路我熟得很！”",
    bio: "在「地猪 · 沉船配重博弈」中获救的干练打捞师，身手矫健、精通船舱机关。",
    trialHint: "擅长在沉船与风暴高台局中灵巧破障与规避风险（灵巧特质）"
  },
  {
    id: "ally:qian_wu",
    name: "钱五",
    title: "猫队首领 · 【双生花】",
    trait: "resolve",
    areaId: "ashpit",
    source: { kind: "story", areaId: "ashpit", x: 15, y: 50 },
    meetLine: "“青龙把八地级舆图抛给你了？正好——我带着猫队待觉醒的弟兄们等你多时了！你带队破局兼唤醒旧队友，我们借地级生死局把全员回响逼出来！”",
    bio: "神秘雇佣兵组织「猫」的首领，拥有【双生花】回响与极久远记忆，统筹猫队二十一人屠神战力。",
    trialHint: "擅长高压生死局兜底与稳住团队血线（担当特质）"
  },
  {
    id: "ally:su_shan",
    name: "苏闪",
    title: "刑侦智将 · 【灵视】",
    trait: "insight",
    areaId: "ashpit",
    source: { kind: "trial", gameId: "ashpit:di_dog" },
    meetLine: "“隔音玻璃房里默契传签的感觉还不赖。我的【灵视】已经稳固了——接下来巳蛇和地羊的骗局，我陪你一起拆！”",
    bio: "原刑侦队技术员，在《灾厄年》玻璃房中并肩破局的冷静大脑，拥有【灵视】回响。",
    trialHint: "擅长看穿谎言、透视暗牌与逻辑密室推理（洞察特质）"
  },
  {
    id: "ally:bai_jiu",
    name: "白九",
    title: "猫队智将 · 【液化】",
    trait: "agility",
    areaId: "deadwood",
    source: { kind: "story", areaId: "deadwood", x: 15, y: 50 },
    meetLine: "“枯林里除了卯兔和亥猪，还有个天天嚷着造反的「赔钱虎」在独木桥峡谷拉队伍！按计划推进，最后咱们直奔极东道城《仓颉棋》！”",
    bio: "猫队双马尾女智将，擅长战场统筹与临场指挥，拥有【液化】回响。",
    trialHint: "擅长高机动战棋逃脱与战场调度（灵巧特质）"
  },
  {
    id: "ally:di_tiger",
    name: "地虎（赔钱虎）",
    title: "造反小队领袖",
    trait: "might",
    areaId: "deadwood",
    source: { kind: "trial", gameId: "deadwood:di_tiger" },
    meetLine: "“哈哈哈！独木桥上能把老子晃得找不着北的，你是头一个！卯兔、亥猪都听你调度——等巨钟倒了，老子第一个冲上列车！”",
    bio: "性格豪爽憨直的造反派地级生肖，在枯林拉起卯兔与亥猪组成造反小队。",
    trialHint: "擅长强攻推线、破障与高难对抗局（武力特质）"
  }
];

export function allyById(id: string): WorldAlly | null {
  return WORLD_ALLIES.find(a => a.id === id) ?? null;
}

/** Only story-encounter allies appear directly on the map before recruitment. */
export function storyAlliesOf(areaId: string): (WorldAlly & { x: number; y: number })[] {
  return WORLD_ALLIES
    .filter((a): a is WorldAlly & { source: { kind: "story"; areaId: "rustyard" | "rainport" | "mistport"; x: number; y: number } } =>
      a.source.kind === "story" && a.source.areaId === areaId
    )
    .map(a => ({ ...a, x: a.source.x, y: a.source.y }));
}

export function storyAllyAt(areaId: string, x: number, y: number): (WorldAlly & { x: number; y: number }) | null {
  return storyAlliesOf(areaId).find(a => a.x === x && a.y === y) ?? null;
}

/** Ally recruited upon surviving a specific Zodiac trial together. */
export function allyRecruitedByTrial(gameId: string): WorldAlly | null {
  return WORLD_ALLIES.find(a => a.source.kind === "trial" && a.source.gameId === gameId) ?? null;
}
