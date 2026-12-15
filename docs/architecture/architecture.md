# Darkness · 网页版总体架构

## Document Status

2026-12-15 · 第四轮 · Canvas 2D / React Native Web 0.21.4 · 新版设计基线。采用单会话架构复核，见[评审记录](architecture-review-2026-12-15.md)。这份蓝图约束第六轮替换，当前入口仍是旧版。技术可行性核对已完成，详细条件与未实测项见评审记录。

**发布边界。** 源码只维护一个可试玩入口。先在项目内完成 TS 模块与测试，再一次切换主入口，清理旧经验、双角色、手持武器相关运行路径及不适用断言。历史玩法以 Git 提交 8a50a9a 为参照，不开第二个网址。旧玩家偏好独立留存。新版无账号、云存档、自动上传或客户端原生封装。

## Technical Requirements Baseline

[系统索引](../../design/gdd/systems-index.md)的十二个系统按责任边界分组。每条需求从[追踪矩阵](architecture-traceability.md)追到来源、验收场景与 ADR。设计覆盖与已通过的测试分别记账。

## Engine Knowledge Gap Summary

[网页引擎参考](../engine-reference/web/VERSION.md)按包锁和安装结果确认。HIGH 包括手机生命周期、存储竞争、指针取消和贴图内存。优先用保守的主线程 Canvas、事务围栏和资源代次，局域网 HTTP 不依赖 Web Locks。MEDIUM 包括 Vite、React 外部订阅和开发构建隔离，需验证根节点重挂、快照身份、TS 静态检查和生产包。未启用 Worker、多线程共享世界或独立渲染引擎。

## System Layer Map

| 层 | 主责 | 依赖方向 |
| --- | --- | --- |
| Platform | 浏览器时间、输入、存储、音频、解码与 Vite 环境 | 具体实现通过应用入口注入，浏览器句柄不进规则快照 |
| Foundation | 01 阶段、12 提交恢复、目录、时钟、随机、事件契约 | 只认识数据与端口。调试装配在开发入口，属于独立测试装配层。基础逻辑不反向导入面板 |
| Core | 02 数值与生成、05 移动索敌、06 波表和 AI | 消费目录与有序事件，输出事实和下一世界 |
| Feature | 03 盘面、04 合成、07 钱包商店、09 统计、10 成长、11 图鉴 | 读规则与基础契约，返回带版本的写集 |
| Presentation | 08 战备、营地、战报、HUD、资源与音效 | 只读快照和发送命令。应用入口是唯一装配点 |

## Module Ownership

| 模块与建议路径 | 唯一维护的状态 | 公开契约 | 依据 |
| --- | --- | --- | --- |
| Runtime · `src/runtime/` | phase、runId、wave、attemptId、revision、pending | `dispatch(command, expectedRevision) → Result` | [ADR-0001](adr-0001-runtime.md) |
| Timeline · `src/time-events/` | tick、subtick、nextEventId、queue | `advance(inputFrame) → orderedEvents` | [ADR-0002](adr-0002-time-events.md) |
| RandomStreams · `src/random/` | seed、rngVersion、cursors | `draw(stream, bound) → integer` | [ADR-0003](adr-0003-random.md) |
| Catalog · `src/catalog/` | schemaVersion、rulesVersion、contentIds | `parseCatalog(unknown) → immutableRules` | [ADR-0004](adr-0004-catalog.md) |
| SaveStore · `src/persistence/` | head、writerEpoch、operationReceipt、activeRun、profile、reports | `commit(expected, operationId, changes) → CommitResult` | [ADR-0005](adr-0005-persistence.md) |
| Preparation · `src/preparation/` | spinId、offer、paidCounters、wallet、inventory、equipment | `plan(command, snapshot) → draft + receipt` | [ADR-0006](adr-0006-preparation.md) |
| Battle · `src/battle/` | actors、hitQueue、effects、hitLedger、encounters | `stepBattle(world, input, time) → facts` | [ADR-0007](adr-0007-battle.md) |
| WebView · `src/presentation/` | viewport、pointerOwner、focus、assetRefs、hudSnapshot | `subscribe(listener) → unsubscribe / getSnapshot() → View` | [ADR-0008](adr-0008-presentation.md) |
| Progress · `src/progress/` | reportIndex、crystalLedger、talents、discoveries、records | `reduceFacts(facts, baseline) → progressDelta` | [ADR-0009](adr-0009-progress.md) |
| DevHarness · `src/developer/` | testSession、forcedInputs、localMetrics | `DeveloperPort.execute(command) → Promise<void>` | [ADR-0010](adr-0010-developer.md) |

