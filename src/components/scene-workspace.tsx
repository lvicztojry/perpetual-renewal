"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, MapPin, Plus, Send, X } from "lucide-react";
import { JourneyEntry } from "./journey-entry";
import { playAbilityIntro, ABILITY_INTRO_STATE_EVENT } from "@/lib/ability-events";
import { createClientId } from "@/lib/client-sync/id";
import { reportJourneyEvidence, JOURNEY_REVEAL_EVENT, JOURNEY_PAGE_EVENT } from "@/lib/journey/events";
import { redactSensitiveResponseText } from "@/lib/http/response-safety";
import type { SceneDefinition, SceneView } from "@/lib/scenes/types";
import styles from "./scene-workspace.module.css";

type Person = { id: string; name: string; speakingStyle: string };
type Draft = Omit<SceneDefinition, "objects"> & { objectLines: string };
type Kind = "speak" | "act" | "observe";
const emptyDraft = (): Draft => ({ name: "", description: "", location: "", timeOfDay: "", weather: "", intention: "", objectLines: "" });
const meal: Draft = { name: "一起吃顿饭", description: "傍晚的房间，窗外有雨。桌上有两碗面，我们可以坐下来慢慢说话。", location: "一间可以安心坐下的房间", timeOfDay: "傍晚", weather: "窗外有雨", intention: "一起吃顿饭，聊聊近况", objectLines: "餐桌｜房间中央\n两碗面｜放在桌上\n窗户｜可以看到外面的雨" };
const rainNight: Draft = { name: "窗边听雨", description: "夜深了，屋里只亮着一盏暖黄的台灯，雨点轻轻敲在玻璃上，适合把平时没说完的话慢慢说开。", location: "安静的旧城客厅", timeOfDay: "深夜", weather: "细雨连绵", intention: "靠在窗边喝热茶，安安静静聊一会儿", objectLines: "台灯｜散发暖黄的光\n热茶｜两只温热的瓷杯\n飘窗｜能看见雨中的灯影" };
const duskWalk: Draft = { name: "傍晚散步", description: "太阳刚落下，老街的路灯一盏盏亮起来，微风很轻，适合并肩走一段不赶时间的路。", location: "旧城梧桐街", timeOfDay: "黄昏", weather: "微风晴朗", intention: "并肩走走，随便聊聊路上的风景", objectLines: "石板路｜被晚霞染暖\n长椅｜路边可以歇脚\n街角路灯｜刚刚亮起" };
class SceneUiError extends Error {}
function definition(draft: Draft): SceneDefinition {
  return { name: draft.name.trim() || "我的场景", description: draft.description.trim(), location: draft.location.trim() || "你描绘的地方", timeOfDay: draft.timeOfDay.trim() || "未指定", weather: draft.weather.trim() || "未指定", intention: draft.intention.trim(), objects: draft.objectLines.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 12).map((line, index) => {
    const [name, ...state] = line.split(/[｜|]/);
    return { id: `object-${index + 1}`, name: name.trim(), state: state.join("，").trim() || "在场景中" };
  }) };
}
function recollect(scene: SceneView) {
  const turns = scene.turns.filter(turn => !turn.pendingCompanionIds.length).slice(-12);
  return (`在终焉之地创造的场景「${scene.definition.name}」里，你与${scene.companions.map(person => person.name).join("、")}在${scene.definition.location}相处。\n` + turns.map(turn => `${turn.kind === "speak" ? "你说" : turn.kind === "act" ? "你描述的行动" : "你观察"}：${turn.content}${turn.replies.length ? `\n${turn.replies.map(reply => `${reply.name}回应：${reply.content}`).join("\n")}` : ""}`).join("\n")).slice(0, 2000);
}

