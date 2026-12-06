/**
 * Companion Exploration Trait Profile (同行者探索特质画像).
 *
 * Pure & deterministic — derives a 6-dimension trait profile from a Companion's
 * existing persona fields (`personality`, `background`, `speakingStyle`,
 * `relationshipKind`, `customKind`), while allowing player manual overrides.
 */

export type CompanionTraitId = "might" | "insight" | "agility" | "resolve" | "empathy" | "fortune";

export type CompanionTraitMeta = {
  id: CompanionTraitId;
  name: string;
  shortLabel: string;
  color: string;
  explorePerk: string;
  zodiacAssist: string;
};

export const COMPANION_TRAIT_ORDER: CompanionTraitId[] = [
  "might",
  "insight",
  "agility",
  "resolve",
  "empathy",
  "fortune"
];

export const COMPANION_TRAITS: Record<CompanionTraitId, CompanionTraitMeta> = {
  might: {
    id: "might",
    name: "体魄 · 武力",
    shortLabel: "武力",
    color: "#e28c66",
    explorePerk: "可徒手撬开锈死铁门、搬开重型路障，并在危险冲突中护住你",
    zodiacAssist: "牛 / 虎 / 鸡关卡：正面迎敌、合击破障、替你格挡冲撞"
  },
  insight: {
    id: "insight",
    name: "洞察 · 推理",
    shortLabel: "洞察",
    color: "#8bc2e6",
    explorePerk: "调查废墟与旧屏幕时能看穿隐藏暗纹与逻辑线索",
    zodiacAssist: "蛇 / 羊关卡：拆解矛盾证词、标出说谎者的破绽"
  },
  agility: {
    id: "agility",
    name: "灵巧 · 搜查",
    shortLabel: "灵巧",
    color: "#9fd8be",
    explorePerk: "敏锐发现暗格、夹层与隐蔽机关，搜寻物资更高效",
    zodiacAssist: "鼠 / 兔 / 猴 / 马关卡：远程触碰机关、标记陷阱与藏品"
  },
  resolve: {
    id: "resolve",
    name: "胆识 · 担当",
    shortLabel: "担当",
    color: "#f0c877",
    explorePerk: "面对终焉之地的压迫毫不退缩，关键时刻稳住局面",
    zodiacAssist: "狗 / 阳龙关卡：默契协作踩板传物、顶住一次规则惩罚"
  },
  empathy: {
    id: "empathy",
    name: "共情 · 抚慰",
    shortLabel: "共情",
    color: "#e6a4b4",
    explorePerk: "在灰烬废土中安抚心绪，触发更多与共同记忆相连的温情奇遇",
    zodiacAssist: "高压 / 欺诈局：恢复信念值、在失误边缘稳住心神"
  },
  fortune: {
    id: "fortune",
    name: "机变 · 运气",
    shortLabel: "机变",
    color: "#c9b3e8",
    explorePerk: "总能在废墟角落随手翻出意外好物，化险为夷",
    zodiacAssist: "猪（运气）关卡：提供改运重投或出人意料的破局捷径"
  }
};

export function isCompanionTrait(value: unknown): value is CompanionTraitId {
  return typeof value === "string" && Object.hasOwn(COMPANION_TRAITS, value);
}

export type CompanionTraitSource = {
  name: string;
  personality?: string[];
  speakingStyle?: string;
  background?: string | null;
  relationshipKind?: string;
  customKind?: string | null;
};

export type CompanionTraitOverride = {
  primary: CompanionTraitId;
  secondary?: CompanionTraitId;
};

export type CompanionTraitProfile = {
  scores: Record<CompanionTraitId, number>;
  primary: CompanionTraitId;
  secondary: CompanionTraitId;
  overridden: boolean;
};

