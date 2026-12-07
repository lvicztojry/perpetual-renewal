/**
 * End-Land Factions & Standing System (终焉组织势力：极道 / 天堂口 / 猫).
 *
 * Pure & deterministic — players can build standing with all three canon-inspired
 * organizations simultaneously, claim live progress bounties, and pledge allegiance
 * to one active faction to activate its passive perk in combat and exploration.
 */
import type { CombatConsumableId } from "./combat";
import type { CropId, HomesteadState } from "./homestead";
import type { WorldState } from "./types";

export type FactionId = "jidao" | "tiantangkou" | "cat_guild";

export type FactionBounty = {
  id: string;
  factionId: FactionId;
  title: string;
  desc: string;
  standingReward: number;
  tokenReward: number;
  drinkReward?: CombatConsumableId;
  seedReward?: CropId;
  check: (world: WorldState, homestead: HomesteadState, battlesWon: number) => boolean;
};

export type FactionDef = {
  id: FactionId;
  name: string;
  badge: string;
  color: string;
  motto: string;
  liaison: string;
  liaisonLine: string;
  /** Canon core members & their Echoes shown in the organization dossier. */
  members: string[];
  /** Physical NPC placement on the world map. */
  areaId: "oldcity" | "rustyard" | "rainport";
  x: number;
  y: number;
  ranks: [string, string, string];
  perkTitle: string;
  perkDesc: string;
};

export const FACTION_ORDER: FactionId[] = ["jidao", "tiantangkou", "cat_guild"];

export const FACTIONS: Record<FactionId, FactionDef> = {
  jidao: {
    id: "jidao",
    name: "极道",
    badge: "🔥",
    color: "#e86a54",
    motto: "因果相连，步步为营，以暗线情报与战术控场破开生肖棋局。",
    liaison: "燕知春（极道统领）",
    liaisonLine: "“江若雪的「因果」告诉我你会走到这里。在终焉之地单打独斗走不远——加入极道，我们来替你布好棋局。”",
    members: ["燕知春（极道之王）", "江若雪【因果】", "陆潇潇【嫁祸】", "老孙【原物】"],
    areaId: "rustyard",
    x: 44,
    y: 24,
    ranks: ["暗子", "执棋手", "极道骨干"],
    perkTitle: "极道 · 因果布阵",
    perkDesc: "战斗开局 +1 信念值 (SP)，每回合伙伴连携槽额外 +10%（2 级起所有攻击伤害 +15%）"
  },
  tiantangkou: {
    id: "tiantangkou",
    name: "天堂口",
    badge: "🕊️",
    color: "#8fd4b8",
    motto: "汇聚顶尖布局者与强力回响，直指终焉规则与成神之秘。",
    liaison: "楚天秋（天堂口首领）",
    liaisonLine: "“真有意思……能在这种地方把灯重新点亮的人可不多见。我是楚天秋，天堂口的大门随时为你敞开——前提是，你跟得上我的棋步。”",
    members: ["楚天秋【癫人】", "张山【天行健】", "云瑶【强运】", "金元勋【跃迁】", "赵海博【离析】"],
    areaId: "oldcity",
    x: 29,
    y: 22,
    ranks: ["入局者", "执事", "天堂核心"],
    perkTitle: "天堂口 · 天行健",
    perkDesc: "承继张山「天行健」之力：战斗开局获得 +20 护盾（2 级起每回合结束额外恢复 6 点生命值）"
  },
  cat_guild: {
    id: "cat_guild",
    name: "猫队",
    badge: "🐈‍⬛",
    color: "#c9a8f0",
    motto: "盘踞在废弃监狱里的雇佣兵小队，从「钱五」排起——前四个空位，留给尚未找回记忆的故人。",
    liaison: "钱五 / 钱多多（猫队五号）",
    liaisonLine: "“欢迎光临废弃监狱！别奇怪怎么从我「钱五」开始排——前面一到四号还在外头漂着没找回记忆呢。先跟周六、宋七他们混个脸熟，以后有的是大买卖！”",
    members: [
      "钱五【双生花】", "周六【传音】", "宋七【爆燃】", "王八【巨化】", "白九【液化】",
      "姜十【不灭】", "罗十一【忘忧】", "马十二【挪移】", "吴十三【滞空】", "崔十四【穿梭】",
      "骆十五【贮能】", "邱十六【赤炎】", "冯十七【爆闪】", "宁十八【疯长】", "云十九【缄默】",
      "仇二十【劲风】", "刘二十一【茂木】", "（前四号 · 待找回记忆重聚）"
    ],
    areaId: "rainport",
    x: 24,
    y: 34,
    ranks: ["外围合作", "猫队尖刀", "监狱核心"],
    perkTitle: "猫队 · 协同奇袭",
    perkDesc: "战斗 QTE 弹反判定区间常驻拓宽（2 级起开局自动看破敌方 1 回合弱点）"
  }
};

