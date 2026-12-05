import { randomUUID } from "node:crypto";
import { createUserLlmProvider } from "@/lib/llm/user-provider";
import { LlmProviderError, type LlmProvider, type LlmMessage } from "@/lib/llm/types";
import { recordModelUsage } from "@/lib/usage";
import { normalizeSocialChatReplyContent } from "@/lib/chat/reply-format";
import { redactSensitiveResponseText } from "@/lib/http/response-safety";
import { buildSafetyBoundaryReply, checkRelationshipSafety } from "@/lib/relationship/safety";
import type { WorldPerson } from "./repository";
import type { StoredWorld, WorldEvent } from "./types";
import { failure, object, text } from "./validation";
export type WorldReply = { companionId: string; name: string; content: string };
export type WorldGenerated = { content: string; narration: string };
export type GenerationDependencies = { provider?: LlmProvider; createProvider?: typeof createUserLlmProvider; recordUsage?: typeof recordModelUsage };

const clean = (v: string, max: number) => (redactSensitiveResponseText(v) ?? "").slice(0, max);

/** Only real, already-happened world facts are handed to the model. */
export function buildWorldContext(userId: string, world: StoredWorld, person: WorldPerson, request: string): LlmMessage[] {
  if (world.userId !== userId || person.userId !== userId) throw failure();
  if (!world.actors.some(a => a.companionId === person.id && a.roomId === world.roomId)) throw failure();
  const room = world.rooms.find(r => r.id === world.roomId);
  const recent = world.events.filter(e => e.roomId === world.roomId && (e.companionIds ? e.companionIds.includes(person.id) : e.kind !== "talked")).slice(-6).map(e => clean(e.text, 300));
  const data = {
    place: room?.name ?? "旧城的一角",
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
    content: "你是终焉之地里被用户创造出来的一位人物，此刻正与用户在同一个地方。保持 self 的人格、语气、边界与知情权限，只依据这里已经发生的事实回应。不要替用户说话、行动或同意亲密接触，不编造共同过去，不新增人物、物件或能力，不敲钟、不宣告能力发动。旁白只写可感知的变化。返回严格 JSON {content:string,narration:string}；content 是你唯一一条回复，最多 500 字；旁白可空，最多 300 字。"
  };
  return [system, { role: "user", content: JSON.stringify(data) }];
}

export function validateWorldGenerated(value: unknown, personName: string): WorldGenerated {
  const row = object(value);
  if (Object.keys(row).some(k => !["content", "narration"].includes(k))) throw failure();
  let content = normalizeSocialChatReplyContent(clean(text(row.content, 500), 500)).trim();
  const safety = checkRelationshipSafety(content);
  if (safety.action === "block" || safety.action === "boundary_response") content = buildSafetyBoundaryReply(content, personName);
  else content = safety.revisedText ?? content;
  if (!content) throw failure();
  return { content, narration: clean(text(row.narration ?? "", 300, true), 300) };
}

export async function generateWorldReply(userId: string, world: StoredWorld, person: WorldPerson, request: string, deps: GenerationDependencies = {}): Promise<WorldGenerated> {
  const messages = buildWorldContext(userId, world, person, request);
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
