# 迁移影响

- [React 19 升级说明](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)涉及旧根节点和卸载 API。现入口已使用 createRoot，替换时保留一份根节点并清理动画、输入、音频和页面订阅。检查开发模式重复挂载。
- [Vite TypeScript 转换](https://vite.dev/guide/features.html)与静态检查拆开。CI 同时运行 tsc 和打包。跨模块仅类型的依赖显式 import type。严禁利用转译成功推断 JSON 合法。
- [Node 22 的类型擦除](https://nodejs.org/docs/latest-v22.x/api/typescript.html)只用于纯 TS 测试。使用显式文件后缀，禁用需要生成 JS 的语法。TSX 交给 Vite。
- 本轮沿用 react-native 到 react-native-web 的别名，核对本地包导出。正式切换时用适配层封装已验证的组件。旧本机偏好键与新版 IndexedDB 分离，不把角色或武器映射成永久进度。