export const FACTION_BOUNTIES: FactionBounty[] = [
  // ---- 极道委托（燕知春 / 江若雪 / 老孙） ----
  {
    id: "bounty:jidao_battle1",
    factionId: "jidao",
    title: "燕知春的考验",
    desc: "在「回响战斗」中赢得至少 1 场外域遭遇或生肖武斗，证明你的破局战力",
    standingReward: 40,
    tokenReward: 15,
    drinkReward: "latte_focus",
    check: (_w, _h, battlesWon) => battlesWon >= 1
  },
  {
    id: "bounty:jidao_digoat",
    factionId: "jidao",
    title: "江若雪的因果线",
    desc: "通关外域一「地羊 · 说谎者之桌」或外域二「地马 · 雨夜折返跑」",
    standingReward: 60,
    tokenReward: 25,
    seedReward: "firefly_berry",
    check: w => (w.clearedGames ?? []).includes("rustyard:di_goat") || (w.clearedGames ?? []).includes("rainport:di_horse")
  },
  {
    id: "bounty:jidao_blaze",
    factionId: "jidao",
    title: "极道锋芒 · 爆燃",
    desc: "觉醒高爆发回响【爆燃】（与猫队宋七同源烈焰）",
    standingReward: 80,
    tokenReward: 35,
    drinkReward: "berry_tart",
    check: w => w.abilities.includes("blaze")
  },

  // ---- 天堂口委托（楚天秋 / 张山 / 云瑶 / 金元勋） ----
  {
    id: "bounty:ttk_anchors",
    factionId: "tiantangkou",
    title: "金元勋的跃迁网",
    desc: "在旧城环与外域累计点亮至少 2 座传送锚点，打通天堂口据点联络",
    standingReward: 40,
    tokenReward: 15,
    seedReward: "sun_tomato",
    check: w => w.anchors.length >= 2
  },
  {
    id: "bounty:ttk_hangout",
    factionId: "tiantangkou",
    title: "楚天秋的下午茶",
    desc: "邀约同行伙伴在余烬咖啡馆或像素电玩厅共度至少 1 次休闲时光",
    standingReward: 50,
    tokenReward: 20,
    drinkReward: "tomato_soup",
    check: (_w, h) => h.hangoutCount >= 1
  },
  {
    id: "bounty:ttk_residents",
    factionId: "tiantangkou",
    title: "云瑶的强运庇护所",
    desc: "在旧城环唤出至少 2 位烟火居民，或在牧栏领养至少 2 只萌宠",
    standingReward: 70,
    tokenReward: 30,
    seedReward: "moon_mint",
    check: (w, h) => (w.residents?.length ?? 0) >= 2 || Object.values(h.pets).filter(p => p.adopted).length >= 2
  },

  // ---- 猫队委托（小说初期：钱五 / 周六 / 宋七 / 寻回前四号伏笔） ----
  {
    id: "bounty:cat_outer",
    factionId: "cat_guild",
    title: "周六的传音哨站",
    desc: "踏入外域一「锈铁仓库区」或外域二「沉雨黄门镇」，替猫队建立外域传音联络",
    standingReward: 40,
    tokenReward: 15,
    drinkReward: "mint_brew",
    check: w => w.rooms.some(r => r.templateId === "rustyard" || r.templateId === "rainport")
  },
  {
    id: "bounty:cat_allies",
    factionId: "cat_guild",
    title: "特殊剧情 · 寻回前四号记忆（序）",
    desc: "废弃监狱名单从钱五起排，大娃陈俊南、二娃乔家劲、张三张甜甜、李四李尚武尚未归队。在外域结识至少 1 位良人打探他们的下落",
    standingReward: 55,
    tokenReward: 25,
    seedReward: "moon_mint",
    check: w => (w.metAllies?.length ?? 0) >= 1
  },
  {
    id: "bounty:cat_arcade",
    factionId: "cat_guild",
    title: "钱五的街机赌约",
    desc: "在像素电玩厅任意街机取得 ≥ 30 分，赢过钱五在旧城留下的纪录",
    standingReward: 65,
    tokenReward: 30,
    drinkReward: "mint_brew",
    check: (_w, h) => h.highScores.mole >= 30 || h.highScores.snake >= 30
  }
];

export type FactionMemberInteraction =
  | { kind: "standing"; amount: number; tokens?: number; reply: string }
  | { kind: "drink"; drinkId: CombatConsumableId; reply: string }
  | { kind: "seed"; seedId: CropId; reply: string }
  | { kind: "fortune"; reply: string }
  | { kind: "blessing"; reply: string }
  | { kind: "spar"; enemyId: string; reply: string };

export type FactionMemberDef = {
  id: string;
  factionId: FactionId;
  name: string;
  echo: string;
  role: string;
  bio: string;
  greeting: string;
  choices: [
    { label: string; reply: string },
    { label: string; reply: string }
  ];
  actionLabel: string;
  interaction: FactionMemberInteraction;
  /** Physical placement inside the organization's enterable HQ interior room (null if not yet rejoined). */
  hqSpot: { areaId: "hq_tiantangkou" | "hq_jidao" | "hq_cat"; x: number; y: number } | null;
  /** When true, only appears inside HQ once reunited via the Cat Squad reunion questline. */
  reunionRequired?: boolean;
  /** Optional roaming presence in the outdoor world regions. */
  mapSpot?: { areaId: "oldcity" | "rustyard" | "rainport"; x: number; y: number };
};

