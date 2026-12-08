/** Presentation metadata only: registration never grants or unlocks an ability. */
export function createHeardAbility<const Name extends string>(name: Name, description: string) {
  return {
    name,
    description,
    opening: "我听到了",
    ending: "的回响",
    caption: `我听到了【${name}】的回响` as const
  } as const;
}

/** Only renewal has a visual caption. Add future abilities through the heard factory. */
export const ABILITY_CATALOG = {
  renewal: {
    name: "生生不息",
    description: "只要想念，就会想见",
    opening: "我看到了",
    ending: "的激荡",
    caption: "我看到了【生生不息】的激荡"
  },
  dream: createHeardAbility("入梦", "循着回响，再见一面"),
  origin: createHeardAbility("原物", "凭空造出石块、旧木料等基础原料，也可铺过浅水与断路"),
  shift: createHeardAbility("挪移", "隔空挪动地图上的物件，可把桥板或石块铺过水沟与断路"),
  craft: createHeardAbility("巧物", "看懂结构后修理坏物件，或消耗原料打造路灯、篱笆与木桌"),
  leap: createHeardAbility("跃迁", "在任意位置发动，一步跨到已点亮的传送锚点"),
  verdant: createHeardAbility("茂木", "在灰烬与荒地上催生青草、野花与绿树，逐步复苏终焉之地"),
  keen_ear: createHeardAbility("灵闻", "听见隐匿的回响波动与谎言破绽，看穿羊局虚实与暗门"),
  snatch: createHeardAbility("探囊", "隔空取物，无视栅栏与距离直接取回「道」、钥匙与物件"),
  blaze: createHeardAbility("爆燃", "引爆赤红余烬与烈焰冲击，在战斗中轰出高额爆发与持续灼烧")
} as const;

export type AbilityKind = keyof typeof ABILITY_CATALOG;

export function isAbilityKind(value: unknown): value is AbilityKind {
  return typeof value === "string" && Object.hasOwn(ABILITY_CATALOG, value);
}
