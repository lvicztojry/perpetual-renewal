"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./world-modals.module.css";

// ==================== 1. 人鼠 · 仓库寻道（7×7 潜行棋盘） ====================
const RAT_WALLS = new Set(["2,1", "4,1", "1,3", "3,3", "5,3", "2,5", "4,5"]);
const RAT_SHARDS = [
  { id: "s1", x: 1, y: 1 },
  { id: "s2", x: 5, y: 1 },
  { id: "s3", x: 5, y: 5 }
];
const RAT_EXIT = { x: 3, y: 6 };
const PATROL_A = [
  { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 },
  { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 2 }
];
const PATROL_B = [
  { x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 },
  { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 4 }
];

export function RatStealthBoard({
  disabled,
  snatchUsed,
  assisted,
  onWin,
  onHit
}: {
  disabled: boolean;
  snatchUsed: boolean;
  assisted: boolean;
  onWin: () => void;
  onHit: () => void;
}) {
  const [pos, setPos] = useState({ x: 3, y: 0 });
  const [step, setStep] = useState(0);
  const [collected, setCollected] = useState<string[]>([]);
  const [freezeTurns, setFreezeTurns] = useState(0);
  const [msg, setMsg] = useState("躲开红格巡逻鼠，集齐 3 枚金色「道」碎片后到达底部绿色撤离口！");
  const prevSnatch = useRef(snatchUsed);
  const prevAssist = useRef(assisted);

  useEffect(() => {
    if (snatchUsed && !prevSnatch.current) {
      prevSnatch.current = true;
      setCollected(prev => {
        const next = [...prev];
        let grabbed = false;
        for (const s of RAT_SHARDS) {
          if (!next.includes(s.id) && Math.abs(s.x - pos.x) + Math.abs(s.y - pos.y) <= 3) {
            next.push(s.id);
            grabbed = true;
            break;
          }
        }
        if (!grabbed) {
          const fallback = RAT_SHARDS.find(s => !next.includes(s.id));
          if (fallback) next.push(fallback.id);
        }
        setMsg("【探囊】发动！隔空抓回了一枚「道」碎片！");
        return next;
      });
    }
  }, [pos.x, pos.y, snatchUsed]);

  useEffect(() => {
    if (assisted && !prevAssist.current) {
      prevAssist.current = true;
      setFreezeTurns(3);
      setMsg("同行伙伴声东击西，两只巡逻鼠停滞 3 回合！");
    }
  }, [assisted]);

  const ratA = PATROL_A[step % PATROL_A.length];
  const ratANext = PATROL_A[(step + 1) % PATROL_A.length];
  const ratB = PATROL_B[step % PATROL_B.length];
  const ratBNext = PATROL_B[(step + 1) % PATROL_B.length];

  const moveTo = useCallback((nx: number, ny: number) => {
    if (disabled) return;
    if (nx < 0 || nx > 6 || ny < 0 || ny > 6) return;
    if (Math.abs(nx - pos.x) + Math.abs(ny - pos.y) !== 1) return;
    if (RAT_WALLS.has(`${nx},${ny}`)) return;

    const nextStep = freezeTurns > 0 ? step : step + 1;
    if (freezeTurns > 0) setFreezeTurns(f => f - 1);
    const nRatA = PATROL_A[nextStep % PATROL_A.length];
    const nRatB = PATROL_B[nextStep % PATROL_B.length];

    if ((nx === nRatA.x && ny === nRatA.y) || (nx === nRatB.x && ny === nRatB.y)) {
      setPos({ x: 3, y: 0 });
      setStep(nextStep);
      setMsg("被巡逻鼠撞个正着！你退回北口，消耗 1 次容错！");
      onHit();
      return;
    }

    const shard = RAT_SHARDS.find(s => s.x === nx && s.y === ny && !collected.includes(s.id));
    const nextCol = shard ? [...collected, shard.id] : collected;
    if (shard) {
      setCollected(nextCol);
      setMsg(`拿到「道」碎片 (${nextCol.length}/3)！${nextCol.length === 3 ? "快冲向南口绿门撤离！" : ""}`);
    }
    setPos({ x: nx, y: ny });
    setStep(nextStep);

    if (nx === RAT_EXIT.x && ny === RAT_EXIT.y && nextCol.length === RAT_SHARDS.length) {
      setMsg("成功带着全部「道」碎片撤离北仓！");
      onWin();
    }
  }, [collected, disabled, freezeTurns, onHit, onWin, pos.x, pos.y, step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); moveTo(pos.x, pos.y - 1); }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); moveTo(pos.x, pos.y + 1); }
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); moveTo(pos.x - 1, pos.y); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); moveTo(pos.x + 1, pos.y); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, moveTo, pos.x, pos.y]);

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>碎片：{collected.length} / 3</span>
        <span>{freezeTurns > 0 ? `巡逻鼠冻结中 (${freezeTurns}步)` : "方向键 / WASD 或点击相邻格移动"}</span>
      </div>
      <div className={styles.stealthGrid} role="grid" aria-label="人鼠仓库潜行棋盘">
        {Array.from({ length: 49 }, (_, i) => {
          const x = i % 7, y = Math.floor(i / 7);
          const isWall = RAT_WALLS.has(`${x},${y}`);
          const isPlayer = pos.x === x && pos.y === y;
          const isRat = (ratA.x === x && ratA.y === y) || (ratB.x === x && ratB.y === y);
          const isWarn = freezeTurns === 0 && ((ratANext.x === x && ratANext.y === y) || (ratBNext.x === x && ratBNext.y === y));
          const isShard = RAT_SHARDS.some(s => s.x === x && s.y === y && !collected.includes(s.id));
          const isExit = RAT_EXIT.x === x && RAT_EXIT.y === y;
          const adj = Math.abs(x - pos.x) + Math.abs(y - pos.y) === 1 && !isWall;
          return (
            <button
              key={`${x}-${y}`}
              type="button"
              className={styles.stealthCell}
              disabled={disabled || !adj}
              data-wall={isWall}
              data-player={isPlayer}
              data-shard={isShard}
              data-exit={isExit}
              data-rat={isRat}
              data-warn={isWarn}
              data-adj={adj}
              onClick={() => moveTo(x, y)}
            >
              {isPlayer ? "我" : isRat ? "鼠" : isShard ? "道" : isExit ? "门" : isWall ? "箱" : ""}
            </button>
          );
        })}
      </div>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}

