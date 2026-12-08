"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { Copy, Gift, Globe, Radio, Send, Swords, Terminal, Users, X } from "lucide-react";
import { areaOf } from "@/lib/world/atlas";
import { ECHO_COMBAT_SKILLS } from "@/lib/world/combat";
import { isNativeCoopRuntime } from "@/lib/world/coop-device-client";
import {
  decodeVisitCard,
  encodeVisitCard,
  type CoopRoomSnapshot,
  type WorldVisitCard
} from "@/lib/world/coop-store";
import type { CoopTransportMode } from "@/lib/world/coop-transport";
import type { CoopWeaponView } from "@/lib/world/coop-weapon-duel";
import type { WorldAbilityId } from "@/lib/world/types";
import type { WeaponDuelCommand } from "@/lib/world/weapon-duel";
import { WeaponDuelBoard } from "./weapon-duel-board";
import { WorldCoopConnectionPanel, WorldCoopPairingPanel, type WorldCoopRemoteConnection } from "./world-coop-connection-panel";
import styles from "./world-modals.module.css";

const QUICK_EMOTES = [
  { emote: "👋", text: "哈喽，一起探索终焉之地！" },
  { emote: "🔥", text: "来一起打联机共斗 BOSS！" },
  { emote: "☕", text: "去余烬咖啡馆喝杯拿铁吧！" },
  { emote: "🌿", text: "大家一起用茂木把旧城种绿！" }
];

const WEAPON_RESULTS = { win: "红方胜出", loss: "蓝方胜出", double: "双方出局", unresolved: "牌局未决" };

type WeaponRequest =
  | { action: "weapon_status" | "weapon_start" }
  | { action: "weapon_claim"; duelId: string }
  | { action: "weapon_command"; duelId: string; revision: number; command: WeaponDuelCommand };

type CoopRequest = (payload: Record<string, unknown>, signal?: AbortSignal) => Promise<Response>;

const postWebCoop: CoopRequest = (payload, signal) => fetch("/api/world/coop", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
  cache: "no-store",
  signal
});

async function requestWeaponCards(request: CoopRequest, code: string, payload: WeaponRequest, signal?: AbortSignal) {
  const response = await request({ code, ...payload }, signal);
  const data = await response.json() as { weapon?: CoopWeaponView; error?: string };
  if (response.ok && data.weapon) return { weapon: data.weapon };
  return { status: response.status, error: data.error ?? "兵器牌联机暂时无法连接。" };
}

