"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { JOURNEY_REVEAL_EVENT, type JourneyRevealRequest } from "@/lib/journey/events";

export type TargetRect = { x: number; y: number; width: number; height: number };
export type TargetState = {
  /** Resolved element, or null when missing or ambiguous. */
  element: HTMLElement | null;
  rect: TargetRect | null;
  /** "missing" until the first successful measurement within the wait window. */
  status: "pending" | "found" | "missing" | "ambiguous";
  /** Text the user typed into the target, when the target is a text control. */
  input: { required: boolean; satisfied: boolean; composing: boolean };
};

const EMPTY_INPUT = { required: false, satisfied: true, composing: false };

function visible(node: HTMLElement) {
  if (!node.getClientRects().length) return false;
  const style = getComputedStyle(node);
  return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0;
}

/** Registry lookup: only one visible, semantically matching target may drive a guided step. */
export function resolveTarget(key: string): { element: HTMLElement | null; status: TargetState["status"] } {
  if (typeof document === "undefined") return { element: null, status: "missing" };
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${CSS.escape(key)}"]`))
    // The guide's own card never hosts an anchor; the directory may.
    .filter(node => !node.closest("[data-guide-card]") && visible(node));
  if (!nodes.length) return { element: null, status: "missing" };
  if (nodes.length > 1) {
    // Prefer the one inside the topmost open dialog: that is what the user can reach.
    const inDialog = nodes.filter(node => node.closest("dialog[open]"));
    if (inDialog.length === 1) return { element: inDialog[0], status: "found" };
    return { element: null, status: "ambiguous" };
  }
  return { element: nodes[0], status: "found" };
}

function readInput(element: HTMLElement): TargetState["input"] {
  if (element instanceof HTMLInputElement) {
    if (element.type === "checkbox" || element.type === "radio") return { required: true, satisfied: element.checked, composing: false };
    return { required: true, satisfied: element.value.trim().length > 0, composing: false };
  }
  if (element instanceof HTMLTextAreaElement) return { required: true, satisfied: element.value.trim().length > 0, composing: false };
  if (element instanceof HTMLSelectElement) return { required: true, satisfied: Boolean(element.value), composing: false };
  const text = element.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  if (text) return readInput(text);
  // A group of choices (relationship kinds, tabs): satisfied once any is chosen.
  const checked = element.querySelector<HTMLInputElement>('input:checked, [aria-pressed="true"], [aria-current="true"]');
  if (checked) return { required: true, satisfied: true, composing: false };
  return EMPTY_INPUT;
}

