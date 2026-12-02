import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Execute the actual workspace handlers with controlled speech/IPC/media callbacks.
// No server, browser speech service, or paid provider is contacted.
const source = readFileSync(new URL("../src/components/renewal-workspace.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("workspace.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "RenewalWorkspace");
const names = new Set([
  "setDraft", "setRecordingPreview", "captureVoiceSession", "isCurrentVoiceSession",
  "cleanupVoiceRecording", "cleanupConversationVoice", "changeVoiceConversation",
  "selectCompanion", "createCompanion", "deleteActiveCompanion", "sendMessage",
  "reportVoiceStatus", "toggleVoiceRecording", "startVoiceRecording", "stopVoiceRecording",
  "startNativeVoiceTranscript", "startBrowserVoiceTranscript", "showVoiceUnavailable",
  "transcribeAudioBlob", "joinTranscript", "synthesizeLatestReply", "playWithNativeVoice",
  "playWithSystemVoice", "stopReading"
]);
const snippets = [];
let lifecycle;
for (const node of component.body.statements) {
  if (ts.isFunctionDeclaration(node) && names.has(node.name?.text)) snippets.push(node.getText(ast));
  if (ts.isVariableStatement(node)) {
    for (const declaration of node.declarationList.declarations) {
      if (names.has(declaration.name.getText(ast))) snippets.push(`const ${declaration.getText(ast)};`);
    }
  }
  if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && node.expression.expression.getText(ast) === "useEffect" && node.getText(ast).includes('addEventListener("pagehide"')) {
    lifecycle = node.expression.arguments[0].getText(ast);
  }
}
assert.ok(lifecycle);
const compiled = ts.transpileModule(`${snippets.join("\n")}\nObject.assign(globalThis, {${[...names].join(",")}, lifecycle: ${lifecycle}});`, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
}).outputText;
const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const a = { id: "a", conversationId: "A", name: "A" };
const b = { id: "b", conversationId: "B", name: "B" };
function setup() {
  const listeners = new Map(), writes = [], requests = [];
  const env = {
    AbortController, Blob, console, useCallback: fn => fn,
    URL: { revokeObjectURL() {}, createObjectURL: () => "blob:preview" },
    window: { confirm: () => true, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name), dispatchEvent() {} },
    CustomEvent: class {},
    error: null, activeCompanion: a, companions: [a, b], messages: [], draft: "", createForm: {}, userId: "user",
    isSaving: false, isSending: false, isAbilityPlaying: false, isRecording: false,
    isTranscribing: false, isSynthesizing: false, transcriptionModel: "whisper-1", voiceInputMode: "system",
    maxVoiceUploadBytes: 4 * 1024 * 1024, voiceTranscriptionUnavailableCopy: "failed", voiceReplyUnavailableCopy: "failed",
    latestAssistantMessage: { content: "hello" },
    canUseNativeSpeech: () => false, isBrowserSpeechSupported: () => false,
    canRecordVoice: () => true, readSupportedAudioMimeType: () => "audio/webm",
    isNativeSpeechAvailable: async () => true, shouldUseSystemSpeech: () => false,
    blobToBase64: async () => "YQ==", audioExtensionFromMimeType: () => "webm",
    formatVoiceProviderStatus: () => "provider", describeNativeSpeechError: () => "failed",
    describeBrowserSpeechError: code => code === "aborted" ? "" : "failed",
    toSafeWorkspaceError: () => "failed", toCompanionPayload: value => value, toForm: value => value,
    createRelationshipObjectDraft: () => ({}), playAbilityIntro() {}, reportJourneyEvidence() {},
    isUnplayableVoicePreview: () => false,
    fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => ({ companion: b, deleted: true, text: "spoken" }) };
    }
  };
  for (const name of new Set(source.match(/\b\w+Ref\b/g))) env[name] = { current: null };
  Object.assign(env, {
    draftRef: { current: "" }, voiceMountedRef: { current: true }, voiceGenerationRef: { current: 0 },
    voiceStartPendingRef: { current: false }, activeConversationRef: { current: "A" },
    messageRevisionRef: { current: 0 }, recordingPreviewUrlRef: { current: "" },
    draftsByConversationRef: { current: new Map() }, localMessagesByConversationRef: { current: new Map() },
    inFlightConversationsRef: { current: new Set() }, followLatest: { current: true }
  });
  for (const setter of new Set(source.match(/\bset[A-Z]\w+/g))) {
    const state = setter[3].toLowerCase() + setter.slice(4);
    env[setter] = value => { writes.push(setter); env[state] = typeof value === "function" ? value(env[state]) : value; };
  }
  env.setDraftState = value => { writes.push("draft"); env.draft = value; };
  vm.createContext(env); vm.runInContext(compiled, env);
  env.setDraft("typed");
  const teardown = env.lifecycle();
  return { env, writes, requests, teardown, pagehide: () => listeners.get("pagehide")() };
}

