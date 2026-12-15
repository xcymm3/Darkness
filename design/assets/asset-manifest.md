# 月影庭园 · 美术资源登记

2026-12-15 · 预制作 v1 · [美术规范](../art/art-bible.md) · [可视样例](../ux/README.md) · [系统索引](../gdd/systems-index.md)

## 进度

| 生产单元 | 待制作 | 制作中 | 已交付 | 已终验 |
| ---: | ---: | ---: | ---: | ---: |
| 205 | 205 | 0 | 0 | 0 |

一项指一组具有相同用途、基准尺寸和验收条件的生产资源。分帧、状态和复用不重复计数。原型图、截图与正式素材分账。图鉴共 105 项，基础和进化 28、装备 36、强化 32、敌人 9。敌人卡复用形象，幼体与第二阶段不再加卡，天赋与印章另计。

| 类别 | 组数 | 生产规格 |
| --- | ---: | --- |
| 主角 | 11 | [ASSET-001 至 ASSET-011](specs/actors-assets.md#主角) |
| 敌人 | 10 | [ASSET-012 至 ASSET-021](specs/actors-assets.md#敌人) |
| 场景 | 7 | [ASSET-022 至 ASSET-028](specs/actors-assets.md#场景) |
| 敌方提示 | 8 | [ASSET-029 至 ASSET-036](specs/spells-assets.md#敌方提示) |
| 技能 | 28 | [ASSET-037 至 ASSET-064](specs/spells-assets.md#技能) |
| 界面 | 15 | [ASSET-065 至 ASSET-079](specs/interfaces-assets.md#界面) |
| 元素图标 | 4 | [ASSET-080 至 ASSET-083](specs/interfaces-assets.md#元素图标) |
| 形态图标 | 24 | [ASSET-084 至 ASSET-107](specs/interfaces-assets.md#形态图标) |
| 装备图标 | 36 | [ASSET-108 至 ASSET-143](specs/interfaces-assets.md#装备图标) |
| 强化图标 | 32 | [ASSET-144 至 ASSET-175](specs/interfaces-assets.md#强化图标) |
| 天赋图标 | 24 | [ASSET-176 至 ASSET-199](specs/interfaces-assets.md#天赋图标) |
| 印章 | 6 | [ASSET-200 至 ASSET-205](specs/interfaces-assets.md#印章) |

## 样机原稿来源

本轮由 Codex 使用 ImageGen 生成以下四张独立原稿，存于 [preview/art](../ux/preview/art)。仅登记为 Darkness 的美术方向和交互测试材料。正式入包须另过轮廓、分层、透明边和目标尺寸验收。未采用旧版角色贴图或外部游戏截图。元素图标与危险路径由本轮编写的内联 SVG 绘制。boards 内七张成图由同一 HTML/CSS 在 1280×720 输出。

| 原稿 | 角色与限制 |
| --- | --- |
| [hero.png](../ux/preview/art/hero.png) | 1536×1024，比例较长的主页立绘。用第一列展示 |
| [chibi.png](../ux/preview/art/chibi.png) | 1536×1024，战斗比例探索，三面站姿。大头稿约两头身，量产以约 2.5 头身为校准目标，另补另一侧视角 |
| [garden.png](../ux/preview/art/garden.png) | 1672×941，静态温室，按钮和文字不烘焙 |
| [field.png](../ux/preview/art/field.png) | 1672×941，首领和小怪合入底图的构图稿。独立地图、动画与特效需分层重制 |

## 交付与内存

按类别缩写和编号命名，后缀如 actor-004-2x.webp、actor-004.json。保留分层源、透明 PNG 帧或 SVG 源图，输出无损 WebP 图集。帧表写资源号、源版本、方向、原帧矩形、裁切偏移、未裁切锚点、缩放、帧时长、循环区间和事件名。时序跟随模拟，动画不得回写伤害。二维资产不设面数指标。

按[技术预算](../../.claude/docs/technical-preferences.md)试排。地面与水渠同块离线合成，四块 1280×688 RGBA8 约 13.44 MiB。角色和普通敌人各一张 2048²、首领一张 2048² 会再占 48 MiB，无法安全容纳特效。优先压紧角色和普通敌人为合计一张 2048²，首领按阶段分装，当前阶段最多一张 2048²，友方特效两张 1024²，HUD 一张 1024²。合计约 57.44 MiB，余约 6.56 MiB。两阶段不能同时常驻大图，试装时检查峰值、切换与加载停顿。图鉴按页加载。画布和浏览器副本另测。

每次登记从 Needed 到 In Progress、Done、Approved 记录原稿、制作人、用途、版本、输出路径和验收人。第五轮只交设计稿和规格，不把构图稿计为正式资源。
