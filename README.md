# Darkness · 月影庭园

[在线试玩](https://xcymm3.github.io/Darkness/) · [五张游戏截图](design/ux/moon-preview/) · [首轮开发计划](production/sprints/garden-01.md) · [测试结果](tests/evidence/garden-01.md) · [游戏设计](design/gdd/game-concept.md)

白发魔女在月下庭园里守住九个 60 秒波次，再挑战两阶段的月蚀庭主。最终波不限时。建议手机横屏，桌面也能玩。

## 试一局

- 点「进入庭园」。按住左半屏滑动，或用 WASD、方向键移动。右手操作可在「偏好设置」切换。三槽自动攻击屏内目标，宝箱也会吸引火力。接近金币袋就能拾取。
- 第 1、3、5、7、9 波结束后，从[15 项老虎机强化](design/gdd/boosts-v2.md)中三选一。每个候选独立抽品质，白色 85%，金色 15%。已选强化持续到本局结束。
- 每轮战备首抽必中。火、冰、电、毒、风、暗横竖斜三连得元素。金星可代替任意元素，裂痕和枯骨不能中奖。首抽 10 金币，默认每抽涨 5 金币，免费旋转也推进价格。
- 仓库支持自由拖放，按品质或类型排序，边框光色取最高词条品质。点击元素看属性，拖至出战栏上阵，允许同系重复。工作台中间放主体，两侧各放一枚同级材料，再点「合成」。主体保留胚子，合并词条，异系专属词条可能失效。三级选择路线，四级强化原路线。36 格满时，多出的元素会损失。
- 点击顶部「分解」进入连续分解模式，逐个点选立即销毁，不返还金币。锁定、出战和最后一枚元素受保护。完成后点「结束分解」。
- 左侧商店每次展示三件装备，可锁货、刷新和购买。按中间机台的拉杆或「旋转」抽取，「再来一次」的免费旋转自动用于下一抽。左上菜单的角色页可查看已持装备。至少上阵一枚元素再出发。余钱结转，抽价重置。
- Ⅱ 或 Esc 暂停，切到后台也会暂停。关闭后回到同一浏览器的同一网址，战斗从本波开头重来，战备会保留已确认的选择。结算后可回看最近十局。

进度存放在本机 IndexedDB，需允许网站存储。GitHub Pages 和 Craft 各自存档。清除站点数据会丢失进度。水晶已累计，天赋消费和收藏图鉴暂未开放。旧无尽原型保留于 Git 历史。

## 开发与验证

React Native Web、TypeScript、Canvas 2D，Node 22.23.1。在项目目录运行下列命令。

```powershell
npm ci
npm run verify
npm run simulate
npm run dev
```

本地开发主页可进入独立测试局，测试数据和正常存档分开。正式构建禁止打入开发者模块。`npm run sprites` 将[美术原稿](art/moon/)和[四向动作](design/art/white-witch/motion/)编译成十二张 WebP。`npm run build` 以相对路径输出到 dist，可用 `npm run preview` 检查。main 分支通过 [Pages 工作流](.github/workflows/pages.yml) 部署。

[架构](docs/architecture/architecture.md) · [测试入口](tests/README.md) · [进度记录](production/session-state/active.md)
