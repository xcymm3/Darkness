# Darkness 测试入口

2026-12-15 · Node 22.23.1 内建测试 · [GitHub Actions](../.github/workflows/tests.yml)

在仓库根目录执行 `npm ci`，然后运行 `npm run verify`。它顺序检查两个 TypeScript 工程、配置、所有测试、生产构建和发行包标记。单跑可用 `npm test`。调试面板与新版玩法尚未接入，测试不会操作桌面。

| 路径 | 用途 |
| --- | --- |
| src/*.test.js | 当前原型回归，随第六轮替换对应断言 |
| tests/unit/*.test.ts | 纯规则、校验、权限边界 |
| tests/integration/*.test.ts | 跨系统契约、GDD 数据、ADR 依赖和构建隔离 |
| [smoke](smoke/critical-paths.md) | 手工检查与真机验证，不以命令行通过代替 |
| [evidence](evidence/README.md) | 后续验收证据规范 |

新逻辑与跨系统用例按对应目录建 *.test.ts，测试标题说明前置、动作或期望。运行时用显式 .ts 后缀，不在 Node 测试中直接导入 TSX。启动前拒绝损坏配置。结构类测试按登记表内每行一条 JSON 流式映射读取 YAML，改动登记格式要同步测试。提交与拉取请求运行相同验证，不发布站点。

测试依赖 [Node 类型擦除](https://nodejs.org/docs/latest-v22.x/api/typescript.html)。CI 使用固定提交的 [checkout](https://github.com/actions/checkout) 和 [setup-node](https://github.com/actions/setup-node)。旧锁文件包含镜像地址，CI 按锁中完整性校验并使用 npm 公共源。
