# ADR-0008 · React 界面、输入与画布资源

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Presentation / WebView |
| Knowledge Risk | HIGH |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/presentation.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 使用锁定的 React 19、Vite 8 和 TypeScript 5.9 工具链，不依赖新增实验特性 |
| Verification Required | 检查 480×260、640×344、长屏、200% 文字、后台恢复、单指移出和键盘焦点。简化演出与原演出结果一致。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md)、[ADR-0002](adr-0002-time-events.md)、[ADR-0004](adr-0004-catalog.md) | [ADR-0010](adr-0010-developer.md) | WebView 正式接入 |

## Context

每帧重建 React 树或依赖 DOM 判定碰撞会放大长帧。全 Canvas 面板难以保留键盘焦点和读屏语义。

## Decision

Canvas 2D 只画战斗。React 订阅不可变快照，事件驱动面板，普通 HUD 采样约 10 Hz，关键预警即时绘制。输入映射为独立向量。场景资源按引用加载和释放，重入时废弃旧代次异步结果。静音、缩放、重映射和左右手由设置层提供。

- 所属模块为 `WebView`，独占 viewport、pointerOwner、focus、assetRefs、hudSnapshot。
- 调用边界为 `subscribe(listener) → unsubscribe / getSnapshot() → View`。时序及失败分支见[总体架构](architecture.md)。
- 排除视图写入战斗对象。

## Alternatives Considered

全帧 React 刷新成本高。全画布面板须另建读屏与焦点系统。

## Consequences

保留网页语义与触控。画布、面板和安全区使用不同坐标系，需独立测试。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[08 战备界面](../../design/gdd/preparation-ui.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

绘制 7 ms、HUD 2 ms，解码贴图合计初值 64 MiB，单图集优先不超 2048²。

## Migration Plan

先用占位图验证缩放与安全区，再按第五轮规格接资源。取消旧界面回调，场景卸载解绑 RAF、指针、音频与订阅。

## Validation Criteria

检查 480×260、640×344、长屏、200% 文字、后台恢复、单指移出和键盘焦点。简化演出与原演出结果一致。

## Related Decisions

[ADR-0001](adr-0001-runtime.md)、[ADR-0002](adr-0002-time-events.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0010](adr-0010-developer.md)。
