"use client";

import { useEffect, useRef, useState } from "react";
import {
  calcBowlWinProbability,
  callLeftNeighborPhone,
  combineCangjieRadicals,
  craftCangjieWord,
  createBowlProbState,
  createCalamityYearState,
  createCangjieState,
  createFourEmotionFanState,
  createMajorityRingState,
  createMoonphaseState,
  createNarrowBridgeState,
  createPenglaiState,
  createTugOfWarState,
  drawBlackWhiteBowl,
  giftCalamitySlip,
  IMMORTAL_RELIC_META,
  penglaiDoorKey,
  penglaiEndTurn,
  penglaiGrantEchoGale,
  penglaiMakeNoise,
  penglaiMove,
  penglaiPassRelics,
  penglaiRoomLabel,
  penglaiSelectSurvivor,
  penglaiSnatchFlute,
  penglaiToggleDoor,
  penglaiUseRelicSkill,
  playMoonphaseCard,
  plugPlayerCalamitySlip,
  pullMajorityLever,
  pullTugRope,
  raidCangjieOpponent,
  resolveCangjieWager,
  respondTugTemptation,
  SLIP_META,
  SOLAR_TERM_CARD_META,
  stepNarrowBridge,
  submitFanPairing,
  summonWenQiaoyunInDraft,
  swapFanWithTrader,
  type BridgeMove,
  type DoorState,
  type PenglaiControlMode
} from "@/lib/world/vol3-minigames";
import { playWorldSfx } from "./world-sfx";
import {
  CalamityGlassRoomsCanvas,
  FourEmotionFanCanvas,
  MajorityRingCanvas,
  MoonphaseStageCanvas
} from "./vol3-stages/stages-ch5";
import {
  BlackWhiteBowlCanvas,
  CangjieAltarCanvas,
  NarrowBridgeCanvas,
  PenglaiBlueprintCanvas,
  TugOfWarCanvas
} from "./vol3-stages/stages-ch6";

type BaseProps = {
  disabled: boolean;
  keenEarUsed?: boolean;
  snatchUsed?: boolean;
  galeUsed?: boolean;
  onWin: () => void;
  onHit: () => void;
};

const panelStyle: React.CSSProperties = {
  background: "linear-gradient(180deg, rgba(20, 18, 28, 0.94), rgba(12, 11, 18, 0.98))",
  border: "1px solid rgba(232, 200, 140, 0.28)",
  borderRadius: 12,
  padding: 14,
  color: "#f2ead8",
  display: "flex",
  flexDirection: "column",
  gap: 10
};

const chipBtnStyle = (active = false, danger = false): React.CSSProperties => ({
  padding: "8px 12px",
  borderRadius: 8,
  border: `1px solid ${danger ? "rgba(255,95,95,0.65)" : active ? "#f5c97a" : "rgba(255,255,255,0.18)"}`,
  background: danger
    ? "rgba(180,35,35,0.35)"
    : active
      ? "rgba(245,201,122,0.22)"
      : "rgba(255,255,255,0.06)",
  color: "#f5efe2",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 600
});

function DefeatBanner({ message, onRestart }: { message: string; onRestart: () => void }) {
  return (
    <div
      style={{
        background: "rgba(170, 35, 35, 0.24)",
        border: "1px solid rgba(255, 110, 110, 0.55)",
        borderRadius: 10,
        padding: "10px 12px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        flexWrap: "wrap"
      }}
    >
      <div style={{ fontSize: 12.5, color: "#ffd2d2", lineHeight: 1.5, flex: "1 1 240px" }}>
        <strong>❌ 本局失利（已扣除 1 次试炼机会）：</strong>
        {message}
      </div>
      <button type="button" style={chipBtnStyle(true)} onClick={onRestart}>
        🔄 重新开始本局
      </button>
    </div>
  );
}

function nextRandomSeed(): number {
  return Math.floor(Date.now() % 1_000_000) + Math.floor(Math.random() * 9999) + 1;
}

// ==================== 1. 申猴 · 《朔望月》 ====================
export function MoonphaseBoard({ disabled, keenEarUsed, snatchUsed, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createMoonphaseState());
  const [betFlip, setBetFlip] = useState(false);

  const handlePlay = (card: number) => {
    if (disabled || st.status !== "active") return;
    playWorldSfx("pick");
    const next = playMoonphaseCard(st, card, betFlip);
    setSt(next);
    setBetFlip(false);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🌕 第 {st.round}/{st.maxRounds} 轮 · 公示月相：{st.announcedPhase === "full" ? "满月（比大）" : "朔月（比小）"}</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>比分：你 {st.playerScore} : {st.monkeyScore} 申猴</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => setSt(createMoonphaseState(nextRandomSeed()))}
            title="生成全新随机节气牌局，支持反复游玩与联机同种子对战"
          >
            🎲 随机新局
          </button>
        </div>
      </div>
      <MoonphaseStageCanvas state={st} keenEarUsed={keenEarUsed} snatchUsed={snatchUsed} />
      <div style={{ fontSize: 13, color: "#ffd89b", background: "rgba(255,216,155,0.08)", padding: 8, borderRadius: 8 }}>
        🚬 申猴神态：{st.monkeyTell}
        {keenEarUsed && <div>【灵闻监听】申猴本轮暗扣点数为：<strong>{st.monkeyCard >= 7 ? "高位牌 (7~9)" : st.monkeyCard <= 3 ? "低位牌 (1~3)" : "中位牌 (4~6)"}</strong></div>}
        {snatchUsed && <div>【探囊窥签】本轮月相<strong>{st.willFlip ? "必然发生翻转！" : "不会翻转。"}</strong></div>}
      </div>
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastSummary} onRestart={() => setSt(createMoonphaseState(st.seed || undefined))} />
      ) : (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" style={chipBtnStyle(betFlip)} onClick={() => setBetFlip(v => !v)}>
            {betFlip ? "✓ 已押注「月相倒转」（押中且赢牌 +1 分）" : "○ 押注本轮月相倒转（+1 额外分）"}
          </button>
          <span style={{ fontSize: 12, opacity: 0.8 }}>选一张节气牌开牌：</span>
          {st.playerHand.map(card => {
            const meta = SOLAR_TERM_CARD_META[card];
            return (
              <button key={card} type="button" disabled={disabled} style={chipBtnStyle(false)} onClick={() => handlePlay(card)}>
                🃏 {meta ? `${meta.term}·` : ""}【{card}】
              </button>
            );
          })}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastSummary}</p>
    </div>
  );
}

