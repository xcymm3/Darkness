# 接口排除表

| 范围 | 禁用接口 | 替代 |
| --- | --- | --- |
| React 旧入口 | ReactDOM.render、ReactDOM.hydrate、unmountComponentAtNode、findDOMNode | 本项目用 createRoot、root.unmount 和显式 ref。见 [React 19](https://react.dev/blog/2024/04/25/react-19-upgrade-guide) |
| 项目约束 | 在卸载事件里异步补存、把画面调度当作战斗秒表、用未校验的键值存储覆盖新档 | 决策点提交、固定步进和可重读事务。这些是项目排除项 |

版本复核范围为架构引用与客户端入口，不承诺第三方包内部实现。