// Each real transition invalidates every native/browser/provider continuation,
// including A -> B -> A (conversation identity alone is insufficient).
for (const kind of ["native", "browser", "provider"]) {
  for (const transition of ["create", "delete", "select", "pagehide", "route"]) {
    const test = setup(), { env } = test;
    const pending = deferred(); let callbacks, cancelled = 0;
    let done;
    if (kind === "native") {
      env.startNativeSpeech = () => ({ done: pending.promise, stop() {}, cancel() { cancelled++; } });
      env.startNativeVoiceTranscript();
    } else if (kind === "browser") {
      env.startBrowserSpeech = options => { callbacks = options; return { stop() {}, abort() { cancelled++; options.onError("aborted"); options.onEnd(); } }; };
      env.startBrowserVoiceTranscript(); callbacks.onFinal("kept");
    } else {
      env.fetch = async (url, options) => {
        if (url === "/api/voice/transcribe") { test.requests.push({ url, options }); return pending.promise; }
        return { ok: true, json: async () => ({ companion: b, deleted: true }) };
      };
      done = env.transcribeAudioBlob(new Blob(["audio"])); await tick();
    }
    const preserved = env.draft;
    if (transition === "create") await env.createCompanion();
    if (transition === "delete") { env.draftsByConversationRef.current.set("B", "B draft"); await env.deleteActiveCompanion(); }
    if (transition === "select") env.selectCompanion(b);
    if (transition === "pagehide") test.pagehide();
    if (transition === "route") test.teardown();
    assert.equal(env.error, null, `${kind}/${transition} transition succeeded`);
    if (["create", "delete", "select"].includes(transition)) {
      assert.equal(env.activeConversationRef.current, "B");
      assert.equal(env.draftsByConversationRef.current.get("A"), preserved);
      if (transition === "delete") assert.equal(env.draft, "B draft");
      env.selectCompanion(a);
      assert.equal(env.draft, preserved);
    }
    if (kind !== "provider") assert.equal(cancelled, 1);
    else assert.equal(test.requests[0].options.signal.aborted, true);
    const before = test.writes.length;
    callbacks?.onInterim("late"); callbacks?.onFinal("late"); callbacks?.onError("network"); callbacks?.onEnd();
    pending.resolve(kind === "provider" ? { ok: true, json: async () => ({ text: "late" }) } : { ok: true, text: "late" });
    await done; await tick();
    assert.equal(test.writes.length, before, `${kind}/${transition}: no late UI writes`);
  }
}

// Current results append to the latest draft; create's pending request cannot save a stale draft.
{
  const { env } = setup(); const pending = deferred();
  env.startNativeSpeech = () => ({ done: pending.promise, stop() {}, cancel() {} });
  env.startNativeVoiceTranscript(); env.setDraft("edited while listening");
  pending.resolve({ ok: true, text: "spoken" }); await tick();
  assert.equal(env.draft, "edited while listening spoken");
  const response = deferred(); env.fetch = () => response.promise;
  const creating = env.createCompanion(); env.setDraft("latest before create finishes");
  response.resolve({ ok: true, json: async () => ({ companion: b }) }); await creating;
  assert.equal(env.draftsByConversationRef.current.get("A"), "latest before create finishes");
}
{
  const { env } = setup(); const response = deferred(); env.fetch = () => response.promise;
  const deleting = env.deleteActiveCompanion();
  env.selectCompanion(b); env.setDraft("new draft while deletion finishes");
  response.resolve({ ok: true, json: async () => ({ deleted: true }) }); await deleting;
  assert.equal(env.draft, "new draft while deletion finishes");
  assert.equal(env.activeConversationRef.current, "B");
}

// Late permission/availability and encoding results cannot start capture/upload after A -> B -> A or teardown.
for (const stage of ["permission", "availability", "encoding"]) {
  for (const route of [false, true]) {
    const { env, teardown, requests } = setup(); const pending = deferred(); let stopped = 0, starts = 0;
    env.navigator = { mediaDevices: { getUserMedia: () => pending.promise } };
    env.startNativeSpeech = () => { starts++; throw Error("stale start"); };
    if (stage === "availability") { env.canUseNativeSpeech = () => true; env.isNativeSpeechAvailable = () => pending.promise; }
    if (stage === "encoding") env.blobToBase64 = () => pending.promise;
    const work = stage === "encoding" ? env.transcribeAudioBlob(new Blob(["audio"])) : env.startVoiceRecording();
    if (route) teardown(); else { env.selectCompanion(b); env.selectCompanion(a); }
    pending.resolve(stage === "permission" ? { getTracks: () => [{ stop() { stopped++; } }] } : true);
    await work; await tick();
    assert.equal(starts, 0); assert.equal(requests.length, 0);
    if (stage === "permission") assert.equal(stopped, 1);
  }
}