export const FACTION_MEMBERS: FactionMemberDef[] = [
  // ==================== 极道 ====================
  {
    id: "mem:yan_zhichun",
    factionId: "jidao",
    name: "燕知春",
    echo: "统领 · 布局",
    role: "极道之王",
    bio: "在江若雪「因果」协助下创立极道，沉着冷静、善用暗线与记忆锚点撬动终焉棋局。",
    greeting: "“终焉之地最可怕的从来不是生肖，而是所有人都忘了自己为什么站在这里。极道会替大家记着。”",
    choices: [
      { label: "关于白羊时期的布局，你还记得多少？", reply: "“有些记忆像被藏在雾里的铜钟，只有当你走得足够远时，它才会自己响起来。”" },
      { label: "极道接下来打算往哪片外域推进？", reply: "“黄门后的雨港、北侧的断轨列车……只要你愿意同行，极道的暗线随时为你铺路。”" }
    ],
    actionLabel: "暗子密谈（声望 +15）",
    interaction: { kind: "standing", amount: 15, tokens: 8, reply: "燕知春递给你一枚极道暗纹徽记：“把外域的情报带回来，极道声望 +15，代币 +8。”" },
    hqSpot: { areaId: "hq_jidao", x: 7, y: 2 }
  },
  {
    id: "mem:jiang_ruoxue",
    factionId: "jidao",
    name: "江若雪",
    echo: "回响【因果】",
    role: "极道核心 · 因果观测者",
    bio: "能窥见人与事之间的因果丝线，当年正是她协助燕知春建立了极道。",
    greeting: "“雨丝落下来之前，因果线就已经连好了……你身上缠着很多条温暖的线呢。”",
    choices: [
      { label: "你能看到我下一场试炼的因果吗？", reply: "“别急着硬拼，善用你身边同伴的特质和刚学会的回响——破局的线头一直握在你自己手里。”" },
      { label: "为什么你会站在沉雨镇的栈道口？", reply: "“这里的雨水冲不散因果。顺手帮你留了点东西，种在旧城环应该会开得很漂亮。”" }
    ],
    actionLabel: "【因果】赠礼（萤火浆果种子 ×1）",
    interaction: { kind: "seed", seedId: "firefly_berry", reply: "江若雪指尖微光一闪，递给你「萤火浆果种子 ×1」：“种下它，会结出意想不到的缘分。”" },
    hqSpot: { areaId: "hq_jidao", x: 4, y: 5 },
    mapSpot: { areaId: "rainport", x: 26, y: 22 }
  },
  {
    id: "mem:lu_xiaoxiao",
    factionId: "jidao",
    name: "陆潇潇",
    echo: "回响【嫁祸】",
    role: "极道骨干",
    bio: "机敏果决的极道核心成员，拥有回响「嫁祸」，擅长在欺诈与博弈局中反将一军。",
    greeting: "“想在终焉之地活下去，光会老老实实守规矩可不够——得学会把麻烦顺手「嫁祸」给生肖！”",
    choices: [
      { label: "欺诈局里怎么拆穿两重谎言？", reply: "“别听他们嘴上怎么表忠心，把每个人的话互相对照，逻辑闭环里唯一自相矛盾的就是破绽。”" },
      { label: "你和燕统领是怎么认识的？", reply: "“都是从死人堆里爬出来的交情。有空常来总舵坐坐，别被外头的红雾吓着。”" }
    ],
    actionLabel: "博弈心得（夜光薄荷冷萃 ×1）",
    interaction: { kind: "drink", drinkId: "mint_brew", reply: "陆潇潇抛给你一瓶「夜光薄荷冷萃 ×1」：“喝了它，弹反和看破绽都稳得多！”" },
    hqSpot: { areaId: "hq_jidao", x: 10, y: 5 }
  },
  {
    id: "mem:lao_sun",
    factionId: "jidao",
    name: "老孙",
    echo: "回响【原物】",
    role: "极道元老",
    bio: "沉稳厚道的极道老成员，同样觉醒了回响「原物」，极擅用最朴素的砖石筑起生路。",
    greeting: "“你也觉醒了「原物」？好啊！别小看一块石头一根木头，关键时刻能救全队的命。”",
    choices: [
      { label: "原物除了铺桥，还能怎么用？", reply: "“配着「巧物」盖路灯、造篱笆，战斗里还能直接凝成石壁挡刀！越熟悉物件的结构，原物就越稳。”" },
      { label: "极道里大家平时相处得怎么样？", reply: "“燕统领看着冷，其实最护短。陆潇潇嘴硬心软，大家都是想一起活出去的人。”" }
    ],
    actionLabel: "原物切磋（焦糖拿铁 ×1）",
    interaction: { kind: "drink", drinkId: "latte_focus", reply: "老孙笑着拍拍你肩膀，塞给你一杯热腾腾的「焦糖拿铁 ×1」：“歇口气再上路！”" },
    hqSpot: { areaId: "hq_jidao", x: 4, y: 8 }
  },

  // ==================== 天堂口 ====================
  {
    id: "mem:chu_tianqiu",
    factionId: "tiantangkou",
    name: "楚天秋",
    echo: "回响【癫人】",
    role: "天堂口首领",
    bio: "儒雅而带着极致癫狂的天才布局者，以「癫人」集百家回响，与齐夏展开终焉之地最顶尖的智斗。",
    greeting: "“棋盘很大，生肖只是执子的人之一。告诉我，你想逃离这里，还是想成为制定规则的人？”",
    choices: [
      { label: "我既不逃，也不当暴君——我要把这里变成家园。", reply: "“呵……有意思的答案，听起来像某位故人的口吻。我很期待你能走到哪一步。”" },
      { label: "你的「癫人」不会让你失去自己吗？", reply: "“清醒的人往往最先崩溃，反而是怀抱一点疯狂的人，才敢直视那口巨钟。”" }
    ],
    actionLabel: "棋局对弈（声望 +20 · 代币 +10）",
    interaction: { kind: "standing", amount: 20, tokens: 10, reply: "楚天秋收起棋子微微一笑：“步法很稳。天堂口声望 +20，代币 +10。”" },
    hqSpot: { areaId: "hq_tiantangkou", x: 6, y: 2 }
  },
  {
    id: "mem:yun_yao",
    factionId: "tiantangkou",
    name: "云瑶",
    echo: "回响【强运】",
    role: "天堂口副首领",
    bio: "天堂口副首领，拥有令人艳羡的回响「强运」，总能在绝境中化险为夷。",
    greeting: "“候车亭这边的风今天很顺呢——要来蹭一点我的「强运」吗？”",
    choices: [
      { label: "强运真的能左右赌局和骰子吗？", reply: "“人猪那种灌铅骰子在真正的「强运」面前可不够看哦。不过最重要的，还是你自己敢不敢下注。”" },
      { label: "楚天秋平时在天堂口严厉吗？", reply: "“他只是爱下大棋，其实对真正有本事的同伴很客气。有空常来旧城环逛逛呀！”" }
    ],
    actionLabel: "蹭【强运】抽签（代币 +22）",
    interaction: { kind: "fortune", reply: "云瑶对你眨眨眼，【强运】微光拂过——你在脚边石缝里捡到了「电玩代币 ×22」！" },
    hqSpot: { areaId: "hq_tiantangkou", x: 10, y: 4 },
    mapSpot: { areaId: "oldcity", x: 58, y: 22 }
  },
  {
    id: "mem:zhang_shan",
    factionId: "tiantangkou",
    name: "张山",
    echo: "回响【天行健】",
    role: "天堂口副首领",
    bio: "刚毅沉稳的涡城副首领，以信念催动「天行健」强化体魄与自愈，是天堂口最可靠的盾牌。",
    greeting: "“天行健，君子以自强不息。回响再花哨，站不住脚也是白搭。”",
    choices: [
      { label: "请教战斗中怎么稳住防线？", reply: "“看准敌人出招那一瞬按下格挡弹反，比一味猛攻省力得多。护盾留着挡重击！”" },
      { label: "你和金元勋平时怎么联络各处据点？", reply: "“靠锚点和金元勋的「跃迁」。把旧城环和外域的锚点全点亮，后路就永远不会断。”" }
    ],
    actionLabel: "【天行健】护体（开局护盾祝福）",
    interaction: { kind: "blessing", reply: "张山运转「天行健」替你稳固气息：下场战斗开局额外获得护盾祝福！" },
    hqSpot: { areaId: "hq_tiantangkou", x: 4, y: 4 }
  },
  {
    id: "mem:jin_yuanxun",
    factionId: "tiantangkou",
    name: "金元勋",
    echo: "回响【跃迁】",
    role: "天堂口空间联络官",
    bio: "拥有珍贵空间回响「跃迁」的天堂口成员，能在一瞬之间跨越街区与外域壁垒。",
    greeting: "“你也觉醒了「跃迁」？记住，每一个点亮的锚点都是你在终焉之地的退路。”",
    choices: [
      { label: "跃迁有没有距离限制？", reply: "“只要锚点被你的回响点亮过，哪怕隔着黄门和红雾，一念之间就能跨回去！”" },
      { label: "战斗里怎么用【跃迁】？", reply: "“瞬步绕到敌人背后穿盾突袭，还能白嫖一次必定闪避——比硬扛划算多了！”" }
    ],
    actionLabel: "空间信标补给（暖阳番茄浓汤 ×1）",
    interaction: { kind: "drink", drinkId: "tomato_soup", reply: "金元勋闪身递来一碗「暖阳番茄浓汤 ×1」：“外域冷得很，趁热喝！”" },
    hqSpot: { areaId: "hq_tiantangkou", x: 3, y: 7 }
  },
  {
    id: "mem:zhao_haibo",
    factionId: "tiantangkou",
    name: "赵海博",
    echo: "回响【离析】",
    role: "天堂口解体专家",
    bio: "冷静理性的天堂口核心，回响「离析」能将无生命物体彻底瓦解，对建筑结构了如指掌。",
    greeting: "“这座旧城环的砖瓦和外域的铁闸，全都是被规则拼起来的——懂结构，就能拆解它。”",
    choices: [
      { label: "【离析】和【巧物】是不是正好相反？", reply: "“一拆一建，相辅相成。你先看懂结构再用「巧物」重造，路子走得很正。”" },
      { label: "旧城环中央那口巨钟能离析掉吗？", reply: "“别打那口巨钟的主意……它连着整片天幕，只在真正有回响觉醒时才会鸣响。”" }
    ],
    actionLabel: "结构解析（夜光薄荷种子 ×1）",
    interaction: { kind: "seed", seedId: "moon_mint", reply: "赵海博递给你一包「夜光薄荷种子 ×1」：“从旧墙缝里分出来的，种进家园吧。”" },
    hqSpot: { areaId: "hq_tiantangkou", x: 10, y: 7 }
  },

  // ==================== 猫队（小说初期废弃监狱阵容：从钱五起排，前四号留作重聚特殊任务） ====================
  {
    id: "mem:qian_wu",
    factionId: "cat_guild",
    name: "钱五（钱多多）",
    echo: "回响【双生花】",
    role: "猫队 · 五号大管家",
    bio: "小说初期统筹废弃监狱猫队大本营的精明管家，回响「双生花」可变化成触碰过的人并短时间共生死。",
    greeting: "“欢迎来废弃监狱做客！别问一二三四号去哪了——他们几个还没找回记忆，等以后时机到了，咱们再把大娃二娃他们一个个接回来！”",
    choices: [
      { label: "前四号真的会重回猫队吗？", reply: "“放心吧！陈俊南、乔家劲、张甜甜、李四……那几张空着的牢房床位我一直替他们留着呢。”" },
      { label: "【双生花】平时怎么用？", reply: "“对外谈生意或者混进生肖外域打探消息时，变成对方熟人的样子可太方便了。”" }
    ],
    actionLabel: "大管家分红（声望 +15 · 代币 +18）",
    interaction: { kind: "standing", amount: 15, tokens: 18, reply: "钱五拨了拨算盘递给你分红：“猫队声望 +15，电玩代币 +18！”" },
    hqSpot: { areaId: "hq_cat", x: 7, y: 2 }
  },
  {
    id: "mem:zhou_liu",
    factionId: "cat_guild",
    name: "周末（周六）",
    echo: "回响【传音】",
    role: "猫队 · 六号联络官",
    bio: "猫队六号成员，回响「传音」可与接触过的人隔空对话，是废弃监狱与外域之间的情报中枢。",
    greeting: "“嘘——我刚通过「传音」收到消息，锈铁区那边有个讲粤语的猛人，拳脚厉害得很，钱五怀疑他就是二娃！”",
    choices: [
      { label: "【传音】能传多远？", reply: "“只要咱们碰过面，哪怕你进了沉雨镇或者旧城环，我都能把外域风声传进你耳朵里。”" },
      { label: "废弃监狱住着习惯吗？", reply: "“铁门一关反倒比外头安稳！宋七还天天在院子里烤东西吃呢。”" }
    ],
    actionLabel: "外域情报补给（星露麦种子 ×1）",
    interaction: { kind: "seed", seedId: "starwheat", reply: "周六递给你一袋「星露麦种子 ×1」：“顺手从外域带回来的，拿去种吧！”" },
    hqSpot: { areaId: "hq_cat", x: 2, y: 5 }
  },
  {
    id: "mem:song_qi",
    factionId: "cat_guild",
    name: "宋明辉（宋七）",
    echo: "回响【爆燃】",
    role: "猫队 · 七号爆破手",
    bio: "猫队七号成员，回响「爆燃」能将触碰之物化作烈焰爆破，在正面强攻中威力惊人。",
    greeting: "“你也感受到火焰的共鸣了吗？【爆燃】最爽的地方，就是把憋了一肚子的火一口气炸出去！”",
    choices: [
      { label: "怎么才能把【爆燃】威力发挥到最大？", reply: "“先用「灵闻」盯住敌人破绽，再一发「赤烬爆燃」轰过去——直接炸穿韧性外加两回合灼烧！”" },
      { label: "在沉雨镇下雨天还能用【爆燃】吗？", reply: "“笑话！真正的回响烈焰连暴雨都能蒸干，怕什么水！”" }
    ],
    actionLabel: "爆燃共鸣（萤火浆果挞 ×1）",
    interaction: { kind: "drink", drinkId: "berry_tart", reply: "宋七递给你一块烤得微焦的「萤火浆果挞 ×1」：“拿去补连携槽，炸它个痛快！”" },
    hqSpot: { areaId: "hq_cat", x: 13, y: 8 }
  },
  {
    id: "mem:wang_ba",
    factionId: "cat_guild",
    name: "王八",
    echo: "回响【巨化】",
    role: "猫队 · 八号重装",
    bio: "猫队八号成员，名字总被队友调侃但极其靠谱，回响「巨化」赋予他惊人的正面压迫力。",
    greeting: "“别笑我代号！按顺序轮到第八个姓王我也没办法……来，要不要看看猫队重装的防线？”",
    choices: [
      { label: "你们真的都按数字排代号？", reply: "“钱五到刘二十一，整整十七个常驻兄弟加前四号，排得明明白白！”" },
      { label: "听说外域有个用【破万法】的猛人？", reply: "“你是说锈铁区那个靓仔乔家劲吧？去跟他过两招，保准打得痛快！”" }
    ],
    actionLabel: "铁壁切磋（声望 +12 · 代币 +12）",
    interaction: { kind: "standing", amount: 12, tokens: 12, reply: "王八大笑着拍了拍你：“猫队声望 +12，代币 +12！”" },
    hqSpot: { areaId: "hq_cat", x: 9, y: 2 }
  },
  {
    id: "mem:bai_jiu",
    factionId: "cat_guild",
    name: "白九",
    echo: "回响【液化】",
    role: "猫队 · 九号潜行",
    bio: "猫队九号成员，回响「液化」能将身体化作水流穿过铁栅与缝隙，在废弃监狱里来去自如。",
    greeting: "“这间废弃监狱的铁栅栏对我来说跟空气一样。外面下着酸雨，还是监狱里清静。”",
    choices: [
      { label: "【液化】在沉雨黄门镇是不是如鱼得水？", reply: "“那当然，人蛇那套水闸机关可困不住我。需要暗渠消息随时找我。”" },
      { label: "前面空着的四间牢房一直在等谁？", reply: "“钱五说那是猫队最早的四位元老……等他们找回记忆，这里就会真正齐人了。”" }
    ],
    actionLabel: "暗巷渗透奖励（夜光薄荷冷萃 ×1）",
    interaction: { kind: "drink", drinkId: "mint_brew", reply: "白九从铁栅缝隙递出一瓶「夜光薄荷冷萃 ×1」：“拿去稳住弹反节奏。”" },
    hqSpot: { areaId: "hq_cat", x: 13, y: 4 }
  },
  {
    id: "mem:jiang_shi",
    factionId: "cat_guild",
    name: "姜十（姜牧道）",
    echo: "回响【不灭】",
    role: "猫队 · 十号前锋",
    bio: "猫队十号成员，拥有极其顽强的回响「不灭」，总是在最危险的战场替兄弟顶在最前面。",
    greeting: "“伤痕算什么？只要还能站起来，终焉之地就压不垮我们。”",
    choices: [
      { label: "【不灭】让你在战斗里毫无畏惧吗？", reply: "“不是不怕痛，而是知道背后还有二十个兄弟等着一起回家。”" },
      { label: "平时在监狱里怎么锻炼？", reply: "“跟王八、邱十六一起对练，偶尔也等二娃回来切磋。”" }
    ],
    actionLabel: "不灭护体（护盾祝福）",
    interaction: { kind: "blessing", reply: "姜十重重拍了拍你肩膀：下场战斗开局额外获得护盾祝福！" },
    hqSpot: { areaId: "hq_cat", x: 5, y: 2 }
  },
  {
    id: "mem:luo_shiyi",
    factionId: "cat_guild",
    name: "罗十一",
    echo: "回响【忘忧】",
    role: "猫队 · 十一号抚慰",
    bio: "因挫败而觉醒回响「忘忧」的猫队十一号，擅长帮刚从残酷试炼归来的伙伴平复心绪。",
    greeting: "“刚从外域回来吧？深呼吸，把刚才的紧张先放一放，这里没有倒计时。”",
    choices: [
      { label: "【忘忧】能让人忘掉坏记忆吗？", reply: "“不是逃避，而是让心里腾出空位，去装真正想记住的温暖瞬间。”" },
      { label: "猫队里大家压力大时都找你聊吗？", reply: "“嗯，尤其是钱五算错账、宋七差点炸锅的时候，大家常来我这儿喝口热汤。”" }
    ],
    actionLabel: "忘忧热汤（暖阳番茄浓汤 ×1）",
    interaction: { kind: "drink", drinkId: "tomato_soup", reply: "罗十一递给你一碗「暖阳番茄浓汤 ×1」：“喝完就精神了！”" },
    hqSpot: { areaId: "hq_cat", x: 10, y: 2 }
  },
  {
    id: "mem:ma_shier",
    factionId: "cat_guild",
    name: "马十二",
    echo: "回响【挪移】",
    role: "猫队 · 十二号控场",
    bio: "猫队十二号成员，回响「挪移」能将物体隔空移位，在地形铺桥与战场破韧中极为灵活。",
    greeting: "“别走太急，茶杯我都帮你用「挪移」端到桌上了——坐下来歇歇脚吧。”",
    choices: [
      { label: "【挪移】在沉雨镇和旧城环能帮大忙呢！", reply: "“那是！断桥缺口、水渠捷径，隔空把桥板和石块甩过去，走哪儿都是坦途。”" },
      { label: "猫队人这么多，平时住得下吗？", reply: "“废弃监狱六间大牢房呢，二十一个兄弟全住下还宽敞！”" }
    ],
    actionLabel: "隔空递茶（暖阳番茄种子 ×1）",
    interaction: { kind: "seed", seedId: "sun_tomato", reply: "马十二隔空把一包「暖阳番茄种子 ×1」稳稳移到你掌心！" },
    hqSpot: { areaId: "hq_cat", x: 9, y: 5 }
  },
  {
    id: "mem:wu_shisan",
    factionId: "cat_guild",
    name: "吴十三",
    echo: "回响【滞空】",
    role: "猫队 · 十三号斥候",
    bio: "猫队十三号成员，回响「滞空」让他能短暂悬停在半空，擅长越过水渠与高墙探路。",
    greeting: "“沉雨镇那些断桥算什么？我「滞空」一步就飘过去了，不过你用石块搭桥也很稳！”",
    choices: [
      { label: "外域高处能看到什么风景？", reply: "“能看到极东雾港深处的灯塔微光——第四章咱们肯定要往那儿去！”" },
      { label: "你和崔十四经常搭档吗？", reply: "“我滞空架点，他「穿梭」绕后，默契得很！”" }
    ],
    actionLabel: "高空侦察（代币 +10）",
    interaction: { kind: "standing", amount: 8, tokens: 10, reply: "吴十三丢给你几枚高处捡来的代币：“猫队声望 +8，代币 +10！”" },
    hqSpot: { areaId: "hq_cat", x: 2, y: 4 }
  },
  {
    id: "mem:cui_shisi",
    factionId: "cat_guild",
    name: "崔十四",
    echo: "回响【穿梭】",
    role: "猫队 · 十四号突袭",
    bio: "猫队十四号成员，回响「穿梭」赋予他极快的短距位移与突袭能力。",
    greeting: "“眨眼的功夫我就已经从牢房门口绕到你身后了——外域赶路最讲究一个快字！”",
    choices: [
      { label: "【穿梭】和【跃迁】有什么区别？", reply: "“跃迁靠锚点跨大区，穿梭专精近身腾挪，实战里配合你的闪避弹反绝配！”" },
      { label: "监狱里最热闹的时候是什么时候？", reply: "“钱五发代币分红，还有骆十五掏出囤货请大家吃宵夜的时候！”" }
    ],
    actionLabel: "疾行补给（焦糖拿铁 ×1）",
    interaction: { kind: "drink", drinkId: "latte_focus", reply: "崔十四一晃身递来一杯「焦糖拿铁 ×1」：“提提神！”" },
    hqSpot: { areaId: "hq_cat", x: 12, y: 5 }
  },
  {
    id: "mem:luo_shiwu",
    factionId: "cat_guild",
    name: "骆十五",
    echo: "回响【贮能】",
    role: "猫队 · 十五号后勤",
    bio: "因饥饿而觉醒回响「贮能」的猫队十五号，能在体内长久储存能量与补给，最懂美食。",
    greeting: "“饿了没？我听说你在旧城环开了农牧场和咖啡馆——什么时候请猫队兄弟尝尝鲜？”",
    choices: [
      { label: "随时欢迎来旧城环余烬咖啡馆！", reply: "“太好了！我最馋萤火浆果挞和暖阳番茄浓汤！”" },
      { label: "【贮能】让你再也不怕外域断粮了吧？", reply: "“嘿嘿，不仅自己饿不着，还能顺手多带几份干粮给兄弟们！”" }
    ],
    actionLabel: "后勤分享（星露麦种子 ×1）",
    interaction: { kind: "seed", seedId: "starwheat", reply: "骆十五塞给你一袋「星露麦种子 ×1」：“多种点麦子烤面包！”" },
    hqSpot: { areaId: "hq_cat", x: 6, y: 5 }
  },
  {
    id: "mem:qiu_shiliu",
    factionId: "cat_guild",
    name: "邱十六",
    echo: "回响【赤炎】",
    role: "猫队 · 十六号火攻",
    bio: "因暴怒而觉醒回响「赤炎」的猫队十六号，与宋七的【爆燃】并称猫队双火。",
    greeting: "“宋七玩的是炸裂的「爆燃」，我玩的是烧尽一切的「赤炎」——看谁烧得更旺！”",
    choices: [
      { label: "双火联手在战斗里一定很炸裂！", reply: "“那是！你带着【爆燃】上场，灼烧伤害叠加起来连天级残影都扛不住！”" },
      { label: "在雨天怎么保持火焰不灭？", reply: "“胸口那股不服输的火不灭，赤炎就永远不会灭！”" }
    ],
    actionLabel: "赤炎切磋（声望 +10 · 代币 +10）",
    interaction: { kind: "standing", amount: 10, tokens: 10, reply: "邱十六燃起一簇赤炎向你致意：“猫队声望 +10，代币 +10！”" },
    hqSpot: { areaId: "hq_cat", x: 14, y: 7 }
  },
  {
    id: "mem:feng_shiqi",
    factionId: "cat_guild",
    name: "冯十七",
    echo: "回响【爆闪】",
    role: "猫队 · 十七号照明",
    bio: "因怕黑而觉醒回响「爆闪」的猫队十七号，能瞬间爆发耀眼光芒致盲强敌、驱散黑暗。",
    greeting: "“以前我最怕旧城环无星的夜，现在只要我发动「爆闪」，方圆百米亮如白昼！”",
    choices: [
      { label: "【爆闪】在人鼠北仓或暗巷超有用吧？", reply: "“晃瞎巡逻鼠和暗影的眼睛，趁机溜走或者反手破韧，百试百灵！”" },
      { label: "你喜欢亮堂堂的地方吗？", reply: "“喜欢！你用巧物在旧城环立起来的暖光路灯，我都远远看见了，真好看。”" }
    ],
    actionLabel: "强光闪耀（代币 +10）",
    interaction: { kind: "standing", amount: 8, tokens: 10, reply: "冯十七眨眼一笑：“送你 10 枚代币，多造几盏暖光路灯吧！”" },
    hqSpot: { areaId: "hq_cat", x: 12, y: 8 }
  },
  {
    id: "mem:ning_shiba",
    factionId: "cat_guild",
    name: "宁十八",
    echo: "回响【疯长】",
    role: "猫队 · 十八号植控",
    bio: "经历极度疼痛后觉醒回响「疯长」，能令接触到的植物瞬间疯狂生长，常与刘二十一搭档。",
    greeting: "“你的【茂木】和我的【疯长】很像呢——在这片灰烬废土上，草木才是最顽强的生命。”",
    choices: [
      { label: "【疯长】能用来催熟家园作物吗？", reply: "“当然！用【茂木】在你的农牧田里一点，麦子和浆果眨眼就能成熟收获！”" },
      { label: "你和刘二十一平时都在忙什么？", reply: "“我们在废弃监狱角落试着种夜光薄荷，绿意长出来后大家心情都好了很多。”" }
    ],
    actionLabel: "草木赠种（夜光薄荷种子 ×1）",
    interaction: { kind: "seed", seedId: "moon_mint", reply: "宁十八递给你一包「夜光薄荷种子 ×1」：“让旧城环再绿一点吧。”" },
    hqSpot: { areaId: "hq_cat", x: 2, y: 8 }
  },
  {
    id: "mem:yun_shijiu",
    factionId: "cat_guild",
    name: "云十九",
    echo: "回响【缄默】",
    role: "猫队 · 十九号消音",
    bio: "猫队十九号成员，回响「缄默」可在一定时间内隔绝空间声音，是潜行行动的绝佳掩护。",
    greeting: "“……（轻轻比了个噤声手势）在【缄默】的范围里，连暴雨敲打铁棚的声音都会安静下来。”",
    choices: [
      { label: "在喧闹的监狱里，你的【缄默】很受欢迎吧？", reply: "“嗯，大家想安稳睡一觉的时候，都会让我把牢房隔音。”" },
      { label: "【缄默】能挡住生肖的干扰吗？", reply: "“能隔绝杂音，让你更清楚地听见【灵闻】传来的真实波动。”" }
    ],
    actionLabel: "静谧时刻（夜光薄荷冷萃 ×1）",
    interaction: { kind: "drink", drinkId: "mint_brew", reply: "云十九安静地递给你一瓶「夜光薄荷冷萃 ×1」。" },
    hqSpot: { areaId: "hq_cat", x: 3, y: 7 }
  },
  {
    id: "mem:chou_ershi",
    factionId: "cat_guild",
    name: "仇二十",
    echo: "回响【劲风】",
    role: "猫队 · 二十号风行",
    bio: "猫队二十号成员，回响「劲风」能在一定范围内掀起强风，吹散红雾与毒雨。",
    greeting: "“沉雨黄门镇的酸雨下得真烦人！等第四章吹散东边雾港的浓雾，肯定少不了我的【劲风】！”",
    choices: [
      { label: "【劲风】也能用来吹开敌方攻击吗？", reply: "“没错，借风势偏折弹道、吹散迷雾，海港和悬崖铁桥上最吃香了！”" },
      { label: "你们猫队二十一个人真是卧虎藏龙啊！", reply: "“那当然，每一个人的回响都有独一无二的用处！”" }
    ],
    actionLabel: "借风助行（声望 +10 · 代币 +10）",
    interaction: { kind: "standing", amount: 10, tokens: 10, reply: "仇二十卷起一阵清风：“猫队声望 +10，代币 +10，祝你一路顺风！”" },
    hqSpot: { areaId: "hq_cat", x: 5, y: 8 }
  },
  {
    id: "mem:liu_ershiyi",
    factionId: "cat_guild",
    name: "刘二十一",
    echo: "回响【茂木】",
    role: "猫队 · 二十一号森语",
    bio: "猫队二十一号成员，与你同样拥有充满生机的回响「茂木」，梦想是让终焉之地长满森林。",
    greeting: "“你也有【茂木】！太好了——我一直觉得，只要我们在灰烬里种下足够多的花和树，终焉之地就不再冰冷。”",
    choices: [
      { label: "一起把旧城环种成森林家园吧！", reply: "“一言为定！在战斗里【茂木】还能用生机藤蔓回血降攻，又温柔又强！”" },
      { label: "作为二十一号，你是猫队最小的新人吗？", reply: "“虽然编号排在最后，但钱五和各位哥哥姐姐都特别照顾我！”" }
    ],
    actionLabel: "茂木珍种（萤火浆果种子 ×1）",
    interaction: { kind: "seed", seedId: "firefly_berry", reply: "刘二十一开心地送你一枚「萤火浆果种子 ×1」：“种在旧城环一定很好看！”" },
    hqSpot: { areaId: "hq_cat", x: 10, y: 8 }
  },
  // 尚未找回猫队记忆的散落故人（完成重聚任务后逐一入驻废弃监狱 hq_cat！）
  {
    id: "mem:qiao_jiajin",
    factionId: "cat_guild",
    name: "乔家劲",
    echo: "回响【破万法】",
    role: "猫队 · 二娃（重聚归队）",
    bio: "猫队绝对的武力天花板，讲义气、拳脚凌厉，回响「破万法」可硬生生击碎敌方规则与护盾。",
    greeting: "“靓仔，身手不错嘛！总觉得这片红雾和某个废弃监狱有点眼熟……算了不想了，先跟我练两手！”",
    choices: [
      { label: "你认识废弃监狱的「钱五」吗？", reply: "“钱五？听着有点耳熟……嘶，头有点疼。等我想起来再说，先接我一拳！”" },
      { label: "【破万法】到底有多强？", reply: "“管它什么护盾、幻象还是花里胡哨的领域，一拳轰碎就是了！”" }
    ],
    actionLabel: "与乔家劲实战切磋！（进入战斗）",
    interaction: { kind: "spar", enemyId: "duel:qiao_jiajin", reply: "乔家劲活动了一下手腕：“来吧！让我看看你能不能接住我的「破万法」！”" },
    hqSpot: { areaId: "hq_cat", x: 9, y: 3 },
    reunionRequired: true,
    mapSpot: { areaId: "rustyard", x: 16, y: 22 }
  },
  {
    id: "mem:zhang_tiantian",
    factionId: "cat_guild",
    name: "张甜甜",
    echo: "回响【巧物】",
    role: "猫队 · 三号工匠（重聚归队）",
    bio: "猫队三号精密机械专家，找回记忆后重返废弃监狱，为猫队打造各类机关与暖灯。",
    greeting: "“想起来了！我就是猫队三号张甜甜！废弃监狱里这些旧铁门，看我用「巧物」全给它改造成机关堡垒！”",
    choices: [
      { label: "欢迎回到废弃监狱，三号！", reply: "“嘿嘿，钱五还真一直帮我留着床位呢！以后需要机关箭匣和图纸尽管找我！”" },
      { label: "【巧物】在战斗里有什么窍门？", reply: "“早点架起自动箭匣，配合破韧和弹反，对面护盾根本扛不住！”" }
    ],
    actionLabel: "三号工匠补给（星露麦种子 ×1）",
    interaction: { kind: "seed", seedId: "starwheat", reply: "张甜甜递给你一袋「星露麦种子 ×1」：“拿回牧栏喂小鸡吧！”" },
    hqSpot: { areaId: "hq_cat", x: 2, y: 2 },
    reunionRequired: true
  },
  {
    id: "mem:li_shangwu",
    factionId: "cat_guild",
    name: "李尚武（李四）",
    echo: "回响【探囊】",
    role: "猫队 · 四号侦察（重聚归队）",
    bio: "猫队四号成员，找回记忆后重返废弃监狱，拥有「探囊」隔空取物与强悍生存力。",
    greeting: "“哈哈哈！老子李四回来了！钱五，快把藏起来的电玩代币交出来分红！”",
    choices: [
      { label: "李四，【探囊】怎么用最顺手？", reply: "“战斗里专偷对面叠起来的护盾，大世界隔空摸物件，绝了！”" },
      { label: "现在就差大娃陈俊南归位了！", reply: "“大娃那家伙命硬得很，等最危急的关头他肯定蹦出来替咱扛刀！”" }
    ],
    actionLabel: "四号顺手牵羊（代币 +16）",
    interaction: { kind: "standing", amount: 12, tokens: 16, reply: "李四笑嘻嘻递来一把代币：“猫队声望 +12，电玩代币 +16！”" },
    hqSpot: { areaId: "hq_cat", x: 13, y: 2 },
    reunionRequired: true
  },
  {
    id: "mem:chen_junnan",
    factionId: "cat_guild",
    name: "陈俊南",
    echo: "回响【替罪】",
    role: "猫队 · 大娃（全员团圆）",
    bio: "猫队灵魂核心大娃！在生死一瞬找回全部记忆、重归废弃监狱主位，有难他替兄弟扛！",
    greeting: "“老铁！大娃我陈俊南回来了！废弃监狱二十一个兄弟今天全员到齐——往后不管是生肖还是天龙，咱兄弟一起掀桌！”",
    choices: [
      { label: "欢迎回家，大娃！猫队二十一人全员团圆！", reply: "“少来肉麻那套哈哈！钱五快去咖啡馆端二十一杯拿铁，今天猫队全员团圆必须庆祝！”" },
      { label: "【替罪】以后可别再一个人硬扛了。", reply: "“安啦！现在有你、有二娃、有极道和天堂口一起并肩，咱们谁都不会再孤军奋战！”" }
    ],
    actionLabel: "大娃豪气庆功（声望 +25 · 代币 +25）",
    interaction: { kind: "standing", amount: 25, tokens: 25, reply: "陈俊南豪气拍桌：“二十一人全员团圆庆功！猫队声望 +25，电玩代币 +25！”" },
    hqSpot: { areaId: "hq_cat", x: 6, y: 3 },
    reunionRequired: true
  }
];