// ==================== 3. 戌狗（摆烂狗）· 《灾厄年》 ====================
export function CalamityGlassRoomsBoard({ disabled, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createCalamityYearState());
  const [selectedSlip, setSelectedSlip] = useState<number>(0);

  const playerRoom = st.rooms[0];

  const handleGift = (targetId: "sushan" | "linqin" | "qindingdong") => {
    if (disabled || st.status !== "active" || playerRoom.slips.length === 0) return;
    playWorldSfx("pick");
    const idx = Math.min(selectedSlip, playerRoom.slips.length - 1);
    setSt(giftCalamitySlip(st, idx, targetId));
    setSelectedSlip(0);
  };

  const handlePlug = () => {
    if (disabled || st.status !== "active" || playerRoom.slips.length === 0) return;
    playWorldSfx("door");
    const idx = Math.min(selectedSlip, playerRoom.slips.length - 1);
    const next = plugPlayerCalamitySlip(st, idx);
    setSt(next);
    setSelectedSlip(0);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  const currentSlipName = playerRoom.slips[Math.min(selectedSlip, Math.max(0, playerRoom.slips.length - 1))]
    ? SLIP_META[playerRoom.slips[Math.min(selectedSlip, playerRoom.slips.length - 1)]].name
    : "无";

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🪟 第 {st.round}/{st.maxRounds} 轮灾厄：{st.calamityName}</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>白炽灯生命：{"💡".repeat(Math.max(0, st.shieldHp))}</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => setSt(createCalamityYearState(nextRandomSeed()))}
          >
            🎲 随机新局
          </button>
        </div>
      </div>
      <CalamityGlassRoomsCanvas state={st} />
      <div style={{ fontSize: 12, color: "#ffd89b" }}>{st.calamityDesc}</div>
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createCalamityYearState(st.seed || undefined))} />
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12 }}>① 选中你的木签：</span>
            {playerRoom.slips.map((slip, idx) => (
              <button
                key={`${slip}-${idx}`}
                type="button"
                style={chipBtnStyle(selectedSlip === idx)}
                onClick={() => setSelectedSlip(idx)}
              >
                {SLIP_META[slip].icon} {SLIP_META[slip].name}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12 }}>② 传给缺签队友或插自己小孔：</span>
            {st.rooms.filter(r => r.id !== "player" && r.plugged !== r.need).map(room => (
              <button
                key={room.id}
                type="button"
                disabled={disabled || playerRoom.slips.length === 0}
                style={chipBtnStyle(false)}
                onClick={() => handleGift(room.id as "sushan" | "linqin" | "qindingdong")}
              >
                送【{currentSlipName}】给 {room.name.split("（")[0]} →
              </button>
            ))}
            <button type="button" disabled={disabled || playerRoom.slips.length === 0} style={chipBtnStyle(true)} onClick={handlePlug}>
              🔌 将【{currentSlipName}】插入我的小孔并结算
            </button>
          </div>
        </>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 4. 巳蛇 · 《少数与多数》 ====================
export function MajorityRingBoard({ disabled, keenEarUsed, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createMajorityRingState());

  const handlePull = (color: "red" | "blue") => {
    if (disabled || st.status !== "active") return;
    playWorldSfx("door");
    const next = pullMajorityLever(st, color);
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🐍 第 {st.round}/{st.maxRounds} 轮 · 环形密室</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>铁球安全格：{"❤️".repeat(Math.max(0, st.hp))}</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => setSt(createMajorityRingState(nextRandomSeed()))}
          >
            🎲 随机新局
          </button>
        </div>
      </div>
      <MajorityRingCanvas state={st} keenEarUsed={keenEarUsed} />
      <div style={{ fontSize: 12.5, color: "#9ee2ff" }}>{st.question}</div>
      <div style={{ fontSize: 13, color: "#ffd27d", fontWeight: 600 }}>{st.ruleText}</div>
      {st.phoneHint && (
        <div style={{ fontSize: 12, color: "#c2ffe0", background: "rgba(95,210,145,0.12)", padding: "6px 10px", borderRadius: 8 }}>
          📞 {st.phoneHint}
        </div>
      )}
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createMajorityRingState(st.seed || undefined))} />
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={disabled || st.phoneUsed}
            style={chipBtnStyle(!st.phoneUsed)}
            onClick={() => {
              playWorldSfx("pick");
              setSt(callLeftNeighborPhone(st));
            }}
          >
            {st.phoneUsed ? "📞 已与 2 号房通话" : "📞 拨打老旧电话（连线左手边 2 号房）"}
          </button>
          <button type="button" disabled={disabled} style={chipBtnStyle(false, true)} onClick={() => handlePull("red")}>🔴 拉下红闸（是）</button>
          <button type="button" disabled={disabled} style={{ ...chipBtnStyle(false), borderColor: "#58b8f5", background: "rgba(50,120,210,0.3)" }} onClick={() => handlePull("blue")}>🔵 拉下蓝闸（否）</button>
        </div>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 5. 地羊（白羊徒弟）· 《四情扇》 ====================
