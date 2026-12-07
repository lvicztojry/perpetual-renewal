/**
 * Canon 《十日终焉》 Organization Story Questlines (三大组织原著传说任务线).
 *
 * Pure & deterministic — drives:
 *   1. 天堂口《良人王的讲台》(3 Acts)
 *   2. 极道《暗子与因果 · 极道万岁》(3 Acts)
 *   3. 猫队《废弃监狱的空床位 · 寻回前四号》(4 Acts, dynamically moves
 *      乔家劲 / 张甜甜 / 李尚武 / 陈俊南 into `hq_cat` upon completion!)
 */
import type { CombatConsumableId } from "./combat";
import type { FactionId, FactionState } from "./factions";
import type { CropId, HomesteadState } from "./homestead";
import type { WorldState } from "./types";

export type FactionQuestAct = {
  id: string;
  factionId: FactionId;
  actNumber: number;
  title: string;
  objective: string;
  requirementHint: string;
  waypoint: { areaId: string; x: number; y: number; label: string };
  speaker: string;
  speakerRole: string;
  lines: string[];
  choices: [
    { label: string; reply: string },
    { label: string; reply: string }
  ];
  standingReward: number;
  tokenReward: number;
  drinkReward?: CombatConsumableId;
  seedReward?: CropId;
  /** Cat Squad members who recover their memories & move into `hq_cat` upon completing this act. */
  reuniteMembers?: string[];
  /** Optional sparring battle button shortcut for this act. */
  battleEnemyId?: string;
  checkReady: (world: WorldState, factions: FactionState) => boolean;
};

