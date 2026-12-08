# 生生不息 · Web 一键启动版

适用于 Windows x64。本包自带 Node.js 和 PostgreSQL，可以在本机运行网页。

## 开始使用

1. 把整个 `.tar.gz` 解压到可写的英文路径，例如 `D:\Renewal`。目录名可以有空格。
2. 双击解压目录里的 `Start-Renewal.cmd`。首次启动会创建本地数据库并更新数据结构，完成后会打开 [生生不息](http://127.0.0.1:3301)。
3. 首次使用选择「注册」，设置邮箱格式的账号和密码。提交后点击页面上的「打开本地收件箱」验证，再返回登录。密码找回也使用本地收件箱。
4. 要使用真实模型，在「设置」填写自己的供应商、模型和 API Key。

运行时保持启动窗口打开。退出时在窗口按 `Ctrl+C`，等待进程关闭。账号、人物、聊天和模型设置保存在解压目录内的 `data/`。备份请先停止应用，再备份整个 `data/`，其中包含用于解锁模型配置的密钥。分享启动包时使用原始压缩文件。

本包只监听本机地址。原有 Web、Windows 和 Android 安装版的账号与记录各自保存在原位置。

如果端口被其他应用占用，可以在解压目录的终端运行 `cmd /c Start-Renewal.cmd --port 3302`。

## 从仓库构建

在 Windows x64 上执行 `npm ci`。把以下构建输入放进同一个目录。

- `node-v24.18.0-win-x64.zip`。从 [Node.js 下载目录](https://nodejs.org/dist/v24.18.0/) 获取。
- `embedded-postgres-windows-x64-18.4.0-beta.17.tgz`。执行 `npm pack @embedded-postgres/windows-x64@18.4.0-beta.17 --ignore-scripts` 获取。
- `PostgreSQL-COPYRIGHT.txt`。使用 [PostgreSQL 18.4 版权文件](https://raw.githubusercontent.com/postgres/postgres/REL_18_4/COPYRIGHT)。
- `Apache-2.0.txt`。使用 [Apache 2.0 许可证](https://www.apache.org/licenses/LICENSE-2.0.txt)。

在仓库根目录运行 `npm run web:portable -- --runtimes <输入目录>`。文件输出到 `dist/`，同名文件存在时使用 `--out-dir <目录>` 指定新的输出目录。

运行 `node tests/portable-web.mjs` 可用 Edge 验证解压启动、注册、首次登录、聊天持久化和密码重设。
