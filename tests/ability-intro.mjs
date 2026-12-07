import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

function load(file) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  const exports = {};
  new Function("exports", outputText)(exports);
  return exports;
}
const catalog = load("../src/lib/ability-catalog.ts");
const events = load("../src/lib/ability-events.ts");

test("only renewal sees; other registered and future factory captions hear", () => {
  assert.deepEqual(Object.keys(catalog.ABILITY_CATALOG), ["renewal", "dream", "origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch", "blaze"]);
  assert.equal(catalog.ABILITY_CATALOG.renewal.caption, "我看到了【生生不息】的激荡");
  assert.equal(catalog.ABILITY_CATALOG.dream.caption, "我听到了【入梦】的回响");
  assert.equal(catalog.ABILITY_CATALOG.origin.caption, "我听到了【原物】的回响");
  assert.equal(catalog.ABILITY_CATALOG.shift.caption, "我听到了【挪移】的回响");
  assert.equal(catalog.ABILITY_CATALOG.craft.caption, "我听到了【巧物】的回响");
  assert.equal(catalog.ABILITY_CATALOG.leap.caption, "我听到了【跃迁】的回响");
  assert.equal(catalog.ABILITY_CATALOG.verdant.caption, "我听到了【茂木】的回响");
  assert.equal(catalog.ABILITY_CATALOG.keen_ear.caption, "我听到了【灵闻】的回响");
  assert.equal(catalog.ABILITY_CATALOG.snatch.caption, "我听到了【探囊】的回响");
  assert.equal(catalog.ABILITY_CATALOG.blaze.caption, "我听到了【爆燃】的回响");
  assert.equal(catalog.createHeardAbility("测试能力", "仅测试").caption, "我听到了【测试能力】的回响");
  for (const invalid of ["toString", "__proto__", "future", null, 0]) assert.equal(catalog.isAbilityKind(invalid), false);
  for (const kind of Object.keys(catalog.ABILITY_CATALOG)) assert.equal(catalog.isAbilityKind(kind), true);
});

test("burst reserves the active scene before rendering and preserves every request in FIFO order", () => {
  const queue = events.createAbilityIntroQueue();
  const first = { kind: "renewal", autoPlay: true };
  const dream = { kind: "dream", companionName: "测试", short: true };
  assert.equal(queue.enqueue(first), first);
  assert.equal(queue.pendingCount, 0);
  assert.equal(queue.enqueue(dream), undefined);
  assert.equal(queue.enqueue(first), undefined);
  assert.equal(queue.pendingCount, 2);
  assert.equal(queue.next(), dream);
  assert.equal(queue.pendingCount, 1);
  assert.equal(queue.next(), first);
  assert.equal(queue.next(), undefined);
  assert.equal(queue.enqueue(dream), dream);
  queue.enqueue(first);
  queue.clear();
  assert.equal(queue.pendingCount, 0);
  assert.equal(queue.next(), undefined);
  assert.equal(queue.enqueue(first), first);
});

test("server imports and legacy event names remain safe and compatible", () => {
  assert.equal(events.ABILITY_INTRO_EVENT, "renewal:ability-intro");
  assert.equal(events.ABILITY_INTRO_STATE_EVENT, "renewal:ability-state");
  assert.equal(events.dispatchAbilityIntro, events.playAbilityIntro);
  assert.doesNotThrow(() => events.playAbilityIntro({ kind: "dream" }));
  assert.doesNotThrow(() => events.publishAbilityIntroState(false));
});

test("mount stays quiet even without storage; only explicit events reserve scenes", async () => {
  const effects = [];
  const states = [];
  const timers = new Map();
  const browser = new EventTarget();
  browser.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  browser.setTimeout = (callback) => { const id = timers.size + 1; timers.set(id, callback); return id; };
  browser.clearTimeout = (id) => timers.delete(id);
  const activity = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    useCallback: (callback) => callback,
    useEffect: (callback) => effects.push(callback),
    useRef: (current) => ({ current }),
    useState: (initial) => {
      const state = { value: initial };
      states.push(state);
      return [initial, (value) => { state.value = typeof value === "function" ? value(state.value) : value; }];
    }
  };
  const { outputText } = ts.transpileModule(readFileSync(new URL("../src/components/bell-intro.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React }
  });
  const exports = {};
  new Function("exports", "require", "React", "window", "document", "Image", "sessionStorage", "HTMLElement", outputText)(
    exports,
    (name) => {
      if (name === "react") return react;
      if (name === "@/lib/ability-events") return { ...events, publishAbilityIntroState: (active) => activity.push(active) };
      if (name === "@/lib/ability-catalog") return catalog;
      if (name === "@/lib/audio/giant-bell") return { createGiantBellSound: () => assert.fail("Unexpected audio") };
      if (name === "./renewal-silhouette") return { RenewalSilhouette() {} };
      if (name.endsWith(".css")) return { default: {} };
      throw new Error(`Unexpected import: ${name}`);
    },
    react, browser, { activeElement: null }, class { decode() { return Promise.resolve(); } },
    new Proxy({}, { get() { assert.fail("Bell must not consult the legacy session policy"); } }), class {}
  );
  const tree = exports.BellIntro({ showReplay: true });
  const cleanups = effects.map((effect) => effect());
  for (const callback of timers.values()) callback();
  await Promise.resolve();
  assert.equal(states[0].value, "hidden");
  assert.deepEqual(activity, []);
  for (const kind of ["toString", "future"]) {
    const invalid = new Event(events.ABILITY_INTRO_EVENT);
    invalid.detail = { kind };
    browser.dispatchEvent(invalid);
  }
  assert.deepEqual(activity, []);
  browser.dispatchEvent(new Event("renewal:replay-intro"));
  assert.equal(states[0].value, "ready");
  assert.equal(states[2].value, true);
  const real = new Event(events.ABILITY_INTRO_EVENT);
  real.detail = { kind: "dream", companionName: "回响", short: true };
  browser.dispatchEvent(real);
  assert.equal(states[4].value, 1);
  const dialog = tree.props.children[0];
  dialog.props.onCancel({ preventDefault() {} });
  assert.equal(states[1].value.kind, "dream");
  assert.equal(states[2].value, false);
  assert.equal(states[4].value, 0);
  assert.deepEqual(activity, [true, true]);
  dialog.props.onCancel({ preventDefault() {} });
  assert.equal(states[0].value, "hidden");
  assert.deepEqual(activity, [true, true, false]);
  for (const cleanup of cleanups) cleanup?.();
});
