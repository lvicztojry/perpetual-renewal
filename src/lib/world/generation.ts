import { randomUUID } from "node:crypto";
import { createUserLlmProvider } from "@/lib/llm/user-provider";
import { LlmProviderError, type LlmProvider, type LlmMessage } from "@/lib/llm/types";
import { recordModelUsage } from "@/lib/usage";
import { normalizeSocialChatReplyContent } from "@/lib/chat/reply-format";
import { redactSensitiveResponseText } from "@/lib/http/response-safety";
import { buildSafetyBoundaryReply, checkRelationshipSafety } from "@/lib/relationship/safety";
import type { WorldPerson } from "./repository";
import { itemLabel, type StoredWorld, type WorldActorAction, type WorldActorEmote, type WorldEvent } from "./types";
import { failure, object, text } from "./validation";

export type WorldReply = {
  companionId: string;
  name: string;
  content: string;
  narration?: string;
  action?: WorldActorAction | null;
};
export type WorldGenerated = {
  content: string;
  narration: string;
  action?: WorldActorAction | null;
};
export type GenerationDependencies = {
  provider?: LlmProvider;
  createProvider?: typeof createUserLlmProvider;
  recordUsage?: typeof recordModelUsage;
};

const clean = (v: string, max: number) => (redactSensitiveResponseText(v) ?? "").slice(0, max);
const VALID_EMOTES = new Set<WorldActorEmote>(["heart", "note", "dots", "spark"]);

export function validateActorAction(value: unknown): WorldActorAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const type = typeof row.type === "string" ? row.type : "";
  switch (type) {
    case "come_here":
    case "follow":
    case "stay":
    case "meal":
    case "leave":
      return { type };
    case "move_to": {
      const target = typeof row.target === "string" ? row.target.trim().slice(0, 48) : "";
      return target ? { type: "move_to", target } : null;
    }
    case "emote": {
      const emote = typeof row.emote === "string" ? row.emote as WorldActorEmote : null;
      return emote && VALID_EMOTES.has(emote) ? { type: "emote", emote } : null;
    }
    default:
      return null;
  }
}

/** Only real, already-happened world facts are handed to the model. */
export function buildWorldContext(
  userId: string,
  world: StoredWorld,
  person: WorldPerson,
  request: string,
  options: { remote?: boolean } = {}
): LlmMessage[] {
  if (world.userId !== userId || person.userId !== userId) throw failure();
  const actor = world.actors.find(a => a.companionId === person.id && a.roomId === world.roomId) ?? null;
  if (!actor && !options.remote) throw failure();
  const room = world.rooms.find(r => r.id === world.roomId);
  const recent = world.events
    .filter(e => e.roomId === world.roomId && (e.companionIds ? e.companionIds.includes(person.id) : e.kind !== "talked"))
    .slice(-6)
    .map(e => clean(e.text, 300));
  const nearbyObjects = world.objects
    .filter(o => o.roomId === world.roomId)
    .slice(0, 12)
    .map(o => ({ itemId: o.itemId, name: itemLabel(o.itemId) }));
  const data = {
    place: room?.name ?? "旧城的一角",
    presentHere: Boolean(actor),
    actorMode: actor?.mode ?? "away",
    nearbyObjects,
    self: {
      id: person.id, name: person.name, relationshipKind: person.relationshipKind, customKind: person.customKind,
      personality: person.personality.slice(0, 8).map(s => clean(s, 80)), speakingStyle: clean(person.speakingStyle, 1500),
      background: clean(person.background ?? "", 1200), boundaries: clean(person.boundaries ?? "", 600),
      userAddress: person.userAddress, companionAddress: person.companionAddress
    },
    here: world.actors.filter(a => a.roomId === world.roomId).map(a => a.companionId),
    recentFacts: recent,
    userAction: clean(request, 800)
  };
  const system: LlmMessage = {
    role: "system",
    content: [
      "你是终焉之地里被用户创造出来的一位人物。保持 self 的人格、语气、边界与知情权限，只依据这里已经发生的事实回应。",
      "若 presentHere 为 false，说明用户正在远处呼唤你过去；若你愿意赴约，请在 action 中返回 {\"type\":\"come_here\"} 或 {\"type\":\"follow\"}。",
      "不要替用户说话、行动或同意亲密接触，不编造共同过去，不新增人物、物件或能力，不敲钟、不宣告能力发动。旁白只写可感知的变化。",
      "返回严格 JSON：{content:string, narration:string, action?:object|null}；content 是你唯一一条回复，最多 500 字；旁白可空，最多 300 字。",
      "可选 action 仅限以下白名单（不需要移动或动作时填 null）：",
      "- {\"type\":\"come_here\"} 走到用户身边（或在远处呼唤时来到此地）",
      "- {\"type\":\"follow\"} 跟着用户一起走",
      "- {\"type\":\"stay\"} 留在原地等待",
      "- {\"type\":\"move_to\",\"target\":\"lamp|bench|table|bed|shelf|lampStand|clockTower|carriage|yellowDoor|deadScreen|anchor\"} 走近当前场景的物件或地标",
      "- {\"type\":\"meal\"} 在自建房间木桌旁一起吃饭",
      "- {\"type\":\"emote\",\"emote\":\"heart|note|dots|spark\"} 头顶轻表情气泡",
      "- {\"type\":\"leave\"} 道别并离开当前房间"
    ].join("\n")
  };
  return [system, { role: "user", content: JSON.stringify(data) }];
}

