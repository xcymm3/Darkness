# Darkness 的 Craft 工程

仓库根目录维护同一份游戏。这里保留 Phaser 3.90.0 入口、平台接线、场景、配置、依赖锁和 Craft 安装清单。修改游戏规则、界面、数值和图集时，编辑仓库根目录的 `src/game`、`src/catalog`、`public/moon`。修改 Craft 平台行为时，编辑本目录的 `src/scenes`、`src/main.ts`、`configs` 等受 Git 管理的文件。

## 在新电脑上运行

使用 Git 克隆，准备 Node.js 22.23.1、npm 和 tar。下列命令从仓库根目录执行。

```powershell
git clone https://github.com/xcymm3/Darkness.git
Set-Location Darkness
npm ci --registry=https://registry.npmjs.org --replace-registry-host=always
npm ci --prefix craft/darkness --registry=https://registry.npmjs.org --replace-registry-host=always
npm run verify
npm run build:craft
npm run audit:craft
npm --prefix craft/darkness run dev
```

`build:craft` 先从根目录复制游戏源码、配置和图集，再构建 Phaser 项目。初次同步会从 npm 下载 `@craft_eco/craft-mcp@0.1.38`，核对 SHA-512 后解出模板的运行库、构建脚本，并用随包的官方安装器安装 leaderboard、save 及共用的身份依赖。它不会安装或启动 MCP 服务。后续可用 `npm run sync:craft` 单独刷新共享文件。编辑仓库内生成的 `src/game`、`src/catalog` 和 `public/assets/moon` 副本会在下次同步时被覆盖。

## 接入本机 Craft MCP

若 MCP 工作区就是仓库内的 `craft` 目录，直接使用其中的 `darkness` 工程。若另有工作区，按实际路径修改示例。首次恢复需要目标目录尚不存在。

```powershell
$project = 'D:/mydoc/craft/darkness'
npm run restore:craft -- $project
npm ci --prefix $project --registry=https://registry.npmjs.org --replace-registry-host=always
npm --prefix $project run build
npm run audit:craft -- $project
```

恢复命令从 Git 跟踪的工程文件和当前游戏源码生成独立工程。已有目录请保留，后续按下一节同步。换电脑后可用以下命令检查 Codex 的 MCP 接入情况。

```powershell
npx -y --registry https://registry.npmjs.org @craft_eco/craft-mcp@0.1.38 project-setup --project $project --ide codex
```

返回 `missing_installation` 时，在检查命令末尾加 `--install` 安装并重连。返回 `scope_mismatch` 时核对连接所用的工作区，应是 `darkness` 的父目录。不要覆盖其他项目的连接。登录原 Craft 账号，在 Codex 里要求按工程名 `darkness`、引擎 `js` 恢复现有项目，使用 `craft_game_info` 核对路径，再通过 `craft_game_prepare(mode="resume")` 恢复宿主上下文。

## 云存档与战报

`src/CloudClient.ts` 负责平台身份、旧版迁移、冲突选择和分享设置。云端使用官方 save 模块的 `cloud` 接口，进度槽名为 `garden_progress_v1`。完整导出、账号实测和清除分享记录的方法见[开发者指南](../../docs/playtests.md)。

从仅安装了排行榜的旧工程升级时，在已经恢复的 Craft MCP 工程目录中执行官方安装器。

```powershell
node .agents/skills/platform-services/scripts/install.mjs --project . --modules save
```

如果安装器生成 `.previous`，先逐份比较与合并本地修改，验证构建后再清理确认无用的旧副本。Git 副本中的平台模块由构建脚本生成。若该目录曾自行修改，请先保留并核对差异。可在全新的 Git 副本运行 `npm run build:craft` 恢复官方版本。

## 玩家排行榜

主菜单和结算战报都可以打开排行榜。每位玩家只保留最佳一局。先比守住的完整波数，20 波通关排在最前。同波数比总击杀，含分裂怪及阵亡当波的战果。两项相同时，战斗用时更短者优先。用时精确到毫秒，不含战备和暂停。主动结束按阵亡计算。放弃、测试局和回看战报不提交成绩。