export const FACTION_QUEST_ACTS: FactionQuestAct[] = [
  // ==================== 🕊️ 天堂口《良人王的讲台》（废弃学校） ====================
  {
    id: "ttk-1-flyer",
    factionId: "tiantangkou",
    actNumber: 1,
    title: "第一幕 · 废弃教学楼的试探",
    objective: "循着“3600 颗道离开终焉之地”的传闻踏入废弃学校 (29, 22)，通过盘查并直面楚天秋",
    requirementHint: "需要：踏入过「天堂口 · 废弃学校」或点亮至少 1 座锚点",
    waypoint: { areaId: "oldcity", x: 29, y: 22, label: "天堂口 · 废弃学校入口" },
    speaker: "楚天秋",
    speakerRole: "天堂口首领 · 【癫人】",
    lines: [
      "能绕过门口张山的盘查、又没被云瑶的试探吓退，直接推开这间大教室的门……你比我想象的更冷静。",
      "外面都在传，只要天堂口集齐三千六百颗「道」，就能带所有人离开终焉之地。你专程摸进这栋废弃教学楼，是真信了这套说辞，还是来试探我这个所谓「良人王」的深浅？",
      "别急着表忠心——在这座城里，聪明人之间从不谈盲信，只谈筹码。告诉我，你凭什么站到讲台对面？"
    ],
    choices: [
      { label: "三千六百颗道未必是出口，但你我眼前共同的敌人都是十二生肖。", reply: "楚天秋推了推眼镜，眼底闪过一丝戒备与兴味：“呵……好敏锐的直觉。既如此，我们暂时不必互亮底牌，先看看你的棋步。”" },
      { label: "我既不甘心当棋子，也不会袖手旁观。", reply: "楚天秋轻轻叩响黑板：“有野心却不盲目，很好。天堂口欢迎清醒而危险的合作者。”" }
    ],
    standingReward: 25,
    tokenReward: 15,
    checkReady: w => w.rooms.some(r => r.templateId === "hq_tiantangkou") || w.anchors.length >= 1
  },
  {
    id: "ttk-2-trial",
    factionId: "tiantangkou",
    actNumber: 2,
    title: "第二幕 · 天行健的试金石",
    objective: "接受副首领张山的实战考核，在「回响战斗」中赢得至少 1 场胜利",
    requirementHint: "需要：在「战斗」中赢得至少 1 场外域遭遇或生肖切磋",
    waypoint: { areaId: "hq_tiantangkou", x: 4, y: 4, label: "废弃学校 · 张山" },
    speaker: "张山",
    speakerRole: "天堂口副首领 · 【天行健】",
    lines: [
      "楚首领看好你的眼光，但我张山只认实打实的本事。天行健，君子以自强不息——护不住身后人的理想只是空话。",
      "刚才那场回响战斗我看到了，你对弹反时机和回响配招的把握很稳。金元勋那边已经把你的跃迁权限登记好了。"
    ],
    choices: [
      { label: "多谢张山副首领指点！", reply: "张山颔首：“收下这份补给，下回遇到硬茬，记得开局用护盾稳住阵脚。”" },
      { label: "天堂口接下来打算怎么对付天级生肖？", reply: "张山沉声道：“楚首领在等一个能并肩落子的盟友——我想你已经够格了。”" }
    ],
    standingReward: 35,
    tokenReward: 20,
    drinkReward: "latte_focus",
    battleEnemyId: "enc:station_stalker",
    checkReady: (_w, f) => f.battlesWon >= 1
  },
  {
    id: "ttk-3-ally",
    factionId: "tiantangkou",
    actNumber: 3,
    title: "第三幕 · 亦敌亦友的棋手",
    objective: "点亮至少 3 座锚点并回到废弃学校讲台，与楚天秋缔结平等同盟",
    requirementHint: "需要：累计点亮至少 3 座传送锚点",
    waypoint: { areaId: "hq_tiantangkou", x: 6, y: 2, label: "废弃学校讲台 · 楚天秋" },
    speaker: "楚天秋",
    speakerRole: "天堂口首领 · 【癫人】",
    lines: [
      "三座以上的锚点已经在你的回响下连成网络，连赵海博都称赞你重构旧城的手法。",
      "既然你不肯做天堂口的棋子，那就以平等棋手的身份坐到这张棋盘对面吧。在真正直面神明与天龙之前——",
      "天堂口的大门、废弃学校的讲台，永远为你敞开。"
    ],
    choices: [
      { label: "成交，但若你越过底线，我也会亲手掀翻棋盘。", reply: "楚天秋大笑出声：“求之不得！这才是值得我楚天秋认真对待的对手与盟友！”" },
      { label: "一起走到终焉的第十一天吧。", reply: "楚天秋望向窗外微亮的天幕：“好，让我们看看那一天究竟藏着什么。”" }
    ],
    standingReward: 50,
    tokenReward: 30,
    drinkReward: "latte_focus",
    seedReward: "moon_mint",
    checkReady: w => w.anchors.length >= 3
  },

  // ==================== 🔥 极道《暗子与因果 · 极道万岁》 ====================
  {
    id: "jidao-1-code",
    factionId: "jidao",
    actNumber: 1,
    title: "第一幕 · 恶名之外的单线暗号",
    objective: "循着隐秘暗号踏入外域一「极道 · 暗线接头室」(44, 24)，接受极道单线筛查",
    requirementHint: "需要：踏入过外域一「锈铁仓库区」或「极道 · 暗线接头室」",
    waypoint: { areaId: "rustyard", x: 44, y: 24, label: "极道 · 暗线接头室入口" },
    speaker: "江若雪",
    speakerRole: "极道核心 · 【因果】",
    lines: [
      "站住，手离开门框。外头的人都骂「极道」是一群阻挠集道、散播绝望的疯子——你明知我们恶名在外，却还敢顺着暗号找来这间暗室？",
      "极道从不收庸人，也没有公开的总舵。所有成员皆具回响、平日单线潜伏互不相识，一人暴露绝不牵连同伴。",
      "老孙和陆潇潇暗中观察了你好几天，我的【因果】也在你身上看到了不屈的死线——若你能承受这份恶名，再迈进北桌去见燕知春统领。"
    ],
    choices: [
      { label: "既然你们在暗中积蓄反抗之力，恶名我不在乎。", reply: "江若雪目光微敛，缓缓松开戒备：“够清醒。记住极道铁律——不问来路，只看归途。去见燕统领吧。”" },
      { label: "你们阻挠集齐 3600 颗道，究竟在等什么？", reply: "江若雪压低声音：“等一个能亲手砸碎那口巨钟的时机——具体的话，由燕知春亲自告诉你。”" }
    ],
    standingReward: 30,
    tokenReward: 15,
    checkReady: w => w.rooms.some(r => r.templateId === "rustyard" || r.templateId === "hq_jidao")
  },
  {
    id: "jidao-2-spark",
    factionId: "jidao",
    actNumber: 2,
    title: "第二幕 · 白羊留下的火种",
    objective: "在锈铁仓库区通关「地羊 · 说谎者之桌」（或觉醒【爆燃】），听燕知春讲述极道起源",
    requirementHint: "需要：通关「地羊 · 说谎者之桌」或觉醒回响【爆燃】",
    waypoint: { areaId: "hq_jidao", x: 7, y: 2, label: "暗线接头室 · 燕知春" },
    speaker: "燕知春",
    speakerRole: "极道之王",
    lines: [
      "你能掀翻地羊的桌子，甚至引燃了【爆燃】的余烬……难怪江若雪的因果线一直在你身上震颤。",
      "实话告诉你吧：极道并非凭空诞生。很久以前，一位自称「白羊」的人在我潜意识里埋下了记忆锚点与反抗的火种。",
      "只要那口巨钟还悬在头顶、生肖还在把人当作蝼蚁戏弄，极道的暗线就绝不会断。"
    ],
    choices: [
      { label: "这簇火种，我也会一起接下去。", reply: "燕知春眼中闪过一丝炽热：“好。从今天起，你不再是外围暗子，而是极道的执棋手。”" },
      { label: "那位「白羊」现在在哪里？", reply: "燕知春望向暗室尽头：“也许就在某场轮回的棋局里，等着我们亲手把规则砸碎。”" }
    ],
    standingReward: 40,
    tokenReward: 25,
    seedReward: "firefly_berry",
    checkReady: w => (w.clearedGames ?? []).includes("rustyard:di_goat") || w.abilities.includes("blaze")
  },
  {
    id: "jidao-3-oath",
    factionId: "jidao",
    actNumber: 3,
    title: "第三幕 · 誓言：极道万岁",
    objective: "赢得至少 2 场回响战斗，与燕知春、江若雪一同立下终局誓言",
    requirementHint: "需要：累计赢得至少 2 场回响战斗",
    waypoint: { areaId: "hq_jidao", x: 7, y: 2, label: "暗线接头室 · 燕知春" },
    speaker: "燕知春",
    speakerRole: "极道之王",
    lines: [
      "外域的巡逻机傀已经被我们清开了一条血路。回头看看旧城环北面那条断轨——终有一天，那辆列车会再次轰鸣启程。",
      "“我们注定要登上那辆死亡的列车，那是我们的起点，也终将是我们的终点——”",
      "燕知春与老孙、陆潇潇、江若雪齐声举起火光：“各位，极道万岁！！”"
    ],
    choices: [
      { label: "极道万岁！！", reply: "整间暗室仿佛都在回响着这句誓言。你感受到胸口信念沸腾，极道全员已与你生死同盟！" },
      { label: "下一站，我们一起登上那辆列车！", reply: "燕知春微微一笑：“一言为定。待北面断轨修通之日，极道全员随你登车！”" }
    ],
    standingReward: 55,
    tokenReward: 35,
    drinkReward: "berry_tart",
    battleEnemyId: "enc:rust_golem",
    checkReady: (_w, f) => f.battlesWon >= 2
  },

  // ==================== 🐈‍⬛ 猫队《废弃监狱的空床位 · 寻回前四号》 ====================
  {
    id: "cat-1-beds",
    factionId: "cat_guild",
    actNumber: 1,
    title: "第一幕 · 废弃监狱的生死谈判",
    objective: "面对天级与神兽的威胁，踏入沉雨黄门镇「猫队 · 废弃监狱」(24, 34) 与钱五正面谈判",
    requirementHint: "需要：踏入过沉雨黄门镇或「猫队 · 废弃监狱」",
    waypoint: { areaId: "rainport", x: 24, y: 34, label: "猫队 · 废弃监狱入口" },
    speaker: "钱五（钱多多）",
    speakerRole: "猫队 · 五号核心",
    lines: [
      "周六，把门锁死！——外来的，胆子不小啊，竟敢直接摸进我们猫队盘踞的废弃监狱？",
      "我们这群人从建队那天起，就只奔着一个死局去的：猎杀高高在上的神兽与天级生肖！不靠谁施舍，也不需要怕死的软骨头。",
      "不过你刚才提到神兽的规则漏洞，倒有点意思……看见角落空着的四张铁床了吗？若你真有本事帮我们寻回失散的前四号兄弟，猫队十七条命，以后和你并肩押上！"
    ],
    choices: [
      { label: "单打独斗杀不了神兽，我帮你们把前四号全接回来！", reply: "钱五眼神一凛，随即咧嘴一笑：“好！有种！周六刚打探到，锈铁仓库区有个使【破万法】的粤语猛人，十有八九就是二娃乔家劲！”" },
      { label: "这四张空床，是留给谁的？", reply: "钱五低头摩挲着胸口旧徽章：“大娃陈俊南、二娃乔家劲、三号张甜甜、四号李尚武——只要把他们找回来，猫队才算真正齐整！”" }
    ],
    standingReward: 25,
    tokenReward: 15,
    checkReady: w => w.rooms.some(r => r.templateId === "rainport" || r.templateId === "hq_cat")
  },
  {
    id: "cat-2-qiao",
    factionId: "cat_guild",
    actNumber: 2,
    title: "第二幕 · 唤醒二娃：乔家劲",
    objective: "在「回响战斗」中与乔家劲（【破万法】）切磋并取胜，震醒他的猫队记忆！",
    requirementHint: "需要：在回响战斗中战胜「乔家劲（猫队 · 二娃）」",
    waypoint: { areaId: "rustyard", x: 16, y: 22, label: "锈铁仓库区 · 乔家劲" },
    speaker: "乔家劲",
    speakerRole: "猫队 · 二娃【破万法】",
    lines: [
      "好拳脚！！这一记弹反震得我脑子嗡的一声……等等，废弃监狱、钱五、宋七、大娃……",
      "嘶——我想起来了！！我乔家劲是猫队二娃！难怪刚才一见你就觉得亲切！",
      "走走走，马上跟我回沉雨镇的废弃监狱见钱五——二娃归队了！！"
    ],
    choices: [
      { label: "欢迎归队，二娃！", reply: "乔家劲爽朗大笑：“以后谁敢动你，先问过我的【破万法】！（乔家劲现已正式入驻废弃监狱！）”" },
      { label: "快回去吧，钱五一直留着你的床位呢！", reply: "乔家劲拍拍胸口：“哈哈，就知道钱五那小子最讲义气！（乔家劲现已正式入驻废弃监狱！）”" }
    ],
    standingReward: 45,
    tokenReward: 30,
    reuniteMembers: ["mem:qiao_jiajin"],
    battleEnemyId: "duel:qiao_jiajin",
    checkReady: (_w, f) => (f.defeatedEnemies ?? []).includes("duel:qiao_jiajin")
  },
  {
    id: "cat-3-san-si",
    factionId: "cat_guild",
    actNumber: 3,
    title: "第三幕 · 巧物与探囊：三号与四号归队",
    objective: "觉醒【巧物】与【探囊】并通关沉雨镇「人猪 · 贪婪天平」，迎回张甜甜与李四！",
    requirementHint: "需要：已觉醒【巧物】【探囊】并通关「人猪 · 贪婪天平」",
    waypoint: { areaId: "rainport", x: 26, y: 42, label: "雨巷赌坊 · 人猪" },
    speaker: "张甜甜 & 李尚武（李四）",
    speakerRole: "猫队 · 三号【巧物】 & 四号【探囊】",
    lines: [
      "张甜甜盯着你手中的【巧物】齿轮忽然红了眼眶：“这个结构……是猫队废弃监狱的门锁！我是三号张甜甜！”",
      "一旁顺手从赌坊摸回一袋代币的李尚武（李四）也一拍脑门：“靠！我用【探囊】摸东西的习惯，原来就是当年跟大娃钱五混的时候练出来的！”",
      "钱五在监狱门口迎了上来：“太好了！二娃、三号、四号全回来了——现在整间废弃监狱，就只差最后一张床位了！”"
    ],
    choices: [
      { label: "三号、四号，欢迎回家！", reply: "两人齐声笑道：“废弃监狱又热闹起来了！（张甜甜、李尚武现已正式入驻废弃监狱！）”" },
      { label: "最后一张床位，是留给大娃陈俊南的吧？", reply: "钱五点点头：“没错，大娃肯定就在最凶险的局里等着和我们重逢！”" }
    ],
    standingReward: 50,
    tokenReward: 35,
    seedReward: "moon_mint",
    reuniteMembers: ["mem:zhang_tiantian", "mem:li_shangwu"],
    checkReady: w =>
      w.abilities.includes("craft") &&
      w.abilities.includes("snatch") &&
      (w.clearedGames ?? []).includes("rainport:ren_pig")
  },
  {
    id: "cat-4-dawa",
    factionId: "cat_guild",
    actNumber: 4,
    title: "第四幕 · 大娃归位：陈俊南",
    objective: "在回响战斗中击败「天羊 · 终焉残影」（或通关地马），迎接大娃陈俊南重归废弃监狱！",
    requirementHint: "需要：在战斗中击败「天羊 · 终焉残影」或通关「地马 · 雨夜折返跑」",
    waypoint: { areaId: "hq_cat", x: 5, y: 3, label: "废弃监狱主位 · 大娃归位" },
    speaker: "陈俊南",
    speakerRole: "猫队 · 大娃【替罪】",
    lines: [
      "一道身影在最危急的关头横身挡在你面前，【替罪】的红光替你硬生生吃下雷击——",
      "那人甩了甩发麻的手臂，嘴角咧开一个极其欠揍却又让人瞬间安心的笑容：“老铁！刚才那一瞬间我全想起来了！”",
      "“废弃监狱、钱五、二娃乔家劲、张甜甜、李四、宋七……大娃陈俊南回来了！！四张空床位今天全住满，猫队全员集结完毕！！”"
    ],
    choices: [
      { label: "欢迎归队，大娃！猫队全员团圆！", reply: "陈俊南一把揽过你的肩膀：“走，回废弃监狱摆大桌！往后终焉之地谁也拦不住咱们！（陈俊南现已正式入驻废弃监狱！）”" },
      { label: "有你在，这场终焉游戏我们赢定了！", reply: "陈俊南哈哈大笑：“那必须的！有难大娃替你扛！（陈俊南现已正式入驻废弃监狱！）”" }
    ],
    standingReward: 70,
    tokenReward: 50,
    drinkReward: "berry_tart",
    battleEnemyId: "duel:tian_goat_echo",
    reuniteMembers: ["mem:chen_junnan"],
    checkReady: (w, f) =>
      (f.defeatedEnemies ?? []).includes("duel:tian_goat_echo") ||
      (w.clearedGames ?? []).includes("rainport:di_horse")
  }
];

