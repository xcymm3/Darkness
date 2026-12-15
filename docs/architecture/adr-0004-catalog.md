# ADR-0004 · 配置版本与内容校验

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / Catalog |
| Knowledge Risk | MEDIUM |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 使用锁定的 React 19、Vite 8 和 TypeScript 5.9 工具链，不依赖新增实验特性 |
| Verification Required | 非法 JSON、同 ID、越界与无法引用按路径报错，禁止半载入。配置验证与构建分开执行。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| [ADR-0001](adr-0001-runtime.md) | [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md) | Catalog 正式接入 |

## Context

纯 TS 常量不便调参，表格转换需要额外工具。任意 JSON 若未经运行期校验会把无效引用带入存档。

## Decision

按域分 JSON。结构版本与平衡版本独立，目录索引组合出不可变规则。稳定英文 ID 与本地化文本分离，复杂技能通过白名单 effectId 映射 TS 函数。校验缺项、额外键、重复 ID、概率、范围、跨表引用、前置环以及价格单位。

- 所属模块为 `Catalog`，独占 schemaVersion、rulesVersion、contentIds。
- 调用边界为 `parseCatalog(unknown) → immutableRules`。时序及失败分支见[总体架构](architecture.md)。
- 排除从 JSON 动态执行脚本。

## Alternatives Considered

Excel 需要导入器，内联代码不便策划差异审查。

## Consequences

可审查数据差异。新机制需同时添加类型、处理代码和测试，不执行配置中的脚本。

## GDD Requirements Addressed

[02 元素与词条](../../design/gdd/elements-and-affixes.md)、[03 老虎机与强化](../../design/gdd/slot-machine.md)、[04 仓库合成](../../design/gdd/inventory-and-fusion.md)、[05 移动与战斗](../../design/gdd/movement-and-combat.md)、[06 怪物与波次](../../design/gdd/enemies-and-waves.md)、[07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md)、[10 水晶与天赋](../../design/gdd/crystals-and-talents.md)、[11 收藏图鉴](../../design/gdd/collection-codex.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

启动只解析一次，热路径使用已校验索引，战备调整不重复解析整份配置。

## Migration Plan

本轮先落地第一关的基础战备、地图、波次生命和报价配置，后续按系统扩表。修改版本须核对 GDD 与平衡模型，旧局必须拥有可用规则或明确阻止启动。

## Validation Criteria

非法 JSON、同 ID、越界与无法引用按路径报错，禁止半载入。配置验证与构建分开执行。

## Related Decisions

[ADR-0001](adr-0001-runtime.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md)。
