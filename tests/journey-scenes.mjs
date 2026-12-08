import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

// All persistence and HTTP reads are fixtures: never load a DB, provider or key.
const root = fileURLToPath(new URL("../", import.meta.url));
const context = vm.createContext({ structuredClone, Map, Date, crypto: globalThis.crypto });
const cache = new Map(), scenes = new Map();
let sceneReads = 0, apiScene;
context.fetch = async url => { assert.equal(url, "/api/scenes/s"); return { ok: true, json: async () => ({ scene: apiScene }) }; };
const stubs = {
  "@/lib/prisma": { prisma: new Proxy({}, { get() { throw Error("Unexpected database operation"); } }) },
  "@/lib/persistence/memory-fallback": { shouldUseMemoryFallback: () => true },
  "@/lib/scenes/service": { readSceneForJourney: async (user, id) => { sceneReads++; const row = scenes.get(id); return row?.userId === user ? structuredClone(row) : null; } }
};
function load(specifier, parent = path.join(root, "entry.ts")) {
  if (Object.hasOwn(stubs, specifier)) return stubs[specifier];
  const base = specifier.startsWith("@/") ? path.join(root, "src", specifier.slice(2)) : specifier.startsWith(".") ? path.resolve(path.dirname(parent), specifier) : null;
  assert(base?.startsWith(root), `Unexpected import ${specifier}`);
  const file = [`${base}.ts`, path.join(base, "index.ts")].find(existsSync);
  assert(file, `Missing import ${specifier}`);
  if (cache.has(file)) return cache.get(file).exports;
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: file });
  const mod = { exports: {} }; cache.set(file, mod);
  new vm.Script(`(function(exports,require,module){${compiled.outputText}\n})`, { filename: file }).runInContext(context)(mod.exports, child => load(child, file), mod);
  return mod.exports;
}
const { JourneyService, parseJourneyInput, transition, checkEvidence } = load("@/lib/journey/service");
const { initialJourney, normalizeJourney } = load("@/lib/journey/types");
const { allCourses, getCourse, validateCourses } = load("@/lib/journey/courses");
const { checkSceneEvidence } = load("@/lib/journey/scene-evidence");
const { readSceneCourseEvidence, sceneCoursePath } = load("@/components/journey/scene-course-adapter");
const course = getCourse("scenes"), service = new JourneyService();
const baseline = "2026-12-02T01:00:00.000Z", later = "2026-12-02T01:00:01.000Z";
const fresh = () => ({ id: "s", userId: "alice", createdAt: later, updatedAt: later, memorySavedThroughTurn: 1, memoryRememberedAt: later,
  turns: [{ id: "t", createdAt: later, pendingCompanionIds: [], replies: [{ content: "你好" }] }] });
const request = (kind, extra = {}) => ({ userId: "alice", kind, sceneId: "s", resourceId: kind === "scene-turn" ? "t" : "s", stepStartedAt: baseline, ...extra });
let count = 0;
async function test(name, fn) { await fn(); console.log(`ok ${++count} - ${name}`); }
const reject = fn => assert.rejects(fn, error => [400, 409].includes(error.status));