export type FactionMapNpc = {
  id: string;
  factionId: FactionId;
  name: string;
  title: string;
  badge: string;
  color: string;
  line: string;
  areaId: string;
  x: number;
  y: number;
  memberId?: string;
};

export function allFactionMapNpcsOf(areaId: string, reunitedCatMembers: string[] = []): FactionMapNpc[] {
  const reunited = new Set(reunitedCatMembers);
  const insideHq: FactionMapNpc[] = FACTION_MEMBERS
    .filter(m => m.hqSpot?.areaId === areaId && (!m.reunionRequired || reunited.has(m.id)))
    .map(m => {
      const f = FACTIONS[m.factionId];
      return {
        id: `hq:${m.id}`,
        factionId: m.factionId,
        name: `${m.name}（${m.echo}）`,
        title: `${f.name} · ${m.role}`,
        badge: f.badge,
        color: f.color,
        line: m.greeting,
        areaId: m.hqSpot!.areaId,
        x: m.hqSpot!.x,
        y: m.hqSpot!.y,
        memberId: m.id
      };
    });
  const roamers: FactionMapNpc[] = FACTION_MEMBERS
    .filter(m => m.mapSpot?.areaId === areaId)
    .map(m => {
      const f = FACTIONS[m.factionId];
      return {
        id: m.id,
        factionId: m.factionId,
        name: `${m.name}（${m.echo}）`,
        title: `${f.name} · ${m.role}`,
        badge: f.badge,
        color: f.color,
        line: m.greeting,
        areaId: m.mapSpot!.areaId,
        x: m.mapSpot!.x,
        y: m.mapSpot!.y,
        memberId: m.id
      };
    });
  return [...insideHq, ...roamers];
}