export function SceneWorkspace({ sceneId, userId }: { sceneId?: string; userId?: string }) {
  const router = useRouter();
  const [scenes, setScenes] = useState<SceneView[]>([]);
  const [scene, setScene] = useState<SceneView | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [participants, setParticipants] = useState<string[]>([]);
  const [panel, setPanel] = useState<"editor" | "preview" | "review" | null>(null);
  const [busy, setBusy] = useState<string | null>("load");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState<Kind>("speak");
  const [optimistic, setOptimistic] = useState("");
  const [summary, setSummary] = useState("");
  const [abilityPlaying, setAbilityPlaying] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mounted = useRef(false);
  const request = useRef<AbortController | null>(null);
  const lock = useRef(false);
  const createId = useRef("");
  const turnId = useRef<{ key: string; id: string } | null>(null);
  const streamEnd = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneView | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const readJson = useCallback(async (path: string, controller: AbortController, body?: object) => {
    const response = await fetch(path, { signal: controller.signal, ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 409) throw new SceneUiError("这段相处已在别处更新。请重新读取已保存的场景，当前输入仍保留。");
      if (response.status === 401) throw new SceneUiError("请重新登录后再继续，当前输入仍保留。");
      throw new SceneUiError(typeof data.error === "string" ? redactSensitiveResponseText(data.error)?.slice(0, 400) || "暂时无法完成，请稍后重试。" : "暂时无法完成，请稍后重试。");
    }
    return data;
  }, []);
  const accept = useCallback((value: SceneView) => {
    sceneRef.current = value; setScene(value);
    setScenes(current => [value, ...current.filter(item => item.id !== value.id)]);
  }, []);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setBusy("load"); setError("");
    try {
      const [list, contacts, current] = await Promise.all([
        readJson("/api/scenes", controller), readJson("/api/companions", controller),
        sceneId ? readJson(`/api/scenes/${encodeURIComponent(sceneId)}`, controller) : Promise.resolve(null)
      ]);
      if (!mounted.current || controller.signal.aborted) return;
      setScenes(list.scenes); setPeople(contacts.companions);
      sceneRef.current = current?.scene ?? null; setScene(current?.scene ?? null);
    } catch (failure) { if (mounted.current && !controller.signal.aborted) setError(failure instanceof SceneUiError ? failure.message : "场景暂时没有读取成功，请稍后重试。"); }
    finally { if (mounted.current && !controller.signal.aborted) setBusy(null); }
  }, [sceneId, readJson]);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) void load(); });
    return () => { cancelled = true; mounted.current = false; request.current?.abort(); lock.current = false; };
  }, [load]);
  useEffect(() => {
    if (panel) dialog.current?.showModal(); else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    const onAbility = (event: Event) => setAbilityPlaying((event as CustomEvent<{ active: boolean }>).detail.active);
    window.addEventListener(ABILITY_INTRO_STATE_EVENT, onAbility);
    return () => window.removeEventListener(ABILITY_INTRO_STATE_EVENT, onAbility);
  }, []);
  const lastReplyCount = scene?.turns.at(-1)?.replies.length;
  useEffect(() => {
    streamEnd.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [scene?.turns.length, lastReplyCount, optimistic]);
  useEffect(() => {
    const reveal = (event: Event) => {
      const target = (event as CustomEvent<{ target: string }>).detail?.target;
      if (["scene-name", "scene-description", "scene-participants", "scene-template", "scene-preview"].includes(target)) setPanel(current => current ?? "editor");
      if (target === "scene-input") inputRef.current?.focus();
    };
    window.addEventListener(JOURNEY_REVEAL_EVENT, reveal);
    window.dispatchEvent(new CustomEvent(JOURNEY_PAGE_EVENT, { detail: { path: sceneId ? `/scenes/${sceneId}` : "/scenes", ready: !busy, sceneId: scene?.id, anchors: ["scene-create", "scene-workspace", "scene-input", "scene-send", "scene-pause", "scene-resume", "scene-review"] } }));
    return () => window.removeEventListener(JOURNEY_REVEAL_EVENT, reveal);
  }, [sceneId, scene?.id, busy]);

  async function perform<T>(label: string, run: (controller: AbortController) => Promise<T>): Promise<T | null> {
    if (lock.current || busy) return null;
    const controller = new AbortController(); request.current = controller;
    lock.current = true; setBusy(label); setError(""); setNotice("");
    try { return await run(controller); }
    catch (failure) { if (mounted.current && !controller.signal.aborted) setError(failure instanceof SceneUiError ? failure.message : "暂时无法确认保存结果。请重新读取后核对，当前输入仍保留。"); return null; }
    finally { if (mounted.current && !controller.signal.aborted) { lock.current = false; setBusy(null); setOptimistic(""); } }
  }
  async function post(value: SceneView, body: object, controller: AbortController) {
    const data = await readJson(`/api/scenes/${encodeURIComponent(value.id)}`, controller, { ...body, revision: value.revision });
    if (!mounted.current || controller.signal.aborted || !data.scene) return null;
    accept(data.scene); return data.scene as SceneView;
  }
  function updateDraft(value: Partial<Draft>) { setDraft(current => ({ ...current, ...value })); createId.current = ""; }
  function preview(event: FormEvent) {
    event.preventDefault();
    if (!draft.description.trim() || !participants.length || participants.length > 2) { setError("描绘一段场景，并邀请一至两位同行的人。"); return; }
    if (draft.objectLines.split(/\r?\n/).filter(line => line.trim()).length > 12) { setError("先描绘十二件以内的关键物件，其他细节可以写在场景描述里。"); return; }
    setError(""); setPanel("preview");
  }
  async function create() {
    await perform("create", async controller => {
      createId.current ||= createClientId();
      const data = await readJson("/api/scenes", controller, { definition: definition(draft), companionIds: participants, clientRequestId: createId.current });
      if (!mounted.current || controller.signal.aborted) return;
      accept(data.scene); setPanel(null);
      if (data.created) playAbilityIntro({ kind: "renewal", companionName: data.scene.definition.name, autoPlay: true });
      reportJourneyEvidence({ kind: "scene-created", sceneId: data.scene.id, resourceId: data.scene.id, userId });
      router.push(`/scenes/${data.scene.id}`);
    });
  }
  function recordTurn(value: SceneView) {
    const completed = value.turns.at(-1);
    if (completed && !completed.pendingCompanionIds.length) reportJourneyEvidence({ kind: "scene-turn", sceneId: value.id, resourceId: completed.id, userId });
  }
  async function completePending(value: SceneView, controller: AbortController) {
    const last = value.turns.at(-1);
    if (!last?.pendingCompanionIds.length) { recordTurn(value); return value; }
    const next = await post(value, { action: "continue", turnId: last.id }, controller);
    if (next) recordTurn(next);
    return next;
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    const value = sceneRef.current;
    if (!value || value.status !== "active" || !message.trim() || value.turns.at(-1)?.pendingCompanionIds.length || abilityPlaying) return;
    const content = message.trim();
    await perform("turn", async controller => {
      const key = `${value.id}:${kind}:${content}`;
      if (turnId.current?.key !== key) turnId.current = { key, id: createClientId() };
      setOptimistic(content);
      const next = await post(value, { action: "turn", kind, content, clientTurnId: turnId.current.id }, controller);
      if (!next) return;
      setMessage(""); setOptimistic(""); turnId.current = null;
      await completePending(next, controller);
    });
  }
  async function action(kind: "pause" | "resume" | "end") {
    if (!scene) return;
    await perform(kind, async controller => {
      const next = await post(scene, { action: kind }, controller);
      if (next) setNotice(kind === "pause" ? "这段相处已保存，回来时可以继续。" : kind === "end" ? "这次相处已经结束，可以回顾并选择记住。" : "你们回到了这里。");
    });
  }
  function review() { if (scene) { setSummary(recollect(scene)); setPanel("review"); } }
  async function remember() {
    if (!scene) return;
    await perform("remember", async controller => {
      const next = await post(scene, { action: "remember", summary: summary.trim() }, controller);
      if (next) { setPanel(null); setNotice("这段共同经历已记住。以后谈起时，会知道它发生在这里。"); reportJourneyEvidence({ kind: "scene-memory", sceneId: next.id, resourceId: next.id, userId }); }
    });
  }
  const pending = scene?.turns.at(-1)?.pendingCompanionIds ?? [];
  const currentSpeaker = scene ? scene.companions.find(person => person.id === pending[0])?.name ?? scene.companions[0]?.name : null;
  const canRemember = Boolean(scene?.turns.some((turn, index) => !turn.pendingCompanionIds.length && index + 1 > scene.memorySavedThroughTurn));
  return <main className={styles.page}>
    <nav className={styles.nav}><Link href="/"><ArrowLeft size={16} />返回聊天</Link>{sceneId && <Link href="/scenes">所有场景</Link>}<JourneyEntry /></nav>
    {!sceneId ? <>
      <header className={styles.hero}><p className={styles.eyebrow}>生生不息 · 场景</p><h1>想和谁，去哪里？</h1><p>描绘一个地方，把想见的人请到这里。</p><button className={styles.primary} data-guide="scene-create" disabled={Boolean(busy)} onClick={() => setPanel("editor")}><Plus size={18} />创造场景</button></header>
      {busy === "load" && <p role="status">正在找回你留下的地方…</p>}
      <section className={styles.directory} aria-label="保存的场景">{scenes.map(item => <Link className={styles.sceneCard} href={`/scenes/${item.id}`} key={item.id}><span>{item.status === "active" ? "相处中" : item.status === "paused" ? "暂歇" : "已结束"}</span><h2>{item.definition.name}</h2><p>{item.definition.description}</p><small>{item.companions.map(person => person.name).join(" · ")}</small></Link>)}</section>
      {!scenes.length && !busy && <p className={styles.empty}>这里还没有你的场景。可以从一张餐桌、一间熟悉的房间开始。</p>}
    </> : scene ? <section className={styles.workspace} data-guide="scene-workspace">
      <header className={styles.sceneHeader}><div><p className={styles.eyebrow}>你创造的地方</p><h1>{scene.definition.name}</h1><p><MapPin size={14} />{scene.definition.location} · {scene.definition.timeOfDay} · {scene.definition.weather}</p><p>{scene.companions.map(person => person.name).join("、")}与你在这里</p></div><div className={styles.actions}>{scene.status === "active" && <button data-guide="scene-pause" disabled={Boolean(busy)} onClick={() => void action("pause")}>暂歇片刻</button>}{scene.status === "paused" && <button data-guide="scene-resume" disabled={Boolean(busy)} onClick={() => void action("resume")}>继续相处</button>}{scene.status !== "ended" && <button disabled={Boolean(busy)} onClick={() => void action("end")}>结束这次相处</button>}<button data-guide="scene-review" disabled={Boolean(busy) || !canRemember} onClick={review}>回顾这段经历</button></div></header>
      <details className={styles.facts}><summary>看看这里的布置</summary><p>{scene.definition.description}</p>{scene.definition.intention && <p>想一起做的事：{scene.definition.intention}</p>}<ul>{scene.definition.objects.map(object => <li key={object.id}>{object.name}：{object.state}</li>)}</ul></details>
      <div className={styles.history} aria-label="这段相处" aria-live="polite">
        {!scene.turns.length && <p className={styles.opening}>{scene.definition.description}<br /><span>可以说句话，也可以先看看这里。</span></p>}
        {scene.turns.map(turn => <article className={styles.turn} key={turn.id}><p className={styles.user}><small>{turn.kind === "speak" ? "你说" : turn.kind === "act" ? "你的行动" : "你的观察"}</small>{turn.content}</p>{turn.narration && <p className={styles.narration}>{turn.narration}</p>}{turn.replies.map(reply => <div className={styles.reply} key={reply.companionId}><strong>{reply.name}</strong><p>{reply.content}</p></div>)}</article>)}
        {optimistic && <p className={styles.user}><small>你</small>{optimistic}</p>}
        {(busy === "turn" || busy === "continue") && <p className={styles.typing} role="status"><span className={styles.typingDots} aria-hidden="true"><i /><i /><i /></span>{currentSpeaker ?? "对方"}正在回应…</p>}
        {pending.length > 0 && !busy && scene.status === "active" && <button className={styles.retry} onClick={() => void perform("continue", controller => completePending(scene, controller))}>继续听他们说</button>}
        {pending.length > 0 && scene.status === "ended" && <p className={styles.hint}>这次相处已结束，未完成的回应不会再生成；已收到的内容仍保留在历史中。</p>}
        <div ref={streamEnd} />
      </div>
      <form className={styles.composer} onSubmit={send}><label className={styles.mode}>这次想做什么<select aria-label="这次想做什么" value={kind} disabled={Boolean(busy)} onChange={event => setKind(event.target.value as Kind)}><option value="speak">说句话</option><option value="act">做点什么</option><option value="observe">看看这里</option></select></label><div className={styles.inputRow}><textarea ref={inputRef} data-guide="scene-input" aria-label="说句话，或描述你的行动" value={message} maxLength={1200} onChange={event => setMessage(event.target.value)} onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} disabled={scene.status !== "active" || abilityPlaying} placeholder={scene.status === "active" ? "把想说的话、想做的事放在这里（Enter 发送，Shift+Enter 换行）" : "这段相处已保存"} /><button className={styles.primary} data-guide="scene-send" disabled={Boolean(busy) || !message.trim() || scene.status !== "active" || pending.length > 0 || abilityPlaying}><Send size={17} />发送</button></div></form>
    </section> : busy ? <p role="status">正在读取这段相处…</p> : null}
    {error && <div className={styles.error} role="alert">{error}<button disabled={Boolean(busy)} onClick={() => void load()}>重新读取已保存的场景</button></div>}
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    <dialog ref={dialog} data-guide-expected className={styles.dialog} aria-label={panel === "preview" ? "场景预览" : panel === "review" ? "共同经历回顾" : "描绘场景"} onCancel={event => { event.preventDefault(); if (!busy) setPanel(null); }}>
      <header className={styles.dialogHeader}><h2>{panel === "editor" ? "描绘想进入的地方" : panel === "preview" ? "这就是你想去的地方吗？" : "把这一刻留下来"}</h2><button type="button" aria-label="关闭场景窗口" disabled={Boolean(busy)} onClick={() => setPanel(null)}><X size={18} /></button></header>
      {panel === "editor" && <form onSubmit={preview} className={styles.editor}>
        <div className={styles.templateRow} aria-label="场景灵感模板">
          <button type="button" data-guide="scene-template" className={styles.template} onClick={() => updateDraft(meal)}>坐下来吃一顿饭</button>
          <button type="button" className={styles.template} onClick={() => updateDraft(rainNight)}>窗边听雨</button>
          <button type="button" className={styles.template} onClick={() => updateDraft(duskWalk)}>旧城傍晚散步</button>
        </div>
        <label>场景名称<input data-guide="scene-name" value={draft.name} maxLength={80} onChange={event => updateDraft({ name: event.target.value })} placeholder="给这个地方一个名字" /></label>
        <label>想进入的场景<textarea required data-guide="scene-description" value={draft.description} maxLength={2000} onChange={event => updateDraft({ description: event.target.value })} placeholder="在哪里，有什么，你想和谁做些什么……" /></label>
        <div className={styles.fields}><label>地点<input value={draft.location} maxLength={120} onChange={event => updateDraft({ location: event.target.value })} /></label><label>时间<input value={draft.timeOfDay} maxLength={80} onChange={event => updateDraft({ timeOfDay: event.target.value })} /></label><label>天气<input value={draft.weather} maxLength={80} onChange={event => updateDraft({ weather: event.target.value })} /></label></div>
        <label>关键物件（每行一件）<textarea value={draft.objectLines} maxLength={1800} onChange={event => updateDraft({ objectLines: event.target.value })} placeholder="餐桌｜房间中央\n两碗面｜放在桌上" /></label><label>想一起做什么<input value={draft.intention} maxLength={300} onChange={event => updateDraft({ intention: event.target.value })} /></label>
        <fieldset data-guide="scene-participants"><legend>邀请同行的人</legend><p className={styles.hint}>选择一至两位已有的人物。</p>{people.map(person => <label className={styles.person} key={person.id}><input type="checkbox" checked={participants.includes(person.id)} disabled={!participants.includes(person.id) && participants.length >= 2} onChange={event => { setParticipants(current => event.target.checked ? [...current, person.id] : current.filter(id => id !== person.id)); createId.current = ""; }} />{person.name}<small>{person.speakingStyle}</small></label>)}{!people.length && <p>还没有可邀请的人物。<Link href="/">先去创造想见的人</Link></p>}</fieldset>
        {error && <p role="alert" className={styles.error}>{error}</p>}<button className={styles.primary} data-guide="scene-preview" type="submit">预览场景</button>
      </form>}
      {panel === "preview" && <div className={styles.editor}><h3>{definition(draft).name}</h3><p className={styles.previewText}>{draft.description}</p><p>{draft.location} · {draft.timeOfDay} · {draft.weather}</p><p>同行的人：{people.filter(person => participants.includes(person.id)).map(person => person.name).join("、")}</p><p className={styles.hint}>确认后发动生生不息，创造这个场景。此步骤不生成角色回复。</p>{error && <p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><button disabled={Boolean(busy)} onClick={() => setPanel("editor")}>再描绘一下</button><button className={styles.primary} data-guide="scene-confirm-create" disabled={Boolean(busy)} onClick={() => void create()}>{busy === "create" ? "正在创造…" : "发动生生不息"}</button></div></div>}
      {panel === "review" && <div className={styles.editor}><p>只记录你们在这个场景里实际经历的内容。你可以修改回顾，再决定是否记住。</p><label>共同经历回顾<textarea value={summary} maxLength={2000} onChange={event => setSummary(event.target.value)} /></label>{error && <p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><button disabled={Boolean(busy)} onClick={() => setPanel(null)}>只保留在场景里</button><button className={styles.primary} data-guide="scene-remember" disabled={Boolean(busy) || !summary.trim()} onClick={() => void remember()}>记住这段共同经历</button></div></div>}
    </dialog>
  </main>;
}
