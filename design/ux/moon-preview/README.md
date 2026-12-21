# 月影庭园 · 极简暗黑风

[毒系九种形态与战斗截图](poison/) · [特效动图](poison/poison.gif)

[风系九种形态与战斗截图](wind/) · [特效动图](wind/wind.gif)

[暗系九种形态与战斗截图](shadow/) · [特效动图](shadow/shadow.gif)

[电系九种形态与战斗截图](volt/) · [特效动图](volt/volt.gif)

[冰系九种形态与战斗截图](ice/) · [特效动图](ice/ice.gif)

[火系九种形态与战斗截图](fire/) · [特效慢放](fire/fire.gif)

[当前战备界面](slot-machine.png) · 点击右侧摇杆抽奖，点击转轮下方的箭头微调。

[历史版本 · 命运织机动图](loom.gif) · [微信小图](loom-wechat.gif)

使用 v0.6.0 的战备界面和固定中奖盘面逐帧导出。金环拉到底后，织带同时滚动、分列停下，织梭穿线后掉落两枚火元素。下表静态图片保留各阶段的历史界面。

桌面图为 1280 × 720，横屏手机示例为 844 × 390。用开发服务器的 [tests/preview.html](../../../tests/preview.html) 加载固定测试存档，调用游戏界面和战斗渲染器。各图展示不同阶段，战斗和暂停取自同一帧。

| 画面 | 预览地址后缀 | 观察重点 |
| --- | --- | --- |
| [主菜单](home.png) | `#home` | 白发魔女与右侧单列文字菜单 |
| [横屏主菜单](home-mobile.png) | `#home` | 844 × 390 下的入口和文字间距 |
| [练习微调](lesson-nudge.png) | `#lesson-nudge` | 中列冰符号下移，补齐中间一排 |
| [查看词条](lesson-read.png) | `#lesson-read` | 元素旁边显示词条的生效范围 |
| [合成结果](lesson-result.png) | `#lesson-result` | 同系加算、通用保留、异系专属丢失 |
| [手机合成](lesson-merge.png) | `#lesson-merge` | 金色主体加两枚副材，合成按钮显示结果 |
| [初始战备](opening.png) | `#opening` | 10 金币、空出战栏和锁定的商店 |
| [首抽领奖](rewards.png) | `#rewards` | 双线中奖示例，奖励落地等待收取 |
| [竖列停转](rolling.png) | `?tick=2220#rolling` | 三列从左向右依次停下 |
| [奖励弹出](land.png) | `?tick=370#land` | 两枚元素落地前的状态 |
| [手机横屏](jackpot.png) | `?jackpot=1#prep` | 同时掉落 16 枚，未领取的元素叠放在地面 |
| [游戏内](battle.png) | `?tick=3051#battle` | 第七波、六重冰球、追击怪群、技能冷却 |
| [老虎机强化](choose.png) | `#choose` | 首波三选一及强化图标 |
| [战备大厅](prep.png) | `#prep` | 兑换券商店、转轮、仓库、主副工作台、出战栏与装备栏 |
| [金色合成](forge.png) | `#forge` | 金色主材抵两份，右侧副材位封闭，按钮显示产物 |
| [庭主战](boss.png) | `#boss` | 首领血量、正计时 |
| [ESC 菜单](pause.png) | `?tick=3051#pause` | 暂停状态、已战斗时间和续玩提示 |

通过 `?tick=360#rolling` 查看金环下拉，`?tick=2680#rolling` 查看分列定格，`?tick=330#land` 查看奖励弹出。时间单位为毫秒。使用 `?jackpot=1#prep` 预览一次掉落 16 枚的叠放效果。

## 资源来源和导出

本版使用 ImageGen 为 Darkness 绘制[场景、怪物、机台与图标原稿](../../../art/moon/)，配合[白发魔女四向动作](../../art/white-witch/motion/)。运行 `npm run sprites`，由[打包脚本](../../../scripts/garden.mjs)生成 [12 张 WebP](../../../public/moon/)。方向图集每张 8 × 8 格，单帧 140 × 160，游戏按 56 × 64 逻辑尺寸绘制。强化图集 8 列 4 行，装备图集 6 列 6 行。元素符号使用矢量图形，法阵与预警由 Canvas 动态绘制。
