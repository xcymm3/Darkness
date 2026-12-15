# ADR-0005 · 本机事务、单写入与恢复

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / SaveStore |
| Knowledge Risk | HIGH |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/storage.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 不要求新增版本专用 API，浏览器能力以实际探测为准 |
| Verification Required | 用两页争写、已写成但缺回调、配额耗尽、损坏单局、旧格式和清理第十一份战报核对 12 H01～47。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md) | [ADR-0006](adr-0006-preparation.md)、[ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md) | SaveStore 正式接入 |

## Context

多个标签页和提交后断线会导致双扣与重复发奖。localStorage 分键没有跨记录提交边界，账号服务超出首版。

## Decision

IndexedDB 同库事务覆盖版本、活动局、永久进度、结算回执和受影响的战报。先验写入代次与操作回执，再校验阶段版本，最后一并写入。事务完成才发布新状态，结果未知先重读回执。Web Locks 可用时辅助协调，最终写资格由库内代次保证。详见总图的存档协议。

- 所属模块为 `SaveStore`，独占 head、writerEpoch、operationReceipt、activeRun、profile、reports。
- 调用边界为 `commit(expected, operationId, changes) → CommitResult`。时序及失败分支见[总体架构](architecture.md)。
- 排除过期页面写入或失败后自动清档。

## Alternatives Considered

单键 JSON 难隔离损坏和并发，远程账户需要联网。

## Consequences

单局恢复一致，需维护格式升级与版本围栏。浏览器清站点或设备损坏可能永久丢失进度。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[03 老虎机与强化](../../design/gdd/slot-machine.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[08 战备界面](../../design/gdd/preparation-ui.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

按决策点保存，战斗不逐帧写盘。记录提交耗时分位和阻塞时间，十份战报独立裁剪。

## Migration Plan

旧键 darkness.campaign.v1 仅保留，不推断新版角色、图鉴或水晶。已知结构先内存转换并核账，原子提交。失败保留原内容，不建备份或自动清档。

## Validation Criteria

用两页争写、已写成但缺回调、配额耗尽、损坏单局、旧格式和清理第十一份战报核对 12 H01～47。

## Related Decisions

[ADR-0001](adr-0001-runtime.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0009](adr-0009-progress.md)、[ADR-0010](adr-0010-developer.md)。
