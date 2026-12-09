# I GOT PLAN

个人任务、子任务清单、积分与奖励看板，带浅深色主题和 Live2D 白猫 Tororo。单次任务可完成和恢复，长期任务可重复完成；有子任务时需要全部勾选后才能完成主任务。支持数据导入导出、保存冲突保护和未保存内容恢复。[界面预览与功能介绍](.github/README.md)。

网页与数据接口由同一个 Node.js 进程提供。默认在个人 Windows 上运行，数据保存到项目下的 `data/state.json`。浏览器只保存主题、旧记录与未保存内容的恢复副本。

## Windows 启动

需要 Windows 原生 Node.js **24.22.3 或更新版本**，`.nvmrc` 固定已验证的版本。安装到 PATH，或将官方便携版解压为 `.runtime/node-v24.22.3-win-x64/`；启动脚本优先使用该便携版，也可在本地配置指定 `NODE_PATH`。Linux 运行时和服务器的 `node_modules` 不能直接复用。

在项目目录双击 `start.cmd`，或在 PowerShell 执行：

```powershell
Set-Location -LiteralPath 'C:\IGOTPLAN'
.\start.cmd
```

打开 <http://127.0.0.1:8000>。首次启动会生成账号和随机密码，在另一个 PowerShell 窗口查看：

```powershell
Set-Location -LiteralPath 'C:\IGOTPLAN'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 credentials
```

输入浏览器登录框后即可使用。通过启动窗口的 `Ctrl+C` 停止服务；若出现 `Terminate batch job (Y/N)?`，输入 `Y` 结束启动脚本。关闭网页不会停止后台进程。重复启动同一数据目录会被拒绝，端口占用会显示提示。

后端仅使用 Node.js 内置模块，浏览器资源已在仓库内，**只运行项目无需先安装 npm 依赖**。如果 Node.js 已在 PATH，也可直接执行 `node .\server.js` 或 `npm.cmd start`；这些直接入口仅读取环境变量，**不会加载下述 PowerShell 本地配置文件**。

保持本机回环监听，不需要 SSH 隧道或公网入口。网页需要 `/api/state`，不能使用 `file://` 或普通静态文件服务器启动。

## 本地配置与命令

需要自定义端口、目录或备份位置时，复制模板：

```powershell
Copy-Item -LiteralPath .\deploy\windows.local.psd1.example -Destination .\deploy\windows.local.psd1
notepad.exe .\deploy\windows.local.psd1
```

`windows.local.psd1` 由 Git 忽略。`scripts/local.ps1` 的启动、凭据、备份、恢复及任务计划入口共用该配置；当前进程环境变量优先于文件中的同名配置。文件中路径可以包含空格和中文，建议使用绝对路径。

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `NODE_PATH` | 自动查找 | 本机 `node.exe` 的完整路径；仅由 PowerShell 入口使用 |
| `HOST` | `127.0.0.1` | 本机监听地址 |
| `PORT` | `8000` | 监听端口 |
| `DATA_DIR` | 项目下 `data` | 启动、凭据、备份和恢复共用的数据目录；相对路径基于项目目录 |
| `BACKUP_KEEP` | `30` | 每次保存前保留的历史版本数量 |
| `API_URL` | `http://127.0.0.1:<PORT>` | 备份读取接口；直接运行 npm 工具时默认端口为 8000 |
| `BACKUP_DEST` | 无 | 独立备份位置，例如外接盘上的 `E:\IGOTPLAN-backups` |
| `LOG_DIR` | 无 | 后台日志目录；使用 `-Log` 时默认项目下 `logs` |

程序不会自动加载 `.env`。若直接运行 Node/npm，请在每个终端设置相同的环境变量，例如：

```powershell
$env:DATA_DIR = 'C:\IGOTPLAN\data'
$env:PORT = '18000'
$env:API_URL = 'http://127.0.0.1:18000'
node .\server.js
```

