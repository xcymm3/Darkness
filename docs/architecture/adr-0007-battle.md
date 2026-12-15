# ADR-0007 · 空间索敌与技能伤害归属

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Core / Battle |
| Knowledge Risk | LOW |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 用暴力查询作参照，比较边界、空目标、同距、盲区、直击致死传播、箱击破及最终战跨线。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0002](adr-0002-time-events.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md) | [ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md) | Battle 正式接入 |

## Context

全场两两距离比较会拖慢密集波次，按容器迭代顺序结算又会改变同刻剩余生命归属。

## Decision

640×344 固定视野与 1280×688 试配地图。用均匀网格索引怪物、首领与箱子，候选再按真实距离、生成序和身份排序。无距离限制的屏内技能遍历全部可见格。原段、装备派生、接触和特殊伤害走固定事务。池化弹体回收时代次递增，过期引用无效。

- 所属模块为 `Battle`，独占 actors、hitQueue、effects、hitLedger、encounters。
- 调用边界为 `stepBattle(world, input, time) → facts`。时序及失败分支见[总体架构](architecture.md)。
- 排除遍历顺序决定击杀者。

## Alternatives Considered

全量扫描作为正确性对照。四叉树增加动态更新开销，先测简单格网。

## Consequences

网格只缩小候选，不降低判定精度。所有原段与派生保留局、波、尝试、槽、实例、攻击轮和段来源。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

初测格边长 64，热点基准 48 怪、两处预警和六颗弹。与时钟共享 4 ms。

## Migration Plan

从 05 基础弹和 06 首波做无画面小样，逐条对照 12 路进化。沿用脚点与身体中心的区别，取消武器动作与旧无限地图逻辑。

## Validation Criteria

用暴力查询作参照，比较边界、空目标、同距、盲区、直击致死传播、箱击破及最终战跨线。

## Related Decisions

[ADR-0002](adr-0002-time-events.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md)。