export function FourEmotionFanBoard({ disabled, keenEarUsed, snatchUsed, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createFourEmotionFanState());
  const [picked, setPicked] = useState<number[]>([0, 2]);
  const [partnerId, setPartnerId] = useState<string>("npc_4");

  const togglePick = (idx: number) => {
    setPicked(prev => {
      if (prev.includes(idx)) return prev.filter(i => i !== idx);
      if (prev.length >= 2) return [prev[1], idx];
      return [...prev, idx];
    });
  };

  const handlePair = () => {
    if (disabled || picked.length !== 2 || st.status !== "active") return;
    playWorldSfx("door");
    const next = submitFanPairing(st, [picked[0], picked[1]], partnerId);
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  const firstPickedFan = picked.length > 0 ? st.playerFans[picked[0]] : null;

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🪭 地下赌厅 · 《四情扇》配对机</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>换扇 {st.swapsLeft} 次 · 配对机会 {st.pairAttemptsLeft}/3</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => setSt(createFourEmotionFanState(nextRandomSeed()))}
          >
            🎲 随机新局
          </button>
        </div>
      </div>
      <FourEmotionFanCanvas state={st} pickedIndices={picked} partnerId={partnerId} keenEarUsed={keenEarUsed} />
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 12 }}>你的 3 把折扇（点选 2 把插入配对机）：</span>
        {st.playerFans.map((fan, idx) => (
          <button key={`${fan}-${idx}`} type="button" style={chipBtnStyle(picked.includes(idx))} onClick={() => togglePick(idx)}>
            🪭 【{fan}】{picked.includes(idx) ? " ✓" : ""}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {st.traders.map(npc => (
          <div key={npc.id} style={{ background: partnerId === npc.id ? "rgba(245,201,122,0.14)" : "rgba(255,255,255,0.04)", padding: 8, borderRadius: 8, border: "1px solid rgba(255,255,255,0.14)" }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {npc.name} {keenEarUsed && npc.isLiar ? <span style={{ color: "#ff7878" }}>（【灵闻】在撒谎！）</span> : ""}
            </div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>
              宣称：【{npc.claimedFans.join("、")}】
              {snatchUsed && <span> · 【探囊】真实：【{npc.actualFans.join("、")}】</span>}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button
                type="button"
                disabled={disabled || st.status !== "active" || st.swapsLeft <= 0 || picked.length === 0}
                style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
                onClick={() => {
                  playWorldSfx("pick");
                  setSt(swapFanWithTrader(st, picked[0], npc.id));
                }}
              >
                用【{firstPickedFan ?? "选扇"}】换TA首扇
              </button>
              <button
                type="button"
                style={{ ...chipBtnStyle(partnerId === npc.id), fontSize: 11, padding: "4px 8px" }}
                onClick={() => setPartnerId(npc.id)}
              >
                {partnerId === npc.id ? "✓ 已选搭档" : "选作搭档"}
              </button>
            </div>
          </div>
        ))}
      </div>
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createFourEmotionFanState(st.seed || undefined))} />
      ) : (
        <button type="button" disabled={disabled || picked.length !== 2} style={chipBtnStyle(true)} onClick={handlePair}>
          ⚙️ 与所选搭档同按配对机（4 孔凑齐喜怒哀乐！）
        </button>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 6. 卯兔 · 《蓬莱》（高自由度沙盒桌游：未知随机藏宝 · 迷雾听声 · 单人AI协作 / 全局指挥 / 扮演地兔） ====================
export function PenglaiGridBoard({ disabled, keenEarUsed, snatchUsed, galeUsed, onWin, onHit }: BaseProps) {
  const [controlMode, setControlMode] = useState<PenglaiControlMode>("solo_ai");
  const [st, setSt] = useState(() => createPenglaiState(nextRandomSeed(), "solo_ai"));
  const [mode, setMode] = useState<"move" | "toggle" | "lock" | "gale">("move");
  const prevGaleRef = useRef(Boolean(galeUsed));

  useEffect(() => {
    if (galeUsed && !prevGaleRef.current) {
      prevGaleRef.current = true;
      setSt(prev => penglaiGrantEchoGale(prev));
    }
  }, [galeUsed]);

  const switchControlMode = (nextMode: PenglaiControlMode) => {
    setControlMode(nextMode);
    setMode("move");
    const fresh = createPenglaiState(nextRandomSeed(), nextMode);
    setSt(galeUsed ? penglaiGrantEchoGale(fresh) : fresh);
  };

  const finishUpdate = (next: ReturnType<typeof createPenglaiState>) => {
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  const applyAction = (tx: number, ty: number, overrideMode?: "move" | "toggle" | "lock" | "gale") => {
    if (disabled || st.status !== "active") return;
    const act = overrideMode ?? mode;
    playWorldSfx(act === "move" ? "step" : "door");
    let next = st;
    if (act === "move") next = penglaiMove(st, tx, ty);
    else if (act === "toggle") next = penglaiToggleDoor(st, tx, ty, "toggle");
    else if (act === "lock") next = penglaiToggleDoor(st, tx, ty, "lock");
    else if (act === "gale") next = penglaiToggleDoor(st, tx, ty, "gale_close");
    finishUpdate(next);
  };

  const handleEndTurn = () => {
    if (disabled || st.status !== "active") return;
    playWorldSfx("step");
    finishUpdate(penglaiEndTurn(st));
  };

  const handleRestart = (seed?: number) => {
    const fresh = createPenglaiState(seed ?? nextRandomSeed(), controlMode);
    setSt(galeUsed ? penglaiGrantEchoGale(fresh) : fresh);
  };

  const isRabbitMode = st.controlMode === "rabbit";
  const adjRabbitDoorInfo = !isRabbitMode
    ? penglaiDoorKey(st.playerPos.x, st.playerPos.y, st.rabbitPos.x, st.rabbitPos.y)
    : null;
  const adjRabbitDoor: DoorState | null = adjRabbitDoorInfo
    ? (adjRabbitDoorInfo.kind === "h" ? st.hDoors[adjRabbitDoorInfo.key] : st.vDoors[adjRabbitDoorInfo.key])
    : null;

  const activeSurvivor = st.survivors.find(s => s.id === st.activeSurvivorId) ?? st.survivors[0];
  const flute = st.relics.find(r => r.id === "flute")!;
  const activeCarriedRelics = st.relics.filter(r => r.collected && r.carrierId === activeSurvivor.id);

  const passableTeammates = !isRabbitMode
    ? st.survivors.filter(sv => {
        if (!sv.alive || sv.id === activeSurvivor.id) return false;
        if (sv.x === activeSurvivor.x && sv.y === activeSurvivor.y) return true;
        const dInfo = penglaiDoorKey(activeSurvivor.x, activeSurvivor.y, sv.x, sv.y);
        return dInfo ? (dInfo.kind === "h" ? st.hDoors[dInfo.key] : st.vDoors[dInfo.key]) === "open" : false;
      })
    : [];

  const fluteX = flute.onRabbitNeck ? st.rabbitPos.x : flute.x;
  const fluteY = flute.onRabbitNeck ? st.rabbitPos.y : flute.y;
  const nearFlute = !isRabbitMode && !flute.collected && Math.abs(activeSurvivor.x - fluteX) + Math.abs(activeSurvivor.y - fluteY) <= 1;

  return (
    <div style={panelStyle}>
      {/* Top Title + Play Mode Selector */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>
          🐇 蓬莱十六室 · 第 {st.turn}/{st.sunsetTurn} 回合
          {isRabbitMode ? `（你扮演地兔 · 剩 ${st.rabbitApLeft}/3 AP）` : st.turn === 1 ? "（首回合 4 AP）" : "（常规 3 AP）"}
        </strong>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <button type="button" style={{ ...chipBtnStyle(controlMode === "solo_ai"), fontSize: 11, padding: "4px 8px" }} onClick={() => switchControlMode("solo_ai")}>
            🧑‍🤝‍🧑 单人+AI队友
          </button>
          <button type="button" style={{ ...chipBtnStyle(controlMode === "squad"), fontSize: 11, padding: "4px 8px" }} onClick={() => switchControlMode("squad")}>
            🎮 全局控4人
          </button>
          <button type="button" style={{ ...chipBtnStyle(controlMode === "rabbit", controlMode === "rabbit"), fontSize: 11, padding: "4px 8px" }} onClick={() => switchControlMode("rabbit")}>
            🐇 扮演地兔
          </button>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => handleRestart(nextRandomSeed())}
            title="完全随机重新隐藏所有八仙法宝，开启新局"
          >
            🎲 随机新局
          </button>
        </div>
      </div>

      {/* Eight Immortals Relics Bar (hidden locations — zero spoilers!) */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", background: "rgba(245, 201, 122, 0.07)", padding: "7px 10px", borderRadius: 8, border: "1px solid rgba(245, 201, 122, 0.22)" }}>
        <span style={{ fontSize: 12, color: "#ffe29a", fontWeight: 700 }}>
          八仙法宝 ({st.relics.filter(r => r.collected).length}/4)：
        </span>
        {st.relics.map(rel => {
          const meta = IMMORTAL_RELIC_META[rel.id];
          const carrier = rel.carrierId ? st.survivors.find(s => s.id === rel.carrierId)?.shortLabel : null;
          const canActivate = !isRabbitMode && rel.collected && !rel.usedSkill && (rel.id === "sword" || rel.id === "fan" || rel.id === "donkey") && st.status === "active";
          return (
            <span
              key={rel.id}
              title={meta.desc}
              style={{
                fontSize: 11.5,
                padding: "3px 8px",
                borderRadius: 6,
                background: rel.collected ? "rgba(107, 229, 164, 0.18)" : rel.onRabbitNeck ? "rgba(215, 110, 255, 0.18)" : "rgba(255,255,255,0.06)",
                border: `1px solid ${rel.collected ? "#6be5a4" : rel.onRabbitNeck ? "#d988ff" : "rgba(255,255,255,0.16)"}`,
                display: "inline-flex",
                alignItems: "center",
                gap: 5
              }}
            >
              <span>
                {meta.icon} {meta.name}
                {rel.collected ? ` ✓(${carrier ?? "已获"})` : rel.onRabbitNeck ? "（地兔颈上）" : "（未知房间）"}
              </span>
              {canActivate && (
                <button
                  type="button"
                  style={{ ...chipBtnStyle(true), padding: "1px 6px", fontSize: 10.5 }}
                  onClick={() => {
                    playWorldSfx("anchor");
                    finishUpdate(penglaiUseRelicSkill(st, rel.id as "sword" | "fan" | "donkey"));
                  }}
                >
                  {rel.id === "sword" ? "剑气震笛(1AP)" : "施展(0AP)"}
                </button>
              )}
            </span>
          );
        })}
      </div>

      {/* Squad Bar (interactive in squad mode; status view in solo_ai / rabbit mode) */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 12, opacity: 0.85 }}>
          {st.controlMode === "squad" ? "自由切换参与者：" : st.controlMode === "solo_ai" ? "你的小队（你控1号，其余AI自动配合）：" : "场内 4 名 AI 逃脱者："}
        </span>
        {st.survivors.map(sv => {
          const hasFlute = flute.collected && flute.carrierId === sv.id;
          const clickable = st.controlMode === "squad" && sv.alive && !disabled && st.status === "active";
          return (
            <button
              key={sv.id}
              type="button"
              disabled={!clickable}
              style={{
                ...chipBtnStyle(!isRabbitMode && sv.id === st.activeSurvivorId && sv.alive, !sv.alive),
                opacity: sv.alive ? 1 : 0.42,
                cursor: clickable ? "pointer" : "default",
                fontSize: 12,
                padding: "5px 9px"
              }}
              onClick={() => {
                if (!clickable) return;
                playWorldSfx("pick");
                setSt(penglaiSelectSurvivor(st, sv.id));
              }}
            >
              {sv.name}{hasFlute ? "🪈" : ""}
              {sv.alive
                ? isRabbitMode
                  ? " · 存活"
                  : ` · ${sv.ap}/${sv.maxAp} AP（${penglaiRoomLabel(sv.x, sv.y)}）`
                : " · 已淘汰"}
            </button>
          );
        })}
      </div>

      {/* Clean Universal Action Bar */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" disabled={st.status !== "active"} style={chipBtnStyle(mode === "move")} onClick={() => setMode("move")}>
          {isRabbitMode ? "🐇 高速移动 (1 AP)" : "🚶 移动 (2 AP)"}
        </button>
        <button type="button" disabled={st.status !== "active"} style={chipBtnStyle(mode === "toggle")} onClick={() => setMode("toggle")}>
          🚪 开/关门 (1 AP)
        </button>
        <button type="button" disabled={st.status !== "active"} style={chipBtnStyle(mode === "lock")} onClick={() => setMode("lock")}>
          {isRabbitMode ? "🔓 撬开反锁门 (2 AP)" : "🔒 锁/解锁 (2 AP)"}
        </button>

        {!isRabbitMode && (
          <>
            <button
              type="button"
              disabled={disabled || st.status !== "active" || activeSurvivor.ap < 1}
              style={chipBtnStyle(Boolean(st.decoyPos))}
              onClick={() => {
                playWorldSfx("door");
                setSt(penglaiMakeNoise(st));
              }}
            >
              📢 敲门引兔 (1 AP)
            </button>
            <button type="button" disabled={st.status !== "active"} style={chipBtnStyle(mode === "gale")} onClick={() => setMode("gale")}>
              💨 【劲风】关门 (0 AP·剩{st.galeCharges})
            </button>
            {nearFlute && (
              <button
                type="button"
                disabled={disabled || st.status !== "active"}
                style={{ ...chipBtnStyle(true), background: "rgba(195, 110, 255, 0.28)", borderColor: "#e09eff" }}
                onClick={() => {
                  playWorldSfx("anchor");
                  finishUpdate(penglaiSnatchFlute(st, Boolean(snatchUsed)));
                }}
              >
                🪈 夺取【紫金竹笛】(0 AP)
              </button>
            )}
            {activeCarriedRelics.length > 0 && passableTeammates.map(tm => (
              <button
                key={`pass-${tm.id}`}
                type="button"
                disabled={disabled || st.status !== "active" || activeSurvivor.ap < 1}
                style={chipBtnStyle(true)}
                onClick={() => {
                  playWorldSfx("pick");
                  finishUpdate(penglaiPassRelics(st, tm.id));
                }}
              >
                📦 隔门抛宝给【{tm.name}】(1 AP)
              </button>
            ))}
          </>
        )}

        <button type="button" disabled={disabled || st.status !== "active"} style={chipBtnStyle(true)} onClick={handleEndTurn}>
          {isRabbitMode ? "⏭️ 结束地兔回合（4名AI行动）" : st.controlMode === "solo_ai" ? "⏭️ 结束回合（AI队友+地兔行动）" : "⏭️ 结束小队回合（地兔行动）"}
        </button>
      </div>

      {/* Acoustic Hint + Adjacent Threat Alert */}
      <div
        style={{
          padding: "7px 10px",
          borderRadius: 8,
          fontSize: 12,
          lineHeight: 1.5,
          background: adjRabbitDoor && adjRabbitDoor !== "locked" ? "rgba(210, 60, 60, 0.22)" : "rgba(95, 155, 210, 0.12)",
          border: `1px solid ${adjRabbitDoor && adjRabbitDoor !== "locked" ? "#ff7878" : "rgba(140, 195, 245, 0.3)"}`,
          color: adjRabbitDoor && adjRabbitDoor !== "locked" ? "#ffd0d0" : "#d6ecff"
        }}
      >
        <div>{isRabbitMode ? `🐇 你正位于${penglaiRoomLabel(st.rabbitPos.x, st.rabbitPos.y)}，剩余 ${st.rabbitApLeft}/3 AP。贴近盲区有逃脱者时会泛起红圈「👂异响!」。` : st.rabbitSoundHint}</div>
        {!isRabbitMode && st.status === "active" && adjRabbitDoor && (
          <div style={{ marginTop: 3, fontWeight: 700, color: adjRabbitDoor === "locked" ? "#9bf5c4" : "#ffb0b0" }}>
            {adjRabbitDoor === "open"
              ? "⚠️ 门正敞开！地兔移动仅需 1 AP，结束回合必冲进房间！快夺笛、用纯阳剑气震退，或关门(1 AP)+反锁(2 AP)！"
              : adjRabbitDoor === "closed"
                ? "⚠️ 门仅关闭未反锁！地兔有 3 AP，花 1 AP 开门 + 1 AP 移动就能闯入！必须花 2 AP【锁门】才能卡死它 3 AP！"
                : "✅ 此门已反锁：地兔下回合需花 2 AP 解锁 + 1 AP 开门 = 3 AP，绝对无法闯入！"}
          </div>
        )}
      </div>

      {/* Interactive 4×4 architectural blueprint Canvas with Fog of War */}
      <PenglaiBlueprintCanvas
        state={st}
        mode={mode}
        disabled={disabled}
        keenEarUsed={keenEarUsed}
        onRoomClick={(tx, ty) => applyAction(tx, ty)}
        onDoorClick={(tx, ty) => applyAction(tx, ty, mode === "move" ? "toggle" : mode)}
        onSelectSurvivor={id => {
          if (st.controlMode !== "squad") return;
          playWorldSfx("pick");
          setSt(penglaiSelectSurvivor(st, id));
        }}
      />

      {/* Turn steps breakdown */}
      <div
        style={{
          background: "rgba(255, 110, 110, 0.08)",
          border: "1px solid rgba(255, 140, 140, 0.25)",
          borderRadius: 8,
          padding: "8px 10px",
          fontSize: 12
        }}
      >
        <div style={{ fontWeight: 700, color: "#ffb8b8", marginBottom: 4 }}>
          {isRabbitMode
            ? "👥 逃脱者上回合动静"
            : `🐇 回合行动明细（地兔上回合消耗 ${st.rabbitLastApSpent}/${st.rabbitMaxAp} AP · 解锁 2 AP / 开门 1 AP / 移动 1 AP）`}
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.55, color: "#eedcdc" }}>
          {st.rabbitTurnSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </div>

      {st.status === "lost" && <DefeatBanner message={st.lastLog} onRestart={() => handleRestart(nextRandomSeed())} />}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 7. 亥猪 · 《黑白概率局》 ====================
export function BlackWhiteBowlBoard({ disabled, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createBowlProbState());
  const [lb, setLb] = useState(25);
  const [lw, setLw] = useState(25);
  const livePct = calcBowlWinProbability(lb, lw, st.stage);

  const handleDraw = () => {
    if (disabled || st.status !== "active") return;
    playWorldSfx("pick");
    const next = drawBlackWhiteBowl(st, lb, lw);
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
        <strong>🐗 第 {st.stage}/2 阶段 · 双碗分球概率台</strong>
        <span>剩余抽取机会：{st.attemptsLeft} · 当前理论黑子胜率：<strong style={{ color: livePct >= 70 ? "#6be5a4" : "#ffd27d" }}>{livePct}%</strong></span>
      </div>
      <BlackWhiteBowlCanvas leftBlack={lb} leftWhite={lw} stage={st.stage} lastDraw={st.lastDraw} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div style={{ background: "rgba(255,255,255,0.05)", padding: 10, borderRadius: 8 }}>
          <div>🥣 左碗：⚫ {lb} 黑 / ⚪ {lw} 白</div>
          <label style={{ display: "block", fontSize: 12, marginTop: 6 }}>
            左碗黑子 ({lb})
            <input type="range" min={0} max={50} value={lb} onChange={e => setLb(Number(e.target.value))} style={{ width: "100%" }} />
          </label>
          <label style={{ display: "block", fontSize: 12 }}>
            左碗白子 ({lw})
            <input type="range" min={0} max={50} value={lw} onChange={e => setLw(Number(e.target.value))} style={{ width: "100%" }} />
          </label>
        </div>
        <div style={{ background: "rgba(255,255,255,0.05)", padding: 10, borderRadius: 8 }}>
          <div>🥣 右碗：⚫ {50 - lb} 黑 / ⚪ {50 - lw + (st.stage === 2 ? 10 : 0)} 白</div>
          <small style={{ display: "block", marginTop: 8, opacity: 0.8 }}>
            {st.stage === 2 ? "⚠️ 亥猪偷偷往右碗加了 10 颗白子干扰！" : "把 50 黑 50 白分配进两碗，让综合抽中黑子概率突破 70% 极限！"}
          </small>
        </div>
      </div>
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createBowlProbState())} />
      ) : (
        <button type="button" disabled={disabled} style={chipBtnStyle(true)} onClick={handleDraw}>
          🎲 蒙眼摇碗抽取一子！
        </button>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 8. 地虎（赔钱虎）· 《狭路相逢》 ====================
export function NarrowBridgeBoard({ disabled, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createNarrowBridgeState());

  const handleMove = (move: BridgeMove) => {
    if (disabled || st.status !== "active") return;
    playWorldSfx("door");
    const next = stepNarrowBridge(st, move);
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🐯 独木桥 9 格夺旗 · 回合 {st.turn}</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>赔钱虎意图：{st.forcedCharge ? "🔥 必出冲锋！" : st.tigerIntent === "charge" ? "冲锋" : st.tigerIntent === "shield" ? "架盾" : st.tigerIntent === "feint" ? "虚晃" : "卸力"}</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => setSt(createNarrowBridgeState(nextRandomSeed()))}
          >
            🎲 随机新局
          </button>
        </div>
      </div>
      <NarrowBridgeCanvas state={st} />
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createNarrowBridgeState(st.seed || undefined))} />
      ) : (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button type="button" disabled={disabled} style={chipBtnStyle(false)} onClick={() => handleMove("charge")}>⚡ 全力冲锋（克虚晃）</button>
          <button type="button" disabled={disabled} style={chipBtnStyle(false)} onClick={() => handleMove("sidestep")}>🌀 侧身卸力（克冲锋）</button>
          <button type="button" disabled={disabled} style={chipBtnStyle(false)} onClick={() => handleMove("shield")}>🛡️ 铁壁架盾（稳抗冲锋）</button>
          <button type="button" disabled={disabled} style={chipBtnStyle(false)} onClick={() => handleMove("feint")}>🎭 虚晃诱敌（克架盾）</button>
          {!st.qiaoUsed && (
            <button
              type="button"
              style={chipBtnStyle(true)}
              onClick={() => {
                playWorldSfx("anchor");
                const nextPos = Math.min(8, st.position + 2);
                const next = { ...st, position: nextPos, qiaoUsed: true, lastDelta: 2, lastLog: "乔家劲【钵兰硬撼】硬推 +2 格！", status: nextPos >= 8 ? ("won" as const) : ("active" as const) };
                setSt(next);
                if (next.status === "won") onWin();
              }}
            >
              💪 乔家劲硬撼 (+2格)
            </button>
          )}
          {!st.chenUsed && (
            <button
              type="button"
              style={chipBtnStyle(true)}
              onClick={() => {
                playWorldSfx("pick");
                setSt({ ...st, chenUsed: true, forcedCharge: true, lastLog: "陈俊南嘴炮激怒赔钱虎！下一招他必出「冲锋」，快用【侧身卸力】！" });
              }}
            >
              🗣️ 陈俊南诱敌
            </button>
          )}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 9. 丑牛（女 · 刑官）· 《拔河》 ====================
export function TugOfWarBoard({ disabled, galeUsed, onWin, onHit }: BaseProps) {
  const [st, setSt] = useState(() => createTugOfWarState());
  const [cursor, setCursor] = useState(50);

  useEffect(() => {
    if (st.status !== "active" || st.temptationOpen) return;
    let dir = 1;
    const id = window.setInterval(() => {
      setCursor(prev => {
        const next = prev + dir * 6;
        if (next >= 96) { dir = -1; return 96; }
        if (next <= 4) { dir = 1; return 4; }
        return next;
      });
    }, 45);
    return () => window.clearInterval(id);
  }, [st.status, st.temptationOpen]);

  const handlePull = () => {
    if (disabled || st.status !== "active" || st.temptationOpen) return;
    playWorldSfx("step");
    const dist = Math.abs(cursor - 50);
    const acc = dist <= 12 ? "perfect" : dist <= 26 ? "good" : "miss";
    const synced = galeUsed && !st.galeUsed ? { ...st, galeUsed: true } : st;
    const next = pullTugRope(synced, acc);
    setSt(next);
    if (next.status === "won") {
      playWorldSfx("quest");
      onWin();
    } else if (next.status === "lost") {
      onHit();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !disabled && st.status === "active" && !st.temptationOpen) {
        e.preventDefault();
        handlePull();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
        <strong>🐂 丑牛刑官 · 《拔河》（全员零牺牲破局）</strong>
        <span>拉力进度：{st.ropeGauge}/100 · 已拒绝献祭 {st.refusedSacrifices} 次</span>
      </div>
      <TugOfWarCanvas state={st} />
      <div style={{ height: 10, background: "#2a1b1b", borderRadius: 5, overflow: "hidden", border: "1px solid rgba(255,255,255,0.2)" }}>
        <div style={{ width: `${st.ropeGauge}%`, height: "100%", background: "linear-gradient(90deg, #ff7854, #6be5a4)", transition: "width 0.2s" }} />
      </div>
      {st.status === "lost" ? (
        <DefeatBanner message={st.lastLog} onRestart={() => setSt(createTugOfWarState())} />
      ) : st.temptationOpen ? (
        <div style={{ background: "rgba(170,25,25,0.28)", border: "1px solid #ff6b6b", borderRadius: 10, padding: 10 }}>
          <div style={{ fontWeight: 700, color: "#ff9b9b" }}>⚠️ 丑牛「开业大酬宾」血契诱惑</div>
          <p style={{ fontSize: 12, margin: "6px 0" }}>“只要献祭 1 名队友，我的力气立刻削弱三成、幸存者奖励翻倍——你签不签？”</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={chipBtnStyle(true)} onClick={() => { playWorldSfx("anchor"); setSt(respondTugTemptation(st, false)); }}>
              ✊ 撕碎血契！一个都不能少！
            </button>
            <button
              type="button"
              style={chipBtnStyle(false, true)}
              onClick={() => {
                const next = respondTugTemptation(st, true);
                setSt(next);
                onHit();
              }}
            >
              💀 接受献祭（陷阱）
            </button>
          </div>
        </div>
      ) : (
        <>
          <div style={{ position: "relative", height: 22, background: "#1b1f2a", borderRadius: 6, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: "38%", width: "24%", height: "100%", background: "rgba(107,229,164,0.35)" }} />
            <div style={{ position: "absolute", left: `${cursor}%`, top: 0, width: 6, height: "100%", background: "#ffd27d", transform: "translateX(-50%)" }} />
          </div>
          <button type="button" disabled={disabled} style={chipBtnStyle(true)} onClick={handlePull}>
            🪢 指针入绿区！全员齐喊号子共振发力（Space）
          </button>
        </>
      )}
      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}

// ==================== 10. 辰龙（道城地阴龙）· 《仓颉棋》 ====================
export function CangjieChessBoard({ disabled, onWin }: BaseProps) {
  const [st, setSt] = useState(() => createCangjieState());
  const [sel, setSel] = useState<number[]>([]);

  const handleTile = (idx: number) => {
    if (disabled || st.phase !== "board") return;
    if (sel.includes(idx)) {
      setSel(sel.filter(i => i !== idx));
      return;
    }
    if (sel.length === 0) {
      setSel([idx]);
      return;
    }
    playWorldSfx("pick");
    const next = craftCangjieWord(st, sel[0], idx);
    setSt(next);
    setSel([]);
  };

  const preview = sel.length === 1 ? `已选「${st.tray[sel[0]]}」，再点一枚偏旁合成汉字` : "任点两枚偏旁木块在凤凰衔书台拼字（如 人+木=休、日+月=明、田+力=男、女+子=好、人+言=信、口+门=问）";

  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <strong>🐉 道城压轴 · 《仓颉棋》（{st.phase === "draft" ? "阶段① 红门点将" : st.phase === "board" ? "阶段② 凤凰衔书台造字" : "阶段③ 文巧云赌命破【隔断】"}）</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>天秤：我方 {st.formedWords.length}/{st.targetWords} 字 : {st.enemyWords} 字 对手</span>
          <button
            type="button"
            style={{ ...chipBtnStyle(false), fontSize: 11, padding: "4px 8px" }}
            onClick={() => { setSt(createCangjieState(nextRandomSeed())); setSel([]); }}
          >
            🎲 随机字盘
          </button>
        </div>
      </div>
      <CangjieAltarCanvas state={st} />

      {st.phase === "draft" && (
        <div style={{ background: "rgba(180,45,45,0.16)", border: "1px solid rgba(255,140,120,0.4)", borderRadius: 10, padding: 10 }}>
          <div style={{ fontSize: 13 }}>已点将队友：{st.draftedAllies.join("、")}</div>
          <p style={{ fontSize: 12, opacity: 0.9, margin: "6px 0" }}>高台上青龙冷眼俯视。在最后一行点将卷轴上，写下那个数十年前便已香消玉殒的传奇名字——</p>
          <button type="button" disabled={disabled} style={chipBtnStyle(true)} onClick={() => setSt(summonWenQiaoyunInDraft(st))}>
            ✍️ 落笔点将：【文巧云】——开启红门！
          </button>
        </div>
      )}

      {st.phase === "board" && (
        <>
          <div style={{ fontSize: 12, color: "#ffd89b" }}>{preview}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 6 }}>
            {st.tray.map((rad, idx) => (
              <button
                key={`${rad}-${idx}`}
                type="button"
                disabled={disabled}
                style={{
                  ...chipBtnStyle(sel.includes(idx)),
                  padding: "10px 0",
                  fontSize: 16,
                  textAlign: "center"
                }}
                onClick={() => handleTile(idx)}
              >
                {rad}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <div style={{ fontSize: 12 }}>
              已落秤汉字：{st.formedWords.length === 0 ? "（暂无）" : st.formedWords.map(w => `【${w.char}】`).join(" ")}
            </div>
            {st.raidCharges > 0 && st.enemyWords > 0 && (
              <button type="button" style={chipBtnStyle(false)} onClick={() => setSt(raidCangjieOpponent(st))}>
                ⚔️ 派乔家劲抢字（剩 {st.raidCharges} 次）
              </button>
            )}
          </div>
          {/* Quick hint preview when first tile selected */}
          {sel.length === 1 && (
            <small style={{ opacity: 0.72 }}>
              提示：与「{st.tray[sel[0]]}」可拼成合法字的木块之一：
              {st.tray.filter((r, i) => i !== sel[0] && combineCangjieRadicals(st.tray[sel[0]], r)).slice(0, 3).join("、") || "试试换一枚主偏旁"}
            </small>
          )}
        </>
      )}

      {st.phase === "wager" && (
        <div style={{ background: "rgba(245,201,122,0.16)", border: "1px solid #f5c97a", borderRadius: 10, padding: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#ffe29a" }}>🔥 青龙犯规引动玄武重伤 · 文巧云直面地阴龙「赌命」！</div>
          <p style={{ fontSize: 12, margin: "6px 0" }}>
            文巧云神智清明地踏上书台，以数十年反叛先驱之志向地阴龙发起生死赌命。地阴龙闭目轻笑，甘愿认输赴死——
          </p>
          <button
            type="button"
            disabled={disabled}
            style={chipBtnStyle(true)}
            onClick={() => {
              setSt(resolveCangjieWager(st));
              onWin();
            }}
          >
            💥 粉碎天穹【隔断】——唤醒全城记忆！
          </button>
        </div>
      )}

      <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>{st.lastLog}</p>
    </div>
  );
}
