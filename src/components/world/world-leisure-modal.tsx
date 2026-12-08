"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Coffee, Gamepad2, Gift, X } from "lucide-react";
import { COMBAT_CONSUMABLES, type CombatConsumableId } from "@/lib/world/combat";
import {
  buySeedWithTokens,
  craftCafeDrink,
  CROPS,
  type CropId,
  type HomesteadState
} from "@/lib/world/homestead";
import styles from "./world-modals.module.css";

const CAFE_RECIPES: { id: CombatConsumableId; costText: string; reaction: string }[] = [
  { id: "latte_focus", costText: "需要：星露麦 ×1", reaction: "“奶泡拉得真稳，喝完这杯感觉精神头全回来了！”" },
  { id: "mint_brew", costText: "需要：夜光薄荷 ×1", reaction: "“清凉的薄荷香配着雨声，等会儿进外域肯定更敏锐。”" },
  { id: "tomato_soup", costText: "需要：暖阳番茄 ×1", reaction: "“热腾腾的番茄浓汤，比终焉之地的冷风舒服多了。”" },
  { id: "berry_tart", costText: "需要：萤火浆果 ×1 + 新鲜鸡蛋 ×1", reaction: "“居然能在这里吃到刚出炉的浆果挞……今天真值得记下来。”" }
];

