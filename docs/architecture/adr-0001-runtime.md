# ADR-0001 · 单入口迁移与阶段协调

## Status

Proposed

## Date

2026-12-15

## Engine Compatibility

| 字段 | 内容 |
| --- | --- |
| Engine | Canvas 2D / React Native Web 0.21.4 |
| Domain | Foundation / Runtime |
| Knowledge Risk | MEDIUM |
| References Consulted | [版本风险](../engine-reference/web/VERSION.md) · [模块参考](../engine-reference/web/modules/toolchain.md) · [接口排除表](../engine-reference/web/deprecated-apis.md) |
| Post-Cutoff APIs Used | 使用锁定的 React 19、Vite 8 和 TypeScript 5.9 工具链，不依赖新增实验特性 |
| Verification Required | 启动、重复挂载、空阵容出发、待补救和同刻胜利只允许一条执行路径。客户端切换前验证生产包无旧入口。 |

## ADR Dependencies

| Depends On | Enables | Blocks |
| --- | --- | --- |
| None | [ADR-0002](adr-0002-time-events.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0008](adr-0008-presentation.md) | Runtime 正式接入 |

## Context

旧版营地、武器、经验与新版战备不可共享同一套状态。双路由会多维护一条加载及保存路径，逐页改旧循环容易把经验计数带入十波。

## Decision

以 TypeScript 严格模式实现新版，阶段作为可辨识联合类型。Runtime 独占场景切换，持有唯一活动 Run。未决保存优先于抽奖补救、形态选择和出发。状态转换返回下一快照、效果指令与待保存写集，视图无权跳阶段。普通波到时计一次，只在九次强化后进最终战。

- 所属模块为 `Runtime`，独占 phase、runId、wave、attemptId、revision、pending。
- 调用边界为 `dispatch(command, expectedRevision) → Result`。时序及失败分支见[总体架构](architecture.md)。
- 排除双客户端入口或旧存档推断正式进度。

## Alternatives Considered

并行保留旧版需要双份入口与回归。原地逐页改造可能混用两套存档。

## Consequences

浏览器依赖集中到应用装配点，纯逻辑可离线跑。切换需同次验证资源、旧偏好隔离和新测试。

## GDD Requirements Addressed

[01 对局流程](../../design/gdd/run-flow.md)、[08 战备界面](../../design/gdd/preparation-ui.md)、[09 结算统计](../../design/gdd/results-and-statistics.md)、[12 存档续玩](../../design/gdd/save-and-resume.md)。逐项需求与用例见[追踪矩阵](architecture-traceability.md)。

## Performance Implications

每次切换只建立一个计时循环，重复挂载释放旧监听。

## Migration Plan

第六轮在同一分支完成最小闭环后，整体替换 index.html 引用、旧客户端模块及旧玩法测试。旧版基线 8a50a9a 仅从 Git 查询。不留旧版网址、运行开关或旧版打包入口。保留仍适用的测试，明确移除被替代的断言。

## Validation Criteria

启动、重复挂载、空阵容出发、待补救和同刻胜利只允许一条执行路径。客户端切换前验证生产包无旧入口。

## Related Decisions

[ADR-0002](adr-0002-time-events.md)、[ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0008](adr-0008-presentation.md)。
