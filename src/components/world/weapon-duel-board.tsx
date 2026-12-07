"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Circle, Crosshair, Drama, Grip, Link, Shield, Skull, Sword } from "lucide-react";
import {
  WEAPON_DUEL_CARD_NAMES,
  type WeaponDuelAction,
  type WeaponDuelCard,
  type WeaponDuelCommand,
  type WeaponDuelView,
  type WeaponDuelVisibleItem
} from "@/lib/world/weapon-duel";
import { playWorldSfx } from "./world-sfx";
import styles from "./weapon-duel-board.module.css";

type DuelRole = "solo" | "strategist" | "fighter";
type Side = keyof WeaponDuelView["sides"];
type TargetAction = "move" | "aim";

type WeaponDuelBoardProps = {
  view: WeaponDuelView;
  disabled?: boolean;
  role?: DuelRole;
  companionName?: string;
  onCommand: (command: WeaponDuelCommand) => void;
  onExit?: () => void;
};

const SIDES = ["red", "blue"] as const;
const SIDE_NAMES = { red: "红方", blue: "蓝方" };
const ROLE_NAMES = { solo: "单机", strategist: "策划者", fighter: "搏斗者" };
const PHASE_NAMES = { plan: "暗扣出牌", fight: "场内交锋", meeting: "战术会面", finished: "裁判结算" };
const OUTCOME_NAMES = { win: "红方胜出", loss: "蓝方胜出", double: "双方出局", unresolved: "牌局未决" };
const REASON_NAMES = { stamina: "耐力耗尽", recovery: "回收超时" };
const ACTION_NAMES = { move: "走一格", aim: "选道具目标", push: "用棍推动", guard: "守位", recover: "回收", drop: "放下", use: "使用道具", pick: "拾取" };
const CARD_ICONS = { knife: Sword, staff: Grip, rope: Link, stone: Circle, shield: Shield, life: Drama, death: Skull };
const CARD_TEXT = {
  knife: "攻击相邻格，命中扣一点耐力。",
  staff: "瞄准同一通道里一至两格内的位置，再选目标上下左右的空格。推出回收区可打断归还。",
  rope: "限制相邻目标当拍拾取道具。",
  stone: "投向一至两格，命中扣一点耐力。石落在目标格，相邻一格就能捡。近投需留两拍拾取和回收，远投通常来不及回收。",
  shield: "挡住当拍耐力损失和推动。",
  life: "JOKER · 使用时揭晓，属于需要回收的道具。",
  death: "另弃两张手牌，取消交锋。对方暗牌退回，发动方最多补一张。"
} satisfies Record<WeaponDuelCard["kind"], string>;

function actionKey(action: WeaponDuelAction) {
  if (action.type === "push") return `push:${action.target}:${action.destination}`;
  if ("target" in action) return `${action.type}:${action.target}`;
  if (action.type === "pick") return `pick:${action.item}`;
  return action.type;
}

function cellName(position: number) {
  return `${position < 6 ? "近侧" : "远侧"}${position % 6 + 1}格`;
}

function itemName(item: WeaponDuelVisibleItem) {
  return item.kind === "concealed" ? "暗面道具" : WEAPON_DUEL_CARD_NAMES[item.kind];
}

function itemLabel(item: WeaponDuelVisibleItem) {
  return `${SIDE_NAMES[item.owner]}的${itemName(item)}${item.used ? "（已使用）" : ""}`;
}

function ItemMark({ item }: { item: WeaponDuelVisibleItem }) {
  const Icon = item.kind === "concealed" ? Drama : CARD_ICONS[item.kind];
  return <Icon size={14} strokeWidth={2} aria-hidden="true" />;
}