export function factionMapNpcAt(areaId: string, x: number, y: number, reunitedCatMembers: string[] = []): FactionMapNpc | null {
  return allFactionMapNpcsOf(areaId, reunitedCatMembers).find(n => n.x === x && n.y === y) ?? null;
}

export type FactionState = {
  activeFaction: FactionId | null;
  standing: Record<FactionId, number>;
  claimedBounties: string[];
  visitedMembers: string[];
  completedQuestActs: string[];
  reunitedCatMembers: string[];
  defeatedEnemies: string[];
  battlesWon: number;
};

export function createInitialFactions(): FactionState {
  return {
    activeFaction: null,
    standing: { jidao: 0, tiantangkou: 0, cat_guild: 0 },
    claimedBounties: [],
    visitedMembers: [],
    completedQuestActs: [],
    reunitedCatMembers: [],
    defeatedEnemies: [],
    battlesWon: 0
  };
}

/** Rank 1 (0-49), Rank 2 (50-119), Rank 3 (120+). */
export function factionRank(points: number): 1 | 2 | 3 {
  if (points >= 120) return 3;
  if (points >= 50) return 2;
  return 1;
}

export function factionNpcsOf(areaId: string): FactionDef[] {
  return FACTION_ORDER.map(id => FACTIONS[id]).filter(f => f.areaId === areaId);
}

