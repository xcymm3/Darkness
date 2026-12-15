# ADR-0006 · 抽奖、合成与商店的联合提交

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Feature / Preparation |
| Knowledge Risk | LOW |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 相同命令重发一次不改变余额、次数、实例或图鉴。验证免费券、两种熔炉、售罄刷新、锁定换位和过期预览。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0005](adr-0005-persistence.md) | [ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md) | Preparation 正式接入 |

## Context

三种操作使用同一钱包和库存。组件分头扣款会令跳过演出或双击变成第二次交易。

## Decision

单队列处理扣款、资格检查与发奖。模块各自维护纯规则，协调器只组装一次提交。付费和免费计数独立，保底后台首盘失败不可见。待补救和待选形态为可恢复状态。按来源有序逐枚处理，损失只公开种类与数量，跳过不改变列表。

- 所属模块为 `Preparation`，独占 spinId、offer、paidCounters、wallet、inventory、equipment。
- 调用边界为 `plan(command, snapshot) → draft + receipt`。时序及失败分支见[总体架构](architecture.md)。
- 排除通过动画结束回调二次发奖。

## Alternatives Considered

分步先扣后发会有中断窗口，自动补偿又需追踪中间物品流向。

## Consequences

跨域操作可复查。大型开奖需冻结后续命令直到结果可确认。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[03 老虎机与强化](../../design/gdd/slot-machine.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[08 战备界面](../../design/gdd/preparation-ui.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

一抽结清只触发一次可见库存发布。开奖中分片计算，不能截掉高倍率或改发放顺序。

## Migration Plan

替换旧武器架和经验三选一时，先跑 03 D 的两轮样例、满仓互换和跨波锁货，再接面板。

## Validation Criteria

相同命令重发一次不改变余额、次数、实例或图鉴。验证免费券、两种熔炉、售罄刷新、锁定换位和过期预览。

## Related Decisions

[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md)。