export function WorldLeisureModal({
  homestead,
  guests,
  onChange,
  onBubble,
  onClose
}: {
  homestead: HomesteadState;
  guests: { id: string; name: string; title: string }[];
  onChange: (next: HomesteadState, notice?: string) => void;
  onBubble: (name: string, text: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"cafe" | "arcade" | "prize">("cafe");
  const [guestId, setGuestId] = useState<string>(guests[0]?.id ?? "solo");
  const guest = guests.find(g => g.id === guestId) ?? { id: "solo", name: "余念安", title: "引路人" };

  // ---- Cafe Pour-Over Minigame ----
  const [selectedDrink, setSelectedDrink] = useState<CombatConsumableId>("latte_focus");
  const [brewing, setBrewing] = useState(false);
  const [brewCursor, setBrewCursor] = useState(0);
  const brewPosRef = useRef(0);
  const brewDirRef = useRef(1);
  const [cafeMsg, setCafeMsg] = useState(`你邀约「${guest.name}」在余烬咖啡馆靠窗坐下。选一款饮品开始手冲拉花吧！`);

  useEffect(() => {
    if (!brewing) return;
    let raf = 0;
    const tick = () => {
      brewPosRef.current += brewDirRef.current * 1.9;
      if (brewPosRef.current >= 100) { brewPosRef.current = 100; brewDirRef.current = -1; }
      if (brewPosRef.current <= 0) { brewPosRef.current = 0; brewDirRef.current = 1; }
      setBrewCursor(brewPosRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [brewing]);

  const finishBrew = useCallback(() => {
    if (!brewing) return;
    setBrewing(false);
    const p = brewPosRef.current;
    const perfect = p >= 38 && p <= 64;
    const res = craftCafeDrink(homestead, selectedDrink, perfect);
    if (!res.ok) {
      setCafeMsg("食材不足！先去「农牧」收获对应作物或鸡蛋再来手冲吧。");
      return;
    }
    const meta = COMBAT_CONSUMABLES[selectedDrink];
    const rec = CAFE_RECIPES.find(r => r.id === selectedDrink);
    const note = perfect
      ? `【完美拉花！】做出「${meta.name} ×${res.bonus}」！${guest.name}笑着说：${rec?.reaction ?? ""}`
      : `手冲完成，获得「${meta.name} ×1」。${guest.name}点点头：${rec?.reaction ?? ""}`;
    setCafeMsg(note);
    onChange(res.state, note);
    onBubble(guest.name, rec?.reaction?.replace(/^“|”$/g, "") ?? "这杯真不错！");
  }, [brewing, guest.name, homestead, onBubble, onChange, selectedDrink]);

  // ---- Pixel Arcade: Game 1 (Whack-a-Mole Reflex Blitz) ----
  const [arcadeGame, setArcadeGame] = useState<"mole" | "snake">("mole");
  const [moleActive, setMoleActive] = useState<number>(-1);
  const [moleScore, setMoleScore] = useState(0);
  const [moleTime, setMoleTime] = useState(0);
  const moleScoreRef = useRef(0);

  useEffect(() => {
    if (moleTime <= 0) return;
    const t = setInterval(() => {
      setMoleTime(prev => {
        if (prev <= 1) {
          setMoleActive(-1);
          const earned = Math.max(4, Math.floor(moleScoreRef.current / 5));
          const next: HomesteadState = {
            ...homestead,
            arcadeTokens: homestead.arcadeTokens + earned,
            highScores: { ...homestead.highScores, mole: Math.max(homestead.highScores.mole, moleScoreRef.current) },
            hangoutCount: homestead.hangoutCount + 1
          };
          onChange(next, `电玩厅结算：打地鼠得分 ${moleScoreRef.current}，赢得 ${earned} 枚电玩代币！`);
          onBubble(guest.name, moleScoreRef.current >= 60 ? "手速太快了！这台街机排行榜归你了！" : "差一点破纪录，下局我帮你盯着左排！");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [guest.name, homestead, moleTime, onBubble, onChange]);

  useEffect(() => {
    if (moleTime <= 0) return;
    const hop = setInterval(() => {
      setMoleActive(Math.floor(Math.random() * 9));
    }, 620);
    return () => clearInterval(hop);
  }, [moleTime]);

  const startMole = () => {
    moleScoreRef.current = 0;
    setMoleScore(0);
    setMoleTime(15);
    setMoleActive(Math.floor(Math.random() * 9));
  };

  const hitMole = (idx: number) => {
    if (moleTime <= 0 || idx !== moleActive) return;
    moleScoreRef.current += 10;
    setMoleScore(moleScoreRef.current);
    setMoleActive(-1);
  };

  // ---- Pixel Arcade: Game 2 (Ember Pixel Snake 10x8) ----
  const [snakeOn, setSnakeOn] = useState(false);
  const [snake, setSnake] = useState<{ x: number; y: number }[]>([{ x: 4, y: 4 }, { x: 3, y: 4 }]);
  const [food, setFood] = useState<{ x: number; y: number }>({ x: 7, y: 4 });
  const [snakeScore, setSnakeScore] = useState(0);
  const snakeDirRef = useRef<{ dx: number; dy: number }>({ dx: 1, dy: 0 });
  const snakeScoreRef = useRef(0);

  const startSnake = () => {
    snakeDirRef.current = { dx: 1, dy: 0 };
    snakeScoreRef.current = 0;
    setSnake([{ x: 4, y: 4 }, { x: 3, y: 4 }]);
    setFood({ x: 7, y: 4 });
    setSnakeScore(0);
    setSnakeOn(true);
  };

  useEffect(() => {
    if (!snakeOn) return;
    const onKey = (e: KeyboardEvent) => {
      const d = snakeDirRef.current;
      if ((e.key === "ArrowUp" || e.key === "w" || e.key === "W") && d.dy !== 1) { e.preventDefault(); snakeDirRef.current = { dx: 0, dy: -1 }; }
      if ((e.key === "ArrowDown" || e.key === "s" || e.key === "S") && d.dy !== -1) { e.preventDefault(); snakeDirRef.current = { dx: 0, dy: 1 }; }
      if ((e.key === "ArrowLeft" || e.key === "a" || e.key === "A") && d.dx !== 1) { e.preventDefault(); snakeDirRef.current = { dx: -1, dy: 0 }; }
      if ((e.key === "ArrowRight" || e.key === "d" || e.key === "D") && d.dx !== -1) { e.preventDefault(); snakeDirRef.current = { dx: 1, dy: 0 }; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [snakeOn]);

  useEffect(() => {
    if (!snakeOn) return;
    const tick = setInterval(() => {
      setSnake(prev => {
        const head = prev[0];
        const nx = head.x + snakeDirRef.current.dx;
        const ny = head.y + snakeDirRef.current.dy;
        const hitWall = nx < 0 || nx >= 10 || ny < 0 || ny >= 8;
        const hitSelf = prev.some(seg => seg.x === nx && seg.y === ny);
        if (hitWall || hitSelf) {
          setSnakeOn(false);
          const earned = Math.max(4, Math.floor(snakeScoreRef.current / 5));
          const next: HomesteadState = {
            ...homestead,
            arcadeTokens: homestead.arcadeTokens + earned,
            highScores: { ...homestead.highScores, snake: Math.max(homestead.highScores.snake, snakeScoreRef.current) },
            hangoutCount: homestead.hangoutCount + 1
          };
          onChange(next, `像素贪吃蛇结束！得分 ${snakeScoreRef.current}，赢得 ${earned} 枚电玩代币！`);
          return prev;
        }
        const ate = nx === food.x && ny === food.y;
        const nextSnake = [{ x: nx, y: ny }, ...(ate ? prev : prev.slice(0, -1))];
        if (ate) {
          snakeScoreRef.current += 10;
          setSnakeScore(snakeScoreRef.current);
          setFood({ x: (nx * 3 + 5) % 10, y: (ny * 5 + 3) % 8 });
        }
        return nextSnake;
      });
    }, 240);
    return () => clearInterval(tick);
  }, [food.x, food.y, homestead, onChange, snakeOn]);

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="休闲邀约场所">
      <div className={`${styles.modal} ${styles.combatModal}`}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            {tab === "cafe" ? <Coffee size={18} /> : tab === "arcade" ? <Gamepad2 size={18} /> : <Gift size={18} />}
            <h2>旧城休闲街 · 咖啡馆与像素电玩厅</h2>
            <span className={styles.headerMeta}>电玩代币 {homestead.arcadeTokens} 🪙 · 邀约次数 {homestead.hangoutCount}</span>
          </div>
          <div className={styles.tabs} role="tablist">
            <button type="button" data-active={tab === "cafe"} onClick={() => setTab("cafe")}>余烬咖啡馆</button>
            <button type="button" data-active={tab === "arcade"} onClick={() => setTab("arcade")}>像素电玩厅</button>
            <button type="button" data-active={tab === "prize"} onClick={() => setTab("prize")}>代币兑奖台</button>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="关闭休闲街" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.combatSelectBody}>
          {/* Guest Invitation Selector */}
          <div className={styles.seedBar}>
            <small>同行邀约对象：</small>
            {guests.map(g => (
              <button
                key={g.id}
                type="button"
                className={styles.drinkBtn}
                data-active={guest.id === g.id}
                onClick={() => {
                  setGuestId(g.id);
                  setCafeMsg(`你约上「${g.name}（${g.title}）」一起逛街，选个项目开始吧！`);
                }}
              >
                {g.name}
              </button>
            ))}
          </div>

          {tab === "cafe" && (
            <div className={styles.miniWrap}>
              <div className={styles.combatEnemyGrid}>
                {CAFE_RECIPES.map(rec => {
                  const meta = COMBAT_CONSUMABLES[rec.id];
                  const owned = homestead.drinks[rec.id] ?? 0;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      className={styles.combatEnemyCard}
                      data-active={selectedDrink === rec.id}
                      onClick={() => setSelectedDrink(rec.id)}
                    >
                      <div className={styles.combatEnemyHead}>
                        <span className={styles.combatIcon}>{meta.icon}</span>
                        <div>
                          <strong>{meta.name}（现存 {owned}）</strong>
                          <small>{rec.costText}</small>
                        </div>
                      </div>
                      <p className={styles.combatReward}>{meta.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className={styles.timingTrack}>
                <div className={styles.timingZone} style={{ left: "38%", width: "26%" }} />
                <div className={styles.timingNeedle} style={{ left: `${brewCursor}%` }} />
              </div>
              <div className={styles.miniControls}>
                {!brewing ? (
                  <button type="button" className={styles.miniActionBtn} onClick={() => { brewPosRef.current = 0; setBrewing(true); }}>
                    开始手冲拉花（金色区间完美双倍出品）
                  </button>
                ) : (
                  <button type="button" className={styles.miniActionBtn} onClick={finishBrew}>
                    收杯拉花！
                  </button>
                )}
              </div>
              <p className={styles.miniHint}>{cafeMsg}</p>
            </div>
          )}

          {tab === "arcade" && (
            <div className={styles.miniWrap}>
              <div className={styles.miniControls}>
                <button type="button" className={styles.drinkBtn} data-active={arcadeGame === "mole"} onClick={() => setArcadeGame("mole")}>
                  极速霓虹打地鼠（最高 {homestead.highScores.mole}）
                </button>
                <button type="button" className={styles.drinkBtn} data-active={arcadeGame === "snake"} onClick={() => setArcadeGame("snake")}>
                  余烬像素贪吃蛇（最高 {homestead.highScores.snake}）
                </button>
              </div>

              {arcadeGame === "mole" ? (
                <>
                  <div className={styles.miniHud}>
                    <span>得分：{moleScore}</span>
                    <span>剩余时间：{moleTime}s · 陪同：{guest.name}</span>
                  </div>
                  <div className={styles.moleGrid}>
                    {Array.from({ length: 9 }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        className={styles.moleCell}
                        data-up={moleActive === i}
                        onClick={() => hitMole(i)}
                      >
                        {moleActive === i ? "🐹" : "🕳️"}
                      </button>
                    ))}
                  </div>
                  <button type="button" className={styles.miniActionBtn} disabled={moleTime > 0} onClick={startMole}>
                    {moleTime > 0 ? "激战中…快敲地鼠！" : "投币开局（15 秒赢代币）"}
                  </button>
                </>
              ) : (
                <>
                  <div className={styles.miniHud}>
                    <span>得分：{snakeScore}</span>
                    <span>方向键 / WASD 控制 · 陪同：{guest.name}</span>
                  </div>
                  <div className={styles.snakeGrid}>
                    {Array.from({ length: 80 }, (_, i) => {
                      const x = i % 10, y = Math.floor(i / 10);
                      const isHead = snake[0]?.x === x && snake[0]?.y === y;
                      const isBody = !isHead && snake.some(s => s.x === x && s.y === y);
                      const isFood = food.x === x && food.y === y;
                      return (
                        <div key={i} className={styles.snakeCell} data-head={isHead} data-body={isBody} data-food={isFood}>
                          {isFood ? "🍒" : ""}
                        </div>
                      );
                    })}
                  </div>
                  <div className={styles.miniControls}>
                    <button type="button" className={styles.miniActionBtn} disabled={snakeOn} onClick={startSnake}>
                      {snakeOn ? "游戏进行中…" : "开始贪吃蛇"}
                    </button>
                    {snakeOn && (
                      <>
                        <button type="button" onClick={() => { if (snakeDirRef.current.dy !== 1) snakeDirRef.current = { dx: 0, dy: -1 }; }}>↑</button>
                        <button type="button" onClick={() => { if (snakeDirRef.current.dy !== -1) snakeDirRef.current = { dx: 0, dy: 1 }; }}>↓</button>
                        <button type="button" onClick={() => { if (snakeDirRef.current.dx !== 1) snakeDirRef.current = { dx: -1, dy: 0 }; }}>←</button>
                        <button type="button" onClick={() => { if (snakeDirRef.current.dx !== -1) snakeDirRef.current = { dx: 1, dy: 0 }; }}>→</button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "prize" && (
            <div className={styles.combatEnemyGrid}>
              {(Object.keys(CROPS) as CropId[]).map(cid => {
                const c = CROPS[cid];
                return (
                  <div key={cid} className={styles.combatEnemyCard}>
                    <div className={styles.combatEnemyHead}>
                      <span className={styles.combatIcon}>{c.icon}</span>
                      <div>
                        <strong>{c.name}种子 ×2</strong>
                        <small>现存 {homestead.seeds[cid] ?? 0} 枚</small>
                      </div>
                    </div>
                    <p className={styles.combatReward}>{c.desc}</p>
                    <button
                      type="button"
                      className={styles.miniActionBtn}
                      disabled={homestead.arcadeTokens < c.tokenCost}
                      onClick={() => onChange(buySeedWithTokens(homestead, cid), `兑换成功！获得「${c.name}种子 ×2」！`)}
                    >
                      兑换 ({c.tokenCost} 🪙)
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