// ==================== 2. 人兔 · 锁死密室（实时节奏时机逃脱） ====================
const LOCK_STAGES = [
  { name: "① 切断配电总闸", speed: 1.15, start: 34, width: 26 },
  { name: "② 撬开通风管道格栅", speed: 1.45, start: 52, width: 22 },
  { name: "③ 拔下电锁保险栓", speed: 1.75, start: 22, width: 19 },
  { name: "④ 拉开防盗逃生门", speed: 2.05, start: 60, width: 17 }
];

export function RabbitTimingEscape({
  disabled,
  snatchUsed,
  assisted,
  onStageClear,
  onMiss
}: {
  disabled: boolean;
  snatchUsed: boolean;
  assisted: boolean;
  onStageClear: (stageIndex: number) => void;
  onMiss: () => void;
}) {
  const [stageIdx, setStageIdx] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [msg, setMsg] = useState("周铁喊道：“抓准指针滑进金色安全区，按空格或点击按钮开锁！”");
  const dirRef = useRef(1);
  const posRef = useRef(0);
  const prevSnatch = useRef(snatchUsed);

  const stage = LOCK_STAGES[Math.min(stageIdx, LOCK_STAGES.length - 1)];
  const zoneWidth = assisted ? Math.min(42, stage.width + 12) : stage.width;

  useEffect(() => {
    if (snatchUsed && !prevSnatch.current) {
      prevSnatch.current = true;
      setMsg("【探囊】隔空拔下暗锁插销，直接跳过当前机关！");
      const next = stageIdx + 1;
      setStageIdx(next);
      onStageClear(stageIdx);
    }
  }, [onStageClear, snatchUsed, stageIdx]);

  useEffect(() => {
    if (disabled || stageIdx >= LOCK_STAGES.length) return;
    let raf = 0;
    const tick = () => {
      posRef.current += dirRef.current * stage.speed;
      if (posRef.current >= 100) { posRef.current = 100; dirRef.current = -1; }
      if (posRef.current <= 0) { posRef.current = 0; dirRef.current = 1; }
      setCursor(posRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [disabled, stage.speed, stageIdx]);

  const strike = useCallback(() => {
    if (disabled || stageIdx >= LOCK_STAGES.length) return;
    const p = posRef.current;
    if (p >= stage.start && p <= stage.start + zoneWidth) {
      const next = stageIdx + 1;
      setStageIdx(next);
      setMsg(next >= LOCK_STAGES.length ? "四道机关全开！你拉着周铁冲出了密室！" : `精准破解「${stage.name}」！准备下一道机关！`);
      onStageClear(stageIdx);
    } else {
      setMsg("偏了！电弧溅起，消耗 1 次容错机会，稳住再来！");
      onMiss();
    }
  }, [disabled, onMiss, onStageClear, stage.name, stage.start, stageIdx, zoneWidth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !disabled) { e.preventDefault(); strike(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, strike]);

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <strong>{stageIdx < LOCK_STAGES.length ? stage.name : "全部机关已解开"}</strong>
        <span>进度 {Math.min(stageIdx, 4)} / 4{assisted ? " · 搭档拓宽安全区" : ""}</span>
      </div>
      <div className={styles.timingTrack}>
        <div className={styles.timingZone} style={{ left: `${stage.start}%`, width: `${zoneWidth}%` }} />
        <div className={styles.timingNeedle} style={{ left: `${cursor}%` }} />
      </div>
      <button type="button" className={styles.miniActionBtn} disabled={disabled || stageIdx >= LOCK_STAGES.length} onClick={strike}>
        立即开锁（Space）
      </button>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}

// ==================== 3. 天级时刻 · 阶段1 落雷阵眼走位 ====================
const TIAN_BEACONS = [
  { id: "b1", x: 0, y: 0 },
  { id: "b2", x: 4, y: 0 },
  { id: "b3", x: 4, y: 4 }
];
const LIGHTNING_WAVES: Set<string>[] = [
  new Set(["1,1", "2,1", "3,1", "1,3", "3,3"]),
  new Set(["2,0", "2,2", "2,4", "0,2", "4,2"]),
  new Set(["0,1", "1,2", "3,2", "4,3", "2,3"])
];

export function TianBossPhase1Dodge({
  disabled,
  onClearPhase,
  onHit
}: {
  disabled: boolean;
  onClearPhase: () => void;
  onHit: () => void;
}) {
  const [pos, setPos] = useState({ x: 0, y: 4 });
  const [wave, setWave] = useState(0);
  const [lit, setLit] = useState<string[]>([]);
  const [msg, setMsg] = useState("天羊降下赤红落雷！避开红框雷区，走过并点亮 3 处金色阵眼！");

  const danger = LIGHTNING_WAVES[wave % LIGHTNING_WAVES.length];
  const nextDanger = LIGHTNING_WAVES[(wave + 1) % LIGHTNING_WAVES.length];

  const move = useCallback((nx: number, ny: number) => {
    if (disabled) return;
    if (nx < 0 || nx > 4 || ny < 0 || ny > 4) return;
    if (Math.abs(nx - pos.x) + Math.abs(ny - pos.y) !== 1) return;
    const nw = wave + 1;
    const hitWave = LIGHTNING_WAVES[nw % LIGHTNING_WAVES.length];
    if (hitWave.has(`${nx},${ny}`)) {
      setWave(nw);
      setMsg("被天幕落雷擦中！消耗 1 点信念容错！");
      onHit();
      return;
    }
    const b = TIAN_BEACONS.find(item => item.x === nx && item.y === ny && !lit.includes(item.id));
    const nextLit = b ? [...lit, b.id] : lit;
    if (b) {
      setLit(nextLit);
      setMsg(`点亮高台阵眼 (${nextLit.length}/3)！`);
    }
    setPos({ x: nx, y: ny });
    setWave(nw);
    if (nextLit.length === TIAN_BEACONS.length) {
      setMsg("三处阵眼齐亮，撕裂天羊护盾！进入阶段 2：假面节奏反制！");
      onClearPhase();
    }
  }, [disabled, lit, onClearPhase, onHit, pos.x, pos.y, wave]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); move(pos.x, pos.y - 1); }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); move(pos.x, pos.y + 1); }
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); move(pos.x - 1, pos.y); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); move(pos.x + 1, pos.y); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, move, pos.x, pos.y]);

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>阶段 1 · 高台落雷阵</span>
        <span>已点亮阵眼：{lit.length} / 3</span>
      </div>
      <div className={styles.dodgeGrid} role="grid" aria-label="天羊高台落雷躲避阵">
        {Array.from({ length: 25 }, (_, i) => {
          const x = i % 5, y = Math.floor(i / 5);
          const isPlayer = pos.x === x && pos.y === y;
          const isBeacon = TIAN_BEACONS.some(b => b.x === x && b.y === y && !lit.includes(b.id));
          const isStrike = danger.has(`${x},${y}`);
          const isWarn = nextDanger.has(`${x},${y}`);
          const adj = Math.abs(x - pos.x) + Math.abs(y - pos.y) === 1;
          return (
            <button
              key={`${x}-${y}`}
              type="button"
              className={styles.stealthCell}
              disabled={disabled || !adj}
              data-player={isPlayer}
              data-shard={isBeacon}
              data-rat={isStrike}
              data-warn={isWarn}
              data-adj={adj}
              onClick={() => move(x, y)}
            >
              {isPlayer ? "我" : isBeacon ? "阵" : isWarn ? "雷" : ""}
            </button>
          );
        })}
      </div>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}