function DuelHand({ hand, disabled, onCommand }: {
  hand: WeaponDuelCard[];
  disabled: boolean;
  onCommand: WeaponDuelBoardProps["onCommand"];
}) {
  const [cardId, setCardId] = useState<string>();
  const [discard, setDiscard] = useState<string[]>([]);
  const selected = hand.find(card => card.id === cardId);
  const choosingDiscard = selected?.kind === "death";

  function selectCard(card: WeaponDuelCard) {
    if (choosingDiscard && card.id !== cardId) {
      setDiscard(previous => previous.includes(card.id)
        ? previous.filter(id => id !== card.id)
        : [...previous, card.id]);
      return;
    }
    setCardId(card.id === cardId ? undefined : card.id);
    setDiscard([]);
  }

  return (
    <>
      <div className={styles.sectionHeading}>
        <h3>红方手牌</h3>
        <span>{hand.length} 张</span>
      </div>
      {hand.length === 0 ? <p>等待出牌结算。</p> : (
        <>
          <div className={styles.hand} role="group" aria-label={choosingDiscard ? "选择两张弃牌" : "选择出牌"}>
            {hand.map(card => {
              const Icon = CARD_ICONS[card.kind];
              const discarding = discard.includes(card.id);
              const isSelected = cardId === card.id;
              const name = WEAPON_DUEL_CARD_NAMES[card.kind];
              return (
                <button
                  key={card.id}
                  type="button"
                  className={styles.card}
                  aria-label={choosingDiscard && !isSelected ? `弃置${name}` : name}
                  aria-pressed={isSelected || discarding}
                  data-discard={discarding}
                  disabled={disabled || (card.kind === "death" && hand.length < 3) || (choosingDiscard && discard.length === 2 && !discarding && !isSelected)}
                  onClick={() => selectCard(card)}
                >
                  <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                  <span>{card.kind === "life" ? "JOKER" : name}</span>
                  {discarding && <Check className={styles.discardMark} size={12} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <p className={styles.hint} aria-live="polite">
            {choosingDiscard ? `${CARD_TEXT.death} 已选弃牌 ${discard.length}/2，点击死牌可取消。`
              : selected ? CARD_TEXT[selected.kind] : "选一张牌暗扣，双方锁定后揭牌。"}
          </p>
          <button
            type="button"
            className={styles.primary}
            disabled={disabled || !selected || (choosingDiscard && discard.length !== 2)}
            onClick={() => {
              if (selected) onCommand({ type: "play", card: selected.id, ...(choosingDiscard ? { discard } : {}) });
            }}
          >
            锁定出牌
          </button>
        </>
      )}
    </>
  );
}

function SideStatus({ side, view }: { side: Side; view: WeaponDuelView }) {
  const { stamina, returned, holding } = view.sides[side];
  const held = view.items.find(item => item.id === holding);
  const showItems = view.phase === "fight" || (view.phase === "finished" && view.items.length > 0);
  return (
    <div className={styles.sideStatus} data-side={side}>
      <div className={styles.sideHeading}>
        <strong>{SIDE_NAMES[side]}</strong>
        <span className={styles.stamina} aria-label={`${SIDE_NAMES[side]}耐力 ${stamina}/3`} role="img">
          {[1, 2, 3].map(point => <i key={point} data-filled={point <= stamina} />)}
        </span>
      </div>
      {showItems && (
        <div className={styles.sideInfo}>
          <span data-returned={returned}>{returned ? "已回收" : "待回收"}</span>
          <span>{held ? `持有${itemLabel(held)}` : "空手"}</span>
        </div>
      )}
    </div>
  );
}

function DuelArena({ view, disabled, canAct, onCommand }: {
  view: WeaponDuelView;
  disabled: boolean;
  canAct: boolean;
  onCommand: WeaponDuelBoardProps["onCommand"];
}) {
  const [selectedKey, setSelectedKey] = useState<string>();
  const [targetMode, setTargetMode] = useState<TargetAction>();
  const [staffTarget, setStaffTarget] = useState<number>();

  const fighting = view.phase === "fight";
  const legal = fighting && canAct ? view.legalActions : [];
  const selected = legal.find(action => actionKey(action) === selectedKey);
  const moves = legal.filter(action => action.type === "move");
  const aims = legal.filter(action => action.type === "aim");
  const pushes = legal.filter(action => action.type === "push");
  const hasEquipmentTargets = aims.length > 0 || pushes.length > 0;
  const mode = targetMode ?? (moves.length ? "move" : "aim");
  const aimingStaff = mode === "aim" && pushes.length > 0;
  const gridActions = mode === "move" ? moves : aims;
  const items = fighting || view.phase === "finished" ? view.items : [];
  const held = items.find(item => item.id === view.sides.red.holding);
  const canReachOwnStone = legal.some(action => action.type === "pick"
    && items.some(item => item.id === action.item && item.owner === "red" && item.kind === "stone"));
  const position = selected?.type === "move" ? selected.target : view.sides.red.position;
  const stepsToRecover = Math.max(0, position % 6 - 2);

  function selectAction(action: WeaponDuelAction) {
    setSelectedKey(actionKey(action));
    if (action.type !== "push") setStaffTarget(undefined);
  }

  function selectMode(mode: TargetAction) {
    setTargetMode(mode);
    setStaffTarget(undefined);
    setSelectedKey(undefined);
  }

  function selectStaffTarget(cell: number) {
    setStaffTarget(cell === staffTarget ? undefined : cell);
    setSelectedKey(undefined);
  }

  return (
    <section className={styles.arena} aria-label="玻璃房棋盘">
      <div className={styles.sectionHeading}>
        <h3>玻璃房</h3>
        {fighting && (
          <div className={styles.beats} role="img" aria-label={`第 ${view.beat} 拍，共 3 拍`}>
            {[1, 2, 3].map(beat => <span key={beat} data-past={beat < view.beat} data-current={beat === view.beat}>{beat}</span>)}
          </div>
        )}
      </div>
      <div className={styles.sideStatuses}>
        {SIDES.map(side => <SideStatus key={side} side={side} view={view} />)}
      </div>
      {(moves.length > 0 || hasEquipmentTargets) && (
        <div className={styles.controls} role="group" aria-label="棋盘操作">
          {moves.length > 0 && <button type="button" aria-pressed={mode === "move"} disabled={disabled} onClick={() => selectMode("move")}>走一格</button>}
          {hasEquipmentTargets && <button type="button" aria-pressed={mode === "aim"} disabled={disabled} onClick={() => selectMode("aim")}><Crosshair size={14} aria-hidden="true" />{pushes.length ? ACTION_NAMES.push : ACTION_NAMES.aim}</button>}
        </div>
      )}
      <div className={styles.glass}>
        <div className={styles.zones} aria-hidden="true">
          <span data-side="red">红方回收区</span>
          <span data-side="blue">蓝方回收区</span>
        </div>
        <div className={styles.floor}>
          {Array.from({ length: 12 }, (_, cell) => {
            const occupants = SIDES.filter(side => view.sides[side].position === cell);
            const ground = items.filter(item => item.location === "ground" && item.position === cell);
            const option = aimingStaff
              ? pushes.find(action => action.target === staffTarget && action.destination === cell)
              : gridActions.find(action => action.target === cell);
            const chosenStaffTarget = aimingStaff && staffTarget === cell;
            const selectableStaffTarget = aimingStaff && staffTarget === undefined && pushes.some(action => action.target === cell);
            const active = !disabled && (option !== undefined || chosenStaffTarget || selectableStaffTarget);
            const label = [cellName(cell), ...occupants.map(side => SIDE_NAMES[side]), ...ground.map(itemLabel)].join("，");
            const contents = (
              <>
                <span className={styles.coordinate} aria-hidden="true">{cell % 6 + 1}</span>
                {occupants.map(side => (
                  <span key={side} className={styles.token} data-side={side}>{side === "red" ? "红" : "蓝"}</span>
                ))}
                {ground.length > 0 && (
                  <span className={styles.ground}>
                    {ground.map(item => <span key={item.id} data-side={item.owner} title={itemLabel(item)}><ItemMark item={item} /></span>)}
                  </span>
                )}
              </>
            );
            const zone = cell % 6 < 3 ? "red" : "blue";
            return active ? (
              <button
                key={cell}
                type="button"
                className={styles.cell}
                data-side={zone}
                data-target={option?.type === "push" ? "push" : mode}
                aria-label={`${chosenStaffTarget ? "重选目标，当前瞄准" : option?.type === "push" ? "推至" : mode === "move" ? "移动至" : "瞄准"}${label}`}
                aria-pressed={chosenStaffTarget || (option !== undefined && selectedKey === actionKey(option))}
                onClick={() => option ? selectAction(option) : selectStaffTarget(cell)}
              >
                {contents}
              </button>
            ) : <div key={cell} className={styles.cell} data-side={zone} aria-label={label} role="img">{contents}</div>;
          })}
        </div>
        <div className={styles.lanes} aria-hidden="true"><span>上排近侧</span><span>下排远侧</span></div>
      </div>
      {fighting && (
        <p className={styles.hint}>
          {view.sides.red.returned ? "红方道具已归还，可以继续行动。"
            : canReachOwnStone && !selected ? "现在可以先捡回自己的石头。同拍争抢时，石头的原归属方优先。"
              : `红方${selected?.type === "move" ? "移动后" : ""}距回收区 ${stepsToRecover} 步，回收另占一拍。`}
        </p>
      )}
      {fighting && canAct && (
        legal.length > 0 ? (
          <>
            <div className={styles.controls} role="group" aria-label="其他动作">
              {legal.filter(action => !("target" in action)).map(action => {
                const item = action.type === "pick" ? items.find(item => item.id === action.item) : undefined;
                return (
                  <button
                    key={actionKey(action)}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selectedKey === actionKey(action)}
                    onClick={() => selectAction(action)}
                  >
                    {item && <ItemMark item={item} />}
                    {item ? `${item.position === view.sides.red.position ? "拾取" : "伸手拾取"}${itemLabel(item)}` : ACTION_NAMES[action.type]}
                  </button>
                );
              })}
            </div>
            <div className={styles.confirm}>
              <span className={styles.hint} aria-live="polite">
                {selected?.type === "push"
                  ? `瞄准${cellName(selected.target)}，推至${cellName(selected.destination)}${selected.target % 6 >= 3 && selected.destination % 6 < 3 && !view.sides.blue.returned ? "，可推出蓝方回收区" : ""}。`
                  : selected && "target" in selected
                    ? `${selected.type === "move" ? "移动至" : "瞄准"}${cellName(selected.target)}`
                    : selected ? ACTION_NAMES[selected.type]
                      : aimingStaff ? staffTarget === undefined ? "先选择瞄准格。" : `已瞄准${cellName(staffTarget)}，再选一处相邻落点。`
                        : "选择一项动作后确认。"}
                {aims.length > 0 && mode === "aim" && (!selected || selected.type === "aim") && held && held.kind !== "concealed" && (
                  <span className={styles.effect}> · {CARD_TEXT[held.kind]}</span>
                )}
              </span>
              <button type="button" className={styles.primary} disabled={disabled || !selected} onClick={() => {
                if (selected) onCommand({ type: "act", action: selected });
              }}>
                确认本拍
              </button>
            </div>
          </>
        ) : <p role="status">等待本拍结算。</p>
      )}
      {fighting && !canAct && <p role="status">搏斗者正在场内行动。</p>}
    </section>
  );
}

function DuelHistory({ history }: { history: string[] }) {
  if (!history.length) return null;
  return (
    <div className={styles.history}>
      <p role="status">{history[history.length - 1]}</p>
      {history.length > 1 && (
        <details>
          <summary>较早记录（{history.length - 1}）</summary>
          <ol className={styles.log}>
            {history.slice(0, -1).map((entry, index) => <li key={index}>{entry}</li>)}
          </ol>
        </details>
      )}
    </div>
  );
}

export function WeaponDuelBoard({ view, disabled = false, role = "solo", companionName, onCommand, onExit }: WeaponDuelBoardProps) {
  const inputKey = `${role}:${view.revision}:${view.round}:${view.phase}:${view.beat}`;
  const previous = useRef({ phase: view.phase, round: view.round, beat: view.beat });

  useEffect(() => {
    const last = previous.current;
    if (last.phase === "fight" && (view.phase === "finished" || view.round > last.round || view.beat > last.beat)) {
      playWorldSfx("duel");
    }
    previous.current = { phase: view.phase, round: view.round, beat: view.beat };
  }, [view.phase, view.round, view.beat]);

  return (
    <section className={styles.board} aria-label="三拍玻璃房">
      <header className={styles.header}>
        <div>
          <h2>三拍玻璃房</h2>
          <p role="status">第 {view.round} 轮 · {PHASE_NAMES[view.phase]} · {ROLE_NAMES[role]}{view.tutorial ? " · 教学局" : ""}</p>
        </div>
        <div className={styles.controls}>
          {role === "solo" && (view.phase === "plan" || view.phase === "finished") && (
            <button type="button" disabled={disabled} onClick={() => onCommand({ type: "restart", tutorial: true })}>教学局</button>
          )}
          {onExit && <button type="button" onClick={onExit}>退出</button>}
        </div>
      </header>

      <div className={styles.layout} data-phase={view.phase} data-role={role}>
        <div className={styles.desk}>
          {view.phase === "plan" && (
            <section className={styles.panel} aria-label="牌桌">
              {role === "fighter" ? (
                <>
                  <h3>牌桌</h3>
                  <p role="status">等待策划者锁定手牌。</p>
                </>
              ) : <DuelHand key={inputKey} hand={view.hand} disabled={disabled} onCommand={onCommand} />}
              <p className={styles.hint}><span className={styles.faceDown} aria-hidden="true" /> 蓝方暗牌 {view.opponentHandSize} 张</p>
            </section>
          )}
          {view.phase === "meeting" && (
            <section className={styles.panel} aria-label="战术会面">
              <h3>死牌会面</h3>
              <p>本轮交锋取消。{role !== "solo" && "可在房间内与搭档商量下一轮策略。"}</p>
              {role === "solo" && (
                <p>{companionName ?? "搭档"}说：{view.sides.red.stamina === 1
                  ? "“我只剩一格耐力了。下轮帮我留一拍守位，别和对面硬换。”"
                  : view.sides.blue.stamina === 1
                    ? "“蓝方只剩一格耐力。下一轮先看对面拿了什么，有空当再出手。”"
                    : "“这一轮省下来了。下次我可以先把道具归还，剩下的拍数由你决定怎么走。”"}</p>
              )}
              <button type="button" className={styles.primary} disabled={disabled || view.meetingReady} onClick={() => onCommand({ type: "ready" })}>
                {view.meetingReady ? "已准备，等待搭档" : "结束会面"}
              </button>
            </section>
          )}
          {view.phase === "finished" && view.outcome && (
            <section className={styles.panel} aria-label="对局结果">
              <h3>{OUTCOME_NAMES[view.outcome]}</h3>
              {view.outcome === "unresolved" && <p>手牌不足以继续出牌。</p>}
              {SIDES.filter(side => view.reasons[side].length > 0).map(side => (
                <p key={side}>{SIDE_NAMES[side]} · {view.reasons[side].map(reason => REASON_NAMES[reason]).join("、")}</p>
              ))}
              {role === "solo" && <button type="button" className={styles.primary} disabled={disabled} onClick={() => onCommand({ type: "restart" })}>随机重赛</button>}
            </section>
          )}
          <DuelHistory history={view.history} />
        </div>

        <DuelArena key={inputKey} view={view} disabled={disabled} canAct={role !== "strategist"} onCommand={onCommand} />
      </div>
    </section>
  );
}