export function validateWorldGenerated(value: unknown, personName: string): WorldGenerated {
  const row = object(value);
  if (Object.keys(row).some(k => !["content", "narration", "action"].includes(k))) throw failure();
  let content = normalizeSocialChatReplyContent(clean(text(row.content, 500), 500)).trim();
  const safety = checkRelationshipSafety(content);
  if (safety.action === "block" || safety.action === "boundary_response") content = buildSafetyBoundaryReply(content, personName);
  else content = safety.revisedText ?? content;
  if (!content) throw failure();
  const hasAction = Object.hasOwn(row, "action");
  const action = hasAction ? validateActorAction(row.action) : undefined;
  return {
    content,
    narration: clean(text(row.narration ?? "", 300, true), 300),
    ...(hasAction ? { action } : {})
  };
}

export async function generateWorldReply(
  userId: string,
  world: StoredWorld,
  person: WorldPerson,
  request: string,
  deps: GenerationDependencies = {},
  options: { remote?: boolean } = {}
): Promise<WorldGenerated> {
  const messages = buildWorldContext(userId, world, person, request, options);
  const started = Date.now(), record = deps.recordUsage ?? recordModelUsage;
  let provider: LlmProvider | undefined, completion: Awaited<ReturnType<LlmProvider["complete"]>> | undefined;
  try {
    provider = deps.provider ?? await (deps.createProvider ?? createUserLlmProvider)(userId);
    if (provider.name === "mock") throw failure();
    const signal = AbortSignal.timeout(45000);
    completion = await provider.complete({ messages, maxTokens: 700, temperature: 0.8, signal });
    if (completion.provider === "mock" || completion.fallbackReason || completion.content.length > 10000) throw failure();
    const result = validateWorldGenerated(JSON.parse(completion.content), person.name);
    await record({ userId, companionId: person.id, purpose: "world_reply", provider: completion.provider, model: completion.model, usage: completion.usage, status: "success", latencyMs: Date.now() - started });
    return result;
  } catch (e) {
    await record({ userId, companionId: person.id, purpose: "world_reply", provider: completion?.provider ?? provider?.name ?? "unconfigured", model: completion?.model ?? (e instanceof LlmProviderError ? e.details.model : undefined), usage: completion?.usage, status: "error", errorKind: e instanceof LlmProviderError ? e.details.kind : "provider_response", httpStatus: e instanceof LlmProviderError ? e.details.status : undefined, latencyMs: Date.now() - started });
    throw failure();
  }
}

/** Memory text is built from stored facts only; the model never authors the memory. */
export function worldMemoryText(world: StoredWorld, event: WorldEvent, personName: string): string {
  const place = world.rooms.find(r => r.id === event.roomId)?.name ?? "终焉之地";
  return `【终焉之地共同经历；用户确认；非现实回忆】${personName}与你在${place}经历了：${event.text}`;
}

export function newWorldEventId() { return randomUUID(); }
