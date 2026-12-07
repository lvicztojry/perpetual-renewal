import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");

export const sourceFiles = [
  "package.json", "package-lock.json", "next.config.ts", "next-env.d.ts", "tsconfig.json", ".dockerignore",
  "prisma/schema.prisma", "src/lib/release-notes.json",
  "scripts/prisma-command.mjs", "scripts/database-url.mjs", "scripts/load-local-env.mjs", "scripts/env-readiness.mjs",
  "deploy/Dockerfile", "deploy/compose.yaml", "deploy/Caddyfile", "deploy/start.mjs", "deploy/scheduler.mjs", "deploy/init.mjs", "deploy/up.mjs",
  "docs/CLOUD_SHARING.md"
];
const sourceTrees = ["src", "public", "prisma/migrations"];
const staticAsset = /\.(?:avif|gif|ico|jpe?g|png|webp|woff2?)$/i;

export function artifactName(version) {
  if (version === undefined) return "renewal-cloud.tar.gz";
  if (!/^\d+\.\d+\.\d+(?:-[a-z\d-]+(?:\.[a-z\d-]+)*)?(?:\+[a-z\d-]+(?:\.[a-z\d-]+)*)?$/i.test(version)) {
    throw new Error("Use --version with a release version such as 0.3.0 or 0.3.0-rc.1.");
  }
  return `renewal-web-${version}.tar.gz`;
}

export function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

export function allowedSourceFile(path) {
  if (sourceFiles.includes(path)) return true;
  if (path.startsWith("src/")) return /\.(?:tsx?|[cm]?js|jsx|css|svg)$/i.test(path) || staticAsset.test(path);
  if (path.startsWith("public/")) return /\.(?:html|js|css|svg|md|webmanifest)$/i.test(path) || staticAsset.test(path);
  return path === "prisma/migrations/migration_lock.toml" || /^prisma\/migrations\/\d+_\w+\/migration\.sql$/.test(path);
}

export function safePath(path) {
  if (path === ".dockerignore") return true;
  return path.split("/").every(part =>
    part && !part.startsWith(".") && !/[\\:<>"|?*\x00-\x1f]|[. ]$/.test(part) &&
    !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) &&
    !/^(?:backups?|dumps?|node_modules|screenshots?|test-results|logs?|secrets)$/i.test(part) &&
    !/\.env(?:\.|$)/i.test(part)
  );
}

function prepare(version) {
  const basename = artifactName(version);
  mkdirSync(dist, { recursive: true });
  const stage = mkdtempSync(join(dist, "cloud-package-"));
  const source = join(stage, "source");
  const manifest = [];

  function copy(path) {
    if (!safePath(path)) throw new Error(`Refusing private or invalid deployment path: ${path}`);
    const from = join(root, path);
    const info = lstatSync(from);
    if (info.isDirectory()) {
      for (const name of readdirSync(from).sort()) copy(`${path}/${name}`);
      return;
    }
    if (!info.isFile() || !allowedSourceFile(path)) throw new Error(`Refusing non-source deployment file: ${path}`);
    const to = join(source, path);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    manifest.push({ file: path, sha256: sha256(to) });
  }

  try {
    for (const entry of sourceFiles.filter(path => !sourceTrees.some(tree => path.startsWith(`${tree}/`)))) copy(entry);
    for (const tree of sourceTrees) copy(tree);
    for (const entry of sourceFiles) {
      if (!manifest.some(item => item.file === entry)) throw new Error(`Missing package input: ${entry}`);
    }
    if (version !== undefined && JSON.parse(readFileSync(join(source, "package.json"), "utf8")).version !== version) {
      throw new Error("The release version must match package.json.");
    }
    const textFiles = manifest.map(item => item.file).filter(path => !staticAsset.test(path));
    for (const path of textFiles) {
      if (/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/.test(readFileSync(join(source, path), "utf8"))) {
        throw new Error(`Refusing private key material in ${path}.`);
      }
    }
    const scanner = join(root, "scripts/check-env-leaks.mjs");
    for (let start = 0; start < textFiles.length; start += 100) {
      const scan = spawnSync(process.execPath, [scanner, "--files", ...textFiles.slice(start, start + 100)], { cwd: source, stdio: "inherit", windowsHide: true });
      if (scan.status !== 0) throw new Error("Deployment source failed the secret scan.");
    }

    writeFileSync(join(source, "MANIFEST.json"), JSON.stringify({ format: 1, files: manifest }, null, 2) + "\n");
    copyFileSync(join(source, "docs/CLOUD_SHARING.md"), join(source, "README.md"));
    const temporaryArtifact = join(stage, basename);
    const result = spawnSync("tar", ["-czf", temporaryArtifact, "-C", source, "."], { encoding: "utf8", windowsHide: true });
    if (result.error || result.status !== 0) throw new Error("Archive creation failed; ensure tar is installed.");
    if (version !== undefined) writeFileSync(`${temporaryArtifact}.sha256`, `${sha256(temporaryArtifact)}  ${basename}\n`);
    const artifact = join(dist, basename);
    renameSync(temporaryArtifact, artifact);
    if (version !== undefined) renameSync(`${temporaryArtifact}.sha256`, `${artifact}.sha256`);
    console.log(`Cloud source package created: ${relative(root, artifact)} (${manifest.length} files).`);
    if (version !== undefined) console.log(`Release checksum: ${relative(root, artifact)}.sha256`);
  } finally {
    if (dirname(stage) === dist) rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { version: { type: "string" } } });
  prepare(values.version);
}
