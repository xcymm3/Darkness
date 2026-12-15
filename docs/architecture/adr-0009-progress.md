# ADR-0009 · 统计、天赋和图鉴投影

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Feature / Progress |
| Knowledge Risk | MEDIUM |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 零伤分母、换位、重试、满 105 张、免费洗点、首通 90 水晶、重开战报均可复核。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md) | [ADR-0010](adr-0010-developer.md) | Progress 正式接入 |

## Context

仅保留最终阵容会丢失换位前伤害。全程录像过大。永久发现不能随战报裁剪消失。

## Decision

用有效尝试中的事件身份去重，按波、槽、实例、目标类别累积。记录来自正式提交的发现和未读版本。终局一次提交水晶、首通、图鉴、战报与活动局清理。退出恢复从波初重算，局外洗点不改已冻结的本局权益。

- 所属模块为 `Progress`，独占 reportIndex、crystalLedger、talents、discoveries、records。
- 调用边界为 `reduceFacts(facts, baseline) → progressDelta`。时序及失败分支见[总体架构](architecture.md)。
- 排除回看战报重发奖励。

## Alternatives Considered

只看最终状态无法回溯换位。保存整场录像则扩大写入量。

## Consequences

不存逐帧录像，按局保留水晶回执。长期进度和有限战报分开管理。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

战斗先按波聚合，写入只提交变化量。统计视图不能在每帧排序全量历史。

## Migration Plan

以 09、10、11、12 的示例回执建对照，分离已见敌人、已取得装备和原始胚子。按实例引用快照，不依赖后来变化的目录文本。

## Validation Criteria

零伤分母、换位、重试、满 105 张、免费洗点、首通 90 水晶、重开战报均可复核。

## Related Decisions

[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0010](adr-0010-developer.md)。
