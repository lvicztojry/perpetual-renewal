import type { CourseDefinition, CourseStep } from "./types";

// Browsing stays free, including inside the editor. Only persisted results count
// as practice; the guide never invokes scene creation or generation itself.
const read = (id: string, target: string, dialogue: string, instruction: string): CourseStep => ({
  id, target, kind: "read", policy: "free", dialogue: [dialogue], instruction,
  completion: { type: "confirm" }, capability: "open-scenes"
});

const steps: CourseStep[] = [
  { ...read("scenes-entry", "scenes-entry", "想在哪里，和谁，做些什么？我可以陪你认一认场景入口。", "打开场景目录；也可以随时暂停，之后从教程目录继续。"), kind: "navigate", arrivePath: "/scenes" },
  read("scenes-create", "scene-create", "已有的场景可以直接返回。今天若想试着创造一个新的，就从这里开始。", "主动打开场景编辑器；教程不会改动或覆盖已有场景。"),
  read("scenes-template", "scene-template", "样板只是帮你起笔，采用与否、怎么改，都由你决定。", "看看模板，也可以完全自己写；没有固定任务。"),
  read("scenes-name", "scene-name", "给这个地方取个你认得的名字。", "写下场景名称。"),
  read("scenes-description", "scene-description", "把想去的地方、眼前的物件和相处愿望说清楚就好。", "按自己的意思描绘场景，不必写成长篇设定。"),
  { ...read("scenes-participants", "scene-participants", "邀请你已经创造的人物，一位或两位都可以。来到这里，不代表他们自动记得你未曾告诉他们的往事。", "选择已有的 1—2 位人物；还没有人物时，可先去人物课程，或跳过实操。"), requires: "companion" },
  { ...read("scenes-preview", "scene-preview", "先看看这个地方和同行的人，哪里不合意，还可以回去改。", "主动打开预览，核对描述与人物。预览还没有创造场景。"), kind: "review" },
  { id: "scenes-confirm", target: "scene-confirm-create", kind: "action", policy: "free", dialogue: ["只有你确认发动生生不息，才是在创造场景。成功保存后，钟声与显示屏会回应这次发动。"], instruction: "愿意时亲自确认创造；取消或失败都不会算作完成，也可以跳过这一步。", completion: { type: "evidence", kind: "scene-created" }, capability: "open-scenes" },
  read("scenes-workspace", "scene-workspace", "这里的相处由你和人物继续，没有预设结局。返回已有场景和普通交谈都不会再次敲钟。", "看看场景与实际经历；创建后的场景可从目录重新打开。"),
  { ...read("scenes-input", "scene-input", "说句话、描述行动，或观察眼前已有的物件，都可以。", "相处需要先配置可用模型；模型未就绪时可以先去模型课程，或暂停、跳过实操。"), kind: "input" },
  { id: "scenes-send", target: "scene-send", kind: "action", policy: "free", dialogue: ["你愿意时再发出去。等人物的回应真正完成，这一步才算亲自试过。"], instruction: "亲自发送一轮。模型失败或仍在等待回复时不会记为完成，可重试、跳过或暂停教程。", completion: { type: "evidence", kind: "scene-turn" }, capability: "open-scenes" },
  read("scenes-pause", "scene-pause", "想暂别时可以暂停，已经发生的经历会留在场景里。", "认识暂停入口，是否现在暂停由你决定。"),
  read("scenes-resume", "scene-resume", "下次回来是继续相处，不是重新创造，也不会再敲钟。", "认识恢复入口；暂停后可从场景目录返回，无需再次创造。"),
  { ...read("scenes-review", "scene-review", "回顾只该写下实际发生的事。安静坐一会儿，也不必补出一段故事。", "主动打开回顾，核对真实经历；尚未确认的内容只留在场景里。"), kind: "review" },
  { id: "scenes-remember", target: "scene-remember", kind: "action", policy: "free", dialogue: ["愿意被往后记起的部分，再亲自确认记住。只有参与并有权知道的人物会获得这段共同经历。"], instruction: "确认记住，或跳过这一步、只保留场景历史。失败不会算作已经记住。", completion: { type: "evidence", kind: "scene-memory" }, capability: "open-scenes" },
  { id: "scenes-end", kind: "story", policy: "free", dialogue: ["创造和相处都由你作主。以后想继续，去场景目录找回这个地方就好。"], instruction: "完成本段讲解，随时可以从教程目录重看。", completion: { type: "confirm" }, next: null }
];
steps.forEach((step, index) => { step.next = steps[index + 1]?.id ?? null; });

export const scenesCourse: CourseDefinition = {
  id: "scenes", title: "创造场景与共同经历", chapterTitle: "场景 · 相处", contentVersion: 1, mode: "course",
  prerequisite: "可先自由浏览；邀请需要已有 1—2 位人物，相处需要可用模型。可先学习「认识人物」与「模型连接」。",
  fallbackCopy: "没有人物或模型也可先认路；实操可跳过或暂停，之后从目录继续。",
  steps
};
