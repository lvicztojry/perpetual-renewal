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

export type WorldAllyId = "ally:quiet_doctor" | "ally:iron_guard" | "ally:ash_scout";

export type AllyMeetSource =
  | { kind: "story"; areaId: "rustyard"; x: number; y: number }
  | { kind: "trial"; gameId: string };

export type WorldAlly = {
  id: WorldAllyId;
  name: string;
  title: string;
  trait: CompanionTraitId;
  areaId: "rustyard";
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
  }
];

export function allyById(id: string): WorldAlly | null {
  return WORLD_ALLIES.find(a => a.id === id) ?? null;
}

/** Only story-encounter allies appear directly on the map before recruitment. */
export function storyAlliesOf(areaId: string): (WorldAlly & { x: number; y: number })[] {
  return WORLD_ALLIES
    .filter((a): a is WorldAlly & { source: { kind: "story"; areaId: "rustyard"; x: number; y: number } } =>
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
