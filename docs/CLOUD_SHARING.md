# 长期分享给受邀朋友

本方案提供可在电脑关机后继续访问的**网页版 HTTPS 链接**，保留现有网页设计及全部已实现功能。朋友使用自己的邮箱注册、验证并登录，各自拥有聊天、人物、群聊、记忆和模型设置。微信原生小程序的测试号权限、合法域名和正式发布仍需另行配置；部署本包不会自动发布小程序。

当前交付为可搬运到云服务器的源码部署包。尚未购买云服务、配置真实域名或生成公网链接。服务器、域名和模型按所选服务实际计费，不承诺永久免费或无停机。

## 包含什么

- Next.js 生产服务，沿用原网页 UI。
- 独立 PostgreSQL 数据卷，不复制本机数据库和聊天记录。
- Caddy HTTPS 入口；域名解析与网络条件满足时自动申请及续期证书，见 [Caddy 官方说明](https://caddyserver.com/docs/automatic-https)。
- 独立后台调度进程：私聊主动消息和群聊各自按分钟检查，慢群聊不会阻塞私聊检查。保留应用内开关、节奏和去重约束；不保证整点送达。
- 邮箱邀请名单：只允许列出的邮箱注册、登录和使用会话；移除邮箱并重建应用容器后，旧会话也失效。
- 每位用户通过设置页填写自己的模型 Key（BYOK），由账号 vault 加密保存。也可配置服务端共享模型。

## 解包并启动

把归档解压到目标主机上的独立目录，并在该目录运行以下命令。主机需要 Node.js 22+、Docker Engine 和 **Docker Compose 2.30.0 或更新版本**。对外分享前须将域名指向主机并开放 80/443。Compose 使用 `env_file.format: raw` 读取运行配置。 [Docker Compose 服务配置](https://docs.docker.com/reference/compose-file/services/#env_file)

首次运行时提供实际域名和允许注册的邮箱。Windows PowerShell、macOS 和 Linux 可使用同一命令。

```bash
node deploy/up.mjs --url https://renewal.example.com --emails "owner@example.com,friend@example.com"
```

首次运行生成以下四个配置文件，提示填写 SMTP 并退出，此时容器尚未启动。已有文件会保留。若配置只剩部分文件，请从同一次部署的备份恢复缺失文件。

- `deploy/cloud.env`：独立数据库连接、vault/session/cron 随机密钥、邀请名单，以及待填写的邮件和模型配置。
- `deploy/scheduler.env`：调度器需要的 cron 密钥，与应用一致。
- `deploy/.secrets/db_password`：PostgreSQL 初始化密码。
- `deploy/site.env`：HTTPS 入口域名。

这些文件已在 Git 和 Docker 构建上下文中排除。请限制文件访问，仅在目标主机和加密备份中保存。 [Docker Compose secret 文件挂载](https://docs.docker.com/compose/how-tos/use-secrets/)

编辑 `deploy/cloud.env`，使用 `KEY=value`，每项一行，值使用原文。密码里的 `$`、`#` 和 `=` 可以直接填写。

| 变量 | 本次分享配置 |
| --- | --- |
| `AUTH_APP_URL` | 最终访问的 HTTPS 来源，必须与发给朋友的域名一致 |
| `AUTH_ALLOWED_EMAILS` | 你和朋友的实际邮箱，英文逗号分隔，不支持通配符 |
| `AUTH_MAIL_FROM` / `AUTH_SMTP_HOST` / `AUTH_SMTP_PORT` / `AUTH_SMTP_USER` / `AUTH_SMTP_PASSWORD` | 填写发件地址、SMTP 主机、端口、账号和授权码。默认端口为 `465` |
| `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 可选共享模型。兼容 OpenAI 的中转站通常使用 `LLM_PROVIDER=compatible`。使用个人 Key 时可将默认模型凭据留空 |
| `VOICE_STT_MODEL` / `VOICE_TTS_MODEL` | 可选语音模型。留空时沿用文本模型名，语音能力取决于网关及模型支持 |

每位受邀用户验证邮箱并登录后，在设置页保存自己的供应商、模型和 Key。已配置的个人 Key 优先使用。只有显式设置共享模型时，未设置个人 Key 的账号才可使用共享模型，费用由共享 Key 的所有者承担。

填写邮件配置后，用同一个入口启动。首次构建需要从镜像仓库和 npm 下载镜像及依赖。

```bash
node deploy/up.mjs
```

入口检查现有域名、邀请名单、数据库和密钥配置，以及密码认证所需的邮件设置。邮件默认使用 SMTP，也兼容既有 HTTPS 邮件网关。新增账号由受邀用户通过网页登录页注册并完成邮箱验证。应用保留 `AUTH_MODE=password` 和 PostgreSQL 持久化。

## 查看状态和更新

启动顺序为数据库健康检查 → 全部版本迁移完成 → 应用 HTTP 健康检查 → 后台调度与 HTTPS 入口。数据库端口仅在 Compose 网络内使用，应用绑定宿主机 `127.0.0.1:3300`，公网通过 Caddy 的 HTTPS 入口访问。Compose 默认项目名为 `renewal-share`，同一 Docker 环境请使用同一个部署目录和配置更新服务。 [Compose 启动依赖条件](https://docs.docker.com/compose/how-tos/startup-order/)

首次发链接前，在目标环境依次核验：

1. HTTPS 页面、注册邮件、验证登录、密码恢复及退出。
2. 两个受邀账号各建人物和聊天，确认互相看不到数据；未受邀邮箱被拒绝。
3. 个人 Key 的连接测试和真实回复。配置了共享模型时，检查个人 Key 的优先级以及删除后是否回落到共享模型。
4. 私聊/群聊、记忆、入梦、导入导出、语音及主动开关；离开网页后观察后台任务。
5. 重启应用后数据仍在，并实际演练数据库备份恢复。

运行 `docker compose -f deploy/compose.yaml ps` 查看状态，或用 `docker compose -f deploy/compose.yaml logs --tail 50 app scheduler https` 排查问题。`docker compose config` 全文及应用日志可能包含私密信息。

修改邀请邮箱、模型等配置后，重新运行 `node deploy/up.mjs`，Compose 会更新配置已变化的服务。

版本升级前先备份数据库，再解包更新部署源码并保留原有配置。运行 `node deploy/up.mjs`，检查迁移、应用和调度器均正常。`docker compose down` 保留命名数据卷，**添加 `-v` 会删除持久数据**。

## 从开发仓库生成和校验部署包

在完整开发仓库根目录运行。

```bash
npm run cloud:package
npm run cloud:verify
```

开发产物仍为 `dist/renewal-cloud.tar.gz`。正式发布时指定 `package.json` 中的版本号。

```bash
npm run cloud:package -- --version 0.4.0
node scripts/verify-cloud-package.mjs --version 0.4.0
```

上述发布命令生成 `dist/renewal-web-0.4.0.tar.gz` 和同名 `.sha256` 文件，格式为 `<sha256>  <basename>`。下载后可在支持 GNU `sha256sum` 的系统上运行 `sha256sum -c renewal-web-0.4.0.tar.gz.sha256` 核对文件。

归档包含 Web 源码、迁移、Compose 配置及 `MANIFEST.json` 文件哈希。打包使用明确的源码范围并检查常见密钥，排除 `.env`、`deploy/*.env`、数据库、用户 vault、日志、`node_modules` 和小程序测试配置。校验命令需要开发依赖，会在临时目录验证归档、以受控 Docker 替身检查启动流程，并执行 Webpack 生产构建和匿名访问检查。

## 备份

在 Linux 服务器的项目根目录执行，备份包含朋友的私密数据，须加密保存、限制权限，并将备份安全复制到另一处存储：

```bash
umask 077
mkdir -p backups
docker compose -f deploy/compose.yaml exec -T db pg_dump -U renewal -d renewal -Fc > "backups/renewal-$(date +%F-%H%M%S).dump"
```

另行保管部署配置，特别是 `USER_KEY_VAULT_SECRET`；只备份数据库不足以恢复用户保存的 API Key。不要重新运行初始化脚本替换现有数据库密码或加密主密钥。恢复应先在隔离环境验证，再安排生产维护窗口。

目标环境验收需覆盖 Docker 镜像构建、数据库迁移、SMTP 收件、Caddy 证书与 HTTPS 访问。
