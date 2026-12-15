# 网页运行环境 · Version Reference

| 项目 | 基准 |
| --- | --- |
| Engine Version | Canvas 2D / React Native Web 0.21.4 |
| Project Pinned | 2026-12-15，取自 [锁文件](../../../package-lock.json) 及本机包。浏览器 Canvas 随系统，实测记录设备、系统、浏览器版本和刷新率 |
| UI 与构建 | React / React DOM 19.3.1，Vite 8.4.2，TypeScript 5.9.3，开发机 Node 22.23.1 |
| 知识风险基准 | 采用工作流 2025-05 的保守分界，较新的包以安装包、类型检查、构建与官方资料交叉核对。此分界用于风险筛查 |
| Risk Level | HIGH。本地事务与多页写入、移动浏览器前后台、图集内存需要实机验证 |

| 领域 | 风险 | 处置 |
| --- | --- | --- |
| [保存与生命周期](modules/storage.md) | HIGH | 在独占写入、配额耗尽、关闭页面与恢复条件下验证事务。局域网 HTTP 也要验证 |
| [输入、绘制和音效](modules/presentation.md) | HIGH | 实机检查取消输入、后台、缩放、发热和重入，禁止按显示频率改变战斗时间 |
| [构建与 React](modules/toolchain.md) | MEDIUM | 锁版本、严格静态检查、生产构建与旧版测试。避免依赖未验证的原生接口 |
| 纯 TypeScript 规则 | LOW | 无平台 API，按固定输入与版本比对事件序列 |

核对[变更影响](breaking-changes.md)、[不使用的接口](deprecated-apis.md)与[开发约定](current-best-practices.md)。版本、运行容器或浏览器支持范围改变时先复查对应模块。