export function factionNpcAt(areaId: string, x: number, y: number): FactionDef | null {
  return factionNpcsOf(areaId).find(f => f.x === x && f.y === y) ?? null;
}

export function pledgeFaction(state: FactionState, factionId: FactionId): FactionState {
  return { ...state, activeFaction: factionId };
}

export function claimFactionBounty(
  factions: FactionState,
  homestead: HomesteadState,
  bountyId: string,
  world: WorldState
): { factions: FactionState; homestead: HomesteadState; claimed: FactionBounty | null } {
  const bounty = FACTION_BOUNTIES.find(b => b.id === bountyId);
  if (!bounty || factions.claimedBounties.includes(bountyId)) {
    return { factions, homestead, claimed: null };
  }
  if (!bounty.check(world, homestead, factions.battlesWon)) {
    return { factions, homestead, claimed: null };
  }
  const nextFactions: FactionState = {
    ...factions,
    standing: {
      ...factions.standing,
      [bounty.factionId]: (factions.standing[bounty.factionId] ?? 0) + bounty.standingReward
    },
    claimedBounties: [...factions.claimedBounties, bountyId]
  };
  const nextHomestead = structuredClone(homestead);
  nextHomestead.arcadeTokens += bounty.tokenReward;
  if (bounty.drinkReward) {
    nextHomestead.drinks[bounty.drinkReward] = (nextHomestead.drinks[bounty.drinkReward] ?? 0) + 1;
  }
  if (bounty.seedReward) {
    nextHomestead.seeds[bounty.seedReward] = (nextHomestead.seeds[bounty.seedReward] ?? 0) + 2;
  }
  return { factions: nextFactions, homestead: nextHomestead, claimed: bounty };
}