const TRAIT_KEYWORDS: Record<CompanionTraitId, RegExp[]> = {
  might: [
    /强壮|壮硕|力量|武力|拳|格斗|练武|保镖|雇佣兵|警察|警官|退伍|军人|硬汉|健壮|高大|能打|护卫|打架|抗揍|体能|运动|肌肉/
  ],
  insight: [
    /冷静|聪明|理智|理性|推理|侦探|心理|医生|律师|学者|教授|敏锐|分析|思考|智慧|沉着|博学|观察|逻辑|谋略|布局/
  ],
  agility: [
    /灵巧|敏捷|细心|细致|机敏|轻快|记者|摄影|探险|跑酷|潜行|手巧|机械|修理|巧手|灵活|眼尖|好奇|搜查|盗/
  ],
  resolve: [
    /可靠|担当|讲义气|义气|果断|勇敢|坚定|领袖|队长|保护|守护|执着|沉稳|大哥|大姐|兄长|前辈|不屈|硬气|靠谱/
  ],
  empathy: [
    /温柔|治愈|善良|体贴|温暖|倾听|陪伴|爱人|恋人|家人|老友|挚友|贴心|柔和|共情|细腻|宽容|牵挂|念安|安抚/
  ],
  fortune: [
    /跳脱|乐观|幽默|风趣|赌|运气|幸运|随性|潇洒|鬼点子|机灵|玩世不恭|俏皮|搞怪|乐天|京爷|直觉|出奇/
  ]
};

/**
 * Derive a deterministic 6-dimension trait profile from a companion's persona
 * text, applying any player manual override on top.
 */
export function deriveCompanionTraits(
  source: CompanionTraitSource,
  override?: CompanionTraitOverride | null
): CompanionTraitProfile {
  const corpus = [
    source.name,
    ...(source.personality ?? []),
    source.speakingStyle ?? "",
    source.background ?? "",
    source.customKind ?? ""
  ].join(" ");

  const scores: Record<CompanionTraitId, number> = {
    might: 2,
    insight: 2,
    agility: 2,
    resolve: 2,
    empathy: 2,
    fortune: 2
  };

  for (const id of COMPANION_TRAIT_ORDER) {
    let hits = 0;
    for (const pattern of TRAIT_KEYWORDS[id]) {
      const matches = corpus.match(new RegExp(pattern.source, "g"));
      if (matches) hits += matches.length;
    }
    if (hits > 0) {
      scores[id] = Math.min(5, 2 + Math.min(3, hits));
    }
  }

  // Subtle relationship-kind bias so even minimal profiles feel distinct.
  if (source.relationshipKind === "LOVER" || source.relationshipKind === "FAMILY") {
    scores.empathy = Math.min(5, scores.empathy + 1);
  } else if (source.relationshipKind === "MENTOR") {
    scores.insight = Math.min(5, scores.insight + 1);
  } else if (source.relationshipKind === "FRIEND") {
    scores.resolve = Math.min(5, scores.resolve + 1);
  }

  // Deterministic tie-breaker using character code sum of name.
  let nameHash = 0;
  for (let i = 0; i < source.name.length; i += 1) {
    nameHash = (nameHash * 31 + source.name.charCodeAt(i)) % 997;
  }

  const ranked = [...COMPANION_TRAIT_ORDER].sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    const ia = (COMPANION_TRAIT_ORDER.indexOf(a) + nameHash) % COMPANION_TRAIT_ORDER.length;
    const ib = (COMPANION_TRAIT_ORDER.indexOf(b) + nameHash) % COMPANION_TRAIT_ORDER.length;
    return ia - ib;
  });

  if (override && isCompanionTrait(override.primary)) {
    const primary = override.primary;
    const secondary =
      override.secondary && isCompanionTrait(override.secondary) && override.secondary !== primary
        ? override.secondary
        : ranked.find(t => t !== primary) ?? "resolve";
    scores[primary] = Math.max(scores[primary], 5);
    scores[secondary] = Math.max(scores[secondary], 4);
    return { scores, primary, secondary, overridden: true };
  }

  const primary = ranked[0];
  const secondary = ranked[1];
  scores[primary] = Math.max(scores[primary], 4);
  return { scores, primary, secondary, overridden: false };
}