export function questActsOf(factionId: FactionId): FactionQuestAct[] {
  return FACTION_QUEST_ACTS.filter(a => a.factionId === factionId);
}

export function currentActOf(factionId: FactionId, factions: FactionState): FactionQuestAct | null {
  const done = new Set(factions.completedQuestActs ?? []);
  return questActsOf(factionId).find(a => !done.has(a.id)) ?? null;
}

export function completeFactionQuestAct(
  factions: FactionState,
  homestead: HomesteadState,
  actId: string,
  world: WorldState
): { factions: FactionState; homestead: HomesteadState; act: FactionQuestAct | null } {
  const act = FACTION_QUEST_ACTS.find(a => a.id === actId);
  if (!act) return { factions, homestead, act: null };
  const done = factions.completedQuestActs ?? [];
  if (done.includes(actId)) return { factions, homestead, act: null };
  // Previous acts in the same faction must be completed first
  const prevActs = questActsOf(act.factionId).filter(a => a.actNumber < act.actNumber);
  if (prevActs.some(p => !done.includes(p.id))) return { factions, homestead, act: null };
  if (!act.checkReady(world, factions)) return { factions, homestead, act: null };

  const nextReunited = new Set(factions.reunitedCatMembers ?? []);
  for (const mid of act.reuniteMembers ?? []) nextReunited.add(mid);

  const nextFactions: FactionState = {
    ...factions,
    standing: {
      ...factions.standing,
      [act.factionId]: (factions.standing[act.factionId] ?? 0) + act.standingReward
    },
    completedQuestActs: [...done, actId],
    reunitedCatMembers: [...nextReunited]
  };
  const nextHomestead = structuredClone(homestead);
  nextHomestead.arcadeTokens += act.tokenReward;
  if (act.drinkReward) {
    nextHomestead.drinks[act.drinkReward] = (nextHomestead.drinks[act.drinkReward] ?? 0) + 1;
  }
  if (act.seedReward) {
    nextHomestead.seeds[act.seedReward] = (nextHomestead.seeds[act.seedReward] ?? 0) + 2;
  }
  return { factions: nextFactions, homestead: nextHomestead, act };
}
