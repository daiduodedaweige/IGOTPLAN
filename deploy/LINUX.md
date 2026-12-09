# Linux 部署附录

以下保留原 SSH、systemd 和 tmux 操作供旧部署维护。Windows 本地使用见 [README](../README.md)。历史服务器运行时记录不代表当前机器状态。

## 启动与访问

需要 Node.js 24.22.3 或更新的受支持安全版本；`.nvmrc` 固定当前验证过的 24.x 版本。运行所需的网页资源已在 `assets/` 中，后端使用 Node.js 内置模块，无需安装新的依赖。

在项目所在的服务器上执行，将路径替换为实际项目目录：

```bash
cd /absolute/path/to/IGOTPLAN
npm start
```

在个人电脑另开终端，将 `your-user@your-server` 替换为实际的 SSH 用户和服务器地址，保持隧道连接：

```bash
ssh -N -L 8000:127.0.0.1:8000 your-user@your-server
```

打开 <http://localhost:8000>，在浏览器弹出的登录框输入本项目的访问账号和密码（见下一节）。若本地 8000 被占用，可改为 `-L 18000:127.0.0.1:8000`，再访问 <http://localhost:18000>。更换本地端口不会改变服务端数据，但该端口下浏览器的旧记录和恢复副本仍受浏览器来源隔离。

不要通过 `file://` 或 `python -m http.server` 启动新版本；页面需要 Node.js 提供的 `/api/state`。

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 监听地址 |
| `PORT` | `8000` | 后端端口 |
| `DATA_DIR` | 项目下的 `data` | 数据目录；相对路径始终相对于项目目录 |
| `BACKUP_KEEP` | `30` | 自动保留的历史版本数量 |
| `API_URL` | `http://127.0.0.1:8000` | 独立备份工具读取数据的地址 |
| `BACKUP_DEST` | 无 | 定时备份的独立存储目录 |

例如 `PORT=18000 DATA_DIR=/绝对路径/igotplan-data npm start`。不要将数据目录放在 `assets/`、项目根目录、项目的上级目录或 `/tmp`。若项目放在 NFS 上，默认的数据目录也位于 NFS；本项目采用单进程 JSON 存储。此版本按个人 SSH 访问设计，公网或多人使用需另行配置认证、HTTPS 和网络入口。

### 访问认证

服务默认启用 HTTP Basic 认证，页面、静态资源、读取和保存接口均需要认证。首次启动自动在数据目录创建 `access.json`，账号为 `plan`，密码为随机生成的 256 位密钥，与 SSH 密码无关。在服务器的项目目录运行以下命令查看，密码仅显示在当前终端：

```bash
npm run credentials
```

使用自定义数据目录时，查看、重置和备份命令都要设置相同的 `DATA_DIR`。`access.json` 含有可直接登录的密码，只允许所属用户读取（权限 `0600`），保存在 Git 忽略的数据目录中，不通过网页提供，也不写入服务日志。凭据格式或权限不安全时服务拒绝启动。可将密码保存到个人密码管理器。

重启服务保留现有密码。需要换密码时，先停止服务，再重置并启动：

```bash
systemctl --user stop igotplan.service
npm run credentials -- reset
systemctl --user start igotplan.service
```

重置不修改任务、奖励或积分；旧密码在重新启动后失效。浏览器会缓存 Basic 登录，使用后关闭相关浏览器会话。当前 HTTP 入口应继续仅供本机和 SSH 隧道使用，远程网络流量由 SSH 加密；增加公网入口前需配置 HTTPS。

认证可以阻止其他服务器账号直接通过本机端口访问看板；已经控制同一个 Linux 账号的进程仍可能读取凭据和数据。

### Node.js 与依赖安全更新

使用 nvm 时，在项目目录执行 `nvm install`、`nvm use`，会采用 `.nvmrc` 中的版本。更新 systemd 的 `ExecStart` 为新 Node.js 的绝对路径后，执行 `systemctl --user daemon-reload` 和 `systemctl --user restart igotplan.service`。交互式终端切换版本不会自动改变 systemd 使用的版本。

