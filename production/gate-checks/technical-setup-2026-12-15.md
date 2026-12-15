# 技术准备验收 · Technical Setup → Pre-Production

**PASS · 2026-12-15**。按第四轮 6.A 完成架构与工具链交付，进入第五轮界面、交互与美术规格设计。单会话按四个角度核对，未开展独立多角色会审。结论限于技术准备。

## 必备材料 · 13/13

| 项目 | 证据 |
| --- | --- |
| 平台选定 | [项目技术栈](../../CLAUDE.md)明确 Canvas 2D / React Native Web 0.21.4 |
| 技术设置 | [版本、命名与预算](../../.claude/docs/technical-preferences.md) |
| 美术基础 | [美术规范](../../design/art/art-bible.md)已含 1～9 节 |
| 基础决策 | [场景](../../docs/architecture/adr-0001-runtime.md)、[事件](../../docs/architecture/adr-0002-time-events.md)、[保存](../../docs/architecture/adr-0005-persistence.md)等共十份 |
| 引擎资料 | [版本、兼容与专项](../../docs/engine-reference/web/VERSION.md) |
| 测试框架 | [Node 测试说明](../../tests/README.md)，含单元与集成目录 |
| 持续集成 | [GitHub Actions](../../.github/workflows/tests.yml)执行同一验证命令，不发布站点 |
| 示例测试 | [坏配置拒绝](../../tests/unit/catalog.test.ts)、[开发模块拦截](../../tests/integration/release.test.ts) |
| 总体架构 | [模块边界与流程](../../docs/architecture/architecture.md) |
| 可追溯性 | [需求矩阵](../../docs/architecture/architecture-traceability.md) |
| 架构评审 | [单会话评审](../../docs/architecture/architecture-review-2026-12-15.md) |
| 无障碍 | [Standard 承诺与验收](../../design/accessibility-requirements.md) |
| 交互模式 | [八种基础模式](../../design/ux/interaction-patterns.md) |

## 质量与引擎复核

- 核对状态管理、输入与渲染责任。技术设置包含命名、内存和帧时间预算。Standard 已登记，[战备主屏](../../design/ux/preparation.md)包含入口、横屏布局、事件和异常处理。
- 十份 ADR 均有引擎版本、风险、验证方法和 GDD 来源，版本一致，无排除接口。高风险存储与移动端绘制列有保守路径。依赖图无环，无缺失前置。基础层 16 条技术需求均有设计覆盖。
- 本机以 Node 22.23.1 验证锁文件安装、TS 严格检查、JSON 校验、48 项测试、Vite 构建及产物标记扫描。含 31 项旧版回归和 17 项新增测试。构建保留第三方模块级 use client 提示。

## 五项反向检查

1. 旧版是否被误替换或建立双入口？保留当前唯一可用原型，正式入口切换安排在第六轮。没有新增旧版入口。
2. 生产检查是否只看按钮？构建故意把测试库模块设为入口，确认拒绝。正式打包另扫标记。运行时命令处理器尚待开发。
3. 目录是否只检查 JSON 语法？错误版本、未知引用、重复标识、概率、名额与价格均有反例，九波和四档表另与 GDD 对照。
4. 矩阵是否只计行数？集成测试按源文件核对 H 节全部编号、关联决策、正文链接和有向依赖。
5. 架构通过是否代表游戏已经可玩？新版玩法与存储尚未接入。当前可运行的是原型。372 条场景是待验收清单，不能用 48 项自动测试替代。

## 四个角度的交接

创意保留老虎机干预和极端构筑。技术优先验证存储故障与重放一致性。制作先验证战斗至战备闭环，再接完整第一关。美术与交互先解决手机横屏、首领预警、强局合成耗时和放大后的焦点顺序。第五轮不需要重新讨论已确定的平台和无障碍档位。