GitHub Pages 版把玩家 ID 和个人最佳随战报一起写入本机存档。首次使用的 ID 为「玩家01」，可在排行榜切换，已有成绩仍归原 ID。旧存档会在首次保存 ID 或结算时创建榜单，历史战报不回填。榜单不随最近十条战报滚动删除。

Craft 版使用官方 `survival_best_v1` 全时段降序榜，策略为 `BEST`。平台 ID 区分玩家，界面显示平台昵称，列出前 50 名并补充本人的名次。存档写入成功后才提交，网络失败仍保留战报。身份连接失败可以重新加载游戏，查榜失败可以重试。重新查榜不会重复提交成绩。

平台按一个数字排序，且查询不保证返回 `extra`。本榜将波数、六位击杀数和八位反向毫秒数编码成一个安全整数，最高为 `2,099,999,999,999,999`。超过 999,999 击杀或 99,999,999 毫秒的成绩不会提交。调整编码时需要新榜键，避免旧成绩被误读。

本地测试可以检查 SDK 接线及无宿主降级。在线验收还需在有平台身份的 Craft 游戏中核对建榜、分数范围、跨账号排名与个人最佳，同步到手 Q 时需另做真机验证。

## 开发者累计守住波数

从 v0.12.2 开始，Craft 版使用官方累计榜 `waves_cleared_total`，按平台身份跨局累计，降序、全时段。第一次进入战斗时提交 0，之后每成功保存一场胜利加 1，含序章、正式战役和首领。失败、放弃、续玩、测试局和浏览旧战报不加分。旧版记录不回填。游戏没有查询、清空或显示此累计榜的入口，GitHub Pages 包不接入此服务。

首次平台身份到达前只在当前页面暂存增量。关闭页面、无平台身份或请求失败可能漏计。接口没有提供幂等键，结果不确定时不重复发送。平台负责身份和显示名，客户端不另外存储玩家名单。

**发布前核对可见性。** 当前 SDK 没有为榜单指定仅作者可读的参数。游戏界面隐藏榜单无法保证平台访问权限。请在 Craft 原项目的开发者后台核对该榜、平台显示名、零分记录和累计结果，确认普通玩家无法读取榜单后再公开发布。若不能限制读取，请保持私有草稿。

## 后续同步与发布

每次换电脑先提交并推送已完成的修改，在另一台电脑拉取最新提交。若修改是在外部 MCP 工程中完成的，先把平台专属差异合入这里，玩法改动合入仓库根目录。Git 不记录账号、登录凭据、宿主上下文、任务回执和本机玩家进度。

```powershell
git pull --ff-only
npm run verify
npm run sync:craft -- $project
npm --prefix $project run build
npm run audit:craft -- $project
```

依赖锁有变化时先重新执行对应的 `npm ci`。同步命令会比较外部工程中的同名文件与上次同步时的摘要。检测到未合并的本地改动时会停止并列出路径，核对后手动合并，避免丢失内容。首次接入已有工程时，若同名文件不同，也会要求先核对。外部工程独有的文件保留在原处，删除或重命名过的旧文件需要另行核对。

GitHub Actions 在推送和拉取请求时构建两端并核对版本、共享文件、图集和关键功能。GitHub Pages 的线上发布与 Craft 私有草稿分开。需要更新 Craft 时，请在已连接的 Codex 中明确要求上传原项目。先用 `craft_game_upload_status` 核对原账号和目标，只有绑定返回 `bound` 且 appid 与原项目相同才更新。若显示 `unbound` 或绑定不同，停止上传，核对账号和工作区并恢复原绑定，避免另建云项目。Git 克隆不会自动迁移绑定。

实际上传需由 MCP 运行 `craft_game_check(purpose="upload")`，通过后以 `current_project` 和已核对的 `expected_appid` 上传。回查 `draft_ready`、源码和构建包状态。公开发布仍在 Craft 网页完成。
