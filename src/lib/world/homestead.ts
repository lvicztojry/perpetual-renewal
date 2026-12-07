/**
 * Homestead Farming, Pet Ranching & Leisure Inventory State (家园农牧与休闲数据引擎).
 *
 * Pure & deterministic — persisted per user in localStorage so it extends `/world`
 * with zero database schema migration risk, while connecting seamlessly to:
 *   - 【茂木】 instant crop maturation
 *   - 余烬咖啡馆 (turns produce into combat buff drinks)
 *   - 旧街角电玩厅 (earns arcade tokens for rare seeds & pet adoption)
 *   - 回响战术战斗 (consumes drinks & cat blessing, drops seeds & tokens)
 */
import type { CombatConsumableId } from "./combat";

export type CropId = "starwheat" | "sun_tomato" | "moon_mint" | "firefly_berry";
export type ProduceId = CropId | "fresh_egg" | "warm_wool";
export type PetId = "chick" | "sheep" | "rabbit" | "cat";

export type CropMeta = {
  id: CropId;
  name: string;
  icon: string;
  stages: [string, string, string];
  tokenCost: number;
  desc: string;
};

export const CROPS: Record<CropId, CropMeta> = {
  starwheat: {
    id: "starwheat",
    name: "星露麦",
    icon: "🌾",
    stages: ["🌱", "🌿", "🌾"],
    tokenCost: 6,
    desc: "最基础的金色谷物，用来喂养萌宠或制作焦糖拿铁配点"
  },
  sun_tomato: {
    id: "sun_tomato",
    name: "暖阳番茄",
    icon: "🍅",
    stages: ["🌱", "🌿", "🍅"],
    tokenCost: 10,
    desc: "饱满多汁的红番茄，可熬制战斗回血的「暖阳番茄浓汤」"
  },
  moon_mint: {
    id: "moon_mint",
    name: "夜光薄荷",
    icon: "🍃",
    stages: ["🌱", "☘️", "🍃"],
    tokenCost: 14,
    desc: "微光清凉草叶，咖啡馆特调「夜光薄荷冷萃」核心原料"
  },
  firefly_berry: {
    id: "firefly_berry",
    name: "萤火浆果",
    icon: "🫐",
    stages: ["🌱", "🌸", "🫐"],
    tokenCost: 20,
    desc: "稀有夜光浆果，烘焙「萤火浆果挞」大幅提升伙伴连携"
  }
};

export const PRODUCE_LABELS: Record<ProduceId, { name: string; icon: string }> = {
  starwheat: { name: "星露麦", icon: "🌾" },
  sun_tomato: { name: "暖阳番茄", icon: "🍅" },
  moon_mint: { name: "夜光薄荷", icon: "🍃" },
  firefly_berry: { name: "萤火浆果", icon: "🫐" },
  fresh_egg: { name: "新鲜鸡蛋", icon: "🥚" },
  warm_wool: { name: "暖绒羊毛", icon: "🧶" }
};

export type PetMeta = {
  id: PetId;
  name: string;
  icon: string;
  adoptCost: number;
  productLabel: string;
  desc: string;
};

export const PETS: Record<PetId, PetMeta> = {
  chick: {
    id: "chick",
    name: "芦花小鸡",
    icon: "🐤",
    adoptCost: 0,
    productLabel: "产出「新鲜鸡蛋 ×2」",
    desc: "圆滚滚的像素小鸡，喂一把星露麦就会开心地咯咯叫并下蛋。"
  },
  sheep: {
    id: "sheep",
    name: "绒绒绵羊",
    icon: "🐑",
    adoptCost: 18,
    productLabel: "产出「暖绒羊毛 ×2」",
    desc: "毛茸茸的小绵羊，抚摸与喂食后会收获柔软羊毛。"
  },
  rabbit: {
    id: "rabbit",
    name: "垂耳茶杯兔",
    icon: "🐰",
    adoptCost: 24,
    productLabel: "刨出「电玩代币 ×12」",
    desc: "爱在花草间打滚的小兔，常常能刨出闪亮的旧电玩币。"
  },
  cat: {
    id: "cat",
    name: "余烬小橘猫",
    icon: "🐱",
    adoptCost: 30,
    productLabel: "赋予「开局 18 点护盾祝福」",
    desc: "常趴在咖啡馆窗台打盹的小橘猫，抚摸它即可获得战斗护盾祝福！"
  }
};

export type FarmPlot = {
  id: number;
  cropId: CropId | null;
  /** 0 = empty, 1 = sprout, 2 = growing, 3 = ripe */
  stage: 0 | 1 | 2 | 3;
};

export type PetState = {
  id: PetId;
  adopted: boolean;
  happiness: number; // 0..5
  fed: boolean;
  ready: boolean;
};

export type HomesteadState = {
  plots: FarmPlot[];
  seeds: Record<CropId, number>;
  produce: Record<ProduceId, number>;
  pets: Record<PetId, PetState>;
  catBlessing: boolean;
  drinks: Record<CombatConsumableId, number>;
  arcadeTokens: number;
  highScores: { snake: number; mole: number };
  hangoutCount: number;
};

