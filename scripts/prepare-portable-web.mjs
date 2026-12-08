import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { allowedSourceFile, safePath, sha256 } from "./prepare-cloud.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { values } = parseArgs({ options: { runtimes: { type: "string" }, "out-dir": { type: "string" }, offline: { type: "boolean" } } });
if (process.platform !== "win32" || process.arch !== "x64" || !values.runtimes) {
  throw new Error("Build on Windows x64 with --runtimes <directory>. See docs/WEB_PORTABLE.md.");
}
const runtimes = resolve(values.runtimes);
const out = resolve(values["out-dir"] ?? join(root, "dist"));
const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
if (!/^\d+\.\d+\.\d+(?:-[a-z\d.-]+)?$/i.test(version)) throw new Error("Unsupported package version.");
const name = `renewal-web-local-${version}-windows-x64`;
const artifact = join(out, `${name}.tar.gz`);
if (existsSync(artifact) || existsSync(`${artifact}.sha256`)) throw new Error("Output already exists. Use --out-dir for another build.");

const nodeDist = "node-v24.18.0-win-x64";
const nodeZip = join(runtimes, `${nodeDist}.zip`);
const postgresTgz = join(runtimes, "embedded-postgres-windows-x64-18.4.0-beta.17.tgz");
if (sha256(nodeZip) !== "0ae68406b42d7725661da979b1403ec9926da205c6770827f33aac9d8f26e821" ||
    createHash("sha512").update(readFileSync(postgresTgz)).digest("base64") !==
      "AwRerliA4IGWyW5jWBvHt5vidVUSB0QQW9Tt2y7ScnmifnCb/awfxZr4BkBSTv+gNt8Djcddqs+xSF5Z6/CkTg==") {
  throw new Error("A portable runtime failed its checksum.");
}

