/**
 * Twelve Zodiac × 天/地/人 Challenge Engine (十二生肖挑战关卡引擎).
 *
 * Pure & deterministic — no React/DOM/Node imports.
 *   - 人级 (ren): entry-level trials with real deduction / ordering puzzles
 *   - 地级 (di): intermediate high-tension multi-liar trials (beast-headed hosts)
 *   - 天级时刻 (tian): pure climax challenge unlocked ONLY at the chapter climax
 */
import type { CompanionTraitId } from "./traits";
import type { WorldAbilityId } from "./types";
import { applyWeaponDuelCommand, createWeaponDuel, type WeaponDuelCommand, type WeaponDuelState, type WeaponDuelView } from "./weapon-duel";

export const WEAPON_DUEL_TRIAL_ID = "ashpit:di_rooster";

export type ZodiacTier = "ren" | "di" | "tian";
export type ZodiacAnimal =
  | "rat" | "ox" | "tiger" | "rabbit" | "dragon" | "snake"
  | "horse" | "goat" | "monkey" | "rooster" | "dog" | "pig";
export type ZodiacGameKind = "search" | "escape" | "deception" | "puzzle" | "wager" | "action";

export const TIER_LABELS: Record<ZodiacTier, string> = {
  ren: "人级",
  di: "地级",
  tian: "天级时刻"
};

export type ZodiacOption = {
  id: string;
  label: string;
  sublabel?: string;
  statement?: string;
};

export type ZodiacTrialDef = {
  id: string;
  title: string;
  tier: ZodiacTier;
  zodiac: ZodiacAnimal;
  kind: ZodiacGameKind;
  hostName: string;
  hostRole: string;
  areaId: "rustyard" | "rainport" | "mistport" | "ashpit" | "deadwood";
  x: number;
  y: number;
  /** True for 天级时刻: hidden from the map until the chapter climax unlocks it. */
  storyClimax?: boolean;
  requiresCleared?: string[];
  intro: string;
  ruleSummary: string;
  recommendedEchoes: WorldAbilityId[];
  recommendedTraits: CompanionTraitId[];
  maxTurns: number;
  maxPhases: 1 | 2 | 3;
  rewardDao: number;
  rewardItems: Record<string, number>;
};

export type ZodiacGameSession = {
  gameId: string;
  status: "active" | "won" | "lost";
  phase: 1 | 2 | 3;
  turnsLeft: number;
  /** Inspected crate ids, opened lock ids, or eliminated/checked seat ids. */
  revealed: string[];
  /** Echoes already used this session. */
  echoUsed: string[];
  /** Whether the accompanying companion/ally has already lent a hand this session. */
  companionAssisted: boolean;
  companionId?: string;
  companionName?: string;
  companionTrait?: CompanionTraitId;
  log: string[];
  weaponDuel?: WeaponDuelState;
};

export type ZodiacGameView = Omit<ZodiacGameSession, "weaponDuel"> & { weaponDuelView?: WeaponDuelView };

