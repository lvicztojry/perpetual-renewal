"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./bell-intro.module.css";
import { RenewalSilhouette } from "./renewal-silhouette";
import { BELL_VOLUME, createGiantBellSound } from "@/lib/audio/giant-bell";
import { ABILITY_INTRO_EVENT, createAbilityIntroQueue, publishAbilityIntroState, type AbilityIntroRequest } from "@/lib/ability-events";
import { ABILITY_CATALOG, isAbilityKind } from "@/lib/ability-catalog";

const REPLAY_EVENT = "renewal:replay-intro";

/** Only explicit ability events and manual demos open the bell; preserve their FIFO order. */
export function BellIntro({ showReplay = false }: { showReplay?: boolean }) {
  const [phase, setPhase] = useState<"hidden" | "ready" | "playing">("hidden");
  const [request, setRequest] = useState<AbilityIntroRequest>({ kind: "renewal" });
  const [demo, setDemo] = useState(false);
  const [run, setRun] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [muted, setMuted] = useState(false);
  const [silent, setSilent] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const muteRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const mutedRef = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef(createAbilityIntroQueue<{ request: AbilityIntroRequest; demo: boolean }>());

  const stopAudio = useCallback(() => {
    const context = audioRef.current;
    audioRef.current = null;
    gainRef.current?.disconnect();
    gainRef.current = null;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const startAudio = useCallback((next: AbilityIntroRequest) => {
    // Construct/resume synchronously, and only with an active user gesture.
    if (!navigator.userActivation?.isActive || mutedRef.current) {
      setSilent(true);
      return;
    }
    try {
      const context = new AudioContext();
      setSilent(false);
      audioRef.current = context;
      gainRef.current = createGiantBellSound(context, {
        muted: false,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        dream: next.kind === "dream",
        duration: next.short ? 2 : 6
      });
      void context.resume().catch(() => {
        if (audioRef.current === context) { stopAudio(); setSilent(true); }
      });
    } catch { stopAudio(); setSilent(true); }
  }, [stopAudio]);

  const startScene = useCallback((next: AbilityIntroRequest, demo: boolean) => {
    publishAbilityIntroState(true);
    clearTimer();
    stopAudio();
    if (!dialogRef.current?.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    setRequest(next);
    setDemo(demo);
    setRun((value) => value + 1);
    setSilent(false);
    if (next.autoPlay) startAudio(next);
    setPhase(next.autoPlay ? "playing" : "ready");
  }, [clearTimer, startAudio, stopAudio]);

  const open = useCallback((next: AbilityIntroRequest, demo = false) => {
    const scene = queueRef.current.enqueue({ request: next, demo });
    setPendingCount(queueRef.current.pendingCount);
    if (scene) startScene(scene.request, scene.demo);
  }, [startScene]);

  const dismiss = useCallback(() => {
    clearTimer();
    stopAudio();
    const next = queueRef.current.next();
    setPendingCount(queueRef.current.pendingCount);
    if (next) {
      startScene(next.request, next.demo);
      return;
    }
    dialogRef.current?.close();
    setPhase("hidden");
    publishAbilityIntroState(false);
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }, [clearTimer, startScene, stopAudio]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const queue = queueRef.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    const replay = () => {
      open({ kind: "renewal" }, true);
    };
    const ability = (event: Event) => {
      const detail: unknown = (event as CustomEvent).detail;
      if (!detail || typeof detail !== "object" || !("kind" in detail)) return;
      if (!isAbilityKind(detail.kind)) return;
      const value = detail as AbilityIntroRequest;
      open({
        kind: value.kind,
        companionName: typeof value.companionName === "string" ? value.companionName : undefined,
        short: value.short === true,
        autoPlay: value.autoPlay === true
      });
    };
    window.addEventListener(REPLAY_EVENT, replay);
    window.addEventListener(ABILITY_INTRO_EVENT, ability);
    return () => {
      clearTimer();
      preference.removeEventListener("change", updatePreference);
      window.removeEventListener(REPLAY_EVENT, replay);
      window.removeEventListener(ABILITY_INTRO_EVENT, ability);
      stopAudio();
      queue.clear();
      dialog?.close();
      publishAbilityIntroState(false);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true });
    };
  }, [open, stopAudio, clearTimer]);

  useEffect(() => {
    if (assetsReady) return;
    let active = true;
    const loadImage = (src: string) =>
      new Promise<void>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(`Failed to load ${src}`));
        image.src = src;
        if (typeof image.decode === "function") {
          image.decode().then(() => resolve()).catch(() => {
            if (image.complete && image.naturalWidth > 0) resolve();
          });
        }
      });
    void Promise.all(["/visuals/bell-scene.png", "/visuals/bell-isolated.png"].map(loadImage))
      .then(() => { if (active) setAssetsReady(true); })
      .catch(() => {});
    return () => { active = false; };
  }, [assetsReady, phase]);

  useEffect(() => {
    if (phase === "hidden") return;
    const dialog = dialogRef.current;
    // A short heard-ability scene is an effect, not a stop: shown non-modally so
    // the world underneath keeps taking clicks. Only the full intros block input.
    const nonModal = request.short && phase === "playing";
    if (dialog) {
      // A full scene queued behind a short one has to take input back, so the
      // modal state is compared, not just open/closed.
      const isModal = dialog.matches(":modal");
      if (!dialog.open || isModal === nonModal) {
        if (dialog.open) dialog.close();
        if (nonModal) dialog.show(); else dialog.showModal();
      }
    }
    // The effect controls take no focus: the click that caused this scene belongs
    // to the page underneath, and pulling focus to a skip button breaks it.
    if (phase === "ready") enterRef.current?.focus();
    else if (!nonModal) muteRef.current?.focus();
  }, [phase, run, request.short]);

  useEffect(() => {
    if (phase !== "playing") return;
    timerRef.current = setTimeout(dismiss, reducedMotion ? 800 : request.short ? 2_000 : 6_000);
    return clearTimer;
  }, [phase, run, reducedMotion, request.short, dismiss, clearTimer]);

  function enter() {
    if (phase !== "ready") return;
    startAudio(request);
    setPhase("playing");
  }

  function toggleMute() {
    const next = !(mutedRef.current || silent);
    mutedRef.current = next;
    setMuted(next);
    const context = audioRef.current;
    const gain = gainRef.current;
    if (context && gain) gain.gain.setTargetAtTime(next ? 0 : BELL_VOLUME, context.currentTime, 0.025);
    else if (!next && phase === "playing") startAudio(request);
  }

  const dream = request.kind === "dream";
  // 生生不息 is the only ability that shows a person: the heard abilities keep
  // the bell and the screen, so their intro never borrows the silhouette scene.
  const renewal = request.kind === "renewal";
  const ability = ABILITY_CATALOG[request.kind];
  const caption = ability.caption;
  return (
    <>
      <dialog
        ref={dialogRef}
        className={styles.intro}
        data-phase={phase}
        data-ability={request.kind}
        data-demo={demo}
        data-active={phase !== "hidden"}
        data-run={run}
        data-queue-length={pendingCount}
        data-short={request.short === true}
        data-reduced-motion={reducedMotion}
        aria-label={demo ? `${ability.name}演出示范` : `${ability.name}开场`}
        aria-describedby="renewal-intro-description"
        onCancel={(event) => { event.preventDefault(); dismiss(); }}
      >
        <div key={run} className={styles.film} aria-hidden="true">
          <div className={styles.camera}>
            <div className={styles.canvas}>
              <div className={`${styles.artwork} ${assetsReady ? styles.loaded : ""}`}>
                <div className={styles.scene} />
                <div className={styles.bellPosition}><div className={styles.bell} /></div>
              </div>
              <div className={styles.screen}>
                <p>{ability.opening}<br /><strong>【{ability.name}】</strong>{ability.ending}</p>
              </div>
              {dream ? <>
                <div className={`${styles.cityEcho} ${assetsReady ? styles.loaded : ""}`} />
                <div className={styles.reflection} />
                <div className={styles.memories}><i /><i /><i /></div>
                <div className={styles.door}><div className={styles.doorLeaf} /></div>
                <div className={styles.dreamVeil} />
              </> : renewal ? <div className={styles.birth}><div className={styles.orb} /><RenewalSilhouette className={styles.silhouette} /></div> : null}
              <div className={styles.dust} />
            </div>
          </div>
          <div className={styles.vignette} />
        </div>
        <p className={styles.srOnly}>{caption}</p>
        <div className={styles.signature}>
          <h1 id="renewal-intro-title">{ability.name}</h1>
          {demo && <p>演出示范</p>}
          <span className={styles.rule} aria-hidden="true">◆</span>
          <p id="renewal-intro-description">{ability.description}</p>
          {request.companionName && <span className={styles.companion}>{request.companionName}</span>}
          {phase === "ready" && <button ref={enterRef} className={styles.enter} onClick={enter}>进入</button>}
        </div>
        <div className={styles.controls}>
          <button ref={muteRef} type="button" aria-pressed={muted || silent} onClick={toggleMute}>{muted || silent ? "开启声音" : "静音"}</button>
          <button type="button" onClick={dismiss} aria-label="跳过开场动画">跳过 <span aria-hidden="true">›</span></button>
        </div>
      </dialog>
      {showReplay && phase === "hidden" && <button type="button" className={styles.replay} onClick={() => open({ kind: "renewal" }, true)}>演出示范</button>}
    </>
  );
}