const stageRoot = join(root, ".tmp-cloud-build");
mkdirSync(stageRoot, { recursive: true });
const stage = mkdtempSync(join(stageRoot, "portable-"));
const source = join(stage, "source");
const bundle = join(stage, name);
const app = join(bundle, "app");
const temp = join(stage, "temp");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  ["PATH", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA"].includes(key.toUpperCase())
));
Object.assign(env, { TEMP: temp, TMP: temp, NEXT_TELEMETRY_DISABLED: "1" });

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: stage, env, stdio: "inherit", windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status}).`);
}

function copyCheckedSource(path) {
  if (!safePath(path)) throw new Error(`Unsupported source path: ${path}`);
  const from = join(root, path);
  const stat = lstatSync(from);
  if (stat.isDirectory()) {
    for (const child of readdirSync(from)) copyCheckedSource(`${path}/${child}`);
    return;
  }
  if (!stat.isFile() || !allowedSourceFile(path)) throw new Error(`Unexpected source file: ${path}`);
  const target = join(source, path);
  mkdirSync(resolve(target, ".."), { recursive: true });
  cpSync(from, target);
}

function copyMigrationPackages() {
  const copied = new Set();
  function copyModule(name, requestedBy) {
    const path = createRequire(requestedBy).resolve.paths(name)
      .filter(directory => directory.startsWith(`${source}${sep}`))
      .map(directory => join(directory, name))
      .find(directory => existsSync(join(directory, "package.json")));
    if (!path) throw new Error(`Missing migration dependency: ${name}`);
    if (copied.has(path)) return;
    copied.add(path);
    const metadata = JSON.parse(readFileSync(join(path, "package.json"), "utf8"));
    cpSync(path, join(app, relative(source, path)), { recursive: true });
    for (const dependency of Object.keys(metadata.dependencies ?? {})) copyModule(dependency, join(path, "package.json"));
  }
  copyModule("prisma", join(source, "package.json"));
}

function inspectBundle(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      inspectBundle(path);
    } else if (!stat.isFile() || /^\.env(?:\.|$)|\.pem$|\.pfx$|\.keystore$|seed-vol3-test-account/i.test(name)) {
      throw new Error(`Refusing to archive this file: ${name}`);
    }
  }
}

for (const dir of [source, bundle, temp, join(bundle, "runtime"), join(bundle, "deploy"), out]) mkdirSync(dir, { recursive: true });
try {
  run("tar.exe", ["-xf", nodeZip, "-C", stage, `${nodeDist}/node.exe`, `${nodeDist}/LICENSE`, `${nodeDist}/node_modules/npm`]);
  run("tar.exe", ["-xf", postgresTgz, "-C", stage, "package/native", "package/LICENSE.md"]);
  const node = join(stage, nodeDist, "node.exe");
  const npm = join(stage, nodeDist, "node_modules", "npm", "bin", "npm-cli.js");
  for (const path of ["package.json", "package-lock.json", "next.config.ts", "next-env.d.ts", "tsconfig.json",
    "src", "public", "prisma/schema.prisma", "prisma/migrations"]) copyCheckedSource(path);
  run(node, [npm, "ci", "--ignore-scripts", "--no-audit", "--no-fund", "--cache", join(root, ".npm-cache"),
    ...(values.offline ? ["--offline"] : [])], { cwd: source });

  const engines = join("node_modules", "@prisma", "engines");
  for (const file of ["query_engine-windows.dll.node", "schema-engine-windows.exe"]) {
    cpSync(join(root, engines, file), join(source, engines, file));
  }
  run(node, [join("node_modules", "prisma", "build", "index.js"), "generate", "--schema", "prisma/schema.prisma"], { cwd: source });
  run(node, [join("node_modules", "next", "dist", "bin", "next"), "build", "--webpack"],
    { cwd: source, env: { ...env, RENEWAL_PORTABLE_BUILD: "1" } });
  const standalone = join(source, ".next", "standalone");
  if (!existsSync(join(standalone, "server.js"))) throw new Error("The standalone Web server is missing from the build.");
  cpSync(standalone, app, { recursive: true });
  cpSync(join(source, ".next", "static"), join(app, ".next", "static"), { recursive: true });
  cpSync(join(source, "public"), join(app, "public"), { recursive: true });
  cpSync(join(source, "prisma"), join(app, "prisma"), { recursive: true });
  for (const name of ["@prisma/client", ".prisma/client"]) {
    cpSync(join(source, "node_modules", name), join(app, "node_modules", name), { recursive: true });
  }
  copyMigrationPackages();

  const runtime = join(bundle, "runtime");
  cpSync(node, join(runtime, "node.exe"));
  cpSync(join(stage, nodeDist, "LICENSE"), join(runtime, "Node-LICENSE.txt"));
  const pg = join(runtime, "postgres");
  cpSync(join(stage, "package", "native"), pg, { recursive: true });
  cpSync(join(stage, "package", "LICENSE.md"), join(pg, "embedded-postgres-LICENSE.md"));
  for (const license of ["PostgreSQL-COPYRIGHT.txt", "Apache-2.0.txt"]) cpSync(join(runtimes, license), join(pg, license));
  for (const file of ["start-portable.mjs", "local-inbox.mjs", "scheduler.mjs"]) {
    cpSync(join(root, "deploy", file), join(bundle, "deploy", file));
  }
  cpSync(join(root, "deploy", "Start-Renewal.cmd"), join(bundle, "Start-Renewal.cmd"));
  cpSync(join(root, "docs", "WEB_PORTABLE.md"), join(bundle, "README.md"));

  inspectBundle(bundle);
  const archive = join(stage, `${name}.tar.gz`);
  run("tar.exe", ["-czf", archive, "-C", stage, name]);
  const checksum = sha256(archive);
  copyFileSync(archive, artifact, constants.COPYFILE_EXCL);
  writeFileSync(`${artifact}.sha256`, `${checksum}  ${name}.tar.gz\n`, { flag: "wx" });
  console.log(artifact);
} finally {
  // This task only removes its freshly created staging directory.
  rmSync(stage, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