// ==================== 4. 天级时刻 · 阶段2 假面节奏反制 ====================
export function TianBossPhase2Parry({
  disabled,
  assisted,
  onClearPhase,
  onHit
}: {
  disabled: boolean;
  assisted: boolean;
  onClearPhase: () => void;
  onHit: () => void;
}) {
  const [hits, setHits] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [msg, setMsg] = useState("天羊假面亮起赤光！按空格或点击，在金色区间内完成 2 次精准反制！");
  const dirRef = useRef(1);
  const posRef = useRef(0);
  const zWidth = assisted ? 26 : 18;
  const zStart = hits === 0 ? 40 : 62;

  useEffect(() => {
    if (disabled || hits >= 2) return;
    let raf = 0;
    const speed = hits === 0 ? 1.75 : 2.15;
    const tick = () => {
      posRef.current += dirRef.current * speed;
      if (posRef.current >= 100) { posRef.current = 100; dirRef.current = -1; }
      if (posRef.current <= 0) { posRef.current = 0; dirRef.current = 1; }
      setCursor(posRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [disabled, hits]);

  const parry = useCallback(() => {
    if (disabled || hits >= 2) return;
    const p = posRef.current;
    if (p >= zStart && p <= zStart + zWidth) {
      const nextHits = hits + 1;
      setHits(nextHits);
      if (nextHits >= 2) {
        setMsg("假面震裂！进入终局四面假面指认！");
        onClearPhase();
      } else {
        setMsg("完美格挡 1 次！天羊加速反击，再来一次！");
      }
    } else {
      setMsg("反制落空！消耗 1 点信念容错！");
      onHit();
    }
  }, [disabled, hits, onClearPhase, onHit, zStart, zWidth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !disabled) { e.preventDefault(); parry(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, parry]);

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>阶段 2 · 假面节奏反制</span>
        <span>反制进度：{hits} / 2</span>
      </div>
      <div className={styles.timingTrack}>
        <div className={styles.timingZone} style={{ left: `${zStart}%`, width: `${zWidth}%` }} />
        <div className={styles.timingNeedle} style={{ left: `${cursor}%` }} />
      </div>
      <button type="button" className={styles.miniActionBtn} disabled={disabled || hits >= 2} onClick={parry}>
        震碎假面（Space）
      </button>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}

// ==================== 5. 人蛇 · 暗渠控流（5×5 空间水道旋转解谜） ====================
type PipeShape = "straight" | "corner" | "block";
type PipeCell = { shape: PipeShape; rot: number; locked?: boolean };

const PIPE_PORTS: Record<PipeShape, number[]> = {
  straight: [1, 3],
  corner: [0, 1],
  block: []
};

function openDirs(cell: PipeCell): number[] {
  return PIPE_PORTS[cell.shape].map(d => (d + cell.rot) % 4);
}

function pipeGlyph(cell: PipeCell): string {
  if (cell.shape === "block") return "■";
  const r = ((cell.rot % 4) + 4) % 4;
  if (cell.shape === "straight") return r % 2 === 0 ? "━" : "┃";
  return r === 0 ? "┗" : r === 1 ? "┏" : r === 2 ? "┓" : "┛";
}

function initialSnakeGrid(): PipeCell[][] {
  return [
    [{ shape: "corner", rot: 1 }, { shape: "straight", rot: 0 }, { shape: "straight", rot: 1 }, { shape: "corner", rot: 2 }, { shape: "block", rot: 0, locked: true }],
    [{ shape: "straight", rot: 1 }, { shape: "corner", rot: 2 }, { shape: "corner", rot: 1 }, { shape: "straight", rot: 1 }, { shape: "corner", rot: 3 }],
    [{ shape: "straight", rot: 1 }, { shape: "corner", rot: 0 }, { shape: "straight", rot: 1 }, { shape: "corner", rot: 1 }, { shape: "straight", rot: 1 }],
    [{ shape: "block", rot: 0, locked: true }, { shape: "corner", rot: 3 }, { shape: "straight", rot: 0 }, { shape: "corner", rot: 2 }, { shape: "straight", rot: 0 }],
    [{ shape: "block", rot: 0, locked: true }, { shape: "straight", rot: 0 }, { shape: "corner", rot: 0 }, { shape: "straight", rot: 0 }, { shape: "block", rot: 0, locked: true }]
  ];
}

function floodWater(grid: PipeCell[][], startX: number, startY: number, entryDir: number): Set<string> {
  const seen = new Set<string>();
  const startCell = grid[startY]?.[startX];
  if (!startCell || !openDirs(startCell).includes(entryDir)) return seen;
  const q: [number, number][] = [[startX, startY]];
  seen.add(`${startX},${startY}`);
  const dxy: [number, number, number, number][] = [
    [0, -1, 0, 2],
    [1, 0, 1, 3],
    [0, 1, 2, 0],
    [-1, 0, 3, 1]
  ];
  while (q.length) {
    const [x, y] = q.shift()!;
    const dirs = openDirs(grid[y][x]);
    for (const [dx, dy, outDir, oppDir] of dxy) {
      if (!dirs.includes(outDir)) continue;
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (nx < 0 || nx >= 5 || ny < 0 || ny >= 5 || seen.has(k)) continue;
      if (openDirs(grid[ny][nx]).includes(oppDir)) {
        seen.add(k);
        q.push([nx, ny]);
      }
    }
  }
  return seen;
}

export function SnakeSluicePuzzle({
  disabled,
  assisted,
  onWin
}: {
  disabled: boolean;
  assisted: boolean;
  onWin: () => void;
}) {
  const [grid, setGrid] = useState<PipeCell[][]>(() => initialSnakeGrid());
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState(false);

  const clean = floodWater(grid, 0, 2, 3);
  const toxic = floodWater(grid, 2, 0, 0);
  const outletClean = clean.has("4,2") && openDirs(grid[2][4]).includes(1);
  const outletToxic = toxic.has("4,2");

  const rotateCell = (x: number, y: number) => {
    if (disabled || won || grid[y][x].locked) return;
    const next = grid.map((row, ry) =>
      row.map((cell, rx) => (rx === x && ry === y ? { ...cell, rot: (cell.rot + 1) % 4 } : cell))
    );
    setGrid(next);
    setMoves(m => m + 1);
    const nc = floodWater(next, 0, 2, 3);
    const nt = floodWater(next, 2, 0, 0);
    if (nc.has("4,2") && openDirs(next[2][4]).includes(1) && !nt.has("4,2")) {
      setWon(true);
      onWin();
    }
  };

  const applyAutoAlign = () => {
    if (disabled || won) return;
    const next = grid.map(row => row.map(c => ({ ...c })));
    next[0][2] = { shape: "straight", rot: 0 };
    next[2][0] = { shape: "straight", rot: 0 };
    next[2][1] = { shape: "straight", rot: 0 };
    next[2][2] = { shape: "straight", rot: 0 };
    next[2][3] = { shape: "straight", rot: 0 };
    next[2][4] = { shape: "straight", rot: 0 };
    setGrid(next);
    setWon(true);
    onWin();
  };

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>清流入口：左中(💧) → 目标：右中(🎯)</span>
        <span>毒水入口：顶中(☠) · 已调 {moves} 次</span>
      </div>
      <div className={styles.dodgeGrid}>
        {Array.from({ length: 25 }, (_, i) => {
          const x = i % 5, y = Math.floor(i / 5);
          const cell = grid[y][x];
          const k = `${x},${y}`;
          const isClean = clean.has(k);
          const isToxic = toxic.has(k);
          const isEntryClean = x === 0 && y === 2;
          const isExit = x === 4 && y === 2;
          const isEntryToxic = x === 2 && y === 0;
          return (
            <button
              key={k}
              type="button"
              className={styles.pipeCell}
              data-clean={isClean && !isToxic}
              data-toxic={isToxic}
              data-locked={Boolean(cell.locked)}
              disabled={disabled || won || cell.locked}
              onClick={() => rotateCell(x, y)}
            >
              <span className={styles.pipeGlyph}>{pipeGlyph(cell)}</span>
              {isEntryClean && <em className={styles.pipeTag}>💧</em>}
              {isExit && <em className={styles.pipeTag}>🎯</em>}
              {isEntryToxic && <em className={styles.pipeTag}>☠</em>}
            </button>
          );
        })}
      </div>
      <div className={styles.miniControls}>
        <button type="button" onClick={() => setGrid(initialSnakeGrid())} disabled={disabled || won}>重置管道</button>
        {assisted && <button type="button" className={styles.miniActionBtn} onClick={applyAutoAlign} disabled={disabled || won}>搭档校准水闸</button>}
      </div>
      <p className={styles.miniHint}>
        {won
          ? "清流贯通东口、红浊毒水被彻底隔离！人蛇收起闸钥匙！"
          : outletToxic
            ? "警告：红浊毒水渗入了东口！先点击顶中(☠)或中间弯管截断毒水！"
            : outletClean
              ? "清流已接通东口！"
              : "点击管道格顺时针旋转 90°，连通左中💧与右中🎯，同时截断顶中☠毒水。"}
      </p>
    </div>
  );
}

// ==================== 6. 人猪 · 贪婪天平（3 回合骰子筹码心理战） ====================
export function PigDiceDuel({
  disabled,
  keenEarUsed,
  assisted,
  onWin,
  onLose
}: {
  disabled: boolean;
  keenEarUsed: boolean;
  assisted: boolean;
  onWin: () => void;
  onLose: () => void;
}) {
  const [round, setRound] = useState(1);
  const [myChips, setMyChips] = useState(6);
  const [pigChips, setPigChips] = useState(6);
  const [roll, setRoll] = useState(() => ({ my1: 4, my2: 3, pigVis: 3, pigHid: 2 }));
  const [msg, setMsg] = useState("第 1 局开盅前：你摇出 4 + 3 = 7 点，人猪明骰 3 点、暗骰盖在盅内。跟注、加注还是弃牌？");
  const [done, setDone] = useState(false);

  const nextRoll = (r: number) => {
    const seq = [
      { my1: 5, my2: 4, pigVis: 5, pigHid: 2 },
      { my1: 3, my2: 3, pigVis: 4, pigHid: 5 },
      { my1: 6, my2: 4, pigVis: 3, pigHid: 4 }
    ];
    return seq[(r - 1) % seq.length];
  };

  const resolve = (action: "call" | "raise" | "fold") => {
    if (disabled || done) return;
    const myTotal = roll.my1 + roll.my2 + (assisted ? 1 : 0);
    const pigTotal = roll.pigVis + roll.pigHid;
    let nextMe = myChips;
    let nextPig = pigChips;
    let note = "";

    if (action === "fold") {
      nextMe = Math.max(0, myChips - 1);
      nextPig = pigChips + 1;
      note = `你果断弃牌止损（-1 筹码）。人猪暗骰是 ${roll.pigHid}（共 ${pigTotal} 点）。`;
    } else {
      const stake = action === "raise" ? 4 : 2;
      if (myTotal >= pigTotal) {
        nextMe = myChips + stake;
        nextPig = Math.max(0, pigChips - stake);
        note = `开盅！你 ${myTotal} 点 ≥ 人猪 ${pigTotal} 点（暗骰 ${roll.pigHid}），赢走 ${stake} 枚筹码！`;
      } else {
        nextMe = Math.max(0, myChips - stake);
        nextPig = pigChips + stake;
        note = `开盅！人猪暗骰是 ${roll.pigHid}（共 ${pigTotal} 点 > 你 ${myTotal} 点），你损失 ${stake} 枚筹码！`;
      }
    }

    setMyChips(nextMe);
    setPigChips(nextPig);

    if (nextPig <= 0 || (round >= 3 && nextMe >= nextPig)) {
      setDone(true);
      setMsg(`${note} 人猪筹码崩盘，赌坊铁门轰然打开！`);
      onWin();
      return;
    }
    if (nextMe <= 0 || (round >= 3 && nextMe < nextPig)) {
      setDone(true);
      setMsg(`${note} 本轮筹码落败，消耗 1 次机会重开赌局！`);
      onLose();
      setTimeout(() => {
        setRound(1);
        setMyChips(6);
        setPigChips(6);
        setRoll({ my1: 4, my2: 3, pigVis: 3, pigHid: 2 });
        setDone(false);
      }, 900);
      return;
    }

    const nr = round + 1;
    const nRoll = nextRoll(nr);
    setRound(nr);
    setRoll(nRoll);
    setMsg(`${note} 进入第 ${nr}/3 局！`);
  };

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>第 {round} / 3 局</span>
        <span>你的筹码：{myChips} 🪙 · 人猪：{pigChips} 🪙</span>
      </div>
      <div className={styles.diceTable}>
        <div className={styles.diceSide}>
          <small>你的双骰{assisted ? "（搭档 +1 点）" : ""}</small>
          <div className={styles.diceRow}>
            <span className={styles.die}>{roll.my1}</span>
            <span className={styles.die}>{roll.my2}</span>
            <strong>共 {roll.my1 + roll.my2 + (assisted ? 1 : 0)} 点</strong>
          </div>
        </div>
        <div className={styles.diceSide}>
          <small>人猪双骰（一明一暗）</small>
          <div className={styles.diceRow}>
            <span className={styles.die}>{roll.pigVis}</span>
            <span className={styles.die} data-hidden="true">
              {keenEarUsed ? `${Math.max(1, roll.pigHid - 1)}-${Math.min(6, roll.pigHid + 1)}` : "?"}
            </span>
            <strong>{keenEarUsed ? "灵闻已听出区间" : "暗盅未开"}</strong>
          </div>
        </div>
      </div>
      <div className={styles.miniControls}>
        <button type="button" className={styles.miniActionBtn} disabled={disabled || done} onClick={() => resolve("raise")}>加注压桌（±4 筹码）</button>
        <button type="button" disabled={disabled || done} onClick={() => resolve("call")}>稳健跟注（±2 筹码）</button>
        <button type="button" disabled={disabled || done} onClick={() => resolve("fold")}>弃牌止损（-1 筹码）</button>
      </div>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}

// ==================== 7. 地马 · 雨夜折返跑（三道实时变道竞速） ====================
type LaneItem = { id: number; lane: number; col: number; kind: "bolt" | "dao" };

export function HorseLaneDash({
  disabled,
  assisted,
  onWin,
  onHit
}: {
  disabled: boolean;
  assisted: boolean;
  onWin: () => void;
  onHit: () => void;
}) {
  const [lane, setLane] = useState(1);
  const [collected, setCollected] = useState(0);
  const [items, setItems] = useState<LaneItem[]>([
    { id: 1, lane: 0, col: 5, kind: "bolt" },
    { id: 2, lane: 1, col: 7, kind: "dao" },
    { id: 3, lane: 2, col: 6, kind: "bolt" }
  ]);
  const [msg, setMsg] = useState("暴雨高架三车道！按 W/S 或点车道切换，躲避⚡红雷、收集 5 枚◆道光标！");
  const laneRef = useRef(1);
  const collectedRef = useRef(0);
  const seqRef = useRef(4);
  const wonRef = useRef(false);

  const switchLane = useCallback((nextLane: number) => {
    if (disabled || wonRef.current) return;
    const clamped = Math.max(0, Math.min(2, nextLane));
    laneRef.current = clamped;
    setLane(clamped);
  }, [disabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || wonRef.current) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); switchLane(laneRef.current - 1); }
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); switchLane(laneRef.current + 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, switchLane]);

  useEffect(() => {
    if (disabled || wonRef.current) return;
    const timer = setInterval(() => {
      if (wonRef.current) return;
      setItems(prev => {
        const moved: LaneItem[] = [];
        for (const it of prev) {
          const nc = it.col - 1;
          if (nc === 1 && it.lane === laneRef.current) {
            if (it.kind === "dao") {
              const nextCol = collectedRef.current + 1;
              collectedRef.current = nextCol;
              setCollected(nextCol);
              if (nextCol >= 5) {
                wonRef.current = true;
                setMsg("集齐 5 枚道光标！地马被震退，留下一枚「潮汐铜铃」！");
                onWin();
              } else {
                setMsg(`漂亮！已夺得 ${nextCol}/5 枚道光标！`);
              }
            } else {
              setMsg("被地马红雷擦中！消耗 1 次容错，快变道！");
              onHit();
            }
            continue;
          }
          if (nc >= 0) moved.push({ ...it, col: nc });
        }
        const s = seqRef.current++;
        const boltLane = (s * 2) % 3;
        const daoLane = (boltLane + 1) % 3;
        moved.push({ id: s * 10 + 1, lane: boltLane, col: 7, kind: "bolt" });
        if (s % 2 === 0) moved.push({ id: s * 10 + 2, lane: daoLane, col: 7, kind: "dao" });
        return moved;
      });
    }, assisted ? 460 : 370);
    return () => clearInterval(timer);
  }, [assisted, disabled, onHit, onWin]);

  return (
    <div className={styles.miniWrap}>
      <div className={styles.miniHud}>
        <span>收集进度：{collected} / 5 ◆</span>
        <span>W/S 或点车道变道{assisted ? "（搭档减速）" : ""}</span>
      </div>
      <div className={styles.laneTrack}>
        {[0, 1, 2].map(l => (
          <div key={l} className={styles.laneRow} data-active={lane === l} onClick={() => switchLane(l)}>
            {Array.from({ length: 8 }, (_, col) => {
              const isPlayer = col === 1 && lane === l;
              const obj = items.find(it => it.lane === l && it.col === col);
              return (
                <div key={col} className={styles.laneCell} data-player={isPlayer} data-bolt={obj?.kind === "bolt"} data-dao={obj?.kind === "dao"}>
                  {isPlayer ? "🏃" : obj?.kind === "bolt" ? "⚡" : obj?.kind === "dao" ? "◆" : ""}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className={styles.miniControls}>
        <button type="button" onClick={() => switchLane(lane - 1)} disabled={disabled || lane === 0}>↑ 上车道</button>
        <button type="button" onClick={() => switchLane(lane + 1)} disabled={disabled || lane === 2}>↓ 下车道</button>
      </div>
      <p className={styles.miniHint}>{msg}</p>
    </div>
  );
}
