import { networkInterfaces } from "node:os";
import { readLimitedJsonObject, JsonRequestError } from "@/lib/http/json";
import { privateJson } from "@/lib/http/private-response";
import { authenticateCoopDevice } from "@/lib/world/coop-device-session";
import { CoopWeaponError, handleCoopWeaponDuel } from "@/lib/world/coop-weapon-duel";
import {
  attackCoopBoss,
  closeCoopBattle,
  createCoopRoom,
  joinCoopRoom,
  leaveCoopRoom,
  postCoopChat,
  sendCoopBlessing,
  startCoopBattle,
  submitCoopBattleMove,
  syncCoopRoom
} from "@/lib/world/coop-store";
import type { WorldAbilityId } from "@/lib/world/types";
import { WorldService } from "@/lib/world/service";
import { worldFailure, worldSession } from "../http";

export const runtime = "nodejs";

type Facing = "up" | "down" | "left" | "right";
const VALID_FACING = new Set<Facing>(["up", "down", "left", "right"]);

function parseFacing(v: unknown): Facing {
  return typeof v === "string" && VALID_FACING.has(v as Facing) ? (v as Facing) : "down";
}

function supportsWeaponCards(url: URL): boolean {
  // The native offline dispatcher runs API handlers in each device's WebView.
  return url.hostname !== "local.renewal.invalid";
}

async function weaponSeatUserId(request: Request): Promise<string | undefined> {
  if (!supportsWeaponCards(new URL(request.url))) return undefined;
  // Legacy rooms still support guests. Only trusted session requests can reserve a seat.
  const session = await worldSession(request, true).catch(() => null);
  return session?.userId;
}

export async function GET(request: Request) {
  const usesDevice = request.headers.has("authorization");
  if (usesDevice) {
    try {
      await authenticateCoopDevice(request);
    } catch (error) {
      return worldFailure(error);
    }
  }
  const url = new URL(request.url);
  const port = url.port || (url.protocol === "https:" ? "" : "3000");
  const lanUrls: string[] = [];
  try {
    const nets = networkInterfaces();
    for (const entries of Object.values(nets)) {
      for (const info of entries ?? []) {
        if (info.family === "IPv4" && !info.internal) {
          lanUrls.push(`http://${info.address}${port ? `:${port}` : ""}/world`);
        }
      }
    }
  } catch {
    // Fallback if networkInterfaces is restricted
  }
  const hasSupabaseRealtime = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
  const metadata = {
    lanUrls: lanUrls.slice(0, 3),
    hasSupabaseRealtime,
    weaponCardsAvailable: supportsWeaponCards(url),
    tunnelCommand: `cloudflared tunnel --url http://localhost:${port || "3000"}`
  };
  return privateJson(metadata);
}

export async function POST(request: Request) {
  let deviceUserId: string | undefined;
  if (request.headers.has("authorization")) {
    try {
      deviceUserId = await authenticateCoopDevice(request);
    } catch (error) {
      return worldFailure(error);
    }
  }
  try {
    const body = await readLimitedJsonObject(request);
    const action = typeof body.action === "string" ? body.action : "";
    const peerId = typeof body.peerId === "string" ? body.peerId.slice(0, 48) : "";
    const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 18) : "终焉旅人";
    const code = typeof body.code === "string" ? body.code : "";

    if (action === "weapon_status" || action === "weapon_start" || action === "weapon_command" || action === "weapon_claim") {
      if (!supportsWeaponCards(new URL(request.url))) {
        return privateJson({ error: "请在同一个联机服务器上开启兵器牌合作。" }, { status: 501 });
      }
      try {
        const userId = deviceUserId ?? (await worldSession(request, true)).userId;
        if (action === "weapon_claim") {
          const weapon = handleCoopWeaponDuel(userId, code, { action: "weapon_status" });
          if (!weapon.victoryId || body.duelId !== weapon.victoryId) throw new CoopWeaponError(409, "当前房间没有可领取的合作胜局。");
          await new WorldService().claimCoopWeaponClear(userId);
          return privateJson({ weapon });
        }
        return privateJson({ weapon: handleCoopWeaponDuel(userId, code, body) });
      } catch (error) {
        if (error instanceof CoopWeaponError) return privateJson({ error: error.message }, { status: error.status });
        return worldFailure(error);
      }
    }

    if (!peerId) {
      return privateJson({ error: "缺少联机身份标识" }, { status: 400 });
    }

    const peer = {
      peerId,
      name,
      templateId: typeof body.templateId === "string" ? body.templateId.slice(0, 32) : "oldcity",
      x: Math.max(0, Math.min(120, Number(body.x) || 0)),
      y: Math.max(0, Math.min(120, Number(body.y) || 0)),
      facing: parseFacing(body.facing),
      emote: typeof body.emote === "string" ? body.emote.slice(0, 8) : undefined
    };

    if (action === "create") {
      return privateJson({ room: createCoopRoom(peer, deviceUserId ?? await weaponSeatUserId(request)) });
    }
    if (action === "join") {
      const room = joinCoopRoom(code, peer, deviceUserId ?? await weaponSeatUserId(request));
      if (!room) return privateJson({ error: "未找到该房间码，请确认好友已创建房间。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "sync") {
      const room = syncCoopRoom(code, peer);
      if (!room) return privateJson({ error: "房间已关闭或不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "leave") {
      leaveCoopRoom(code, peerId);
      return privateJson({ ok: true });
    }
    if (action === "chat") {
      const text = typeof body.text === "string" ? body.text : "";
      const room = postCoopChat(code, peerId, name, text, peer.emote);
      if (!room) return privateJson({ error: "房间不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "bless") {
      const room = sendCoopBlessing(code, peerId, name);
      if (!room) return privateJson({ error: "房间不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "boss_attack") {
      const skillName = typeof body.skillName === "string" ? body.skillName.slice(0, 24) : "回响斩击";
      const damage = Number(body.damage) || 24;
      const room = attackCoopBoss(code, peerId, name, skillName, damage);
      if (!room) return privateJson({ error: "房间不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "battle_start") {
      const room = startCoopBattle(code);
      if (!room) return privateJson({ error: "房间不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "battle_act") {
      const moveType = body.moveType === "skill" || body.moveType === "ult" ? body.moveType : "basic";
      const abilityId = typeof body.abilityId === "string" ? (body.abilityId as WorldAbilityId) : undefined;
      const targetId = typeof body.targetId === "string" ? body.targetId : "coop_enemy:1";
      const room = submitCoopBattleMove(code, { peerId, moveType, abilityId, targetId });
      if (!room) return privateJson({ error: "房间或联机战斗不存在。" }, { status: 404 });
      return privateJson({ room });
    }
    if (action === "battle_close") {
      const room = closeCoopBattle(code);
      if (!room) return privateJson({ error: "房间不存在。" }, { status: 404 });
      return privateJson({ room });
    }

    return privateJson({ error: "未知联机指令" }, { status: 400 });
  } catch (error) {
    if (error instanceof JsonRequestError) return privateJson({ error: "联机请求解析失败" }, { status: 400 });
    return worldFailure(error);
  }
}