function CoopWeaponTable({ code, request, onExit, rewardClaimed, onReward, children }: {
  code: string;
  request: CoopRequest;
  onExit: () => void;
  rewardClaimed: boolean;
  onReward: () => void;
  children: ReactNode;
}) {
  const [weapon, setWeapon] = useState<CoopWeaponView | null>(null);
  const [readError, setReadError] = useState("");
  const [commandError, setCommandError] = useState("");
  const [pending, setPending] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const submitting = useRef(false);
  const reading = useRef<AbortController | null>(null);
  const readWeaponCards = useEffectEvent((signal: AbortSignal) =>
    requestWeaponCards(request, code, { action: "weapon_status" }, signal)
  );

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    async function poll() {
      if (!submitting.current) {
        const controller = new AbortController();
        reading.current = controller;
        try {
          const result = await readWeaponCards(controller.signal);
          if (active && !controller.signal.aborted) {
            if (result.weapon) {
              setWeapon(result.weapon);
              setReadError("");
            } else {
              setReadError(result.error);
              if (result.status === 401 || result.status === 403 || result.status === 404) {
                setWeapon(null);
                return;
              }
            }
          }
        } catch {
          if (active && !controller.signal.aborted) setReadError("兵器牌联机暂时无法连接，正在重试。");
        }
      }
      if (active) timer = window.setTimeout(() => void poll(), 1500);
    }
    void poll();
    return () => {
      active = false;
      reading.current?.abort();
      window.clearTimeout(timer);
    };
  }, [code]);

  async function submit(payload: WeaponRequest) {
    if (submitting.current) return;
    submitting.current = true;
    reading.current?.abort();
    setPending(true);
    setCommandError("");
    try {
      const result = await requestWeaponCards(request, code, payload);
      if (result.weapon) {
        setWeapon(result.weapon);
        if (payload.action === "weapon_claim") {
          setClaimed(true);
          onReward();
        }
      } else {
        setCommandError(result.error);
      }
    } catch {
      setCommandError("兵器牌联机暂时无法连接。");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const duel = weapon?.duel;
  const showChatFirst = !duel || duel.view.phase === "meeting";
  const disabled = pending || Boolean(readError);
  return (
    <div className={styles.miniWrap}>
      {readError && <p role="alert" className={styles.miniHint}>{readError}</p>}
      {commandError && <p role="alert" className={styles.miniHint}>{commandError}</p>}
      {!weapon && !readError && <p className={styles.miniHint}>正在读取兵器牌对局…</p>}
      {weapon && !duel && (
        <div className={styles.combatEnemyCard}>
          <strong>酉鸡 · 兵器牌</strong>
          <small>你的席位：{weapon.role === "strategist" ? "策划者（房主）" : "搏斗者"}</small>
          {weapon.role === "strategist" ? (
            <>
              {!weapon.fighterJoined && <p className={styles.miniHint}>请另一位好友用自己的账号登录并加入房间。</p>}
              <button type="button" className={styles.miniActionBtn} disabled={disabled || !weapon.fighterJoined} onClick={() => void submit({ action: "weapon_start" })}>
                开始合作对局
              </button>
            </>
          ) : <p className={styles.miniHint}>请在房间聊天中商量战术，等候房主开局。</p>}
        </div>
      )}
      {showChatFirst && children}
      {weapon && duel && (
        <WeaponDuelBoard
          key={duel.id}
          view={duel.view}
          role={weapon.role}
          disabled={disabled}
          onCommand={command => void submit({ action: "weapon_command", duelId: duel.id, revision: duel.revision, command })}
          onExit={onExit}
        />
      )}
      {weapon?.role === "strategist" && duel?.view.phase === "finished" && (
        <button type="button" className={styles.miniActionBtn} disabled={disabled} onClick={() => void submit({
          action: "weapon_command", duelId: duel.id, revision: duel.revision, command: { type: "restart" }
        })}>
          发起重赛
        </button>
      )}
      {weapon?.lastResult && weapon.lastResult.duelId !== duel?.id && (
        <p className={styles.miniHint}>上一局结果：{WEAPON_RESULTS[weapon.lastResult.outcome]}</p>
      )}
      {weapon?.victoryId && (rewardClaimed || claimed ? <p className={styles.miniHint}>首通奖励已计入旅程。</p> : (
        <button type="button" className={styles.miniActionBtn} disabled={disabled} onClick={() => void submit({ action: "weapon_claim", duelId: weapon.victoryId! })}>
          领取合作首通奖励
        </button>
      ))}
      {!showChatFirst && children}
    </div>
  );
}

export function WorldCoopModal({
  peerId,
  nickname,
  onChangeNickname,
  room: roomSnapshot,
  transportMode,
  supabaseAvailable,
  onChangeTransportMode,
  abilities,
  myVisitCard,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendChat,
  onSendBlessing,
  onAttackBoss,
  onOpenCoopBattle,
  weaponRewardClaimed,
  onWeaponReward,
  remoteConnection,
  coopRequest,
  onClaimVisitGift,
  onClose
}: {
  peerId: string;
  nickname: string;
  onChangeNickname: (name: string) => void;
  room: CoopRoomSnapshot | null;
  transportMode: CoopTransportMode;
  supabaseAvailable: boolean;
  onChangeTransportMode: (mode: CoopTransportMode) => void;
  abilities: WorldAbilityId[];
  myVisitCard: WorldVisitCard;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onSendChat: (text: string, emote?: string) => Promise<void>;
  onSendBlessing: () => Promise<void>;
  onAttackBoss: (skillName: string, damage: number) => Promise<void>;
  onOpenCoopBattle: () => void;
  weaponRewardClaimed: boolean;
  onWeaponReward: () => void;
  remoteConnection?: WorldCoopRemoteConnection;
  coopRequest?: CoopRequest;
  onClaimVisitGift: (friendCard: WorldVisitCard) => void;
  onClose: () => void;
}) {
  const isWeb = !remoteConnection && !isNativeCoopRuntime();
  const canUseRooms = !remoteConnection || remoteConnection.state === "connected";
  const room = canUseRooms ? roomSnapshot : null;
  const [selectedTab, setTab] = useState<"live" | "weapon" | "card">("live");
  const tab = selectedTab === "weapon" && !room ? "live" : selectedTab;
  const [joinCode, setJoinCode] = useState("");
  const [chatText, setChatText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedShare, setCopiedShare] = useState<string>("");
  const [pasteCode, setPasteCode] = useState("");
  const [visitedCard, setVisitedCard] = useState<WorldVisitCard | null>(null);
  const [bossCd, setBossCd] = useState(false);
  const [netInfo, setNetInfo] = useState<{ lanUrls: string[]; tunnelCommand: string; weaponCardsAvailable?: boolean }>({
    lanUrls: [],
    tunnelCommand: "cloudflared tunnel --url http://localhost:3000"
  });

  useEffect(() => {
    if (!isWeb) return;
    let alive = true;
    fetch("/api/world/coop")
      .then(r => (r.ok ? r.json() : null))
      .then((d: { lanUrls?: string[]; tunnelCommand?: string; weaponCardsAvailable?: boolean } | null) => {
        if (!alive || !d) return;
        setNetInfo({
          lanUrls: Array.isArray(d.lanUrls) ? d.lanUrls : [],
          tunnelCommand: d.tunnelCommand || "cloudflared tunnel --url http://localhost:3000",
          weaponCardsAvailable: d.weaponCardsAvailable
        });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [isWeb]);

  const copyText = (text: string, tag: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedShare(tag);
    setTimeout(() => setCopiedShare(""), 1800);
  };

  const currentOriginWorld = typeof window !== "undefined" ? `${window.location.origin}/world` : "http://localhost:3000/world";
  const shareUrl = remoteConnection
    ? (remoteConnection.origin ? `${remoteConnection.origin}/world` : null)
    : currentOriginWorld.includes("localhost") || currentOriginWorld.includes("127.0.0.1")
      ? (netInfo.lanUrls[0] ?? currentOriginWorld)
      : currentOriginWorld;
  const weaponRequest = remoteConnection
    ? coopRequest
    : isWeb && transportMode === "local" && netInfo.weaponCardsAvailable !== false
      ? (coopRequest ?? postWebCoop)
      : undefined;

  const myCode = encodeVisitCard(myVisitCard);

  const runAction = async (fn: () => Promise<void>) => {
    setErr("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "联机操作失败");
    } finally {
      setBusy(false);
    }
  };

  const roomChat = room && (
    <>
      <ul className={styles.combatLog} aria-label="房间聊天">
        {room.messages.slice(-6).map(m => (
          <li key={m.id}><strong>{m.name}：</strong>{m.text}</li>
        ))}
      </ul>
      <form
        className={styles.miniControls}
        onSubmit={e => {
          e.preventDefault();
          if (!chatText.trim()) return;
          const txt = chatText;
          setChatText("");
          void runAction(() => onSendChat(txt));
        }}
      >
        <input
          aria-label="房间消息"
          placeholder="发送联机消息（队友头顶会弹出气泡）…"
          value={chatText}
          maxLength={100}
          onChange={e => setChatText(e.target.value)}
          style={{ flex: 1, padding: "6px 10px", borderRadius: 8, background: "#141816", color: "#fff", border: "1px solid rgba(255,224,150,0.3)" }}
        />
        <button type="submit" className={styles.miniActionBtn} disabled={busy || !chatText.trim()}>
          <Send size={12} /> 发送
        </button>
      </form>
    </>
  );

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="终焉联机大厅">
      <div className={`${styles.modal} ${styles.combatModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <Radio size={18} />
            <h2>终焉联机大厅</h2>
            {room && <span className={styles.headerMeta}>房间 {room.code} · {room.peers.length} 人在线</span>}
          </div>
          <div className={styles.tabs} role="tablist">
            <button type="button" data-active={tab === "live"} onClick={() => setTab("live")}>实时联机房间</button>
            {room && <button type="button" data-active={tab === "weapon"} onClick={() => setTab("weapon")}>兵器牌合作</button>}
            <button type="button" data-active={tab === "card"} onClick={() => setTab("card")}>离线串门码</button>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭联机大厅" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.combatSelectBody}>
          {err && <p className={styles.miniHint} style={{ color: "#ff8c8c" }}>{err}</p>}

          {tab === "live" && remoteConnection && <WorldCoopConnectionPanel connection={remoteConnection} />}
          {isWeb && <div hidden={tab !== "live"}><WorldCoopPairingPanel /></div>}

          {tab === "live" && !room && !remoteConnection && shareUrl && (
            <>
                <p className={styles.zodiacRule}>
                  <strong>零成本双跨网联机方案</strong>：默认使用本机/局域网/Cloudflare Tunnel 直连；若配置了 <code>NEXT_PUBLIC_SUPABASE_URL</code> 与 <code>ANON_KEY</code>，可一键切换至 <strong>Supabase Realtime 事件驱动跨网通道</strong>（静止 0 发包，省免费额度）。
                </p>

                {/* Dual Cross-Network Transport Mode Switcher */}
                <div className={styles.combatEnemyCard} style={{ borderColor: "rgba(121,226,196,0.35)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                    <strong style={{ fontSize: 12, color: "#79e2c4", display: "flex", alignItems: "center", gap: 5 }}>
                      <Globe size={13} /> 联机传输通道：{transportMode === "supabase" ? "Supabase Realtime 跨网（事件驱动）" : "本机 / 局域网 / Cloudflare Tunnel 直连"}
                    </strong>
                    <div className={styles.miniControls}>
                      <button
                        type="button"
                        className={styles.drinkBtn}
                        style={{ borderColor: transportMode === "local" ? "#ffd66b" : undefined }}
                        onClick={() => onChangeTransportMode("local")}
                      >
                        本地 / 局域网 / Tunnel
                      </button>
                      <button
                        type="button"
                        className={styles.drinkBtn}
                        disabled={!supabaseAvailable}
                        style={{ borderColor: transportMode === "supabase" ? "#79e2c4" : undefined }}
                        title={supabaseAvailable ? "切换为 Supabase Realtime 跨网事件驱动模式" : "需在 .env 配置 NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_ANON_KEY"}
                        onClick={() => onChangeTransportMode("supabase")}
                      >
                        Supabase Realtime {supabaseAvailable ? "✅可用" : "(未配置·自动回退本地)"}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, alignItems: "center", fontSize: 11, color: "#c8beaa" }}>
                    <span>局域网 / 当前联机地址：<code>{shareUrl}</code></span>
                    <button type="button" className={styles.drinkBtn} onClick={() => copyText(shareUrl, "url")}>
                      <Copy size={11} /> {copiedShare === "url" ? "已复制地址" : "一键复制地址"}
                    </button>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6, alignItems: "center", fontSize: 11, color: "#c8beaa" }}>
                    <Terminal size={12} />
                    <span>异地好友直连（零成本公网穿透）：在终端运行 <code>npm run coop:tunnel</code> 或 <code>{netInfo.tunnelCommand}</code></span>
                    <button type="button" className={styles.drinkBtn} onClick={() => copyText(netInfo.tunnelCommand, "tunnel")}>
                      <Copy size={11} /> {copiedShare === "tunnel" ? "已复制命令" : "复制穿透命令"}
                    </button>
                  </div>
                </div>
            </>
          )}

          {tab === "live" && canUseRooms && (
            !room ? (
              <div className={styles.miniWrap}>
                <div className={styles.combatEnemyCard}>
                  <label style={{ fontSize: 12, color: "#c8beaa" }}>
                    我的联机昵称：
                    <input
                      value={nickname}
                      maxLength={16}
                      onChange={e => onChangeNickname(e.target.value)}
                      style={{ marginLeft: 8, padding: "4px 8px", borderRadius: 6, background: "#141816", color: "#fff", border: "1px solid rgba(255,224,150,0.3)" }}
                    />
                  </label>
                  <div className={styles.miniControls}>
                    <button type="button" className={styles.miniActionBtn} disabled={busy} onClick={() => void runAction(onCreateRoom)}>
                      <Users size={13} /> 创建新联机房间
                    </button>
                  </div>
                </div>

                <div className={styles.combatEnemyCard}>
                  <strong>加入好友房间</strong>
                  <div className={styles.miniControls}>
                    <input
                      aria-label="房间码"
                      placeholder="输入 6 位房间码（如 A7K9P2）"
                      value={joinCode}
                      maxLength={8}
                      onChange={e => setJoinCode(e.target.value.toUpperCase())}
                      style={{ flex: 1, padding: "6px 10px", borderRadius: 8, background: "#141816", color: "#fff", border: "1px solid rgba(255,224,150,0.3)" }}
                    />
                    <button
                      type="button"
                      className={styles.miniActionBtn}
                      disabled={busy || joinCode.trim().length < 4}
                      onClick={() => void runAction(() => onJoinRoom(joinCode))}
                    >
                      加入房间
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.miniWrap}>
                {/* Room Code & Peer List */}
                <div className={styles.combatPlayerBar}>
                  <div>
                    <strong>房间码：{room.code}</strong>
                    <button
                      type="button"
                      className={styles.drinkBtn}
                      onClick={() => {
                        void navigator.clipboard?.writeText(room.code);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                    >
                      <Copy size={11} /> {copied ? "已复制" : "复制房间码"}
                    </button>
                  </div>
                  <div className={styles.miniControls}>
                    {shareUrl && (
                      <button type="button" className={styles.drinkBtn} onClick={() => copyText(shareUrl, "roomurl")}>
                        <Copy size={11} /> {copiedShare === "roomurl" ? "已复制链接" : "复制联机链接"}
                      </button>
                    )}
                    <button type="button" className={styles.miniActionBtn} disabled={busy} onClick={onOpenCoopBattle}>
                      <Swords size={12} /> 联机共斗
                    </button>
                    <button type="button" className={styles.drinkBtn} disabled={busy} onClick={() => void runAction(onSendBlessing)}>
                      <Gift size={12} /> 💧 全房祝福补给
                    </button>
                    <button type="button" disabled={busy} onClick={() => void runAction(onLeaveRoom)}>
                      退出房间
                    </button>
                  </div>
                </div>

                {/* Live Peers */}
                <div className={styles.produceStrip}>
                  {room.peers.map(p => (
                    <span key={p.peerId} className={styles.produceChip}>
                      {p.emote ?? "🧭"} {p.name}{p.peerId === peerId ? " (我)" : ""} · {areaOf(p.templateId)?.name ?? p.templateId} ({p.x},{p.y})
                    </span>
                  ))}
                </div>

                {/* Shared Co-op BOSS Raid Bar */}
                <div className={styles.combatEnemyBanner}>
                  <div className={styles.combatEnemyInfo}>
                    <span className={styles.combatIcon}>🐏</span>
                    <div>
                      <strong><Swords size={13} /> {room.boss.name}（联机全房共享血条）</strong>
                      <small>已合力击破 {room.boss.clears} 次 · 击破全员获赏代币 +50 & 萤火浆果种子 ×2</small>
                    </div>
                  </div>
                  <div className={styles.barRow}>
                    <span>BOSS HP {room.boss.hp} / {room.boss.maxHp}</span>
                    <div className={styles.hpBar}><div style={{ width: `${(room.boss.hp / room.boss.maxHp) * 100}%` }} /></div>
                  </div>
                  <div className={styles.combatActionRow}>
                    <button
                      type="button"
                      className={styles.miniActionBtn}
                      disabled={busy || bossCd}
                      onClick={() => {
                        setBossCd(true);
                        setTimeout(() => setBossCd(false), 1200);
                        void runAction(() => onAttackBoss("回响斩击", 22));
                      }}
                    >
                      普攻共斗 (-22)
                    </button>
                    {abilities.includes("blaze") && (
                      <button
                        type="button"
                        className={styles.miniActionBtn}
                        disabled={busy || bossCd}
                        onClick={() => {
                          setBossCd(true);
                          setTimeout(() => setBossCd(false), 1800);
                          void runAction(() => onAttackBoss(ECHO_COMBAT_SKILLS.blaze.name, 48));
                        }}
                      >
                        🔥 爆燃齐射 (-48)
                      </button>
                    )}
                    {abilities.includes("shift") && (
                      <button
                        type="button"
                        disabled={busy || bossCd}
                        onClick={() => {
                          setBossCd(true);
                          setTimeout(() => setBossCd(false), 1400);
                          void runAction(() => onAttackBoss(ECHO_COMBAT_SKILLS.shift.name, 30));
                        }}
                      >
                        挪移砸击 (-30)
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Chat & Quick Emotes */}
                <div className={styles.miniControls}>
                  {QUICK_EMOTES.map(q => (
                    <button key={q.emote} type="button" className={styles.drinkBtn} disabled={busy} onClick={() => void runAction(() => onSendChat(q.text, q.emote))}>
                      {q.emote} {q.text.slice(0, 6)}
                    </button>
                  ))}
                </div>
                {roomChat}
              </div>
            )
          )}

          {tab === "weapon" && room && (
            weaponRequest ? (
              <CoopWeaponTable key={`${remoteConnection?.origin ?? ""}:${room.code}`} code={room.code} request={weaponRequest} onExit={() => setTab("live")} rewardClaimed={weaponRewardClaimed} onReward={onWeaponReward}>
                {roomChat}
              </CoopWeaponTable>
            ) : <p className={styles.miniHint}>{remoteConnection ? "兵器牌合作暂时无法连接共享 Web 服务。" : "请在同一个联机服务器的网页中登录，用本机、局域网或 Tunnel 通道创建并加入房间。"}</p>
          )}

          {tab === "card" && (
            <div className={styles.miniWrap}>
              <p className={styles.zodiacRule}>
                <strong>完全无需服务器！</strong> 生成你的「终焉串门码」发给微信/QQ 好友；好友粘贴即可参观你的旧城复苏度、萌宠与结盟势力，并互领一份手信礼包！
              </p>
              <div className={styles.combatEnemyCard}>
                <strong>我的终焉串门码</strong>
                <small style={{ wordBreak: "break-all", color: "#9fd8be", fontFamily: "monospace", fontSize: 11 }}>{myCode}</small>
                <button
                  type="button"
                  className={styles.miniActionBtn}
                  onClick={() => {
                    void navigator.clipboard?.writeText(myCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }}
                >
                  <Copy size={12} /> {copied ? "已复制到剪贴板！" : "复制我的串门码"}
                </button>
              </div>

              <div className={styles.combatEnemyCard}>
                <strong>粘贴好友的串门码去串门</strong>
                <div className={styles.miniControls}>
                  <input
                    placeholder="粘贴以 PR1- 开头的串门码…"
                    value={pasteCode}
                    onChange={e => setPasteCode(e.target.value)}
                    style={{ flex: 1, padding: "6px 10px", borderRadius: 8, background: "#141816", color: "#fff", border: "1px solid rgba(255,224,150,0.3)" }}
                  />
                  <button
                    type="button"
                    className={styles.miniActionBtn}
                    onClick={() => {
                      const card = decodeVisitCard(pasteCode);
                      if (!card) { setErr("串门码格式不正确，请确认完整复制了 PR1-... 编码。"); return; }
                      setErr("");
                      setVisitedCard(card);
                    }}
                  >
                    拜访好友世界
                  </button>
                </div>
                {visitedCard && (
                  <div className={styles.combatResult} style={{ marginTop: 8 }}>
                    <strong>🏠 {visitedCard.name} 的终焉世界 · {visitedCard.areaName}</strong>
                    <small>旧城复苏 {visitedCard.renewalPct}% · 道 {visitedCard.dao} · 萌宠 {visitedCard.petsCount} 只 · 势力：{visitedCard.faction}</small>
                    <p className={styles.zodiacQuote}>「{visitedCard.greeting}」</p>
                    <button
                      type="button"
                      className={styles.miniActionBtn}
                      onClick={() => {
                        onClaimVisitGift(visitedCard);
                        setVisitedCard(null);
                        setPasteCode("");
                      }}
                    >
                      💧 帮 TA 浇水并领取串门手信（代币 +15 & 拿铁 ×1）
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
