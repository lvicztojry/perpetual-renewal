import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 发布原生安装包、可选的 Web 一键启动包，以及应用共用的版本说明。
 * 从 git credential helper 取 token，不落盘、不打印。
 * 用法：node scripts/publish-release.mjs [--tag v0.3.0] [--target <commit>] [--with-web] [--dry-run]
 */

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const arg = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const dryRun = args.includes("--dry-run");
const withWeb = args.includes("--with-web");

const repo = readJson("package.json").repository ?? "https://github.com/lvicztojry/perpetual-renewal";
const slug = repo.replace(/^.*github\.com[/:]/, "").replace(/\.git$/, "");
const version = readJson("native/package.json").version;
const tag = arg("--tag") ?? `v${version}`;
const target = arg("--target") ?? "codex/mvp-release-candidate";
const installerDir = join(root, "dist/installers");

function readJson(path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

function token() {
  const out = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n",
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }
  });
  const match = /^password=(.+)$/m.exec(out);
  if (!match) throw new Error("git credential helper 没有返回 GitHub token");
  return match[1].trim();
}

async function api(path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token()}`,
      "x-github-api-version": "2022-11-28",
      ...(options.headers ?? {})
    }
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${options.method ?? "GET"} ${path} -> ${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

const files = {
  windows: join(installerDir, `renewal-${version}-windows-x64-setup.exe`),
  android: join(installerDir, `renewal-${version}-arm64.apk`),
  ...(withWeb ? { web: join(root, `dist/renewal-web-local-${version}-windows-x64.tar.gz`) } : {})
};

for (const [platform, file] of Object.entries(files)) {
  if (!existsSync(file)) throw new Error(`缺少 ${platform} 安装包：${file}`);
}

const sha = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const checksums = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, sha(f)]));

const versionedChecksums = join(installerDir, `SHA256SUMS-${version}.txt`);
const expected = existsSync(versionedChecksums) ? versionedChecksums : join(installerDir, "SHA256SUMS.txt");
const nativeChecksums = readFileSync(expected, "utf8").trim().split(/\r?\n/);
const webChecksums = withWeb ? readFileSync(`${files.web}.sha256`, "utf8").trim().split(/\r?\n/) : [];
for (const [platform, digest] of Object.entries(checksums)) {
  const recorded = platform === "web" ? webChecksums : nativeChecksums;
  if (!recorded.includes(`${digest}  ${basename(files[platform])}`)) {
    throw new Error(`${platform} 的 SHA-256 清单与发布包不一致`);
  }
}

const notes = readJson("src/lib/release-notes.json").find(entry => entry.version === version);
if (!notes) throw new Error(`缺少 ${version} 的版本说明`);
const body = [
  `## ${notes.title}`,
  "",
  ...notes.sections.flatMap(section => [
    `### ${section.title}`,
    "",
    ...section.items.map(item => `- ${item}`),
    ""
  ]),
  "## 下载与校验",
  "",
  "| 平台 | 文件 | SHA-256 |",
  "| --- | --- | --- |",
  `| Windows x64 | \`renewal-${version}-windows-x64-setup.exe\` | \`${checksums.windows}\` |`,
  `| Android ARM64 | \`renewal-${version}-arm64.apk\` | \`${checksums.android}\` |`,
  ...(withWeb ? [
    `| Web 一键启动（Windows x64） | \`${basename(files.web)}\` | \`${checksums.web}\` |`,
    "",
    "Web 一键启动包解压后双击 `Start-Renewal.cmd`，浏览器会打开本机应用。"
  ] : []),
  "",
  "当前仍是测试版本；升级前建议创建客户端内部备份，并另行导出需要保留的资料。内部备份仍在本设备，不等于完整账号的外部备份或跨设备迁移。",
  "Windows 安装包未做 Authenticode 签名，首次运行 SmartScreen 可能提示。",
  "",
  "---",
  "",
  `公开验证范围见 [该版本状态记录](${repo}/blob/${encodeURIComponent(tag)}/docs/MVP_STATUS.md) 和同目录历史归档；本地 dist/installers/ 验证 JSON 不作为公开附件。`
].join("\n");

if (dryRun) {
  console.log(JSON.stringify({ slug, tag, target, title: `生生不息 ${version}`, body, files, checksums }, null, 2));
  process.exit(0);
}

const releases = await api(`/repos/${slug}/releases`);
const existing = releases.find(r => r.tag_name === tag);

let release = existing;
if (!release) {
  release = await api(`/repos/${slug}/releases`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      tag_name: tag,
      name: `生生不息 ${version}`,
      body,
      draft: true,
      prerelease: true,
      target_commitish: target
    })
  });
  console.log(`已创建 Release 草稿 ${tag}`);
} else {
  console.log(`Release ${tag} 已存在，补充附件`);
}

function verifyAsset(asset, platform, file) {
  if (!asset || asset.state !== "uploaded" || asset.size !== statSync(file).size || asset.digest !== `sha256:${checksums[platform]}`) {
    throw new Error(`GitHub 附件校验失败：${basename(file)}`);
  }
}

for (const [platform, file] of Object.entries(files)) {
  const name = basename(file);
  const already = release.assets.find(a => a.name === name);
  if (already) {
    verifyAsset(already, platform, file);
    console.log(`已核对现有附件 ${name}`);
    continue;
  }
  const uploadUrl = `https://uploads.github.com/repos/${slug}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`;
  const payload = readFileSync(file);
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token()}`,
      "content-type": "application/octet-stream",
      "content-length": String(payload.length)
    },
    body: payload
  });
  if (!response.ok) throw new Error(`上传 ${name} 失败 ${response.status} ${(await response.text()).slice(0, 300)}`);
  const asset = await response.json();
  verifyAsset(asset, platform, file);
  console.log(`已上传 ${platform}: ${asset.name} ${(asset.size / 1048576).toFixed(1)}MB`);
}

if (release.draft || release.body !== body) {
  release = await api(`/repos/${slug}/releases/${release.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ body, ...(release.draft ? { draft: false, prerelease: true } : {}) })
  });
}

const published = await api(`/repos/${slug}/releases/${release.id}`);
if (published.body !== body) throw new Error("GitHub 版本说明回读不一致");
for (const [platform, file] of Object.entries(files)) {
  const asset = published.assets.find(item => item.name === basename(file));
  verifyAsset(asset, platform, file);
  console.log(`${platform} 下载地址 ${asset.browser_download_url}`);
}

console.log(`\nRelease 页面：${published.html_url}`);