统一命令入口（在项目目录运行）：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 start
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 credentials
# 先停止服务，再重置密码并重新启动；任务数据不会改变。
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 reset
```

上述执行策略仅用于这一次 PowerShell 进程，不修改系统的执行策略。密码不会写入应用日志；查看凭据命令只在当前终端显示密码。

## 数据目录与权限

默认使用 `C:\IGOTPLAN\data`；也可配置为当前账户的 `%LOCALAPPDATA%\IGOTPLAN\data`（在配置文件中填展开后的完整路径）。数据、备份和日志目录不能是项目根目录、上级目录或公开的 `assets` 目录，也拒绝将私有目录本身设置为链接。需要使用当前账户可管理的 NTFS 目录。

Windows 会为数据、历史备份、独立备份和日志目录设置 ACL，仅允许当前账户、SYSTEM 和 Administrators 访问。Linux 继续使用目录 `0700`、文件 `0600`。凭据需要是普通文件，格式、大小和访问权限均会校验；Windows 不再以 Unix 权限位判断文件是否安全。

若迁入的 `access.json` 带有向其他账户授权的显式权限，启动会拒绝读取。服务停止后，先备份原文件，再让它继承已受保护的数据目录权限：

```powershell
# 路径应与实际 DATA_DIR 相同；先用启动入口初始化目录权限。
icacls.exe 'C:\IGOTPLAN\data\access.json' /reset
```

也可在停止服务后使用 `local.ps1 reset` 生成新密码。Basic 登录信息由浏览器缓存；更换密码后可能需要关闭浏览器会话重新登录。HTTP 保持仅用于本机。

单进程写入锁防止多个服务同时修改同一数据目录。正常退出释放 `.writer-lock`；同一 Windows 主机上已确认原进程不存在的锁会在下次启动时归档为 `.stale-lock-*`。Linux 保留 PID 命名空间检查。其他主机、未知平台、不完整或无法确认进程状态的锁不会自动清除；核对 `owner.json` 并确认原服务已停止后，才能手动归档。不要在多个进程竞争启动时清理归档锁。

保存保留版本检查、历史备份、临时文件写入和文件同步、重命名替换。Windows 不尝试 POSIX 目录 fsync，仍保留文件同步；独立备份应继续保留。已有数据损坏或启动后丢失时会停止自动写入，避免用空数据覆盖。

## 从旧服务器迁移

Git 不包含 `data/`、备份、密码或 `.runtime/`。本地新克隆默认是空看板，原记录需要单独迁移。

1. 在旧页面保存所有修改，需要保留的未保存恢复副本先恢复并导出；同时保留一份独立快照。
2. 停止旧服务，避免旧入口继续写入。保留原目录和快照。
3. 通过旧页面“导出数据”，在本机页面“导入文件”；或在服务停止时复制 `state.json`、按需复制 `backups/`，需要沿用密码时再复制 `access.json`。
4. 不复制 `.writer-lock`、`.stale-lock-*`、`.released-lock-*`、临时文件、Linux 运行时或服务器的 `node_modules`。迁入的凭据按上一节处理权限。
5. 核对任务、子任务、长期任务完成次数、奖励库存和积分，重启后再次核对。验收通过后停用旧 systemd 服务、定时备份与 SSH 隧道入口。

也可使用下节的离线恢复命令导入独立快照。快照不含登录密码。

浏览器本地数据按“协议 + 主机名 + 端口”隔离：`localhost:8000` 与 `127.0.0.1:8000` 不共享主题和恢复副本。之前若通过 `localhost:8000` 的 SSH 隧道访问，可以继续固定使用 <http://localhost:8000>。其他来源里的旧记录需要在旧入口导出后导入。

首次加载成功后才能编辑。保存失败保留页面内容及恢复副本，可重试或导出；多页面冲突会停止覆盖，应先导出再重新加载。导入文件会替换完整看板，支持当前导出文件、v2 原始状态和 v1 旧任务数组。导入前先导出当前记录。

## 备份与恢复

每次覆盖前保存上一版本到 `data/backups/revision-*.json`，默认保留 30 份；它与正式数据位于同一存储，仍需独立快照。

服务运行时手动备份到实际的独立存储位置：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 backup 'E:\IGOTPLAN-backups'
```

也可配置 `BACKUP_DEST` 后省略路径。快照保留最近 30 份，只连接本机 HTTP 地址并拒绝重定向；服务未初始化时跳过。自定义端口需保持 `API_URL` 对应实际服务。