await test("old 31-step main and 13 independent courses remain, scenes is optional and graph is closed", () => {
  assert.equal(getCourse("main").steps.length, 31);
  assert.equal(allCourses.filter(c => !["main", "scenes"].includes(c.id)).length, 13);
  assert.equal(validateCourses().length, 0);
  assert(course.steps.every(s => s.policy === "free"));
  assert.equal(course.steps.filter(s => s.completion.type === "evidence").length, 3);
  assert(!getCourse("main").steps.some(s => s.completion.kind?.startsWith("scene-")));
});
await test("scene context normalizes, validates and survives pause/resume; unknown state stays legacy", () => {
  let state = transition(initialJourney(), { action: "course-start", courseId: "scenes", context: { sceneId: "s" }, expectedRevision: 0 }, baseline);
  assert.equal(normalizeJourney(state).journey.activeCourse.context.sceneId, "s");
  state = transition(state, { action: "course-pause", expectedRevision: state.revision });
  state = normalizeJourney(state).journey;
  state = transition(state, { action: "course-start", courseId: "scenes", expectedRevision: state.revision });
  assert.equal(state.activeCourse.context.sceneId, "s");
  assert.equal(normalizeJourney({ version: 99 }).journey.status, "legacy");
  assert.throws(() => parseJourneyInput({ action: "course-start", courseId: "scenes", expectedRevision: 0, context: { sceneId: 1 } }));
  assert.throws(() => parseJourneyInput({ action: "course-start", courseId: "scenes", expectedRevision: 0, context: { surprise: "s" } }));
});
await test("creation checks resource, account and run timestamp on both evidence paths", async () => {
  scenes.set("s", fresh());
  assert(await checkSceneEvidence(request("scene-created")));
  assert(await checkEvidence({}, request("scene-created")));
  for (const extra of [{ userId: "bob" }, { resourceId: "foreign" }, { sceneId: "absent" }, { stepStartedAt: later }, { stepStartedAt: "invalid" }]) {
    assert.equal(await checkSceneEvidence(request("scene-created", extra)), false);
  }
});
await test("clicks, unfinished/model-failed or old turns never complete interaction", async () => {
  scenes.set("s", fresh());
  assert(await checkSceneEvidence(request("scene-turn")));
  for (const patch of [{ pendingCompanionIds: ["c"] }, { replies: [] }, { createdAt: baseline }]) {
    const scene = fresh(); Object.assign(scene.turns[0], patch); scenes.set("s", scene);
    assert.equal(await checkSceneEvidence(request("scene-turn")), false);
  }
  scenes.set("s", fresh());
  assert.equal(await checkSceneEvidence(request("scene-turn", { resourceId: "unknown" })), false);
});
await test("memory requires explicit save timestamp, actual saved turns and matching resource", async () => {
  scenes.set("s", fresh());
  assert(await checkSceneEvidence(request("scene-memory")));
  for (const patch of [{ memoryRememberedAt: null }, { memoryRememberedAt: baseline, updatedAt: later }, { memorySavedThroughTurn: 0 }]) {
    scenes.set("s", { ...fresh(), ...patch });
    assert.equal(await checkSceneEvidence(request("scene-memory")), false);
  }
  scenes.set("s", fresh());
  assert.equal(await checkSceneEvidence(request("scene-memory", { resourceId: "t" })), false);
});
async function startAt(stepId, sceneId) {
  const response = await service.post("alice", { action: "course-start", courseId: "scenes", expectedRevision: (await service.get("alice")).journey.revision, context: sceneId ? { sceneId } : {} });
  const state = response.journey; state.activeCourse.stepId = stepId; context.renewalJourneyStore.set("alice", state);
  return state;
}
const confirm = state => service.post("alice", { action: "course-confirm", expectedRevision: state.revision, courseId: "scenes", stepId: state.activeCourse.stepId, evidence: "scene-created", resourceId: "s", context: { sceneId: "s" } });
await test("memory service refuses false receipts without writes, then binds created scene", async () => {
  const state = await startAt("scenes-confirm");
  scenes.set("s", { ...fresh(), createdAt: baseline });
  await reject(() => confirm(state));
  assert.equal((await service.get("alice")).journey.revision, state.revision);
  scenes.set("s", { ...fresh(), createdAt: new Date(Date.parse(state.activeCourse.startedAt) + 1000).toISOString() });
  const next = await confirm(state);
  assert.equal(next.journey.activeCourse.context.sceneId, "s");
  assert(next.journey.courses.scenes.milestones.includes("scenes-confirm"));
});
await test("scene evidence cannot switch away from bound scene", async () => {
  const state = (await service.get("alice")).journey;
  state.activeCourse.stepId = "scenes-send"; context.renewalJourneyStore.set("alice", state);
  await reject(() => service.post("alice", { action: "course-confirm", courseId: "scenes", stepId: "scenes-send", expectedRevision: state.revision, evidence: "scene-turn", resourceId: "t", context: { sceneId: "other" } }));
});
await test("skipping all practical actions finishes without learned/practiced claims or resource reads", () => {
  let state = transition(initialJourney(), { action: "course-start", courseId: "scenes", expectedRevision: 0 });
  const reads = sceneReads;
  for (const step of course.steps) state = transition(state, { action: step.completion.type === "evidence" ? "course-skip-step" : "course-confirm", courseId: "scenes", stepId: step.id, expectedRevision: state.revision });
  assert.equal(state.activeCourse, null);
  assert.equal(state.courses.scenes.result, "skipped");
  assert.equal(sceneReads, reads);
});
await test("adapter recovers completed turn receipts after reload using GET only", async () => {
  assert.equal(sceneCoursePath("a/b"), "/scenes/a%2Fb");
  assert.equal(sceneCoursePath(), "/scenes");
  apiScene = fresh();
  assert.equal((await readSceneCourseEvidence("scene-turn", "s", "alice", baseline)).resourceId, "t");
  apiScene.turns[0].pendingCompanionIds = ["c"];
  assert.equal(await readSceneCourseEvidence("scene-turn", "s", "alice", baseline), undefined);
  assert.equal((await readSceneCourseEvidence("scene-memory", "s", "alice", baseline)).resourceId, "s");
});
await test("full course requires all three owned business results before practiced", async () => {
  context.renewalJourneyStore.delete("alice");
  let response = await service.post("alice", { action: "course-start", courseId: "scenes", expectedRevision: 0 });
  const now = new Date(Date.parse(response.journey.activeCourse.startedAt) + 1000).toISOString();
  const scene = fresh(); scene.createdAt = now; scene.memoryRememberedAt = now; scene.turns[0].createdAt = now;
  scenes.set("s", scene);
  for (const step of course.steps) {
    const state = response.journey;
    response = await service.post("alice", { action: "course-confirm", courseId: "scenes", stepId: step.id, expectedRevision: state.revision,
      runId: state.activeCourse.runId,
      ...(step.completion.type === "evidence" ? { evidence: step.completion.kind, resourceId: step.completion.kind === "scene-turn" ? "t" : "s", context: { sceneId: "s" } } : {}) });
  }
  assert.equal(response.journey.activeCourse, null);
  assert.equal(response.journey.courses.scenes.result, "practiced");
});
await test("stale run IDs are refused and unrelated old progress fields remain readable", () => {
  const state = transition(initialJourney(), { action: "course-start", courseId: "scenes", expectedRevision: 0 });
  assert.throws(() => transition(state, { action: "course-confirm", courseId: "scenes", stepId: state.activeCourse.stepId, runId: "old-run", expectedRevision: state.revision }), error => error.status === 409);
  state.courses.people = { contentVersion: 1, checkpoint: null, milestones: [], context: "previously-unknown-field" };
  assert.equal(normalizeJourney(state).journey.activeCourse.id, "scenes");
});
await test("two asynchronous scene receipts cannot both consume the same revision", async () => {
  context.renewalJourneyStore.delete("alice");
  const state = await startAt("scenes-confirm");
  scenes.set("s", { ...fresh(), createdAt: new Date(Date.parse(state.activeCourse.startedAt) + 1000).toISOString() });
  const outcomes = await Promise.allSettled([confirm(state), confirm(state)]);
  assert.equal(outcomes.filter(item => item.status === "fulfilled").length, 1);
  assert.equal(outcomes.filter(item => item.status === "rejected" && item.reason.status === 409).length, 1);
  assert.equal((await service.get("alice")).journey.revision, state.revision + 1);
});
console.log(`journey-scenes: ${count} isolated checks passed`);