当前服务器已为本项目安装到 Git 忽略的 `.runtime/node-v24.22.3-linux-x64/`，官方压缩包已按官方 `SHASUMS256.txt` 校验；systemd 直接使用其中 `bin/node` 的绝对路径，其他项目的 Node.js 保持原配置。`.runtime/` 不随 Git 克隆，新部署时需重新安装运行环境。

`package.json` 使用 overrides 将 `gh-pages` 固定为修复原型污染的 6.3.0、`qs` 固定为 6.17.1；旧版 `brace-expansion` 随依赖链更新移除。浏览器使用的 `assets/vendor/pixi.min.js` 已用修复后的依赖重新构建。后续调整依赖时运行：

```bash
npm ci --ignore-scripts
npm run build:vendor
npm test
npm audit
```

提交更新的锁文件和浏览器资源，并确认 Live2D 正常加载。不要直接使用 `npm audit fix --force`，它可能改变 Live2D 主版本或降级依赖。审计只反映数据库中的已知漏洞，需定期复查。

## 保存与旧数据迁移

- 页面加载服务器成功后才能编辑；状态栏显示加载、保存、成功、失败或冲突。
- 保存失败时保留页面内容，并尽力保存每个标签页各自的本地恢复副本。可以“重试保存”或“导出数据”。关闭页面时浏览器会提示有未保存修改。
- 多页面发生版本冲突时，保留本地内容并停止覆盖。先导出，再重新加载服务器记录，核对后处理。
- 初次使用且服务器未初始化时，若当前浏览器存在旧记录，会显示“导入浏览器旧数据”。导入前展示数量和积分概要，确认后保存，原浏览器记录保留。
- 服务器已有数据时，不会自动迁移浏览器记录。可使用“导出浏览器旧数据”，核对后再通过“导入文件”替换。
- 未保存副本会在下次打开同一来源时提供恢复入口。若其版本已落后于服务器，恢复后只供查看和导出，不会自动覆盖服务器。
- “保留服务器数据”会在确认后删除列出的本地未保存副本；如需保留，应先恢复并导出。
- 导入文件前请导出当前记录。支持新版本导出文件、v2 原始状态对象和 v1 任务数组；导入会替换完整看板。

若旧数据在其他浏览器或访问地址下，新页面无法直接读取。可在旧入口仍能访问时使用旧页面导出，或在其开发者工具控制台运行以下代码，将输出复制成 JSON 文件，再在新网页导入：

```javascript
localStorage.getItem("daily-plan-board:v2") || localStorage.getItem("daily-plan-board:v1")
```

## 文件保护与恢复

只有一个后端进程可以写入同一数据目录。保存依次执行版本检查、旧版本备份、临时文件写入和文件同步、重命名替换。数据目录权限为 `0700`，文件为 `0600`；HTTP 只开放页面和静态资源，不开放数据、备份、日志和源码配置。

已有数据损坏、被移走或无法读取时，接口返回错误并停止自动写入。不要直接删除文件来“修复”。先保留原文件，停止服务并使用有效备份恢复。

普通退出会释放 `.writer-lock`。同一主机上的旧进程已不存在时，下次启动会自动归档旧锁并重新取得锁；`.stale-lock-*` 是小型锁记录，不是数据备份。其他主机的锁、权限不明的进程或不完整的锁不自动删除。确需手工处理时，先核对 `.writer-lock/owner.json` 中的主机和 PID，确认没有写入进程后再归档该锁目录。不要在有进程竞争启动时清理 `.stale-lock-*`。

### 备份

每次覆盖前将上一版本保存在 `data/backups/revision-*.json`，默认保留 30 份。该目录和正式数据在同一存储上，不能作为唯一备份。

服务运行时，可通过接口取得一致快照并写入独立存储：

```bash
npm run backup -- /绝对路径/独立存储/igotplan-backups
```