function measure(element: HTMLElement | null): TargetRect | null {
  if (!element) return null;
  const box = element.getBoundingClientRect();
  if (!box.width && !box.height) return null;
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

const sameRect = (a: TargetRect | null, b: TargetRect | null) =>
  a === b || (Boolean(a && b) && Math.abs(a!.x - b!.x) < 0.5 && Math.abs(a!.y - b!.y) < 0.5 &&
    Math.abs(a!.width - b!.width) < 0.5 && Math.abs(a!.height - b!.height) < 0.5);

/**
 * Track one anchor. Measurement is coalesced into one rAF per burst; observers are
 * scoped to the target and its scroll containers, never to the whole document style.
 */
export function useTarget(key: string | null, waitMs = 5000, stepId?: string) {
  const [state, setState] = useState<TargetState>({ element: null, rect: null, status: "pending", input: EMPTY_INPUT });
  const frame = useRef(0);
  const composing = useRef(false);
  const started = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const sync = useCallback((): TargetState["status"] => {
    if (!key) return "missing";
    const { element, status } = resolveTarget(key);
    const rect = measure(element);
    const input = element ? { ...readInput(element), composing: composing.current } : EMPTY_INPUT;
    const nextStatus: TargetState["status"] = element && rect ? "found" : status === "ambiguous" ? "ambiguous" : "missing";
    setState(current => {
      if (current.status === nextStatus && sameRect(current.rect, rect) &&
          current.element === element &&
          current.input.required === input.required && current.input.satisfied === input.satisfied && current.input.composing === input.composing) {
        return current;
      }
      return { element, rect, status: nextStatus, input };
    });
    return nextStatus;
  }, [key]);

  const schedule = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => { frame.current = 0; sync(); });
  }, [sync]);

  /**
   * Ask the page that owns this anchor to make it visible, then measure.
   *
   * A missing anchor is often real layout rather than a bug: on a phone the chat pane
   * and the contact list are exclusive, and a panel has to be opened before its fields
   * exist. The page answers by rendering the region; the retries below only re-measure
   * what it rendered, so this never loops on a target that genuinely does not exist.
   */
  const relocate = useCallback((): boolean => {
    if (!key || typeof window === "undefined") return false;
    const measureNow = () => {
      const { element, status } = resolveTarget(key);
      return Boolean(element && measure(element)) ? "found" as const : status === "ambiguous" ? "ambiguous" as const : "missing" as const;
    };
    const immediate = measureNow();
    if (immediate === "found") { sync(); return true; }
    window.dispatchEvent(new CustomEvent<JourneyRevealRequest>(JOURNEY_REVEAL_EVENT, stepId ? { detail: { target: key, stepId } } : { detail: { target: key } }));
    // The page may reveal synchronously (a state flip) or after a layout pass.
    void Promise.resolve().then(() => { if (mounted.current) sync(); });
    for (const delay of [60, 180, 420]) {
      window.setTimeout(() => { if (mounted.current) sync(); }, delay);
    }
    return measureNow() === "found";
  }, [key, stepId, sync]);

  // An anchor that exists but sits outside the visible region (a phone pane that is
  // scrolled past, a long settings page) needs the scroll, not a new page state.
  const scrollIntoView = useCallback(() => {
    if (!key) return;
    const { element } = resolveTarget(key);
    if (!element) return;
    const box = element.getBoundingClientRect();
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    if (box.top < 8 || box.bottom > viewportHeight - 8) element.scrollIntoView({ block: "center", behavior: "instant" });
  }, [key]);

  useEffect(() => {
    if (!key) return;
    started.current = Date.now();
    // Reset the card onto the new anchor on the next microtask, so the mounting
    // component is not synchronously re-rendered from inside its own effect.
    void Promise.resolve().then(() => {
      if (!mounted.current) return;
      setState(current => current.status === "pending" && !current.element ? current : { element: null, rect: null, status: "pending", input: EMPTY_INPUT });
      schedule();
    });

    const onCompositionStart = () => { composing.current = true; schedule(); };
    const onCompositionEnd = () => { composing.current = false; schedule(); };
    // Input listeners are attached per target; recomputed whenever the element changes.
    let detachInput: (() => void) | undefined;
    const attach = () => {
      detachInput?.();
      const { element } = resolveTarget(key);
      if (!element) { detachInput = undefined; return; }
      element.addEventListener("input", schedule);
      element.addEventListener("change", schedule);
      element.addEventListener("compositionstart", onCompositionStart);
      element.addEventListener("compositionend", onCompositionEnd);
      detachInput = () => {
        element.removeEventListener("input", schedule);
        element.removeEventListener("change", schedule);
        element.removeEventListener("compositionstart", onCompositionStart);
        element.removeEventListener("compositionend", onCompositionEnd);
      };
    };
    attach();

    const resizeObserver = new ResizeObserver(schedule);
    const observeTarget = () => {
      resizeObserver.disconnect();
      const { element } = resolveTarget(key);
      if (element) resizeObserver.observe(element);
      attach();
    };
    observeTarget();

    // Bounded mutation watch: attribute/child changes in the document, filtered to
    // runs that could affect the anchor's presence or geometry.
    let mutations = 0;
    const observer = new MutationObserver(records => {
      if (records.every(record => record.target instanceof Element && record.target.closest("[data-journey-overlay]"))) return;
      mutations++;
      if (mutations > 400) { observer.disconnect(); }
      observeTarget();
      schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "open", "style", "aria-hidden", "disabled"] });

    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);

    // Scroll the nearest scrollable ancestor only when the target is out of view.
    scrollIntoView();

    // One slow recheck settles the pending window; never polls after that.
    const settle = window.setTimeout(() => {
      schedule();
      if (Date.now() - started.current >= waitMs) observer.disconnect();
    }, waitMs);

    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      window.clearTimeout(settle);
      detachInput?.();
      resizeObserver.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [key, schedule, scrollIntoView, waitMs]);

  return { ...state, resync: sync, relocate } as TargetState & { resync: () => TargetState["status"]; relocate: () => boolean };
}