- Runtime 只控制流程和波次。Battle 拥有当前生命、接触和技能计时，Progress 保存本波已确认基线。更换场景不重新生成奖励。
- Preparation 内的 Slots 独占抽数和判线，Wallet 独占金币与实付，Bag 独占元素位置，Shop 独占货位与装备。提交协调器在同一旧快照计算各模块结果。保存层只管理持久化和版本。
- Progress 内分 Report、Talent、Codex 三个投影，不能通过重读战报触发发奖。保存层只保留最近十份完整战报，永久回执与图鉴独立。

## Data Flow

### 初始化与场景

入口 → 校验 JSON 和版本 → 初始化平台端口 → 打开 IndexedDB 并确认写资格 → 读取进度、兼容性和待办 → 加载当前场景资源 → 发布第一份快照。读取失败保留重读入口，禁止以空档覆盖。旧版偏好不参与创建新版对局。

准备房间 → 生成局种子与冻结天赋 → 提交第 1 波起点 → 战斗。前九波目标达成后冻结时间并结清 → 保存三候选 → 选择一项并初始化新战备 → 交易或直接出发 → 保存下一波起点。第十波胜利或任意波阵亡、确认放弃 → 提交唯一终局 → 查看战报 → 准备房间。加载资源失败保留同一局与同一波起点。

### 一帧内

指针或键盘采集 → 输入适配器归一化移动 → 固定步累加器 → Battle 分时处理 → Runtime 判定结束 → 渲染只读世界 → 按需发布 HUD。前台主线程同步计算，显示帧可以无模拟步或有多步。隐藏时归零输入并暂停，原进程手动继续。进程丢失从波初恢复。

### 同刻事件

按有效微秒排序并冻结候选。对同一目标按槽、主套优先、额外套、段序、生成序处理原段，装备附伤按槽与装备编号处理。只用实际扣血认定命中。同刻特殊伤害只取修正后最高一击，接触单独计。死亡、已拾取、击杀与入账先登记，再判目标，最后判致命与保命。无终止才推进后续派生与回复，保命当刻不再回复。详见[05 E](../../design/gdd/movement-and-combat.md)。派生加入明确的轮次队列，禁止回调递归追加装备附伤。

### 交易与重读

面板 → 带局号、阶段版本、对象和操作 ID 的命令 → 同步校验 → 准备有序结果 → SaveStore 异步提交 → 发布已确认快照和反馈。没有玩家决定的整抽可一次提交。首盘空且需选择时先提交实扣、计数、首盘和随机续点。确认后在同一抽号下结清。合成三阶提交新实例后单独保存待选形态，待办期间禁止旁路操作。跳过动画只改变呈现。

## API Boundaries

```ts
type Token = Readonly<{ runId: string | null, revision: number, epoch: number, opId: string }>
type CommitResult = { kind: 'committed', revision: number }
  | { kind: 'conflict' | 'unknown' | 'unavailable' }
type EventKey = readonly [run: string, wave: number, attempt: number, seq: number]
```

**存档协议。** 单库按 meta、active、profile、receipts、reports 分区。meta 记录结构版本、规则版本、修订号、写入者及代次。申请人通过同一读写事务核验占用和租期，活跃页续约，接管须递增代次、重读并丢弃旧请求。失去资格的页只能读，连图鉴已读也不能写。Web Locks 可用时减少竞争，不能取代每次提交的核验。

