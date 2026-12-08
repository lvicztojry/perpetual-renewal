/**
 * Living World Resident NPCs summoned via 【生生不息】 in restored areas.
 *
 * Pure data module — no React/DOM/Node imports. Residents bring warmth and daily
 * life to the restored core of Old City without occupying a Companion slot.
 */

export type ResidentNpcId = "teahouse_keeper" | "watchmaker" | "lamplighter" | "busker";

export type ResidentNpc = {
  id: ResidentNpcId;
  name: string;
  role: string;
  templateId: "oldcity";
  x: number;
  y: number;
  /** Emits a warm lantern halo at their stall/post. */
  glow?: boolean;
  /** Short intro shown in the summon panel. */
  summary: string;
  /** Default ambient lines by time mood. */
  lines: {
    dusk: string;
    night: string;
    dawn: string;
  };
  /** Special line when the player brings a following companion. */
  withCompanionLine: string;
  /** Special line when the city's renewal score is high (>= 0.4). */
  renewedLine: string;
};

export const RESIDENT_NPCS: ResidentNpc[] = [
  {
    id: "teahouse_keeper",
    name: "阿伯",
    role: "巨钟广场茶摊掌柜",
    templateId: "oldcity",
    x: 31,
    y: 23,
    glow: true,
    summary: "在巨钟南侧支起一只小炭炉和热茶摊，给过路人留一盏暖光。",
    lines: {
      dusk: "暮色落下来了，刚沏好的粗茶还烫着，坐下来歇口气再往外走吧。",
      night: "夜里的灰烬凉得很，只要炭炉不灭，这广场就不算彻底冷清。",
      dawn: "晨雾还没散呢，第一壶水刚开，闻着茶香总觉得今天会是个好日子。"
    },
    withCompanionLine: "哟，带朋友一起来的？正好，我多备了两只粗陶碗，热茶管够！",
    renewedLine: "广场边上长出草木、亮起灯以后，这茶摊倒真像从前老街口的样子了。"
  },
  {
    id: "watchmaker",
    name: "老陈",
    role: "车站前修表匠",
    templateId: "oldcity",
    x: 43,
    y: 13,
    summary: "守在旧车站外头的石板路边，专修停摆的怀表和旧机械零件。",
    lines: {
      dusk: "这儿的时间停了太久，但我总觉得只要齿轮还在转，人就还能往前走。",
      night: "借着站台那点亮光，正好把这枚发条上紧。你去外头探路可要当心。",
      dawn: "早上听见远处隐约有风穿过铁轨的声音——外域那边怕是还藏着不少旧局。"
    },
    withCompanionLine: "有人搭把手就是不一样，外头那些锈死的门和机关，一个人硬扛可吃亏。",
    renewedLine: "你把旧城打理得越来越像家了，连我这把老骨头都跟着精神不少。"
  },
  {
    id: "lamplighter",
    name: "小禾",
    role: "西阶守灯人",
    templateId: "oldcity",
    x: 10,
    y: 22,
    glow: true,
    summary: "在西阶石板路口照看街灯，为往返旧城广场与旧城环的人引路。",
    lines: {
      dusk: "每到黄昏我就把西阶这几盏灯擦一遍，免得从广场过来的人踩空台阶。",
      night: "你看，只要锚点和路灯一盏盏亮起来，灰烬里也能走出一条亮堂的路。",
      dawn: "天快亮了，灯芯还剩半截。听说南岸水渠和断轨月台那边藏着不少旧物。"
    },
    withCompanionLine: "你们俩走在一块儿的影子被路灯拉得好长，看着真让人安心。",
    renewedLine: "风里不再全是焦灰味了，刚才还闻到了青草和野花的味道！"
  },
  {
    id: "busker",
    name: "阿弦",
    role: "候车亭琴师",
    templateId: "oldcity",
    x: 58,
    y: 22,
    summary: "靠在东面候车亭旁弹着一把旧木琴，用温和的调子驱散废土的寂静。",
    lines: {
      dusk: "这把琴缺了一根弦，但弹些老调子还够用。听会儿曲子再走？",
      night: "夜深时琴声能传到水渠那边。有人听见声音，就知道这里还住着人。",
      dawn: "早安！刚谱了一小段轻快的调子，送给还在终焉之地里往前走的人。"
    },
    withCompanionLine: "难得有两位听众并肩站在候车亭前，这段合弦就当送给你们的啦。",
    renewedLine: "听见风吹过新长出来的树叶声了吗？现在连风都在替我伴奏。"
  }
];

export function residentById(id: string): ResidentNpc | null {
  return RESIDENT_NPCS.find(r => r.id === id) ?? null;
}

export function residentsOf(templateId: string): ResidentNpc[] {
  return RESIDENT_NPCS.filter(r => r.templateId === templateId);
}

export function residentAt(templateId: string, x: number, y: number): ResidentNpc | null {
  return RESIDENT_NPCS.find(r => r.templateId === templateId && r.x === x && r.y === y) ?? null;
}