// Actual MediaRecorder callbacks: normal stop keeps recorded audio, while queued
// error/stop callbacks from a disposed recorder cannot affect a new session.
for (const dispose of [false, true]) {
  const { env, requests } = setup(); let trackStops = 0;
  env.navigator = { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { trackStops++; } }] }) } };
  env.MediaRecorder = class {
    state = "inactive";
    mimeType = "audio/webm";
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; this.onstop?.(); }
  };
  await env.startVoiceRecording(true);
  const recorder = env.mediaRecorderRef.current;
  recorder.ondataavailable({ data: new Blob(["recorded audio"]) });
  const oldStop = recorder.onstop, oldError = recorder.onerror;
  if (dispose) {
    env.selectCompanion(b); env.selectCompanion(a);
    const before = env.draft; oldStop(); oldError();
    assert.equal(env.draft, before); assert.equal(requests.length, 0);
    assert.equal(env.error, null);
  } else {
    env.stopVoiceRecording(); await tick();
    assert.equal(requests.length, 1);
    assert.equal(env.draft, "typed spoken");
    assert.equal(env.isRecording, false); assert.equal(env.isTranscribing, false);
  }
  assert.equal(trackStops, 1); assert.equal(recorder.state, "inactive");
}

// An old failed upload must not clear a newer session's busy state or error.
{
  const { env } = setup(); const old = deferred(), current = deferred(); let count = 0;
  env.fetch = () => ++count === 1 ? old.promise : current.promise;
  const first = env.transcribeAudioBlob(new Blob(["first"])); await tick();
  env.selectCompanion(b); env.selectCompanion(a);
  const next = env.transcribeAudioBlob(new Blob(["next"])); await tick();
  old.reject(Error("late error")); await first;
  assert.equal(env.isTranscribing, true); assert.equal(env.error, null);
  current.resolve({ ok: true, json: async () => ({ text: "current" }) }); await next;
  assert.equal(env.draft, "typed current"); assert.equal(env.isTranscribing, false);
}

// Playback completions and callbacks share the same teardown protection.
for (const kind of ["native", "system", "provider"]) {
  for (const route of [false, true]) {
    const { env, teardown, writes } = setup(); const pending = deferred(); let callbacks, stopped = 0;
    let work;
    if (kind === "native") {
      env.speakNativeText = () => ({ done: pending.promise, stop() { stopped++; } });
      env.playWithNativeVoice("hello");
    } else if (kind === "system") {
      env.speakWithSystemVoice = (_text, options) => { callbacks = options; return { done: pending.promise, stop() { stopped++; options.onEnd(); } }; };
      env.playWithSystemVoice("hello");
    } else {
      env.fetch = () => pending.promise; work = env.synthesizeLatestReply();
    }
    if (route) teardown(); else { env.selectCompanion(b); env.selectCompanion(a); }
    const before = writes.length;
    callbacks?.onStart(); callbacks?.onEnd();
    pending.resolve(kind === "provider" ? { ok: true, json: async () => ({ audioDataUrl: "data:audio/wav;base64,YQ==" }) } : { ok: true });
    await work; await tick();
    assert.equal(writes.length, before, `${kind} late playback cannot update UI`);
    if (kind !== "provider") assert.equal(stopped, 1);
  }
}

// Evaluate the rendered disabled expressions and actual submit/toggle handlers.
function disabled(guide, env) {
  const button = source.match(new RegExp(`<button[^>]*data-guide="${guide}"[^>]*disabled=\\{([^}]+)\\}`, "s"));
  assert.ok(button, guide); return vm.runInContext(button[1], env);
}
for (const kind of ["native", "browser", "provider"]) {
  const { env, requests } = setup(); let stops = 0;
  env.isRecording = true; env.isSending = true; env.isTranscribing = true;
  const handle = { stop() { stops++; }, state: "recording" };
  env[kind === "native" ? "nativeSpeechRef" : kind === "browser" ? "browserSpeechRef" : "mediaRecorderRef"].current = handle;
  assert.equal(disabled("voice-input", env), false);
  assert.equal(disabled("chat-send", env), true);
  await env.toggleVoiceRecording(); assert.equal(stops, 1);
  env.isSending = false; await env.sendMessage({ preventDefault() {} });
  assert.equal(requests.length, 0); assert.equal(env.draft, "typed");
  env.isRecording = false; env.isTranscribing = false;
  await env.sendMessage({ preventDefault() {} }); // handles also protect the React render boundary
  assert.equal(requests.length, 0);
}
{
  const { env, requests } = setup(); env.voiceStartPendingRef.current = true;
  await env.sendMessage({ preventDefault() {} }); assert.equal(requests.length, 0);
}
console.log("Workspace voice lifecycle passed: create/delete/select, A-B-A, pagehide/route teardown, late permissions/encoding/results, preserved drafts, operable stop and guarded send.");
