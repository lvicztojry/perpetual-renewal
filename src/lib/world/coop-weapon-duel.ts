import { getCoopRoomForWeaponDuel, type CoopRoom } from "./coop-store";
import {
  applyWeaponDuelCommand,
  createWeaponDuel,
  viewWeaponDuel,
  type WeaponDuelCommand,
  type WeaponDuelState,
  type WeaponDuelView
} from "./weapon-duel";

type CoopWeaponRole = "strategist" | "fighter";

type CoopWeaponResult = {
  duelId: string;
  outcome: NonNullable<WeaponDuelState["outcome"]>;
  completedAt: number;
};

export type CoopWeaponDuel = {
  id: string;
  state: WeaponDuelState;
  lastResult: CoopWeaponResult | null;
  victoryId: string | null;
  lastActiveAt: number;
};

export type CoopWeaponView = {
  role: CoopWeaponRole;
  fighterJoined: boolean;
  duel: { id: string; revision: number; view: WeaponDuelView } | null;
  lastResult: CoopWeaponResult | null;
  victoryId: string | null;
};

export class CoopWeaponError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function project(room: CoopRoom, role: CoopWeaponRole): CoopWeaponView {
  const duel = room.weaponDuel;
  return {
    role,
    fighterJoined: Boolean(room.weaponPlayers?.fighter),
    duel: duel ? {
      id: duel.id,
      revision: duel.state.revision,
      view: viewWeaponDuel(duel.state, role)
    } : null,
    lastResult: duel ? structuredClone(duel.lastResult) : null,
    victoryId: duel?.victoryId ?? null
  };
}

function parseCommand(raw: unknown, role: CoopWeaponRole): WeaponDuelCommand {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new CoopWeaponError(400, "兵器牌指令格式无效。");
  }
  const command = raw as Record<string, unknown>;
  switch (command.type) {
    case "play": {
      if (role !== "strategist") throw new CoopWeaponError(403, "只有策划者可以出牌。");
      const { card, discard } = command;
      if (typeof card !== "string" || (discard !== undefined && (
        !Array.isArray(discard) || discard.length > 2 || !discard.every(id => typeof id === "string")
      ))) break;
      return { type: "play", card, discard };
    }
    case "act": {
      if (role !== "fighter") throw new CoopWeaponError(403, "只有搏斗者可以在场内行动。");
      const { action } = command;
      if (!action || typeof action !== "object" || Array.isArray(action)) break;
      return { type: "act", action } as WeaponDuelCommand;
    }
    case "ready":
      return { type: "ready", role };
    case "restart":
      if (role !== "strategist") throw new CoopWeaponError(403, "只有房主可以发起重赛。");
      if (command.tutorial !== undefined && typeof command.tutorial !== "boolean") break;
      return { type: "restart", tutorial: command.tutorial };
  }
  throw new CoopWeaponError(400, "兵器牌指令格式无效。");
}

export function handleCoopWeaponDuel(userId: string, code: string, request: Record<string, unknown>): CoopWeaponView {
  const room = getCoopRoomForWeaponDuel(code);
  if (!room) throw new CoopWeaponError(404, "房间已关闭或不存在。");
  const players = room.weaponPlayers;
  if (!players) throw new CoopWeaponError(403, "请由已登录的房主创建联机房间。");
  const role = userId === players.strategist ? "strategist" : userId === players.fighter ? "fighter" : null;
  if (!role) throw new CoopWeaponError(403, "该房间的兵器牌席位仅供房主和首位登录的队友使用。");

  const duel = room.weaponDuel;
  switch (request.action) {
    case "weapon_status":
      break;
    case "weapon_start": {
      if (role !== "strategist") throw new CoopWeaponError(403, "只有房主可以开启兵器牌对局。");
      if (!players.fighter) throw new CoopWeaponError(409, "请等待另一位已登录的队友加入房间。");
      if (duel) throw new CoopWeaponError(409, "房间已有兵器牌对局。");
      const [seed] = globalThis.crypto.getRandomValues(new Uint32Array(1));
      room.weaponDuel = {
        id: globalThis.crypto.randomUUID(),
        state: createWeaponDuel(seed, request.tutorial === true),
        lastResult: null,
        victoryId: null,
        lastActiveAt: Date.now()
      };
      break;
    }
    case "weapon_command": {
      if (!duel || request.duelId !== duel.id) {
        throw new CoopWeaponError(409, "对局已有更新，请查看当前局面后重试。");
      }
      const command = parseCommand(request.command, role);
      const parallelReady = command.type === "ready" && duel.state.phase === "meeting" && duel.state.meetingRoles.length === 1
        && request.revision === duel.state.revision - 1;
      if (request.revision !== duel.state.revision && !parallelReady) {
        throw new CoopWeaponError(409, "对局已有更新，请查看当前局面后重试。");
      }
      if (command.type === "restart" && duel.state.phase !== "finished") {
        throw new CoopWeaponError(409, "本局结束后才能重赛。");
      }
      let next: WeaponDuelState;
      try {
        next = applyWeaponDuelCommand(duel.state, command);
      } catch {
        throw new CoopWeaponError(400, "当前局面无法执行该兵器牌操作。");
      }
      if (command.type === "restart") {
        room.weaponDuel = { ...duel, id: globalThis.crypto.randomUUID(), state: next };
      } else {
        duel.state = next;
        if (next.phase === "finished" && next.outcome && duel.lastResult?.duelId !== duel.id) {
          duel.lastResult = { duelId: duel.id, outcome: next.outcome, completedAt: Date.now() };
          if (next.outcome === "win" && !next.tutorial) duel.victoryId ??= duel.id;
        }
      }
      break;
    }
    default:
      throw new CoopWeaponError(400, "未知兵器牌指令。");
  }
  if (room.weaponDuel) room.weaponDuel.lastActiveAt = Date.now();
  return project(room, role);
}
