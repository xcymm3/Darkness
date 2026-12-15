# ADR-0002 · 固定步长与同刻事件顺序

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / Timeline |
| Knowledge Risk | LOW |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 对同样输入分别按三种刷新率驱动，比较事件顺序、0.1 秒接触、0.4 秒保护、59.99 秒与 60 秒终局。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md) | [ADR-0003](adr-0003-random.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md) | Timeline 正式接入 |

## Context

30、60、120 Hz 显示下必须得到同样的战斗结果。可变步会漏掉窄碰撞，任意订阅回调顺序会改变击杀归属。

## Decision

每秒 60 步，逻辑时钟以整数微秒和步序定位。第 n 步右边界 floor(n × 1000000 / 60)，区间左开右闭，零时事件单独处理。技能冷却从实际起手时点加取整到微秒的间隔，不按帧向上取整。同一步分时点排序，使用连续路径求碰撞。先锁定各槽，再按 05 D、E 批处理，末尾才能向外通知。

- 所属模块为 `Timeline`，独占 tick、subtick、nextEventId、queue。
- 调用边界为 `advance(inputFrame) → orderedEvents`。时序及失败分支见[总体架构](architecture.md)。
- 排除渲染帧直接驱动扣血。

## Alternatives Considered

逐帧可变步简化显示，但同输入难以对齐。独立多线程在当前规模下增加同步成本。

## Consequences

可按事件回放。事件队列需按时间和稳定身份处理，不能用空间遍历顺序裁定。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

4 ms 模拟预算与战斗共享。记录每帧步数和积压，不丢弃已经排定的逻辑命中。

## Migration Plan

旧 advanceCampaign 仅作为固定步参考。改成输入帧驱动，无 DOM 定时器参与结算。超长前台帧最多追赶五步后保留余量，持续积压触发明确暂停，丢弃后台墙钟。

## Validation Criteria

对同样输入分别按三种刷新率驱动，比较事件顺序、0.1 秒接触、0.4 秒保护、59.99 秒与 60 秒终局。

## Related Decisions

[ADR-0001](adr-0001-runtime.md)、[ADR-0003](adr-0003-random.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md)。
