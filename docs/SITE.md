# 项目介绍站

`site/` 是一个独立的纯静态介绍站，和主应用（Next.js）分开构建、分开部署，互不依赖运行时。

本页维护操作流程。介绍站部署、安装包公开发行与应用 Web 的运行边界分别判断，当前事实与验收结果统一见 [MVP_STATUS.md](MVP_STATUS.md)。

## 内容来源

| 内容 | 来源 |
| --- | --- |
| 版本记录与更新公告 | `src/lib/release-notes.json`（与客户端公告同一份） |
| 源码版本 | `native/package.json` |
| 站点与下载配置、人物名单、提示文案 | [site/site.json](../site/site.json)（配置单源） |
| 样式 | `site/styles.css` |
| 图片 | `site/assets/`（从 `public/visuals/` 压缩而来） |

构建脚本 `scripts/build-site.mjs` 会校验：`release-notes.json` 第一条的版本号必须等于 `native/package.json` 的源码版本，`site.json` 的公开下载 `version` 也必须存在于 `release-notes.json` 中，且站点仅渲染公开版本及其历史记录。版本不满足约束时构建直接失败，避免网站上挂着未对齐或不存在的版本号。

页面结构和固定文案写在 `scripts/build-site.mjs` 的模板里；下载地址、人物名单和提示文案等配置改 `site/site.json`，改完重新构建。`docs/DEVELOPMENT_LOG.md` 由 `src/lib/release-notes.json` 生成，不手工编辑。

`site/site.json` 的根级 `url` 用于记录介绍站地址。应用 Web 入口和自托管包下载分别使用下文的配置字段。

## 本地预览

```powershell
npm run site:preview
```

会先构建到 `site/dist/`，再在 `http://127.0.0.1:4173` 起静态服务。`site/dist/` 已在 `.gitignore` 中，不提交。

## 部署到 Netlify

仓库根目录的 `netlify.toml` 已配置好：

- 构建命令：`npm run site:build`
- 发布目录：`site/dist`
- Node 版本：22
- `NETLIFY_NEXT_PLUGIN_SKIP=true`：跳过根仓库 Next.js 插件，只发布静态介绍站
- 静态资源长缓存，`index.html` 不缓存

在 Netlify 里连接 `lvicztojry/perpetual-renewal` 仓库，构建参数以 `netlify.toml` 为准。自动部署取决于 Netlify 实际生产分支和构建设置，不能假定合并到 `main` 就会发布。2026-11-23 核查的生产分支、公开地址与部署结果见 [MVP_STATUS.md](MVP_STATUS.md)，本页不重复保存实时结果。

已有站点可使用仓库运维脚本读取状态：

```powershell
npm run netlify -- status <site-id-or-name>
```

脚本先读取 `NETLIFY_AUTH_TOKEN`，再读取被忽略的根目录 `.netlify-token`；不要把 token 写入文档或提交。`set-branch <site> <branch>` 会修改生产分支，`deploy <site>` 会触发远端构建，仅在已获相应发布授权时执行。

不想连仓库时也可以手动拖拽：先跑 `npm run site:build`，再把 `site/dist` 目录拖进 Netlify 的部署面板。

本地修改配置或模板、构建成功均不代表线上已生效。发布后须核对实际部署提交及页面内容，再由当前状态记录结果；未重新部署的改动只能记为待下次部署生效。

## 发布新版本时

版本号按语义化版本递增，从 0.2.0 起执行：

| 变更类型 | 递增位 | 示例 |
| --- | --- | --- |
| 新增功能、玩法或能力（如语音、入梦、群聊） | 次版本号 `0.x.0` | 0.2.0 → 0.3.0 |
| 只修 bug、改文案、调样式、补测试与文档 | 补丁号 `0.x.y` | 0.2.0 → 0.2.1 |
| 数据格式或兼容性破坏性调整 | 主版本号（当前不启用） | — |

历史说明：0.1.1 至 0.1.3 期间不论功能大小都只递增补丁号；0.2.0 起改用上面的规则。版本号只影响展示与 `versionCode`，不改变数据兼容性——`native/release-policy.json` 的 `dataSchema`、`dataFormat` 与 `applicationId` 才是升级兼容的判断依据。Android `versionCode` 与 iOS `bundleVersion` 每次发布都必须递增，与版本号是哪一位无关。

1. 在 `src/lib/release-notes.json` 顶部新增一条记录，同步 `native/package.json` 的版本号；
2. 运行 `npm run release:notes`，更新 `docs/DEVELOPMENT_LOG.md`；
3. 构建原生安装包、校验值和版本化 Web 一键启动包，操作见 [发布与交接](RELEASE_HANDOFF.md)；
4. 推送发行源码后运行 `npm run release:publish -- --with-web --target <提交 SHA>`。脚本将三个包上传到同一 Release 草稿，核对 GitHub 返回的大小和 SHA-256 后公开预发布；
5. 把脚本确认的下载地址、文件字节数和 SHA-256 填入 `site/site.json`，同时更新公开 `version`；
6. 重新部署站点（`npm run site:build` 会校验版本一致性）。

`npm run release:publish` 从 git credential helper 读取 GitHub token。上传前优先使用带版本号的 SHA-256 清单校验本地文件。带 `--dry-run` 可在本机检查版本、附件和校验值。

Windows 和 Android 有 `url` 时使用直链。只配置 `file` 时显示「前往发布页」，指向 GitHub Releases 列表。两者都为空时显示 `offlineLabel`，默认文案为「暂未公开」。

## 配置网页版入口与一键启动包

`downloads.web.url` 接受已部署且可公开访问的应用 HTTPS 地址。配置后，按钮显示「打开网页版」，点击后进入应用。字段留空时，卡片使用 `downloads.web.requirement`、`note` 和 `offlineLabel` 展示局域网使用说明。根级 `url` 继续记录 Netlify 介绍站地址。

Web 一键启动包实际公开并核对后，填写 `downloads.web.package`。

| 字段 | 填写内容 |
| --- | --- |
| `url` | 与站点公开版本对应的 `tar.gz` 下载直链。留空时隐藏启动包卡片。 |
| `label` | 网页下载按钮与卡片标题。 |
| `file` | 实际文件名，可用 `{{version}}` 引用站点公开版本。 |
| `size` | 文件字节数，页面自动换算显示。 |
| `sha256` | 实际文件的 SHA-256。 |
| `requirement`、`note` | 支持的系统与启动说明，按随包指南维护。 |

启动方法见 [WEB_PORTABLE.md](WEB_PORTABLE.md)。运行 `npm run site:build` 后核对 `site/dist/index.html` 中的按钮与元数据。

## 发行与运行边界

公开下载直链、文件名、大小和校验值以 [site/site.json](../site/site.json) 为准；本地 `dist/installers/` 是构建交付目录。公开预发布不等于实体设备全部验收通过，介绍站上线也不表示应用 Web 已公网运行。当前发行及验收证据见 [MVP_STATUS.md](MVP_STATUS.md)。