独立快照保留最近 30 份。不要把目标放在静态资源目录；应选择与原数据故障域不同的位置。尚未初始化的服务器会跳过备份。自定义后端端口时，设置对应的 `API_URL`。

备份工具从 `DATA_DIR/access.json` 读取访问凭据，只连接本机 HTTP 地址并拒绝重定向。快照只包含看板数据，不包含访问密码。更改 `DATA_DIR` 时，也要同步更新备份服务中的同名配置。

### 恢复

先停止服务（前台运行按 `Ctrl+C`；systemd 运行使用下面的停止命令）。然后执行：

```bash
npm run restore -- /绝对路径/备份文件.json
npm start
```

服务正在运行时，恢复工具会因写入锁而拒绝操作。工具校验备份，保留当前原文件（包括损坏内容）为 `data/backups/before-restore-*.json`，再写入恢复内容并提高版本号，避免旧标签页覆盖恢复结果。`before-restore` 文件不自动清理，确认恢复成功后自行归档。恢复后刷新网页，核对任务、奖励和积分。

## 常驻运行

调试时可用 `tmux new -s igotplan` 后执行 `npm start`，按 `Ctrl+B`、`D` 分离，通过 `tmux attach -t igotplan` 返回。tmux 不提供开机自启和进程异常恢复。

长期使用可在服务器的实际登录会话中配置用户级 systemd。复制服务示例后，先编辑安装的 `igotplan.service`：将 `/absolute/path/to/IGOTPLAN` 替换为实际项目目录，将 `/absolute/path/to/node` 替换为 `command -v node` 输出的绝对路径。Node.js 升级或项目移动后也要更新这些路径。

```bash
mkdir -p ~/.config/systemd/user
cp deploy/igotplan.service.example ~/.config/systemd/user/igotplan.service
${EDITOR:-vi} ~/.config/systemd/user/igotplan.service
systemctl --user daemon-reload
systemctl --user enable --now igotplan.service
loginctl enable-linger "$USER"
```

如果配置 linger 需要主机管理员权限，由管理员在主机上设置。验证 `loginctl show-user "$USER" -p Linger` 返回 `Linger=yes`，并实际验证退出 SSH 后服务仍可访问、异常退出后能重启，以及主机重启后能启动。

```bash
systemctl --user status igotplan.service
systemctl --user restart igotplan.service
systemctl --user stop igotplan.service
journalctl --user -u igotplan.service -n 100 --no-pager
```

日志使用 journal，由主机的 journald 保留策略控制；需要调整日志大小及时间上限时由主机管理员统一配置。应用日志只记录错误类别、运行信息和版本，不输出完整任务内容。

### 每日独立备份

先选择独立存储位置，再创建 `~/.config/igotplan/backup.env`（权限 `0600`）：

```text
BACKUP_DEST=/绝对路径/独立存储/igotplan-backups
```

复制备份服务示例后，同样编辑安装的服务文件，将项目和 Node.js 路径替换为实际值。如修改后端端口，同步修改其中的 `API_URL`。先手动验证一次，再启用定时器：

```bash
cp deploy/igotplan-backup.service.example ~/.config/systemd/user/igotplan-backup.service
cp deploy/igotplan-backup.timer.example ~/.config/systemd/user/igotplan-backup.timer
${EDITOR:-vi} ~/.config/systemd/user/igotplan-backup.service
systemctl --user daemon-reload
systemctl --user start igotplan-backup.service
systemctl --user enable --now igotplan-backup.timer
systemctl --user list-timers igotplan-backup.timer
journalctl --user -u igotplan-backup.service -n 30 --no-pager
```

默认每天 03:00 后延迟最多五分钟运行，错过的任务会在定时器恢复时补执行。

### 更新代码

停止服务，更新源文件并执行 `npm test`，保留 `DATA_DIR` 中所有文件及独立备份，然后启动服务。不要同时启动 tmux 和 systemd 两套实例。需要增加域名直连时，再实施反向代理、HTTPS、登录认证和相应主机名校验配置。

