# ADR-0003 · 随机流与复现输入

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / RandomStreams |
| Knowledge Risk | LOW |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 跳过动画、更换画质和切 UI 不改变下一个抽奖。保底后台失败只消耗本次生成所需随机数。中断重跑保留波初条件。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md)、[ADR-0002](adr-0002-time-events.md) | [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0010](adr-0010-developer.md) | RandomStreams 正式接入 |

## Context

单随机源会因特效或后台补盘次数改变后续怪物。只记种子无法恢复已支付的待办。

## Decision

用版本化 xorshift32，非零 32 位状态。按固定域编号从局种子独立派生敌群、掉落、选卡、盘面、强化触发、词条、合成、货架、战斗流。无偏整数使用拒绝采样。提交保存结束状态和消费结果，重播记录种子、版本、输入帧和确认命令。特效使用独立非规则流。

- 所属模块为 `RandomStreams`，独占 seed、rngVersion、cursors。
- 调用边界为 `draw(stream, bound) → integer`。时序及失败分支见[总体架构](architecture.md)。
- 排除渲染与战斗共用一个随机流。

## Alternatives Considered

单流容易互相干扰，完全记录每次绘制随机数则浪费存储。

## Consequences

复现针对同一规则与运行环境，跨浏览器浮点结果要比对事件摘要，不承诺跨版本逐位一致。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[03 老虎机与强化](../../design/gdd/slot-machine.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

常数空间保存各流状态。拒绝与补盘不得无限占用界面线程，可分片继续原任务。

## Migration Plan

移除正式逻辑的隐式时间和全局随机读取。规则版本不同不能用新表重建旧奖品。离线平衡模拟的六流序列不用于生产续档。

## Validation Criteria

跳过动画、更换画质和切 UI 不改变下一个抽奖。保底后台失败只消耗本次生成所需随机数。中断重跑保留波初条件。

## Related Decisions

[ADR-0001](adr-0001-runtime.md)、[ADR-0002](adr-0002-time-events.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0010](adr-0010-developer.md)。