同一事务读取写入者、代次及回执。相同操作 ID 且命令摘要一致时返回原回执，摘要冲突拒绝。新请求再比较期望修订号及阶段。关联表同时写入，完成后修订号加一。事务内不跨越非存储异步等待。结果未知阻塞后续命令，重读成功则复用，未成功且仍持有原基线才允许重试原写集。写失败不推进战斗、入库或显示奖励到账。临时回执随可重试窗口裁剪，终局水晶回执按局永久保留。旧版格式转换先完整校验，失败不覆盖，不自动清档、不备份。

**随机与复现。** 局种子派生使用固定的流编号 1～9，依 ADR-0003 列举顺序。初态取局种子与 Math.imul(流编号, 0x9e3779b1) 异或转 uint32，零值用 0x6d2b79f5。每步依次异或左移 13、无符号右移 17、左移 5。上界 b 在 1～2³²，取小于 floor(2³²/b)×b 的第一个结果再模 b。波初恢复只重演有效尝试，战备直接恢复提交结果。命令顺序与时间采样可在本机导出，禁止通过导入修改正式档。

**资源与性能。** 仅启动所需营地包常驻。战斗包预加载当前敌群和上阵形态，战备与图鉴按页取图标。切换后释放旧引用并清理池对象的上一代索引。按[预算](../../.claude/docs/technical-preferences.md)对照 30、60、120 Hz，后台不追帧，过载先降装饰、辉光、飘字和画布倍率。模拟规则不随画质变化。

## ADR Audit

本轮开始前没有项目 ADR。以下按依赖顺序登记，状态为 Proposed，记录已选方向。登记表 active 表示评审比对的现行约束，ADR 状态单独跟踪。评审通过表示可进入下一阶段，具体落地须验证前置决策与各项验证条件。架构登记见[目录](../registry/architecture.yaml)。

## Required ADRs

| 决策 | 说明 | 前置 |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md) | 单入口迁移与阶段协调 | 无 |
| [ADR-0002](adr-0002-time-events.md) | 固定步长与同刻事件顺序 | ADR-0001 |
| [ADR-0003](adr-0003-random.md) | 随机流与复现输入 | ADR-0001、ADR-0002 |
| [ADR-0004](adr-0004-catalog.md) | 配置版本与内容校验 | ADR-0001 |
| [ADR-0005](adr-0005-persistence.md) | 本机事务、单写入与恢复 | ADR-0001、ADR-0003、ADR-0004 |
| [ADR-0006](adr-0006-preparation.md) | 抽奖、合成与商店的联合提交 | ADR-0003、ADR-0004、ADR-0005 |
| [ADR-0007](adr-0007-battle.md) | 空间索敌与技能伤害归属 | ADR-0002、ADR-0003、ADR-0004 |
| [ADR-0008](adr-0008-presentation.md) | React 界面、输入与画布资源 | ADR-0001、ADR-0002、ADR-0004 |
| [ADR-0009](adr-0009-progress.md) | 统计、天赋和图鉴投影 | ADR-0005、ADR-0006、ADR-0007 |
| [ADR-0010](adr-0010-developer.md) | 开发工具隔离与可复现验证 | ADR-0003、ADR-0005、ADR-0006、ADR-0007、ADR-0008、ADR-0009 |

## Architecture Principles

规则数据不执行脚本。渲染只读。每次交易一个提交点。重试不重抽。可降级的表现与不可改变的判定分开。所有调试能力仅见[开发环境](developer-tools.md)。

## Open Questions

手机事务中断、内存阈值、连续帧峰值、首领半血后出招数和手动合成耗时待样板验证。第五轮确定界面与资源规格，第六轮以核心路径验证，不在本轮宣称真机性能达标。
