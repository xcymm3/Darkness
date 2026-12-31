# 星葬女皇 · 永夜化身

[二阶段变身](ascend.gif) · [基础动作](motion.gif) · [三项技能与召唤](skills.gif) · [四枚星核对照](cores.gif)

根据[永夜化身](../eternal-night.png)和[星核原画](../star-cores.png)绘制。使用 Agent Sprite Forge 的 codeart2d 分层绘制动作，变身起手沿用二阶段的矢量造型。从 V0.47.0 起，游戏与本预览共用角色和星核的绘制代码，实战中的星门、预警和飞弹由战斗逻辑控制。

## 女皇

| 动作 | 时长 | 播放 |
| --- | --- | --- |
| [碎翼加冕](ascend.gif) | 4.60 秒 | 单次 |
| [永夜降临](enter.gif) | 2.20 秒 | 单次 |
| [待机](idle.gif) | 3.20 秒 | 连续循环 |
| [浮行 · 右](move.gif) | 1.92 秒 | 连续循环 |
| [浮行 · 左](move-left.gif) | 1.92 秒 | 连续循环 |
| [永夜轮舞](dance.gif) | 4.00 秒 | 单次 |
| [群星坠落](fall.gif) | 3.76 秒 | 单次 |
| [终焉星爆](nova.gif) | 3.80 秒 | 单次 |
| [星门敕令 · 八卫](summon.gif) | 3.60 秒 | 单次 |
| [受击](hurt.gif) | 0.84 秒 | 单次 |
| [星尽](death.gif) | 3.72 秒 | 单次 |

转阶段展开八道星门，召来 16 只高等小怪。常规施法的四门八卫单列，三个技能预览专门展示起手、预警与释放，以便观察弹道。场上位置和时间供审稿，不改变正式战斗。

## 星核

| 星核 | 待机 | 能力发动 | 破碎 |
| --- | --- | --- | --- |
| 绯红 | [循环](crimson-idle.gif) | [疾风振翼](crimson-attack.gif) | [破碎](crimson-break.gif) |
| 苍蓝 | [循环](azure-idle.gif) | [苍穹护卫](azure-attack.gif) | [破碎](azure-break.gif) |
| 紫曜 | [循环](violet-idle.gif) | [星矢齐射](violet-attack.gif) | [破碎](violet-break.gif) |
| 黄金 | [循环](gold-idle.gif) | [星门增援](gold-attack.gif) | [破碎](gold-break.gif) |

四枚星核都按 2.56 秒循环待机。能力发动为 2.56 秒，破碎为 2.04 秒。只有紫曜发射星矢，其余三枚分别演示加速、生命强化与星门增援。

## 复现

在仓库根目录运行 `node scripts/star-empress/finale/render.mjs <空的临时目录> --export`。需要项目依赖、支持 TypeScript 的 Node、FFmpeg、Python 与 Agent Sprite Forge。可用 FORGE_SKILLS 指定技能父目录，用 FINALE_FONT 指定中文字体。

单项预览每秒 25 帧，单次动作末尾额外停留 0.6 秒以便重复观看。对照板为并排预览，单项文件保留原始节奏。动作编号、关键帧与画布余量见 [codeart-meta.json](codeart-meta.json)。
