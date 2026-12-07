import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { allowedSourceFile, artifactName, safePath, sha256, sourceFiles } from "./prepare-cloud.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { values } = parseArgs({ options: { version: { type: "string" } } });
const basename = artifactName(values.version);
const artifact = join(root, "dist", basename);
const parent = join(root, ".tmp-cloud-build");
mkdirSync(parent, { recursive: true });
const stage = mkdtempSync(join(parent, "verify-"));
const source = join(stage, "source");
const modules = join(source, "node_modules");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  ["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "COMSPEC", "PATHEXT"].includes(key.toUpperCase())
));
Object.assign(env, { NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" });

function tar(args) {
  const result = spawnSync("tar", args, { encoding: "utf8", windowsHide: true });
  assert.ifError(result.error);
  assert.equal(result.status, 0, "archive inspection/extraction must succeed");
  return result.stdout.split(/\r?\n/).filter(Boolean);
}

function verifyArchive() {
  if (values.version !== undefined) {
    assert.equal(readFileSync(`${artifact}.sha256`, "utf8"), `${sha256(artifact)}  ${basename}\n`, "release checksum mismatch");
  }
  const entries = tar(["-tzf", artifact]).map(path => path.replace(/^\.\//, ""));
  const metadata = tar(["-tvzf", artifact]);
  assert.equal(entries.length, metadata.length);
  const seen = new Set();
  const files = new Set();
  for (const [index, entry] of entries.entries()) {
    const directory = !entry || entry.endsWith("/");
    const path = entry.replace(/\/$/, "");
    assert.equal(metadata[index][0], directory ? "d" : "-", "archive may contain only regular files and directories");
    assert(!path || safePath(path), `unsafe archive path: ${entry}`);
    assert(!seen.has(path.toLowerCase()), `duplicate archive path: ${entry}`);
    seen.add(path.toLowerCase());
    if (!directory) files.add(path);
  }
  for (const path of files) {
    assert(path === "README.md" || path === "MANIFEST.json" || allowedSourceFile(path), `unexpected archive file: ${path}`);
  }
  mkdirSync(source);
  tar(["-xzf", artifact, "-C", source]);
  const manifest = JSON.parse(readFileSync(join(source, "MANIFEST.json"), "utf8"));
  assert.equal(manifest.format, 1);
  const listed = new Set();
  for (const { file, sha256: digest } of manifest.files) {
    assert(!listed.has(file) && files.has(file) && allowedSourceFile(file), `invalid manifest entry: ${file}`);
    assert.equal(sha256(join(source, file)), digest, `file hash mismatch: ${file}`);
    listed.add(file);
  }
  assert.deepEqual(files, new Set([...listed, "README.md", "MANIFEST.json"]));
  for (const path of sourceFiles) assert(listed.has(path), `required release input missing: ${path}`);
  assert.equal(sha256(join(source, "README.md")), sha256(join(source, "docs/CLOUD_SHARING.md")));
  if (values.version !== undefined) {
    assert.equal(JSON.parse(readFileSync(join(source, "package.json"), "utf8")).version, values.version, "archive version must match package.json");
  }
  return listed.size;
}

// Intercept Docker only inside the launcher process. Other subprocesses still run normally.
function installDockerFixture(assert, childProcess, appendFileSync, syncBuiltinESMExports) {
  const original = childProcess.spawnSync;
  childProcess.spawnSync = (command, args, options) => {
    if (command !== "docker") return original(command, args, options);
    assert.equal(options.env.COMPOSE_DISABLE_ENV_FILE, "1");
    assert.equal(options.env.COMPOSE_ENV_FILES, undefined);
    appendFileSync(process.env.FIXTURE_TRACE, `${JSON.stringify({ args, cwd: options.cwd })}\n`);
    if (process.env.FIXTURE_DOCKER === "missing") return { error: { code: "ENOENT" }, status: null };
    const fail = args[3] === process.env.FIXTURE_DOCKER;
    return { status: fail ? 42 : 0 };
  };
  syncBuiltinESMExports();
}

function verifyStartup() {
  const deployment = join(stage, "fresh install");
  const files = ["deploy/up.mjs", "deploy/init.mjs", "deploy/start.mjs", "deploy/compose.yaml",
    "scripts/env-readiness.mjs", "scripts/load-local-env.mjs", "scripts/database-url.mjs"];
  for (const file of files) {
    const target = join(deployment, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(source, file), target);
  }
  const preload = join(stage, "docker-fixture.mjs");
  const trace = join(stage, "docker-trace.jsonl");
  writeFileSync(preload, `import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { appendFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
(${installDockerFixture.toString()})(assert, childProcess, appendFileSync, syncBuiltinESMExports);
`);
  writeFileSync(trace, "");
  const mail = {
    AUTH_MAIL_FROM: "Renewal <sender@example.test>", AUTH_SMTP_HOST: "smtp.example.test",
    AUTH_SMTP_USER: "sender@example.test", AUTH_SMTP_PASSWORD: "fixture$raw=mail#secret"
  };
  const start = (args = [], docker = "") => {
    const result = spawnSync(process.execPath, ["--import", pathToFileURL(preload).href, join(deployment, "deploy/up.mjs"), ...args], {
      cwd: stage, encoding: "utf8", windowsHide: true,
      env: { ...env, ...mail, LLM_API_KEY: "fixture-host-only", COMPOSE_ENV_FILES: ".env.local", FIXTURE_TRACE: trace, FIXTURE_DOCKER: docker }
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert(!output.includes(mail.AUTH_SMTP_PASSWORD) && !output.includes("fixture-host-only"), "startup output must omit secret values");
    return { status: result.status, output };
  };
  const calls = () => readFileSync(trace, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
  const options = ["--url", "https://renewal.example.test", "--emails", "owner@example.test,friend@example.test"];
  const settings = ["cloud.env", "scheduler.env", "site.env", ".secrets/db_password"].map(file => join(deployment, "deploy", file));
  const [cloud, scheduler] = settings;
  assert.equal(start().status, 1);
  assert(!settings.some(existsSync));
  const initialized = start(options);
  assert.equal(initialized.status, 0, initialized.output);
  assert.match(initialized.output, /SMTP.*node deploy\/up\.mjs/);
  const original = settings.map(file => readFileSync(file, "utf8"));
  assert.match(original[0], /^LLM_API_KEY=$/m);
  writeFileSync(join(deployment, ".env.local"), Object.entries(mail).map(([key, value]) => `${key}=${value}\n`).join(""));
  const missingMail = start(options);
  assert.equal(missingMail.status, 1);
  assert.match(missingMail.output, /SMTP/);
  assert.deepEqual(settings.map(file => readFileSync(file, "utf8")), original);
  assert.equal(calls().length, 0);

  const configured = original[0].replace(/^([A-Z_]+)=$/gm, (line, key) => Object.hasOwn(mail, key) ? `${key}=${mail[key]}` : line);
  writeFileSync(cloud, configured.replaceAll("\n", "\r\n"));
  assert.equal(start(["--url", "https://other.example.test", "--emails", "other@example.test"]).status, 1);
  assert.equal(calls().length, 0);
  assert.match(start([], "missing").output, /Docker Compose 2\.30\.0/);
  assert.equal(start([], "config").status, 1);
  assert.equal(start([], "up").status, 42);
  const started = start();
  assert.equal(started.status, 0, started.output);
  assert.match(started.output, /https:\/\/renewal\.example\.test/);
  const compose = ["compose", "-f", join(deployment, "deploy/compose.yaml")];
  const configCall = [...compose, "config", "--quiet"];
  const upCall = [...compose, "up", "-d", "--build"];
  assert.deepEqual(calls().map(call => call.args), [configCall, configCall, configCall, upCall, configCall, upCall]);
  assert(calls().every(call => resolve(call.cwd) === deployment));
  assert.deepEqual(settings.map(file => readFileSync(file, "utf8")), [configured.replaceAll("\n", "\r\n"), ...original.slice(1)]);
  unlinkSync(scheduler);
  const partial = start(options);
  assert.equal(partial.status, 1);
  assert.match(partial.output, /deploy\/scheduler\.env/);
  assert(!existsSync(scheduler));
  assert.equal(calls().length, 6);
  console.log("Cloud launcher fixture passed: initialization, SMTP gate, BYOK, no overwrite, partial config, and Compose success/failure.");
}

function verifyProduction() {
  assert(existsSync(join(root, "node_modules", "next")), "install development dependencies before verifying the package");
  symlinkSync(join(root, "node_modules"), modules, process.platform === "win32" ? "junction" : "dir");
  const run = args => spawnSync(process.execPath, args, { cwd: source, env, stdio: "inherit", windowsHide: true });
  const build = run([join(modules, "next/dist/bin/next"), "build", "--webpack"]);
  assert.ifError(build.error);
  assert.equal(build.status, 0, "isolated production build must pass");
  const authArgs = [join(root, "tests/auth-access.mjs")];
  if (process.platform === "win32") {
    // The Windows sandbox can deny taskkill. Use the test's existing child handle for teardown.
    const cleanup = join(stage, "auth-cleanup.mjs");
    writeFileSync(cleanup, `import childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import { syncBuiltinESMExports } from "node:module";
const spawn = childProcess.spawn;
const children = new Map();
childProcess.spawn = (command, args, options) => {
  const child = command === "taskkill" && args[0] === "/pid" && children.get(args[1]);
  if (child) {
    const result = new EventEmitter();
    const sent = child.kill();
    setImmediate(() => result.emit("exit", sent ? 0 : 1));
    return result;
  }
  const started = spawn(command, args, options);
  if (command === process.execPath) {
    children.set(String(started.pid), started);
    started.once("exit", () => children.delete(String(started.pid)));
  }
  return started;
};
syncBuiltinESMExports();
`);
    authArgs.unshift("--import", pathToFileURL(cleanup).href);
  }
  const auth = run(authArgs);
  assert.ifError(auth.error);
  assert.equal(auth.status, 0, "isolated production anonymous-access checks must pass");
}

try {
  const count = verifyArchive();
  console.log(`Cloud archive verified: ${basename}, ${count} source hashes.`);
  verifyStartup();
  verifyProduction();
  console.log("Cloud package passed the isolated production build and production auth access checks. Docker Engine and external services were not exercised.");
} finally {
  // Remove the dependency junction before removing the temporary verification directory.
  if (existsSync(modules)) unlinkSync(modules);
  if (dirname(stage) === parent) rmSync(stage, { recursive: true, force: true });
}