export function interactWithFactionMember(
  factions: FactionState,
  homestead: HomesteadState,
  memberId: string
): {
  factions: FactionState;
  homestead: HomesteadState;
  reply: string;
  sparEnemyId?: string;
} {
  const member = FACTION_MEMBERS.find(m => m.id === memberId);
  if (!member) return { factions, homestead, reply: "" };
  const inter = member.interaction;
  if (inter.kind === "spar") {
    return { factions, homestead, reply: inter.reply, sparEnemyId: inter.enemyId };
  }
  const already = (factions.visitedMembers ?? []).includes(memberId);
  if (already) {
    return { factions, homestead, reply: `${member.name}笑着冲你点点头：“上次送你的东西收好，随时欢迎再来聊！”` };
  }
  const nextFactions: FactionState = {
    ...factions,
    visitedMembers: [...(factions.visitedMembers ?? []), memberId],
    standing: {
      ...factions.standing,
      [member.factionId]: (factions.standing[member.factionId] ?? 0) + (inter.kind === "standing" ? inter.amount : 10)
    }
  };
  const nextHomestead = structuredClone(homestead);
  if (inter.kind === "standing" && inter.tokens) {
    nextHomestead.arcadeTokens += inter.tokens;
  } else if (inter.kind === "drink") {
    nextHomestead.drinks[inter.drinkId] = (nextHomestead.drinks[inter.drinkId] ?? 0) + 1;
  } else if (inter.kind === "seed") {
    nextHomestead.seeds[inter.seedId] = (nextHomestead.seeds[inter.seedId] ?? 0) + 1;
  } else if (inter.kind === "fortune") {
    nextHomestead.arcadeTokens += 22;
  } else if (inter.kind === "blessing") {
    nextHomestead.catBlessing = true;
  }
  return { factions: nextFactions, homestead: nextHomestead, reply: inter.reply };
}