恢复前先停止服务：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 restore 'E:\IGOTPLAN-backups\snapshot-完整文件名.json'
.\start.cmd
```

在线恢复会被写入锁拒绝。恢复工具校验内容，先把当前原文件（包括损坏内容）保留为 `backups/before-restore-*.json`，再提高保存版本并写入恢复数据。`before-restore` 文件不会自动清理，恢复后刷新网页并核对记录。

## 可选：登录后启动与每日备份

先验证前台启动及手动备份，再配置 `deploy/windows.local.psd1`。任务计划以当前个人账户运行；进程环境变量不会可靠地跨登录继承，长期配置请写在该文件中。

仅注册登录后启动任务，或同时注册每日备份：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\register-local-tasks.ps1
# 需要预先配置 BACKUP_DEST；默认每日 18:00，可按开机时间调整。
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\register-local-tasks.ps1 -WithBackup -BackupAt '18:00'
# 如需预览定义，可在上述命令后加 -WhatIf；不会注册任务。
```

脚本创建当前账户的 `IGOTPLAN`、可选的 `IGOTPLAN-Backup` 任务，窗口隐藏，禁止重复实例，失败后最多重试 3 次，并设置错过计划后的补跑。不会自动启动任务。先停止前台实例，再执行：

```powershell
Start-ScheduledTask -TaskName 'IGOTPLAN'
Get-ScheduledTaskInfo -TaskName 'IGOTPLAN'
# 修改代码或重置密码前停止；任务终止可能遗留锁，下次启动会核对并回收。
Stop-ScheduledTask -TaskName 'IGOTPLAN'
Start-ScheduledTask -TaskName 'IGOTPLAN'
# 不再需要时移除任务。
Unregister-ScheduledTask -TaskName 'IGOTPLAN' -Confirm:$false
Unregister-ScheduledTask -TaskName 'IGOTPLAN-Backup' -Confirm:$false
```

后台服务和备份写入 `logs/igotplan.log`，默认每份约 1 MiB，保留最多 5 份轮换文件及当前文件；日志记录运行信息和错误，不输出完整任务或密码。通过 `-Log` 也可手动启用。电脑关机或睡眠时服务不可访问，备份需要服务运行及目标存储已连接；实际登录自启、休眠唤醒与补跑效果需在启用后验证。

Linux 的旧部署操作保留在 [Linux 附录](deploy/LINUX.md)，systemd 模板继续保留。

## 更新与验证

更新前停止服务，保留 `DATA_DIR` 及独立备份。Windows 开发依赖按锁文件重新安装，运行测试后再启动：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 install
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1 test
.\start.cmd
```

已在 PATH 配置 Node.js 时也可运行 `npm.cmd ci --ignore-scripts` 和 `npm.cmd test`。测试仅使用临时数据目录。没有创建符号链接权限的 Windows 账户会明确跳过相应用例，Linux 权限模式测试仅在支持的平台运行；其余读写、认证、恢复与锁测试正常执行。前端测试使用 jsdom，不代替真实浏览器中的 WebGL 验证。

修改浏览器依赖时运行 `npm.cmd run build:vendor`，提交锁文件与重新构建的资源，并在浏览器确认 Live2D、动作及鼠标跟随。可执行 `npm.cmd audit` 复查已知问题；不要直接使用 `npm audit fix --force` 改变主版本。

## 模型与本地文件

白猫 Tororo 已位于 `assets/live2d/Tororo/`，运行时无需下载。模型来源和条件见 [SOURCE.md](assets/live2d/Tororo/SOURCE.md)。需要重新导入时，使用 Python 3 的 `scripts/import_tororo.py`，先带 `--check-only` 检查官方模型 ZIP，再执行导入；工具拒绝覆盖已有模型目录。

源码、测试、锁文件和浏览器资源应保留在仓库。`data/`、`logs/`、`node_modules/`、`.runtime/`、本地配置和工具缓存由 `.gitignore` 排除；更新代码时保留数据，并另行备份。任务计划脚本只在显式执行时注册系统任务。
