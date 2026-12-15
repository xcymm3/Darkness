# ADR-0010 · 开发工具隔离与可复现验证

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / DevHarness |
| Knowledge Risk | MEDIUM |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 使用锁定的 React 19、Vite 8 和 TypeScript 5.9 工具链，不依赖新增实验特性 |
| Verification Required | 检查产物标记、模块清单与存储命名空间。回放同版本种子与帧输入，比较每波摘要及重试回执。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0003](adr-0003-random.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md)、[ADR-0009](adr-0009-progress.md) | None | DevHarness 正式接入 |

## Context

调试指令直改正式状态会污染进度。仅隐藏按钮仍可把调试模块打入发行包。

## Decision

开发入口以 import.meta.env.DEV 控制动态导入，测试运行用独立仓库与命令联合类型。覆盖无敌、暂停、倍速、跳波与首领、金币装备、胚子词条、强化、指定盘面结果、种子、实时伤害与性能、记录导出。详见开发工具协议。

- 所属模块为 `DevHarness`，独占 testSession、forcedInputs、localMetrics。
- 调用边界为 `DeveloperPort.execute(command) → Promise<void>`。时序及失败分支见[总体架构](architecture.md)。
- 排除发行包导入开发工具或调试写正式档。

## Alternatives Considered

隐藏入口仍可能注册命令。复用正式档难以消除测试奖励。

## Consequences

开发分支可注入测试事件，正式应用不注册测试处理器。无外部遥测。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[03 老虎机与强化](../../design/gdd/slot-machine.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[08 战备界面](../../design/gdd/preparation-ui.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

开发采样分级，帧时间用固定长度窗口。正式包不保留试验快照或调试面板。

## Migration Plan

第四轮定义契约、测试与生产包禁入检查。第六轮随新玩法实现调试面板，调试不得直接读写正式仓库。

## Validation Criteria

检查产物标记、模块清单与存储命名空间。回放同版本种子与帧输入，比较每波摘要及重试回执。

## Related Decisions

[ADR-0003](adr-0003-random.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md)、[ADR-0009](adr-0009-progress.md)。