export const ZODIAC_TRIALS: ZodiacTrialDef[] = [
  {
    id: "rustyard:ren_rat",
    title: "人鼠 · 仓库寻道",
    tier: "ren",
    zodiac: "rat",
    kind: "search",
    hostName: "人鼠",
    hostRole: "寻找类裁判",
    areaId: "rustyard",
    x: 18,
    y: 8,
    intro: "“铁轨北仓里散落着三枚真「道」碎片，两只机械巡逻鼠正在货箱间来回巡视。躲开红格视野，拿齐碎片冲向南口撤离门！”",
    ruleSummary: "潜行走位（人级）：7×7 仓库迷宫棋盘，方向键/点击移动躲开 2 只巡逻鼠，收集 3 枚金色「道」碎片后到达绿色撤离口；【探囊】可隔空抓取 2 格内碎片。",
    recommendedEchoes: ["snatch"],
    recommendedTraits: ["agility", "insight"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 2,
    rewardItems: { timber: 1 }
  },
  {
    id: "rustyard:ren_rabbit",
    title: "人兔 · 锁死密室",
    tier: "ren",
    zodiac: "rabbit",
    kind: "escape",
    hostName: "人兔",
    hostRole: "逃脱类看守",
    areaId: "rustyard",
    x: 20,
    y: 44,
    intro: "铁门反锁，角落里还困着退役守卫「周铁」。电力正在过载，人兔敲着玻璃：“抓准滑动指针命中安全区，连破四道机关才能逃出去！”",
    ruleSummary: "实时节奏逃脱（人级 · 场内遇良人周铁）：按空格或点击，让滑动指针精准停在金色安全区，依次破解 4 道机关；【探囊】可直接跳过当前机关，周铁/武力特质大幅拓宽安全区。",
    recommendedEchoes: ["snatch", "keen_ear"],
    recommendedTraits: ["might", "agility", "insight"],
    maxTurns: 4,
    maxPhases: 1,
    rewardDao: 3,
    rewardItems: { stone: 1, parts: 1 }
  },
  {
    id: "rustyard:di_goat",
    title: "地羊 · 说谎者之桌",
    tier: "di",
    zodiac: "goat",
    kind: "deception",
    hostName: "地羊",
    hostRole: "欺诈类主持（兽首人身）",
    areaId: "rustyard",
    x: 54,
    y: 26,
    intro: "兽首人身的地羊重重按住桌面：“五位参与者里，恰有两人在说谎——一主谋、一同谋。找出真正偷走「道」的主谋！你只有两次指认机会。”",
    ruleSummary: "欺诈类（地级 · 同桌遇良人陆明）：5 人中恰有 2 人说谎（主谋+同谋），需交叉推演揪出「真主谋」。通关后同桌幸存者「陆明」将与你结识。",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["insight", "empathy"],
    maxTurns: 2,
    maxPhases: 1,
    rewardDao: 5,
    rewardItems: { lantern_post: 1 }
  },
  {
    id: "rustyard:tian_goat",
    title: "天级时刻 · 天羊终局",
    tier: "tian",
    zodiac: "goat",
    kind: "deception",
    hostName: "天羊",
    hostRole: "第一章高潮 · 天级时刻纯挑战",
    areaId: "rustyard",
    x: 76,
    y: 26,
    storyClimax: true,
    requiresCleared: ["rustyard:ren_rat", "rustyard:ren_rabbit", "rustyard:di_goat"],
    intro: "暗红天幕骤然撕裂，巨钟回响震彻外域——「天级时刻」降临！天羊立于极东高台：“通过了三场试炼，才配直面我的三重终局。准备好了吗？”",
    ruleSummary: "天级时刻（三阶段混合大 BOSS 战）：①高台躲避红光落雷走位 → ②假面闪光节奏精准反制 → ③终局四面假面心理绝杀。全程仅 2 点容错，失败撤回锚点且保留记忆。",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["insight", "resolve", "empathy", "might"],
    maxTurns: 2,
    maxPhases: 3,
    rewardDao: 12,
    rewardItems: { flower_box: 1, lantern_post: 1 }
  },
  // ==================== VOLUME 2 · CHAPTER 3: 沉雨黄门镇 ====================
  {
    id: "rainport:ren_snake",
    title: "人蛇 · 暗渠控流",
    tier: "ren",
    zodiac: "snake",
    kind: "puzzle",
    hostName: "人蛇",
    hostRole: "水闸机关守卫",
    areaId: "rainport",
    x: 26,
    y: 11,
    intro: "“水闸房里的红浊酸水已经漫到膝盖了。旋转水道管道、切换阀门——让清水流到东口，把毒水死死拦在闸外！”",
    ruleSummary: "空间控流解谜（人级）：点击旋转 5×5 水道弯管，将左侧清流引至右侧东口，同时确保上方红浊毒水被隔绝在外；搭档协助可自动校准关键弯管。",
    recommendedEchoes: ["origin", "shift"],
    recommendedTraits: ["insight", "resolve"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 3,
    rewardItems: { plank: 2 }
  },
  {
    id: "rainport:ren_pig",
    title: "人猪 · 贪婪天平",
    tier: "ren",
    zodiac: "pig",
    kind: "wager",
    hostName: "人猪",
    hostRole: "雨巷赌坊庄家",
    areaId: "rainport",
    x: 26,
    y: 42,
    intro: "雨巷霓虹牌下，人猪晃动着两枚沉甸甸的铜骰：“想把那位小账房「林素」带走？先坐下来和我赌三局——把我的筹码赢光，门自然为你开！”",
    ruleSummary: "骰子筹码心理战（人级 · 场内遇良人林素）：3 回合明暗双骰博弈，观察明骰决定「跟注」「加注」或「弃牌止损」，清零对方筹码或三局领先即胜；【灵闻】可听出暗骰区间。",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["fortune", "insight"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 4,
    rewardItems: { parts: 2 }
  },
  {
    id: "rainport:di_horse",
    title: "地马 · 雨夜折返跑",
    tier: "di",
    zodiac: "horse",
    kind: "action",
    hostName: "地马",
    hostRole: "高架雷道截击者（兽首人身）",
    areaId: "rainport",
    x: 72,
    y: 27,
    requiresCleared: ["rainport:ren_snake", "rainport:ren_pig"],
    intro: "暴雨倾盆的东岸高架上，兽首人身的地马踏碎石板：“能打开水闸走到这里算你有点本事——但想跨过雾港渡口，先在我的三条雷道里跑赢暴雨再说！”",
    ruleSummary: "三道实时变道竞速（地级）：按 W/S 或 ↑/↓（或点车道按钮）在 3 条高架车道间闪避红雷障，收集 5 枚金色「道」光标即可击退地马、夺取潮汐铜铃！",
    recommendedEchoes: ["shift", "leap"],
    recommendedTraits: ["agility", "resolve"],
    maxTurns: 4,
    maxPhases: 1,
    rewardDao: 6,
    rewardItems: { lantern_post: 1, stone: 2 }
  },
  // ==================== VOLUME 2 · CHAPTER 4: 迷雾沉船港 (7 场差异化生肖局) ====================
  {
    id: "mistport:ren_fog_snake",
    title: "人蛇（银环潮蛇）· 潮汐暗礁潜行",
    tier: "ren",
    zodiac: "snake",
    kind: "puzzle",
    hostName: "银环潮蛇（人蛇）",
    hostRole: "西北礁滩哨卫",
    areaId: "mistport",
    x: 28,
    y: 16,
    intro: "银灰鳞纹的人蛇吐着信子：“涨潮前只有三条礁路能走，选错一步就会被暗流吞没。听清浪声，找出安全潮道！”",
    ruleSummary: "潮汐推理（人级）：三轮潮汐变化，根据风向与水纹线索判断安全礁道，连破 2 轮即可通关。",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["insight", "agility"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 4,
    rewardItems: { plank: 2 }
  },
  {
    id: "mistport:ren_shadow_horse",
    title: "人马（暗影驹）· 雾廊蹄印追踪",
    tier: "ren",
    zodiac: "horse",
    kind: "search",
    hostName: "暗影驹（人马）",
    hostRole: "海蚀洞巡逻者",
    areaId: "mistport",
    x: 30,
    y: 82,
    intro: "漆黑鬃毛的人马在岩廊回声中低笑：“海蚀洞四通八达，真蹄印只留在一处。在雾散前揪出我的真身！”",
    ruleSummary: "迷踪搜查（人级）：在四条岩廊中通过回声与泥泞蹄印深浅排查真身，2 轮破局。",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["agility", "insight"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 4,
    rewardItems: { stone: 2 }
  },
  {
    id: "mistport:ren_harbor_snake",
    title: "人蛇（雾港哨蛇）· 暗语信号破译",
    tier: "ren",
    zodiac: "snake",
    kind: "deception",
    hostName: "雾港哨蛇（人蛇）",
    hostRole: "干船坞信号官",
    areaId: "mistport",
    x: 92,
    y: 80,
    intro: "灰褐鳞片的雾港哨蛇晃着信号灯：“船坞的雾笛与灯语混在一起——猜错我的真实暗语，龙门吊可就要落下来了。”",
    ruleSummary: "灯语破译（人级）：拆解真假信号灯语的逻辑矛盾，2 轮精准破译通关。",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["insight", "resolve"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 4,
    rewardItems: { parts: 2 }
  },
  {
    id: "mistport:di_iron_pig",
    title: "地猪（铁甲野猪）· 沉船配重博弈",
    tier: "di",
    zodiac: "pig",
    kind: "wager",
    hostName: "铁甲野猪（地猪）",
    hostRole: "沉船坟场霸主（兽首人身）",
    areaId: "mistport",
    x: 76,
    y: 18,
    intro: "披着铆钉铁甲的兽首地猪踩得甲板吱呀作响：“想救走那位打捞师「苏晚」？咱们在这艘快翻的船上轮流压舱——谁先把船压翻谁输！”",
    ruleSummary: "配重心理博弈（地级 · 通关结识苏晚）：2 轮压舱重物抉择，算准重心极限并识破地猪虚张声势即可获胜！",
    recommendedEchoes: ["shift", "keen_ear"],
    recommendedTraits: ["resolve", "fortune"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 6,
    rewardItems: { timber: 2, parts: 1 }
  },
  {
    id: "mistport:di_jade_snake",
    title: "地蛇（青鳞水蛇）· 毒雾分流棋局",
    tier: "di",
    zodiac: "snake",
    kind: "deception",
    hostName: "青鳞水蛇（地蛇）",
    hostRole: "灯塔岛执局者（兽首人身）",
    areaId: "mistport",
    x: 76,
    y: 42,
    intro: "青绿长鳞的地蛇盘踞在灯塔基座：“想点燃灯塔驱散迷雾？四座风阀里藏着两道毒雾，猜透我的话术并扳对总阀！”",
    ruleSummary: "风阀欺诈棋局（地级）：2 轮真假风阀推演，结合【灵闻】辨识毒雾回声，通关后即可点燃迷雾灯塔！",
    recommendedEchoes: ["keen_ear", "gale"],
    recommendedTraits: ["insight", "empathy"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 7,
    rewardItems: { lantern_post: 1 }
  },
  {
    id: "mistport:di_gold_pig",
    title: "地猪（贪金疣猪）· 沉宝暗标拍卖",
    tier: "di",
    zodiac: "pig",
    kind: "wager",
    hostName: "贪金疣猪（地猪）",
    hostRole: "干船坞金库掌柜（兽首人身）",
    areaId: "mistport",
    x: 122,
    y: 82,
    intro: "挂满铜链的贪金地猪拍着拍卖槌：“沉船秘宝暗标开拍！两轮盲拍，出价既要压过我，又不能爆仓破产——敢不敢玩？”",
    ruleSummary: "暗标拍卖心理战（地级）：2 轮筹码暗拍，预判地猪贪婪阈值，以最小代价精准截胡即胜！",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["fortune", "insight"],
    maxTurns: 3,
    maxPhases: 2,
    rewardDao: 7,
    rewardItems: { flower_box: 1 }
  },
  {
    id: "mistport:tian_horse",
    title: "天马时刻 · 终局对峙",
    tier: "tian",
    zodiac: "horse",
    kind: "action",
    hostName: "天马",
    hostRole: "第二卷高潮 · 唯一天级生肖（老妇人）",
    areaId: "mistport",
    x: 150,
    y: 50,
    storyClimax: true,
    requiresCleared: ["mistport:di_iron_pig", "mistport:di_jade_snake", "mistport:di_gold_pig"],
    intro: "枯瘦的银发老妇人缓步踏上高台，脚下石缝骤然窜出疯长的黑荆棘——「天马时刻」降临！“破了三座地级局，才配在我的【疯长】、【硬化】与【寻踪】下活过三轮。来吧！”",
    ruleSummary: "天马时刻（原著三仙法终局）：①【疯长】棘刺封路寻生门 → ②【硬化】与【寻踪】飞刺反制 → ③直面天马老妇人的终局裁决！",
    recommendedEchoes: ["keen_ear", "snatch", "blaze"],
    recommendedTraits: ["agility", "resolve", "insight", "might"],
    maxTurns: 3,
    maxPhases: 3,
    rewardDao: 14,
    rewardItems: { lantern_post: 2, flower_box: 1 }
  },
  // ==================== VOLUME 3 CHAPTER 5: 炽灰矿坑 (前四根「针」+ 地羊) ====================
  {
    id: "ashpit:di_monkey",
    title: "申猴 · 《朔望月》",
    tier: "di",
    zodiac: "monkey",
    kind: "wager",
    hostName: "申猴（地猴）",
    hostRole: "青龙舆图第一点 · 旧日老队友",
    areaId: "ashpit",
    x: 28,
    y: 18,
    intro: "满脸皱纹、矮胖叼烟的老头眯眼吐出一口烟圈：“满月比大，朔月比小——赢下我这盘《朔望月》，你才有资格跟我提当年的事。”",
    ruleSummary: "月相翻转筹码博弈（3 局 2 胜）：满月大者胜、朔月小者胜，留神申猴抽烟节奏与月相突然翻转！",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["insight", "fortune"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 8,
    rewardItems: { parts: 2 }
  },
  {
    id: WEAPON_DUEL_TRIAL_ID,
    title: "酉鸡 · 《兵器牌》",
    tier: "di",
    zodiac: "rooster",
    kind: "action",
    hostName: "酉鸡（母鸡姑娘）",
    hostRole: "青龙舆图第二点 · 争斗类裁判",
    areaId: "ashpit",
    x: 76,
    y: 18,
    intro: "外柔内韧的酉鸡将两枚金属项圈递过来：“方桌出牌，玻璃房拼命。一人倒下，全队殉葬——带着你那位猫队同伴上场吧。”",
    ruleSummary: "方桌暗出一牌，在玻璃房走三拍。用完道具，记得回各自半场归还。",
    recommendedEchoes: [],
    recommendedTraits: ["might", "resolve"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 8,
    rewardItems: { timber: 2, parts: 2 }
  },
  {
    id: "ashpit:di_dog",
    title: "戌狗（摆烂狗）· 《灾厄年》",
    tier: "di",
    zodiac: "dog",
    kind: "puzzle",
    hostName: "戌狗（摆烂狗）",
    hostRole: "青龙舆图第三点 · 老地狗徒弟",
    areaId: "ashpit",
    x: 30,
    y: 80,
    intro: "懒洋洋的新任地狗打着哈欠把四间隔音玻璃房锁上：“赶紧打完我好下班……别让外头那群勤奋徒弟笑话我就行。”",
    ruleSummary: "2×2 隔音玻璃房无声传签：看队友隔窗手势，通过馈赠槽把富余签送去，再把自己的解厄签插入右侧小孔！",
    recommendedEchoes: ["keen_ear", "gale"],
    recommendedTraits: ["insight", "empathy"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 9,
    rewardItems: { lantern_post: 1, parts: 2 }
  },
  {
    id: "ashpit:di_snake",
    title: "巳蛇 · 《少数与多数》",
    tier: "di",
    zodiac: "snake",
    kind: "deception",
    hostName: "巳蛇（地蛇）",
    hostRole: "青龙舆图第四点 · 逻辑密室执局者",
    areaId: "ashpit",
    x: 118,
    y: 82,
    intro: "环形六间石室铁门轰然闭合，巳蛇低笑：“你只能看见左右两间房门缝的光——猜猜看，这一轮是少数服从多数，还是多数处决？”",
    ruleSummary: "6 房环形密室拉闸推理：结合左右邻房红蓝灯光与【灵闻】隔墙听声，在规则反转中精准卡进幸存阵营！",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["insight", "resolve"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 9,
    rewardItems: { stone: 2, parts: 2 }
  },
  {
    id: "ashpit:di_goat",
    title: "地羊（白羊徒弟）· 《四情扇》",
    tier: "di",
    zodiac: "goat",
    kind: "deception",
    hostName: "地羊（白羊徒弟）",
    hostRole: "昔日白羊门徒 · 地下赌厅执局者",
    areaId: "ashpit",
    x: 148,
    y: 50,
    intro: "神情沉静的兽首地羊展开一柄折扇：“每人三把折扇，写着喜、怒、哀、乐。去骗、去换，在墙边配对机各插两把凑齐四情——让我看看你像不像我当年的老师。”",
    ruleSummary: "地下赌厅换扇骗局 × 4 孔配对机：识破说谎掮客与稀缺扇垄断，选定搭档各插 2 扇凑齐「喜怒哀乐」！",
    recommendedEchoes: ["keen_ear", "snatch"],
    recommendedTraits: ["insight", "fortune"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 10,
    rewardItems: { flower_box: 1, lantern_post: 1 }
  },
  // ==================== VOLUME 3 CHAPTER 6: 枯林猎场与道城棋垒 ====================
  {
    id: "deadwood:di_rabbit",
    title: "卯兔 · 《蓬莱》",
    tier: "di",
    zodiac: "rabbit",
    kind: "escape",
    hostName: "卯兔（地兔）",
    hostRole: "青龙舆图第五点 · 地虎造反队成员",
    areaId: "deadwood",
    x: 28,
    y: 18,
    intro: "卯兔站在十六间密室模型前，脖颈间挂着一截紫金竹笛：“首回合 4 点行动值，此后每回合 3 点——开关门 1 点，移动或锁门 2 点。而我移动只需 1 点！想集齐八仙法宝去十六号房过海？先从我脖子上把韩湘子的笛子摘走再说！”",
    ruleSummary: "原著 1:1 十六密室 · 八仙过海逃杀：迷雾听声辨位 + 搜寻双数房八仙法宝 + 宋七【爆燃】/姜十【不死躯】/【探囊】虎口夺竹笛 + 隔门抛笛接力冲向十六号房（或周旋 12 回合拖至天黑下班）！",
    recommendedEchoes: ["keen_ear", "snatch", "gale"],
    recommendedTraits: ["agility", "insight"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 10,
    rewardItems: { timber: 3 }
  },
  {
    id: "deadwood:di_pig",
    title: "亥猪 · 《黑白概率局》",
    tier: "di",
    zodiac: "pig",
    kind: "wager",
    hostName: "亥猪（地猪）",
    hostRole: "青龙舆图第六点 · 地虎造反队成员",
    areaId: "deadwood",
    x: 76,
    y: 18,
    intro: "亥猪拍了拍桌上两只大木碗：“五十黑子、五十白子，随便你怎么分碗。我蒙眼挑碗摸一颗，摸到黑子算你赢！”",
    ruleSummary: "双碗拖拽分球数学破局：用最优分配把黑子胜率推向 74.75% 理论极限，连克进阶毒白子局！",
    recommendedEchoes: ["keen_ear"],
    recommendedTraits: ["fortune", "insight"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 10,
    rewardItems: { parts: 3 }
  },
  {
    id: "deadwood:di_tiger",
    title: "地虎（赔钱虎）· 《狭路相逢》",
    tier: "di",
    zodiac: "tiger",
    kind: "action",
    hostName: "地虎（赔钱虎）",
    hostRole: "造反小队领袖 · 独木桥霸主",
    areaId: "deadwood",
    x: 76,
    y: 42,
    intro: "魁梧的兽首地虎扛着大旗站在独木桥另一端哈哈大笑：“想拉老子一起造反？先在这 9 格独木桥上把老子推下去，或者抢走我身后的虎旗！”",
    ruleSummary: "横版 9 格独木桥实时推挤夺旗：冲锋/架盾/卸力/诱敌四招互克，配合乔家劲硬撼与陈俊南卖破绽夺旗！",
    recommendedEchoes: ["blaze", "gale"],
    recommendedTraits: ["might", "resolve"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 11,
    rewardItems: { lantern_post: 1, timber: 2 }
  },
  {
    id: "deadwood:di_ox",
    title: "丑牛（女 · 刑官）· 《拔河》",
    tier: "di",
    zodiac: "ox",
    kind: "action",
    hostName: "丑牛（道城刑官）",
    hostRole: "青龙舆图第七点 · 最高调度权执掌者",
    areaId: "deadwood",
    x: 118,
    y: 82,
    intro: "身形高挑的女性水牛刑官单手拎起粗麻绳：“我一人迎战你们全部。开业大酬宾——每献祭一名队友，我的力气削弱三成、幸存者奖励翻倍。怎么选？”",
    ruleSummary: "节拍共振拔河 × 拒绝献祭陷阱：顶住血红翻倍诱惑坚持零牺牲，靠【劲风】与全员完美节拍硬拉过线！",
    recommendedEchoes: ["gale", "blaze"],
    recommendedTraits: ["might", "resolve"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 12,
    rewardItems: { stone: 3, parts: 2 }
  },
  {
    id: "deadwood:di_dragon",
    title: "辰龙（道城地阴龙）· 《仓颉棋》",
    tier: "di",
    zodiac: "dragon",
    kind: "puzzle",
    hostName: "道城地阴龙（女）",
    hostRole: "青龙舆图压轴第八点 · 回响【隔断】执掌者",
    areaId: "deadwood",
    x: 150,
    y: 50,
    storyClimax: true,
    requiresCleared: ["deadwood:di_rabbit", "deadwood:di_pig", "deadwood:di_tiger", "deadwood:di_ox"],
    intro: "道城地阴龙立于凤凰衔书台前，身后红门紧闭：“先点将，再造字。赢下这盘《仓颉棋》，你便能触碰悬在终焉之地上空的那道【隔断】。”",
    ruleSummary: "第三卷最高潮（三阶段史诗局）：①红门点将召出奇迹「文巧云」→ ②象棋偏旁拖拽拼字造字 + 派将抢字 → ③青龙犯规引玄武重伤，文巧云赌命粉碎【隔断】！",
    recommendedEchoes: ["keen_ear", "gale", "blaze"],
    recommendedTraits: ["insight", "resolve", "might"],
    maxTurns: 3,
    maxPhases: 1,
    rewardDao: 18,
    rewardItems: { lantern_post: 2, flower_box: 2 }
  }
];

export function trialById(id: string): ZodiacTrialDef | null {
  return ZODIAC_TRIALS.find(t => t.id === id) ?? null;
}

export function trialsOf(areaId: string): ZodiacTrialDef[] {
  return ZODIAC_TRIALS.filter(t => t.areaId === areaId);
}

/** A 天级时刻 climax trial only appears on the map once its story prerequisites are met. */
export function isTrialVisible(trial: ZodiacTrialDef, clearedGames: string[]): boolean {
  if (!trial.storyClimax) return true;
  return trialLockedReason(trial, clearedGames) === null;
}

export function trialAt(areaId: string, x: number, y: number, clearedGames?: string[]): ZodiacTrialDef | null {
  const found = ZODIAC_TRIALS.find(t => t.areaId === areaId && t.x === x && t.y === y) ?? null;
  if (!found) return null;
  if (clearedGames && !isTrialVisible(found, clearedGames)) return null;
  return found;
}

export function trialLockedReason(trial: ZodiacTrialDef, clearedGames: string[]): string | null {
  if (!trial.requiresCleared?.length) return null;
  const missing = trial.requiresCleared.filter(id => !clearedGames.includes(id));
  if (!missing.length) return null;
  const names = missing.map(id => trialById(id)?.hostName ?? id).join("、");
  return trial.tier === "tian"
    ? `「天级时刻」尚未降临：需先通过「${names}」，方可触发本场高潮试炼。`
    : `前置试炼未完成：需先通过「${names}」，方可挑战本场试炼。`;
}

// ------------------------------------------------ trial-specific puzzle data --

// 3×3 grid: row 1 (1,2,3), row 2 (4,5,6), row 3 (7,8,9). Target = crate_8 (row 3, col 2, even).
const RAT_CRATES: Record<string, { label: string; isTarget?: boolean; clue: string }> = {
  crate_1: { label: "1号箱（上左）", clue: "1号为空。箱壁回声偏沉——真「道」不在第一行，也不在第一列。" },
  crate_2: { label: "2号箱（上中）", clue: "2号为空。同列下方隐约有金属共鸣（真「道」就在中列 2/5/8 之中）。" },
  crate_3: { label: "3号箱（上右）", clue: "3号为空。箱底粉笔写着：“编号大于 5。”" },
  crate_4: { label: "4号箱（中左）", clue: "4号为空。第二行所有箱子都轻飘飘的（真「道」不在 4/5/6）。" },
  crate_5: { label: "5号箱（正中）", clue: "5号为空。它的正下方紧挨着一只很沉的箱子！" },
  crate_6: { label: "6号箱（中右）", clue: "6号为空。右侧整列（3/6/9）都是空壳。" },
  crate_7: { label: "7号箱（下左）", clue: "7号为空。箱盖刻着提示：“真「道」在偶数号箱，且就在第三行。”" },
  crate_8: { label: "8号箱（下中）", isTarget: true, clue: "暗扣弹开——你从 8 号箱夹层中取出了温热的真「道」！" },
  crate_9: { label: "9号箱（下右）", clue: "9号为空。它的左边紧挨着真「道」所在的箱子！" }
};

const RABBIT_LOCKS: Record<string, { label: string; sublabel: string }> = {
  lock_power: { label: "配电总闸", sublabel: "1 步切断通电门高压电（先拉闸可避免触电）" },
  lock_mesh: { label: "铁丝网后的铜钥匙", sublabel: "常规 2 步（【探囊】0 步隔空取出；拿到后解锁转盘捷径）" },
  lock_door: { label: "通电防盗门", sublabel: "断电后仅 1 步（未断电硬拉触电耗 2 步；周铁在旁协助）" },
  lock_dial: { label: "铭文密码转盘", sublabel: "常规 2 步（【灵闻】或已拿铜钥匙可 1 步解开）" }
};

// 5 seats: exactly 2 liars (4号主谋 + 5号同谋).
const DI_GOAT_SEATS: Record<string, { label: string; statement: string; isMastermind?: boolean; isAccomplice?: boolean }> = {
  seat_1: { label: "1号 · 灰袍", statement: "“主谋既不是 2 号，也不是 5 号。”" },
  seat_2: { label: "2号 · 红巾", statement: "“4 号在说谎，真主谋就在 3 号和 4 号之间。”" },
  seat_3: { label: "3号 · 陆明", statement: "“我没拿！如果 1 号说的是真话，那 4 号就是主谋。”" },
  seat_4: { label: "4号 · 铁面", statement: "“我没拿！其实是 2 号偷的，5 号可以替我作证！”", isMastermind: true },
  seat_5: { label: "5号 · 断袖", statement: "“没错，4 号是清白的，我亲眼看见 2 号动了手脚。”", isAccomplice: true }
};

// Tian-Goat Phase 1: 5 speakers, EXACTLY 1 tells the truth (丙).
const TIAN_GOAT_P1: Record<string, { label: string; statement: string; isTruth?: boolean }> = {
  p1_a: { label: "甲 · 守门人", statement: "“乙和戊之中有一人说的是真话。”" },
  p1_b: { label: "乙 · 拾荒者", statement: "“丙在撒谎，真「道」在我手里。”" },
  p1_c: { label: "丙 · 失忆者", statement: "“除了我之外，桌上所有人都在说谎。”", isTruth: true },
  p1_d: { label: "丁 · 观局人", statement: "“甲说的是真话。”" },
  p1_e: { label: "戊 · 盲眼人", statement: "“丙不是唯一说真话的人。”" }
};

// Tian-Goat Phase 2: Rule Reversal! 5 speakers, EXACTLY 1 is lying (丁).
const TIAN_GOAT_P2: Record<string, { label: string; statement: string; isLiar?: boolean }> = {
  p2_a: { label: "甲 · 守门人", statement: "“规则已经反转，现在场上只有一位说谎者。”" },
  p2_b: { label: "乙 · 拾荒者", statement: "“我刚才说谎了，但这一轮我说的是真话：丙没有说谎。”" },
  p2_c: { label: "丙 · 失忆者", statement: "“戊说的是真话，说谎的人藏在丁和甲之间。”" },
  p2_d: { label: "丁 · 观局人", statement: "“乙和丙都在说谎，别信他们！”", isLiar: true },
  p2_e: { label: "戊 · 盲眼人", statement: "“甲这一轮没有说谎。”" }
};

// Tian-Goat Phase 3: 4 masks. Target = veil_cracked.
const TIAN_GOAT_P3: Record<string, { label: string; sublabel: string; isTarget?: boolean; clue: string }> = {
  veil_white: { label: "白羊假面", sublabel: "毫无瑕疵的纯白面具（刻着“唯真”）", clue: "白羊假面轰然碎裂，只是天羊的空壳诱饵！" },
  veil_black: { label: "黑羊假面", sublabel: "缠绕暗红血雾的漆黑面具", clue: "黑羊假面反噬出一道血雾冲击，你稳住脚步退开半步！" },
  veil_bronze: { label: "赤铜假面", sublabel: "仿造巨钟纹理的假面", clue: "赤铜假面发出一声刺耳空响——真正的巨钟绝非如此！" },
  veil_cracked: { label: "裂纹假面", sublabel: "眼角渗出微弱巨钟金光的旧面具", isTarget: true, clue: "你直指裂纹假面——金光穿透暗红天幕，天羊的三重规则场彻底瓦解！" }
};

export function optionsForSession(session: ZodiacGameSession): ZodiacOption[] {
  if (session.gameId === "rustyard:ren_rat") {
    return Object.entries(RAT_CRATES).map(([id, c]) => ({
      id,
      label: c.label,
      sublabel: session.revealed.includes(id) ? "已查验（空）" : "未开启"
    }));
  }
  if (session.gameId === "rustyard:ren_rabbit") {
    return Object.entries(RABBIT_LOCKS).map(([id, l]) => ({
      id,
      label: l.label,
      sublabel: session.revealed.includes(id) ? "已解开 ✓" : l.sublabel
    }));
  }
  if (session.gameId === "rustyard:di_goat") {
    return Object.entries(DI_GOAT_SEATS).map(([id, s]) => ({
      id,
      label: s.label,
      statement: s.statement,
      sublabel: session.revealed.includes(id) ? "已排除" : undefined
    }));
  }
  if (session.gameId === "rustyard:tian_goat") {
    if (session.phase === 1) {
      return Object.entries(TIAN_GOAT_P1).map(([id, s]) => ({
        id,
        label: s.label,
        statement: s.statement,
        sublabel: session.revealed.includes(id) ? "已排除" : undefined
      }));
    }
    if (session.phase === 2) {
      return Object.entries(TIAN_GOAT_P2).map(([id, s]) => ({
        id,
        label: s.label,
        statement: s.statement,
        sublabel: session.revealed.includes(id) ? "已排除" : undefined
      }));
    }
    return Object.entries(TIAN_GOAT_P3).map(([id, m]) => ({
      id,
      label: m.label,
      sublabel: session.revealed.includes(id) ? "已碎裂（假）" : m.sublabel
    }));
  }

  const mistRound = MISTPORT_TRIAL_ROUNDS[session.gameId]?.[session.phase - 1];
  if (mistRound) {
    return mistRound.choices.map(ch => ({
      id: ch.id,
      label: ch.label,
      statement: ch.statement,
      sublabel: session.revealed.includes(ch.id) ? "已排除" : ch.sublabel
    }));
  }
  return [];
}

// ==================== Chapter 4 Mistport 7-Trial Multi-Phase Puzzle Data ====================
type MistChoice = { id: string; label: string; statement?: string; sublabel?: string; correct?: boolean; clue: string };
type MistPhase = { prompt: string; choices: MistChoice[] };

const MISTPORT_TRIAL_ROUNDS: Record<string, MistPhase[]> = {
  "mistport:ren_fog_snake": [
    {
      prompt: "第一潮：东北风急吹，西礁暗涌翻白沫，唯有背风浅礁可立足。",
      choices: [
        { id: "fs1_a", label: "西侧白沫礁", sublabel: "浪花汹涌", clue: "暗流把脚下礁石掏空了！背风处才安全。" },
        { id: "fs1_b", label: "南侧背风浅礁", sublabel: "水波平缓", correct: true, clue: "稳稳踏上背风浅礁，第一波涨潮从身侧滑过！" },
        { id: "fs1_c", label: "北侧断船脊", sublabel: "迎风湿滑", clue: "迎风木板太滑，险些跌入礁缝！" }
      ]
    },
    {
      prompt: "第二潮：潮水骤退，银环潮蛇在三道水纹中设下毒礁陷阱。",
      choices: [
        { id: "fs2_a", label: "深青急流道", sublabel: "水色发暗", clue: "深青处暗藏毒棘！" },
        { id: "fs2_b", label: "浑浊泥沙道", sublabel: "冒泡异响", clue: "水底气泡是潮蛇埋伏的信号！" },
        { id: "fs2_c", label: "清澈碎贝道", sublabel: "见底无波", correct: true, clue: "你踩着清澈碎贝道疾步脱身，银环潮蛇无奈退入海雾！" }
      ]
    }
  ],
  "mistport:ren_shadow_horse": [
    {
      prompt: "第一廊：洞内四条岔道，真蹄印沾着洞口的新鲜湿泥，且回声沉实。",
      choices: [
        { id: "sh1_a", label: "东廊 · 干沙蹄印", clue: "干沙上的蹄印是早就踩好的诱饵！" },
        { id: "sh1_b", label: "中廊 · 湿泥深印", correct: true, clue: "顺着湿泥深印追去，果然逼出暗影驹的残影！" },
        { id: "sh1_c", label: "西廊 · 积水无痕", clue: "水洼里空无一物，只是回声折射。" }
      ]
    },
    {
      prompt: "第二廊：暗影驹分出三道黑影，唯有影子倒映在水洼里带双角反光的才是真身。",
      choices: [
        { id: "sh2_a", label: "左壁高大黑影", clue: "只是火光拉长的石柱影子！" },
        { id: "sh2_b", label: "水洼倒影黑影", correct: true, clue: "一击锁定水洼旁的真身，暗影驹长嘶认输！" },
        { id: "sh2_c", label: "洞顶倒悬黑影", clue: "那是海蚀洞顶的钟乳石！" }
      ]
    }
  ],
  "mistport:ren_harbor_snake": [
    {
      prompt: "第一组灯语：『三长两短』代表靠岸，哨蛇说“红灯全是假的，绿灯必有一真”。",
      choices: [
        { id: "hs1_a", label: "红灯 · 三长两短", statement: "急促闪烁", clue: "红灯是诱饵，触发了吊臂警报！" },
        { id: "hs1_b", label: "绿灯 · 三长两短", statement: "平稳长明", correct: true, clue: "精准破译第一组靠岸暗语！" },
        { id: "hs1_c", label: "黄灯 · 一长四短", statement: "忽明忽暗", clue: "节拍不对，那是撤离信号。" }
      ]
    },
    {
      prompt: "第二组灯语：两盏灯互指对方说谎，只有一盏与雾笛三声呼应。",
      choices: [
        { id: "hs2_a", label: "左塔信号灯（伴三声雾笛）", statement: "“右塔在撒谎！”", correct: true, clue: "与雾笛三声严丝合缝！龙门吊锁死，雾港哨蛇交出通行牌！" },
        { id: "hs2_b", label: "右塔信号灯（无雾笛）", statement: "“左塔才是假的！”", clue: "没有雾笛呼应，这是假信号！" }
      ]
    }
  ],
  "mistport:di_iron_pig": [
    {
      prompt: "第一轮压舱：船身向左倾斜 20°，地猪把 3 吨铁锭砸向左舷虚张声势，你该如何配重？",
      choices: [
        { id: "ip1_a", label: "右舷压入 3 吨铁锚", sublabel: "精准平衡重心", correct: true, clue: "船身瞬间回正！铁甲野猪愣了一下，重心失算！" },
        { id: "ip1_b", label: "左舷继续加压", sublabel: "冒险赌翻", clue: "船身剧烈侧倾，差点把你自己甩进海里！" },
        { id: "ip1_c", label: "中舱卸货", sublabel: "保守观望", clue: "未解决左倾，被地猪抢占先机！" }
      ]
    },
    {
      prompt: "第二轮压舱：铁甲野猪孤注一掷，想用重压逼你弃权，但船底已响起裂纹声。",
      choices: [
        { id: "ip2_a", label: "硬拼压入 5 吨铁块", clue: "超重引发龙骨警报，反而吃了反震！" },
        { id: "ip2_b", label: "轻放 1 吨镇舱石并卡死滑轨", correct: true, clue: "滑轨锁死、重压反噬地猪！铁甲野猪轰然倒退，苏晚顺利获救！" },
        { id: "ip2_c", label: "弃舱跳船", clue: "轻言放弃正中地猪下怀！" }
      ]
    }
  ],
  "mistport:di_jade_snake": [
    {
      prompt: "第一阀：四座风阀仅一座接通灯塔清风管。地蛇冷笑：“东阀和西阀都不对，南阀肯定有毒。”（已知地蛇本轮必说一半真话一半假话）",
      choices: [
        { id: "js1_a", label: "北风阀", sublabel: "微弱清风声", clue: "北阀通向蓄水井，并非灯塔主风道。" },
        { id: "js1_b", label: "南风阀", sublabel: "气流通畅", correct: true, clue: "拆穿地蛇半真半假的话术！清风呼啸灌入灯塔底座！" },
        { id: "js1_c", label: "东风阀", sublabel: "散发绿雾", clue: "绿雾涌出，果然是毒阀！" }
      ]
    },
    {
      prompt: "第二阀：灯塔顶层双阀并立，需顺着海风来向开启主光阀。",
      choices: [
        { id: "js2_a", label: "迎风主光阀（东向）", correct: true, clue: "灯塔强光轰然撕开海雾！青鳞水蛇在炽光中退散！" },
        { id: "js2_b", label: "背风排气阀（西向）", clue: "毒雾倒灌，视线骤暗！" }
      ]
    }
  ],
  "mistport:di_gold_pig": [
    {
      prompt: "第一轮暗标：沉船金匣底价 30 筹码，贪金地猪习惯加价到 50。",
      choices: [
        { id: "gp1_a", label: "出价 35（保守试探）", clue: "被地猪以 50 筹码轻松压过！" },
        { id: "gp1_b", label: "出价 55（精准截胡）", correct: true, clue: "比地猪多出 5 筹码精准截胡，完美拿下首轮！" },
        { id: "gp1_c", label: "出价 90（孤注一掷）", clue: "溢价太高，筹码见底陷入被动！" }
      ]
    },
    {
      prompt: "第二轮暗标：地猪红了眼准备全押 80 筹码，但规则规定超过 75 将触发「贪婪爆仓」。",
      choices: [
        { id: "gp2_a", label: "出价 85 硬压", clue: "你也触发了贪婪爆仓规则！" },
        { id: "gp2_b", label: "出价 70 静待地猪爆仓", correct: true, clue: "地猪果真全押 80 触发爆仓！你稳稳笑纳全部沉船秘宝！" },
        { id: "gp2_c", label: "直接弃拍", clue: "白白把胜机让给了对手。" }
      ]
    }
  ],
  "mistport:tian_horse": [
    {
      prompt: "【天马时刻 · 阶段 1 · 疯长】老妇人天马抬手触地，【疯长】瞬间令整座石台窜出密林般的尖刺！哪条缝隙尚未被根系封死？",
      choices: [
        { id: "th1_a", label: "左侧湿润苔藓缝", clue: "潮湿处的荆棘在【疯长】下暴涨最快，瞬间封死了去路！" },
        { id: "th1_b", label: "中央焦黑铁板带", correct: true, clue: "焦铁之上寸草不生，【疯长】无法蔓延——你成功突入中场！" },
        { id: "th1_c", label: "右侧木栈残板", clue: "旧木瞬间被【疯长】催生出尖锐木刺，险些划伤护体信念！" }
      ]
    },
    {
      prompt: "【天马时刻 · 阶段 2 · 硬化与寻踪】天马将三枚木刺施加【硬化】与【寻踪】射出，紧咬你的气息不放！该如何化解？",
      choices: [
        { id: "th2_a", label: "原地硬扛飞刺", clue: "【硬化】后的木刺坚如精钢，硬扛震得虎口发麻！" },
        { id: "th2_b", label: "绕行铁柱借【寻踪】拐弯撞碎", correct: true, clue: "你紧贴高台巨铁柱急折，【寻踪】飞刺拐弯不及一头扎进铁柱卡死！" },
        { id: "th2_c", label: "直线后撤逃跑", clue: "直线后撤根本甩不掉【寻踪】锁定！" }
      ]
    },
    {
      prompt: "【天马时刻 · 阶段 3 · 终局对峙】天马老妇人冷眼审视着你：“我的【疯长】【硬化】【寻踪】都留不下你……你究竟凭什么敢站在这里？”",
      choices: [
        { id: "th3_a", label: "为了独占终焉之地的「道」", clue: "天马冷笑一声，抬手便是一记【硬化】重压！" },
        { id: "th3_b", label: "凭绝不低头的信念，与并肩同行的伙伴！", correct: true, clue: "天马老妇人沉默片刻，收起【疯长】荆棘退入迷雾深处——「天马时刻」平息，第二卷迎来放晴终局！" },
        { id: "th3_c", label: "只是侥幸活下来罢了", clue: "信念动摇，被天马的威压震退半步！" }
      ]
    }
  ]
};

export function startZodiacSession(
  trial: ZodiacTrialDef,
  companion?: { id: string; name: string; trait: CompanionTraitId } | null,
  weaponSeed = 0
): ZodiacGameSession {
  const isWeaponDuel = trial.id === WEAPON_DUEL_TRIAL_ID;
  return {
    gameId: trial.id,
    status: "active",
    phase: 1,
    turnsLeft: trial.maxTurns,
    revealed: [],
    echoUsed: [],
    companionAssisted: false,
    ...(companion ? { companionId: companion.id, companionName: companion.name, companionTrait: companion.trait } : {}),
    ...(isWeaponDuel ? { weaponDuel: createWeaponDuel(weaponSeed) } : {}),
    log: [
      `${trial.hostName}（${TIER_LABELS[trial.tier]}）：${trial.intro}`,
      ...(trial.id === "rustyard:ren_rabbit" ? ["同室被困者「周铁」低声喊道：“别直接摸那扇通电防盗门，先把配电总闸拉下来！”"] : []),
      ...(companion ? [isWeaponDuel
        ? `${companion.name}站到了玻璃房里：“桌上的牌由你来选，进场以后你来定我的走位。第三拍前记得留出回收的机会。”`
        : `${companion.name}站在你身旁，随时可以发动搭档援手。`] : [])
    ]
  };
}

export type ZodiacStepResult = {
  session: ZodiacGameSession;
  won?: boolean;
  lost?: boolean;
  echoPlayed?: WorldAbilityId;
};

export function applyWeaponDuelChoice(session: ZodiacGameSession, command: WeaponDuelCommand): ZodiacStepResult {
  if (!session.weaponDuel) return { session };
  const weaponDuel = applyWeaponDuelCommand(session.weaponDuel, command);
  const won = !weaponDuel.tutorial && weaponDuel.outcome === "win";
  const lost = !weaponDuel.tutorial && weaponDuel.outcome !== null && !won;
  const status = won ? "won" : lost ? "lost" : "active";
  return { session: { ...session, weaponDuel, status }, won, lost };
}

/** Apply a player choice inside the active Zodiac trial. */
export function applyZodiacChoice(session: ZodiacGameSession, choiceId: string): ZodiacStepResult {
  if (session.status !== "active" || session.gameId === WEAPON_DUEL_TRIAL_ID) return { session };
  const next = structuredClone(session);

  // Unified interactive minigame outcomes (stealth grid, timing escape, BOSS phases)
  if (choiceId === "minigame_win") {
    next.status = "won";
    next.log.push("试炼通关！你稳稳破开了这一局。");
    return { session: next, won: true };
  }
  if (choiceId === "minigame_phase_clear" && next.gameId === "rustyard:tian_goat" && next.phase < 3) {
    next.phase = (next.phase + 1) as 1 | 2 | 3;
    next.revealed = [];
    next.log.push(next.phase === 2
      ? "【阶段 1 破局】你冲破天幕落雷点亮阵眼！进入阶段 2：天羊假面反击！"
      : "【阶段 2 破局】你精准反制震裂天羊假面！进入最终阶段：四面假面心理绝杀！");
    return { session: next };
  }
  if (choiceId === "minigame_hit") {
    next.turnsLeft = Math.max(0, next.turnsLeft - 1);
    next.log.push(`操作失误，剩余机会：${next.turnsLeft}。`);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("机会用尽，你暂时撤回锚点重整状态（线索已保留，随时可再战）。");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:ren_rat") {
    const crate = RAT_CRATES[choiceId];
    if (!crate || next.revealed.includes(choiceId)) return { session };
    if (crate.isTarget) {
      next.status = "won";
      next.log.push(`你打开了${crate.label}：${crate.clue}`);
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    next.log.push(crate.clue);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("人鼠合上怀表：“三次机会用尽。记住刚才的行列线索，随时可以再来。”");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:ren_rabbit") {
    const lock = RABBIT_LOCKS[choiceId];
    if (!lock || next.revealed.includes(choiceId)) return { session };
    let cost = 1;
    let note = "";
    if (choiceId === "lock_power") {
      cost = 1;
      note = "你果断拉下配电总闸，防盗门上的蓝白电弧瞬间熄灭！";
    } else if (choiceId === "lock_mesh") {
      cost = 2;
      note = "你借铁棍费力勾出了铁丝网后的铜钥匙——钥匙柄上还刻着转盘暗码！";
    } else if (choiceId === "lock_door") {
      const powered = !next.revealed.includes("lock_power");
      cost = powered ? 2 : 1;
      if (powered) note = "未断电硬拉防盗门遭到电击反震（多耗 1 步）！周铁一把拉住你合力掰开了门栓。";
      else note = "防盗门已断电，你和周铁合力 1 步拉开了沉重的铁栓！";
    } else if (choiceId === "lock_dial") {
      const hasShortcut = next.echoUsed.includes("keen_ear") || next.revealed.includes("lock_mesh");
      cost = hasShortcut ? 1 : 2;
      note = hasShortcut
        ? "借助暗码/灵闻轻响，你 1 步精准旋开了铭文密码转盘！"
        : "你逐位试探铭文转盘，耗费 2 步才听见锁舌弹开。";
    }

    if (cost > next.turnsLeft) {
      next.status = "lost";
      next.turnsLeft = 0;
      next.log.push(`解开「${lock.label}」需要 ${cost} 步，但剩余步数不够了。提示：先拉总闸，并用【探囊】0 步取铜钥匙！`);
      return { session: next, lost: true };
    }
    next.turnsLeft -= cost;
    next.revealed.push(choiceId);
    next.log.push(`${note}（耗 ${cost} 步）`);
    if (Object.keys(RABBIT_LOCKS).every(id => next.revealed.includes(id))) {
      next.status = "won";
      next.log.push("四道联动机关全部破解！你和周铁一同冲出人兔密室，周铁拍着胸口决定以后跟你同行！");
      return { session: next, won: true };
    }
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("步数用尽，密室铁闸重新落下。记好顺序随时可以重开。");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:di_goat") {
    const seat = DI_GOAT_SEATS[choiceId];
    if (!seat || next.revealed.includes(choiceId)) return { session };
    if (seat.isMastermind) {
      next.status = "won";
      next.log.push("你直指「4号 · 铁面」：“你和 5 号串通说谎，真「道」就在你手里！”铁面碎裂，真「道」滚落桌面！同桌的陆明松了口气，起身向你伸出手。");
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    if (seat.isAccomplice) {
      next.log.push("5 号脸色大变——他确实在说谎，但他只是替人打掩护的「同谋」，不是拿走真「道」的主谋！");
    } else {
      next.log.push(`${seat.label}神色坦然，他并没有说谎！仔细比对 1/2/3 号与 4/5 号的矛盾阵营。`);
    }
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("地羊低笑一声终止了牌局：“两次机会用尽。记住这桌证词，随时可以再坐回来。”");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:tian_goat") {
    if (next.phase === 1) {
      const seat = TIAN_GOAT_P1[choiceId];
      if (!seat || next.revealed.includes(choiceId)) return { session };
      if (seat.isTruth) {
        next.phase = 2;
        next.revealed = [];
        next.log.push("【阶段 1 破局】你指认了唯一说真话的「丙 · 失忆者」！天羊发动第一回响——桌面规则瞬间反转：现在场上「恰有一人说谎」，找出说谎者！");
        return { session: next };
      }
      next.revealed.push(choiceId);
      next.turnsLeft -= 1;
      next.log.push(`${seat.label}的证词经不起推敲——他也在说谎！剩余信念容错：${next.turnsLeft}。`);
      if (next.turnsLeft <= 0) {
        next.status = "lost";
        next.log.push("天级时刻的威压将你震退回西门锚点（所有线索与记忆已保留，随时可再度登台）。");
        return { session: next, lost: true };
      }
      return { session: next };
    }

    if (next.phase === 2) {
      const seat = TIAN_GOAT_P2[choiceId];
      if (!seat || next.revealed.includes(choiceId)) return { session };
      if (seat.isLiar) {
        next.phase = 3;
        next.revealed = [];
        next.log.push("【阶段 2 破局】你当场拆穿了唯一说谎的「丁 · 观局人」！天羊面具崩裂，进入最终阶段：四面悬浮假面中，指出真正藏着终局出口的那一面！");
        return { session: next };
      }
      next.revealed.push(choiceId);
      next.turnsLeft -= 1;
      next.log.push(`${seat.label}这一轮说的是真话！剩余信念容错：${next.turnsLeft}。`);
      if (next.turnsLeft <= 0) {
        next.status = "lost";
        next.log.push("规则反转的威压击碎了防线，你退回西门锚点重整状态。");
        return { session: next, lost: true };
      }
      return { session: next };
    }

    const mask = TIAN_GOAT_P3[choiceId];
    if (!mask || next.revealed.includes(choiceId)) return { session };
    if (mask.isTarget) {
      next.status = "won";
      next.log.push(mask.clue);
      next.log.push("「天级时刻」平息！天羊缓缓摘下半边碎裂假面：“第一章的终局，你赢了。”");
      return { session: next, won: true };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    next.log.push(mask.clue);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("假面反噬将你震退回西门锚点。整理好思路，随时可再次开启天级时刻！");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  // Chapter 4 Mistport multi-phase trials handler
  const mistRounds = MISTPORT_TRIAL_ROUNDS[next.gameId];
  if (mistRounds) {
    const curRound = mistRounds[next.phase - 1];
    const picked = curRound?.choices.find(c => c.id === choiceId);
    if (!picked || next.revealed.includes(choiceId)) return { session };
    if (picked.correct) {
      next.log.push(picked.clue);
      if (next.phase >= mistRounds.length) {
        next.status = "won";
        next.log.push("试炼通关！你稳稳破开了这一局。");
        return { session: next, won: true };
      }
      next.phase = (next.phase + 1) as 1 | 2 | 3;
      next.revealed = [];
      const nextPrompt = mistRounds[next.phase - 1]?.prompt;
      if (nextPrompt) next.log.push(nextPrompt);
      return { session: next };
    }
    next.revealed.push(choiceId);
    next.turnsLeft -= 1;
    next.log.push(picked.clue);
    if (next.turnsLeft <= 0) {
      next.status = "lost";
      next.log.push("机会用尽，你暂时撤回锚点重整思路（线索已记住，随时可再战）。");
      return { session: next, lost: true };
    }
    return { session: next };
  }

  return { session };
}

/** Use a canon Echo ability (【灵闻】 or 【探囊】) inside an active Zodiac trial. */
export function applyZodiacEcho(
  session: ZodiacGameSession,
  ability: WorldAbilityId,
  unlockedAbilities: WorldAbilityId[]
): ZodiacStepResult {
  if (session.status !== "active" || session.gameId === WEAPON_DUEL_TRIAL_ID) return { session };
  if (!unlockedAbilities.includes(ability)) return { session };
  if (session.echoUsed.includes(ability)) return { session };

  const next = structuredClone(session);
  next.echoUsed.push(ability);

  if (ability === "snatch") {
    if (next.gameId === "rustyard:ren_rat") {
      const toReveal = ["crate_1", "crate_6"].filter(id => !next.revealed.includes(id));
      next.revealed.push(...toReveal);
      next.log.push("【探囊】发动：你隔空探查了 1 号与 6 号箱，确认它们为空箱，并带回线索：“真「道」不在第一行，也不在右列（3/6/9）。”");
      return { session: next, echoPlayed: "snatch" };
    }
    if (next.gameId === "rustyard:ren_rabbit") {
      if (!next.revealed.includes("lock_mesh")) {
        next.revealed.push("lock_mesh");
        next.log.push("【探囊】发动：你隔着铁丝网 0 步直接将铜钥匙收入掌心（并看到了刻在钥匙上的转盘暗码）！");
        if (Object.keys(RABBIT_LOCKS).every(id => next.revealed.includes(id))) {
          next.status = "won";
          next.log.push("四道机关全部破解，你和周铁一同逃出人兔密室！");
          return { session: next, won: true, echoPlayed: "snatch" };
        }
        return { session: next, echoPlayed: "snatch" };
      }
    }
    if (next.gameId === "rustyard:tian_goat" && next.phase === 3) {
      if (!next.revealed.includes("veil_black")) next.revealed.push("veil_black");
      next.log.push("【探囊】发动：你隔空扯断了「黑羊假面」背后的操控丝线，排除了一个假面诱饵！");
      return { session: next, echoPlayed: "snatch" };
    }
    next.log.push("【探囊】发动：你隔空试探了桌下暗格，未发现藏匿机关，但摸清了地形布局。");
    return { session: next, echoPlayed: "snatch" };
  }

  if (ability === "keen_ear") {
    if (next.gameId === "rustyard:di_goat") {
      if (!next.revealed.includes("seat_1")) next.revealed.push("seat_1");
      next.log.push("【灵闻】发动：你听见 1 号心跳平稳（说真话），而 4 号与 5 号方向同时传来剧烈的说谎回响波动——需分辨谁才是主谋！");
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:tian_goat") {
      if (next.phase === 1) {
        if (!next.revealed.includes("p1_a")) next.revealed.push("p1_a");
        if (!next.revealed.includes("p1_b")) next.revealed.push("p1_b");
        next.log.push("【灵闻】发动：甲与乙的话语里满是虚浮的杂音（均在说谎），真正的破局者藏在剩下三人之中！");
      } else if (next.phase === 2) {
        if (!next.revealed.includes("p2_a")) next.revealed.push("p2_a");
        if (!next.revealed.includes("p2_e")) next.revealed.push("p2_e");
        next.log.push("【灵闻】发动：甲与戊这一轮心跳如常（说真话），唯一说谎者在乙、丙、丁之间！");
      } else {
        if (!next.revealed.includes("veil_white")) next.revealed.push("veil_white");
        next.log.push("【灵闻】发动：白羊假面背后一片死寂（已排除），而某面旧假面里传来熟悉的巨钟回响！");
      }
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:ren_rabbit") {
      next.log.push("【灵闻】发动：你听清了「铭文密码转盘」内部锁芯的落位声——现在解开转盘只需 1 步！");
      return { session: next, echoPlayed: "keen_ear" };
    }
    if (next.gameId === "rustyard:ren_rat") {
      if (!next.revealed.includes("crate_4")) next.revealed.push("crate_4");
      next.log.push("【灵闻】发动：你听见第二行一片空洞（排除 4 号），而第三行中段传出低沉的金属共鸣！");
      return { session: next, echoPlayed: "keen_ear" };
    }
    const mistRound = MISTPORT_TRIAL_ROUNDS[next.gameId]?.[next.phase - 1];
    if (mistRound) {
      const wrong = mistRound.choices.find(c => !c.correct && !next.revealed.includes(c.id));
      if (wrong) next.revealed.push(wrong.id);
      next.log.push(`【灵闻】发动：你敏锐捕捉到异常杂音，排除了错误选项「${wrong?.label ?? "干扰项"}」！`);
      return { session: next, echoPlayed: "keen_ear" };
    }
  }

  if (MISTPORT_TRIAL_ROUNDS[next.gameId]) {
    const mistRound = MISTPORT_TRIAL_ROUNDS[next.gameId]?.[next.phase - 1];
    const wrong = mistRound?.choices.find(c => !c.correct && !next.revealed.includes(c.id));
    if (wrong) next.revealed.push(wrong.id);
    next.turnsLeft += 1;
    next.log.push(`搭档援手（${name}）：替你稳住海风节奏（容错 +1），并协助排除了「${wrong?.label ?? "陷阱"}」！`);
    return { session: next };
  }

  if (ability === "gale") {
    next.log.push("【劲风】发动：呼啸狂风介入棋局，助你吹关房门或扰乱对手立足重心！");
    return { session: next, echoPlayed: "gale" };
  }

  return { session: next };
}

export type ZodiacDetailedRules = {
  goal: string;
  fail: string;
  steps: string[];
  echoTips: string;
};

export const TRIAL_DETAILED_RULES: Record<string, ZodiacDetailedRules> = {
  // ==================== 第一卷 · 锈轨旧场 ====================
  "rustyard:ren_rat": {
    goal: "在 7×7 仓库棋盘中收集全部 3 枚金色「道」碎片，并走到最底部中央的绿色「门」撤离。",
    fail: "每走一步，2 只巡逻鼠也会沿固定路线移动一格；若撞上巡逻鼠会被送回起点并扣除 1 次机会（机会归零则受挫）。",
    steps: [
      "使用方向键 / WASD，或直接点击你上下左右高亮的相邻空格移动（带「箱」字为障碍不可通过）。",
      "观察棋盘上的预警格：红框提示巡逻鼠「下一步」将要踏入的位置，提前绕开即可无伤通过。",
      "集齐 3 枚「道」后，直接走到最下方正中绿色「门」格即可通关。"
    ],
    echoTips: "【探囊】可立刻隔空抓回 1 枚附近碎片；同行伙伴协助可冻结两只巡逻鼠 3 步。"
  },
  "rustyard:ren_rabbit": {
    goal: "依次精准破解 4 道密室逃生机关，带周铁冲出反锁密室。",
    fail: "指针未落在金色安全区时按下开锁会触发电弧并扣除 1 次机会（机会归零则受挫）。",
    steps: [
      "观察轨道上来回滑动的指针，以及轨道上的金色安全区。",
      "当指针滑入金色安全区时，立刻按空格键（Space）或点击「立即开锁」按钮。",
      "每成功破解 1 道机关，下一道指针速度会加快、安全区会略微变窄，共需连续通过 4 道。"
    ],
    echoTips: "【探囊】可直接跳过当前机关；同行伙伴协助（周铁/武力特质）可大幅拓宽金色安全区并额外增加容错。"
  },
  "rustyard:di_goat": {
    goal: "在 5 位同桌参与者中，通过交叉比对证词揪出偷走「道」的真正主谋。",
    fail: "指认错误会排除该座位并扣除 1 次机会，共 2 次指认机会，耗尽则受挫。",
    steps: [
      "全场 5 人中「恰好只有 2 人在说谎」（1 名主谋 + 1 名同谋），其余 3 人全部说真话。",
      "仔细阅读每位座位的发言，寻找互相包庇或自相矛盾的两人组合。",
      "注意：你需要点击指认的是「真主谋」，而不是帮主谋打掩护的「同谋」。"
    ],
    echoTips: "【灵闻】可听出谁在说谎或直接排除清白者；同行伙伴协助可帮你排除一名无辜座位或增加容错。"
  },
  "rustyard:tian_goat": {
    goal: "依次通过三阶段终局试炼：①高台落雷走位 → ②假面节奏反制 → ③终局四面假面指认。",
    fail: "全程共享极少的信念容错，踩中落雷、格挡失误或选错假面均会扣除 1 次机会。",
    steps: [
      "阶段 1（5×5 落雷阵）：用方向键 / WASD 或点击相邻格走位，避开标有「雷」的下一波落雷区，依次踩亮 3 处「阵」眼。",
      "阶段 2（假面节奏反制）：观察滑动指针，进入金色区间时按空格或点击「震碎假面」，连续成功 2 次即可破盾。",
      "阶段 3（四面假面终审）：根据四张假面的描述与巨钟线索，选出真正渗出微弱金光的假面。"
    ],
    echoTips: "同行伙伴协助可在阶段 2 拓宽反制安全区，并在推理阶段排除错误选项或增加信念容错。"
  },

  // ==================== 第二卷 · 沉雨黄门镇 ====================
  "rainport:ren_snake": {
    goal: "旋转 5×5 管道格，让左侧清流（💧）连通至右侧出口（🎯），同时确保顶部毒水（☠）不渗入出口。",
    fail: "本局无步数上限，可随时点击「重置管道」重新排布；只要毒水渗入出口就无法通关。",
    steps: [
      "点击任意未锁定的管道格，即可将其顺时针旋转 90°（黑色「■」方块为固定墙体不可旋转）。",
      "先点击顶中（☠）或其下方弯管，把上方红浊毒水彻底截断，避免污染主通道。",
      "再旋转中间行管道，将左中（💧）的蓝色清流一路贯通至右中（🎯）并让右中管道朝右开口即可通关。"
    ],
    echoTips: "请同行伙伴协助后，可点击「搭档校准水闸」一键对齐关键水道直接通关。"
  },
  "rainport:ren_pig": {
    goal: "进行最多 3 局双骰筹码博弈：把人猪的 6 枚筹码赢光，或在 3 局结束时筹码不少于人猪即胜。",
    fail: "己方筹码归零，或 3 局结束时筹码少于人猪则本局落败并扣除 1 次机会。",
    steps: [
      "双方初始各有 6 枚筹码；每局你的两枚骰子点数全明，人猪为「一明一暗」。",
      "开盅比双方两骰总点数（平点算你胜）：",
      "·「加注压桌」：输赢 ±4 筹码（适合点数明显占优时扩大战果）；",
      "·「稳健跟注」：输赢 ±2 筹码；",
      "·「弃牌止损」：直接放弃本局，仅损失 1 枚筹码（适合己方点数偏小、对方明骰很大时止损）。"
    ],
    echoTips: "【灵闻】可提前听出人猪暗骰的近似点数区间；同行伙伴协助让你的每局总点数 +1。"
  },
  "rainport:di_horse": {
    goal: "在三条高架车道间实时变道，躲避红雷（⚡）并收集 5 枚金色道光标（◆）即可击退地马。",
    fail: "撞上迎面而来的⚡红雷会扣除 1 次机会（机会归零则受挫）。",
    steps: [
      "使用 W/S 或 ↑/↓ 方向键，或直接点击上/中/下三条车道按钮切换所在车道。",
      "红雷与道光标会从右侧向左移动，抵达你所在列时触发判定。",
      "优先避开⚡红雷，再顺路吃满 5 枚◆道光标即可通关。"
    ],
    echoTips: "同行伙伴协助可为你提供额外护佑与容错支持。"
  },

  // ==================== 第二卷 · 迷雾沉船港 ====================
  "mistport:ren_fog_snake": {
    goal: "连续 2 轮潮汐推理中，选出唯一安全的礁道即可通关。",
    fail: "选错危险礁道会排除该项并扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "阅读本轮顶部潮汐与风向提示（例如背风处安全、水色清澈无气泡处安全）。",
      "对比三个礁道选项的状态描述，排除存在暗涌、迎风或冒泡的陷阱。",
      "连续答对第 1 潮与第 2 潮即可脱身。"
    ],
    echoTips: "【灵闻】与同行伙伴协助均可帮你排除错误选项或提供额外容错。"
  },
  "mistport:ren_shadow_horse": {
    goal: "连续 2 轮海蚀洞追踪中，根据蹄印与倒影线索揪出暗影驹真身。",
    fail: "选错诱饵岔道会扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "阅读当前走廊的回声与泥印提示，区分新鲜湿泥深印与陈旧干沙诱饵。",
      "第 2 轮需结合水洼倒影特征辨认真身，连破 2 轮即可通关。"
    ],
    echoTips: "【灵闻】、【探囊】或同行伙伴协助可协助排除干扰项。"
  },
  "mistport:ren_harbor_snake": {
    goal: "连续 2 轮信号灯语破译中，结合真假逻辑与雾笛呼应选出正确信号灯。",
    fail: "选错假信号会触发警报并扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "第 1 轮先核对节奏『三长两短』，再根据哨蛇条件排除全部红灯。",
      "第 2 轮注意哪座灯塔与『三声雾笛』呼应，选出唯一真信号即可通关。"
    ],
    echoTips: "【灵闻】可辨听雾笛与信号真伪；同行伙伴协助可排除错误选项。"
  },
  "mistport:di_iron_pig": {
    goal: "在 2 轮沉船压舱博弈中，算准船体平衡与龙骨承重极限压制铁甲野猪。",
    fail: "压舱失误导致船身倾覆或超重反震会扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "第 1 轮船向左倾，需在对称的右舷压入等量重物回正重心。",
      "第 2 轮船底已有裂纹，切忌硬拼加超重铁块，选择轻物卡死滑轨反制即可获胜。"
    ],
    echoTips: "【灵闻】或同行伙伴协助可提前预警龙骨承重并排除陷阱。"
  },
  "mistport:di_jade_snake": {
    goal: "在 2 轮风阀推理中，拆穿地蛇半真半假的话术并开启正确清风主阀。",
    fail: "误开毒雾阀会扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "第 1 轮记住核心条件：地蛇的话「一半真、一半假」——结合各风阀的气味/声音线索反推唯一真阀。",
      "第 2 轮结合海风方向选出灯塔主光阀即可点燃灯塔。"
    ],
    echoTips: "【灵闻】可听出毒雾与清风管道声响；同行伙伴协助可排除毒阀。"
  },
  "mistport:di_gold_pig": {
    goal: "在 2 轮沉宝暗标拍卖中，以恰当出价压过贪金疣猪且不爆仓破产。",
    fail: "出价过低流拍或盲目梭哈爆仓都会扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "观察地猪的心理底线与虚张声势的提示，避免盲目全押或出价过保守。",
      "连续 2 轮精准截胡即可赢下沉船秘宝。"
    ],
    echoTips: "【灵闻】、【探囊】与同行伙伴协助可帮你排除陷阱出价。"
  },
  "mistport:tian_horse": {
    goal: "在天马老妇人的【疯长】【硬化】【寻踪】三轮仙法压制下依次找出唯一生路。",
    fail: "选错应对策略会遭受棘刺反噬并扣除 1 次机会，机会耗尽则受挫。",
    steps: [
      "本局共 3 阶段，每阶段对应天马一项原著仙法。",
      "仔细阅读每轮地形与棘刺蔓延规律，避开硬拼与死胡同，依次破局即可迎来第二卷终局。"
    ],
    echoTips: "【灵闻】、【探囊】与同行伙伴协助均可排除死路并增加信念容错。"
  },

  // ==================== 第三卷 · 炽灰矿坑 ====================
  "ashpit:di_monkey": {
    goal: "3 局 2 胜（先得 2 分胜）：根据「开牌时的实际月相」比牌面点数大小。",
    fail: "若申猴先得 2 分或 3 轮结束后分数落后，则本局失利并扣除 1 次机会。",
    steps: [
      "核心规则：满月比大（点数大者胜），朔月比小（点数小者胜）。",
      "注意观察申猴的抽烟神态提示：有时本轮公示月相会在开牌瞬间「翻转」（满月↔朔月）！",
      "若你判断本轮月相会翻转，可先勾选「押注本轮月相倒转」再出牌——押中且赢牌将直接额外 +1 筹码分！",
      "每轮点击一张手牌开牌即可结算。"
    ],
    echoTips: "【灵闻】可听出申猴暗牌属于高/中/低位区间；【探囊】可直接看穿本轮月相究竟会不会翻转。"
  },
  "ashpit:di_rooster": {
    goal: "让蓝方耐力耗尽，或在第三拍结束时没能归还自己的道具。",
    fail: "红方耐力耗尽或未完成回收即出局。双方同拍出局时判双方失败。手牌无法继续配对时判未决。",
    steps: [
      "双方从同一副牌各领五张，每轮各暗扣一张，锁定后才揭示。",
      "进场后每拍选一个动作。先守位和移动，再结算道具、拾取与回收。第三拍结束前，在本方半场归还自己的道具。",
      "生牌是待揭露的玩具，同样需要回收。发动死牌须再弃两张手牌，双方会面后只有发动方补一张。"
    ],
    echoTips: "棍可以把对手推到你选择的相邻空格。把对手推出回收区可打断归还，但要给自己留一拍回收。"
  },
  "ashpit:di_dog": {
    goal: "连续化解 3 轮年兽灾厄：让全部 4 间玻璃房的右侧小孔都插上各自所需的解厄木签。",
    fail: "若点击结算时仍有队友房未插对签，头顶三盏白炽灯会炸裂 1 盏（3 盏全灭则受挫）。",
    steps: [
      "观察上方四间隔音玻璃房画面：队友站在玻璃房内比划手势，右侧木桌有 3 个插签小孔。",
      "第一步（先传签）：先在下方点击选中队友急缺的木签，再点击「送【X】给 队友 →」经无声滑槽送过去。",
      "第二步（再插孔）：确认所有玻璃房都变绿亮起「✅ 已插」后，选中你自己的解厄签，点击「🔌 插入我的小孔并结算」。"
    ],
    echoTips: "务必「先给缺签队友传签，最后再插自己的小孔」；右上角可随时点击「🎲 随机新局」反复挑战。"
  },
  "ashpit:di_snake": {
    goal: "在环形密室中连续通过 3 轮投票存活（红/蓝拉闸），即可打开环形石门。",
    fail: "选错阵营或导致红蓝 3:3 平票，头顶悬吊的铁球会猛坠一格（共 2 格安全距离，坠底则失利）。",
    steps: [
      "左侧俯视图展示环形 6 室（默认可见 2 号与 6 号邻房红/蓝灯光，3~5 号为盲区）；右侧展示你所处的 1 号室与头顶铁球。",
      "每轮先看清屏幕规则：第 1、3 轮为「少数服从多数」，第 2 轮反转为「多数处决 · 少数幸存」。",
      "每轮可点击「📞 拨打老旧电话」连线左手边 2 号房，套取对面盲区房间的拉闸风向，避免第 3 轮被邻房灯光误导！"
    ],
    echoTips: "【灵闻】可直接穿透墙壁显示 3 号房红蓝灯，配合老旧电话即可精准推演全局。"
  },
  "ashpit:di_goat": {
    goal: "选出你手里的 2 把扇 + 1 位搭档手里的 2 把扇投入墙边配对机，4 孔恰好凑齐「喜、怒、哀、乐」即胜。",
    fail: "还原原著：每人仅有 3 次配对机机会与 4 次换扇机会，配对失败或耗尽机会均会失利。",
    steps: [
      "上方实时呈现地下赌厅 4 位持扇者与右侧「四情配对机」4 孔预览。",
      "第一步（换扇）：点选你要换出的折扇，点击某位 NPC 的「用【X】换TA首扇」进行 1 换 1 交易（注意场上有 2 名说谎者！）。",
      "第二步（配对）：点选你手里的 2 把扇 + 选定 1 位搭档，确认 4 孔能凑齐「喜怒哀乐」后点击底部配对机按钮。"
    ],
    echoTips: "【灵闻】会在画布上直接标出心虚说谎者；【探囊】可透视所有人袖中真实的 2 把扇面！"
  },

  // ==================== 第三卷 · 枯林猎场与道城棋垒 ====================
  "deadwood:di_rabbit": {
    goal: "高自由度沙盒逃脱（3 种模式任选）：①【单人+3名AI队友】或【全局控4人】探索未知密室随机寻获 3 件八仙法宝 + 夺取地兔颈上的【紫金竹笛】，送达右下角【房间十六】（或周旋撑满 12 回合日落天黑）；②【反向扮演地兔】以 1 AP 高速移动猎杀全部 4 名逃脱者！",
    fail: "逃脱方全员被淘汰则失利；扮演地兔方若被逃脱者集齐四宝逃出或拖到第 12 回合日落则失利。",
    steps: [
      "完全随机藏宝（无剧透）：每局 3 件八仙法宝随机藏入 16 间密室的任意未知房间（不限单双号、地图不标提示）；探索空房时会感应到剩余法宝的大致方位。",
      "谁捡谁用（无固定角色脚本）：纯阳剑（1 AP 隔门剑气震落竹笛并击晕地兔 + 被动免死 1 次）、芭蕉扇（0 AP 吹关四周门）、纸驴（0 AP +2 AP）——任何参与者捡到都能自由使用！",
      "原著非对称 AP：参与者首回合 4 AP、后续 3 AP（开关门 1 AP / 移动 2 AP / 锁门 2 AP / 敲门引兔 1 AP / 隔门抛宝 1 AP）；地兔每回合 3 AP，解锁 2 AP、开门 1 AP，移动仅需 1 AP！",
      "自由玩法：可正面拿纯阳剑震落竹笛、可声东击西隔门抛笛接力、也可全员反锁门拖到第 12 回合日落通关！"
    ],
    echoTips: "【灵闻】可驱散全图迷雾；【探囊】可隔墙直接顺走邻房地兔颈上的紫金竹笛；【劲风】额外 +1 次 0 AP 吹关房门！"
  },
  "deadwood:di_pig": {
    goal: "连续通过 2 个阶段：合理分配 50 黑子与 50 白子进左右两碗，使蒙眼随机抽中黑子的综合胜率达到 70% 以上！",
    fail: "若当前分配胜率低于 70%，亥猪会抽中白子并消耗 1 次机会（共 4 次抽取机会，耗尽则受挫）。",
    steps: [
      "抽取规则：亥猪先 50% / 50% 随机选一只碗，再从该碗中随机摸 1 颗棋子，摸到黑子即胜。",
      "核心数学破局思路：如果两碗平分，胜率只有 50%。试着拖动滑块，把其中一只碗做成「100% 必出黑子」（例如左碗只放 1 颗黑子、0 颗白子），另一只碗放剩下的 49 黑 + 50 白，综合胜率将飙升至 74.75%！",
      "第 2 阶段亥猪会偷偷往右碗多加 10 颗白子，思考同样的最优分配依然能轻松突破 70%！"
    ],
    echoTips: "顶部实时显示当前分配的理论胜率，数字变绿（≥ 70%）时即可点击「蒙眼摇碗抽取一子」稳赢！"
  },
  "deadwood:di_tiger": {
    goal: "在 9 格独木桥上将战线推进到最右端第 8 格（🐯旗）即可夺旗获胜！",
    fail: "被赔钱虎推退至最左端第 0 格（🚩）坠桥则本局失利并扣除 1 次机会。",
    steps: [
      "每回合顶部会提示「赔钱虎起手意图」，根据四招互克选择克制动作推进：",
      "· 侧身卸力 克 冲锋（+2 格）；铁壁架盾 稳抗 冲锋（+1 格）；",
      "· 全力冲锋 克 虚晃（+2 格）；虚晃诱敌 克 架盾（+2 格）；",
      "· 同招相撞僵持（0 格），被克制则后退 -1 格。",
      "善用一次性同伴特技：乔家劲可直接硬推 +2 格；陈俊南诱敌可迫使地虎下回合必出「冲锋」（配合侧身卸力稳拿 +2 格）。"
    ],
    echoTips: "盯紧顶部地虎意图并优先打 +2 格的克制招式，配合乔家劲与陈俊南特技 2~3 回合即可速胜。"
  },
  "deadwood:di_ox": {
    goal: "通过节拍共振拉绳将拉力进度条推进至 100/100，并且全程拒绝「献祭队友」即可真结局破局！",
    fail: "拉力进度跌至 0/100，或动摇点击了「接受献祭（陷阱）」均会立刻失利并扣除 1 次机会。",
    steps: [
      "观察底部来回滑动的金色指针，当指针进入中央绿色区间时，按空格键（Space）或点击拉绳按钮发力！",
      "指针越靠近正中发力越强（完美共振净推进大幅领先，偏出绿区则会被女地牛反拽）。",
      "每隔两轮会弹出刺眼的「开业大酬宾：献祭 1 名队友」血契诱惑——这是致命陷阱！务必点击「✊ 撕碎血契！一个都不能少！」来引爆全队信念直接猛拉 +14！"
    ],
    echoTips: "发动下方【劲风】回响可大幅削弱女地牛每轮的拉力，让节拍推进轻松很多！"
  },
  "deadwood:di_dragon": {
    goal: "完成第三卷终局三阶段：①红门点将召出文巧云 → ②在凤凰衔书台拼出 6 个不同汉字 → ③文巧云赌命粉碎【隔断】。",
    fail: "拼字阶段若选出无法组成合法汉字的两枚偏旁，会让对手白得 1 字；可随时派乔家劲抢字压制。",
    steps: [
      "阶段 ①（红门点将）：点击卷轴按钮落笔写下「文巧云」，开启红门进入棋盘。",
      "阶段 ②（凤凰衔书台造字）：依次点击 2 枚偏旁木块合成常见汉字（例如：人+木=休、日+月=明、田+力=男、女+子=好、人+言=信、口+门=问、水+青=清、心+青=情等），凑齐 6 个不同汉字即胜！",
      "选中第 1 枚木块后，棋盘下方会自动提示可与之拼字的部分偏旁，不怕卡关。",
      "阶段 ③（终局赌命）：点击确认推进文巧云与地阴龙的终局对决，粉碎天穹【隔断】。"
    ],
    echoTips: "若不小心拼错让对手得分，可点击「⚔️ 派乔家劲抢字」直接夺回对手成品字。"
  }
};

export function getTrialDetailedRules(trialId: string): ZodiacDetailedRules {
  const found = TRIAL_DETAILED_RULES[trialId];
  if (found) return found;
  const trial = trialById(trialId);
  return {
    goal: trial?.ruleSummary ?? "依照本场生肖提示完成试炼。",
    fail: "剩余机会耗尽则本局受挫，线索与记忆均会保留。",
    steps: [trial?.ruleSummary ?? "阅读局势提示并做出选择。"],
    echoTips: "可结合已觉醒的回响与同行伙伴协助破局。"
  };
}

/** Invoke the accompanying Companion or Pixel-World Ally's trait-driven Co-op Assist. */
export function applyZodiacCompanionAssist(session: ZodiacGameSession): ZodiacStepResult {
  if (session.status !== "active" || session.gameId === WEAPON_DUEL_TRIAL_ID || session.companionAssisted || !session.companionId) {
    return { session };
  }
  const next = structuredClone(session);
  next.companionAssisted = true;
  const name = next.companionName ?? "同行者";
  const trait = next.companionTrait ?? "resolve";

  if (next.gameId === "rustyard:ren_rat") {
    if (trait === "agility" || trait === "insight") {
      const empties = ["crate_3", "crate_7"].filter(id => !next.revealed.includes(id));
      next.revealed.push(...empties);
      next.log.push(`搭档援手（${name}）：迅速排除了 3 号与 7 号空箱，并确认真「道」就在第三行的偶数编号里！`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）：帮你拖住人鼠的计时节奏，额外争取到 +1 次开箱机会！`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:ren_rabbit") {
    next.turnsLeft += 1;
    if (trait === "might") {
      next.log.push(`搭档援手（${name}）：用蛮力死死卡住下落的防盗闸门，为你们硬生生多撑出 +1 步操作时间！`);
    } else {
      next.log.push(`搭档援手（${name}）：迅速整理好机关顺序并卡住门缝，额外赢得 +1 步！`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:di_goat") {
    if (trait === "insight" || trait === "empathy") {
      if (!next.revealed.includes("seat_2")) next.revealed.push("seat_2");
      next.log.push(`搭档援手（${name}）低声分析：“1 号、2 号和 3 号（陆明）的证词彼此严丝合缝，只有 4 号和 5 号在互相包庇！”（已排除 2 号）`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）稳住你的节奏：“别被兽首吓住，我替你盯着他们的小动作。”（容错 +1）`);
    }
    return { session: next };
  }

  if (next.gameId === "rustyard:tian_goat") {
    if (next.phase === 1 && (trait === "insight" || trait === "agility")) {
      if (!next.revealed.includes("p1_d")) next.revealed.push("p1_d");
      next.log.push(`搭档援手（${name}）冷静拆解：“如果丁说真话，那甲也是真话，就违背了‘仅一人说真话’！”（已排除丁）`);
    } else if (next.phase === 2 && (trait === "insight" || trait === "agility")) {
      if (!next.revealed.includes("p2_b")) next.revealed.push("p2_b");
      next.log.push(`搭档援手（${name}）：“如果乙说谎，丁说乙丙都谎就会与‘仅一人说谎’冲突，所以乙必说真话！”（已排除乙）`);
    } else {
      next.turnsLeft += 1;
      next.log.push(`搭档援手（${name}）迎着天级时刻的威压站到你身侧：“这一局我们一起破！”（信念容错 +1）`);
    }
    return { session: next };
  }

  if (MISTPORT_TRIAL_ROUNDS[next.gameId]) {
    const mistRound = MISTPORT_TRIAL_ROUNDS[next.gameId]?.[next.phase - 1];
    const wrong = mistRound?.choices.find(c => !c.correct && !next.revealed.includes(c.id));
    if (wrong) next.revealed.push(wrong.id);
    next.turnsLeft += 1;
    next.log.push(`搭档援手（${name}）：替你稳住海风节奏（容错 +1），并协助排除了「${wrong?.label ?? "陷阱"}」！`);
    return { session: next };
  }

  return { session: next };
}