export function createInitialHomestead(): HomesteadState {
  return {
    plots: Array.from({ length: 6 }, (_, i) => ({
      id: i,
      cropId: i === 0 ? "starwheat" : i === 1 ? "sun_tomato" : null,
      stage: i === 0 ? 3 : i === 1 ? 2 : 0
    })),
    seeds: { starwheat: 4, sun_tomato: 2, moon_mint: 1, firefly_berry: 1 },
    produce: { starwheat: 2, sun_tomato: 1, moon_mint: 1, firefly_berry: 0, fresh_egg: 1, warm_wool: 0 },
    pets: {
      chick: { id: "chick", adopted: true, happiness: 3, fed: false, ready: true },
      sheep: { id: "sheep", adopted: false, happiness: 0, fed: false, ready: false },
      rabbit: { id: "rabbit", adopted: false, happiness: 0, fed: false, ready: false },
      cat: { id: "cat", adopted: false, happiness: 0, fed: false, ready: false }
    },
    catBlessing: false,
    drinks: { latte_focus: 1, mint_brew: 1, tomato_soup: 1, berry_tart: 0 },
    arcadeTokens: 20,
    highScores: { snake: 0, mole: 0 },
    hangoutCount: 0
  };
}

export function plantCrop(state: HomesteadState, plotId: number, cropId: CropId): HomesteadState {
  const plot = state.plots[plotId];
  if (!plot || plot.cropId !== null || (state.seeds[cropId] ?? 0) <= 0) return state;
  const next = structuredClone(state);
  next.seeds[cropId] -= 1;
  next.plots[plotId] = { id: plotId, cropId, stage: 1 };
  return next;
}

export function waterPlot(state: HomesteadState, plotId: number, instantVerdant = false): HomesteadState {
  const plot = state.plots[plotId];
  if (!plot || !plot.cropId || plot.stage >= 3) return state;
  const next = structuredClone(state);
  next.plots[plotId].stage = instantVerdant ? 3 : ((plot.stage + 1) as 1 | 2 | 3);
  return next;
}

export function harvestPlot(state: HomesteadState, plotId: number): HomesteadState {
  const plot = state.plots[plotId];
  if (!plot || !plot.cropId || plot.stage < 3) return state;
  const next = structuredClone(state);
  const cid = plot.cropId;
  next.produce[cid] = (next.produce[cid] ?? 0) + 2;
  // Return 1 seed so farming feels sustainable & joyful
  next.seeds[cid] = (next.seeds[cid] ?? 0) + 1;
  next.plots[plotId] = { id: plotId, cropId: null, stage: 0 };
  return next;
}

export function adoptPet(state: HomesteadState, petId: PetId): HomesteadState {
  const pet = state.pets[petId];
  const meta = PETS[petId];
  if (!pet || pet.adopted || state.arcadeTokens < meta.adoptCost) return state;
  const next = structuredClone(state);
  next.arcadeTokens -= meta.adoptCost;
  next.pets[petId] = { id: petId, adopted: true, happiness: 2, fed: false, ready: true };
  return next;
}

export function feedPet(state: HomesteadState, petId: PetId): HomesteadState {
  const pet = state.pets[petId];
  if (!pet || !pet.adopted) return state;
  if (state.produce.starwheat <= 0) return state;
  const next = structuredClone(state);
  next.produce.starwheat -= 1;
  next.pets[petId].fed = true;
  next.pets[petId].ready = true;
  next.pets[petId].happiness = Math.min(5, next.pets[petId].happiness + 1);
  return next;
}

export function collectPetGift(state: HomesteadState, petId: PetId): { state: HomesteadState; message: string } {
  const pet = state.pets[petId];
  if (!pet || !pet.adopted || !pet.ready) return { state, message: "小动物还在休息，先喂一把星露麦吧！" };
  const next = structuredClone(state);
  next.pets[petId].ready = false;
  next.pets[petId].happiness = Math.min(5, next.pets[petId].happiness + 1);
  if (petId === "chick") {
    next.produce.fresh_egg += 2;
    return { state: next, message: "芦花小鸡咯咯叫着送来「新鲜鸡蛋 ×2」！" };
  }
  if (petId === "sheep") {
    next.produce.warm_wool += 2;
    return { state: next, message: "给绒绒绵羊梳毛，收获了「暖绒羊毛 ×2」！" };
  }
  if (petId === "rabbit") {
    next.arcadeTokens += 12;
    return { state: next, message: "垂耳茶杯兔在草丛里刨出了「电玩代币 ×12」！" };
  }
  next.catBlessing = true;
  return { state: next, message: "余烬小橘猫蹭了蹭你的手心！下场战斗开局获得「18 点护盾祝福」！" };
}

export function buySeedWithTokens(state: HomesteadState, cropId: CropId): HomesteadState {
  const cost = CROPS[cropId].tokenCost;
  if (state.arcadeTokens < cost) return state;
  const next = structuredClone(state);
  next.arcadeTokens -= cost;
  next.seeds[cropId] = (next.seeds[cropId] ?? 0) + 2;
  return next;
}

export function craftCafeDrink(
  state: HomesteadState,
  drinkId: CombatConsumableId,
  perfect: boolean
): { state: HomesteadState; ok: boolean; bonus: number } {
  const next = structuredClone(state);
  const req: Partial<Record<ProduceId, number>> =
    drinkId === "latte_focus" ? { starwheat: 1 } :
    drinkId === "mint_brew" ? { moon_mint: 1 } :
    drinkId === "tomato_soup" ? { sun_tomato: 1 } :
    { firefly_berry: 1, fresh_egg: 1 };

  for (const [k, v] of Object.entries(req)) {
    if ((next.produce[k as ProduceId] ?? 0) < (v ?? 0)) return { state, ok: false, bonus: 0 };
  }
  for (const [k, v] of Object.entries(req)) {
    next.produce[k as ProduceId] -= v ?? 0;
  }
  const bonus = perfect ? 2 : 1;
  next.drinks[drinkId] = (next.drinks[drinkId] ?? 0) + bonus;
  next.hangoutCount += 1;
  return { state: next, ok: true, bonus };
}
