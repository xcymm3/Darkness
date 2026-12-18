# 月影庭园 · 占卜装置动效对比

[五版同步播放](compare.mp4) · 5.6 秒 · 25 帧/秒 · 无声

五种装置共用一组符号和停转时序，便于比较操作节奏。三列分别在 1.92 秒、2.52 秒和 3.36 秒开始定格，轻微回弹后锁定。中排三枚火焰连线，凝聚成火元素。每个 GIF 为 640 × 512，共 140 帧，循环播放。

| 独立动图 | 转动与开奖 |
| --- | --- |
| [A 命运星盘](astrolabe.gif) | 月相外环逆转，三列符文依次锁定，星芒沿中奖线划过。 |
| [B 魔女塔罗](tarot.gif) | 三列牌背高速洗牌，每列在停下时依次翻出牌面。 |
| [C 炼金坩埚](cauldron.gif) | 浮空的符文球逐栏停下，火焰落入药液，溅起结晶。 |
| [D 魔导书](grimoire.gif) | 书页飞翻，符文随纸页滚动，逐列展开。 |
| [E 命运织机](loom.gif) | 绣带纵向转动，停下后梭子穿过三枚火焰织出红线。 |

## 重绘

这些文件仅供美术选型，游戏运行时不加载。渲染脚本复用项目元素 SVG，其余装置由 Canvas 绘制。使用 Node.js 22.23.1、项目依赖和 FFmpeg，中文标题优先使用宋体。

在仓库根目录运行 `node design/ux/divination/render.mjs` 可生成五个 GIF。传入 0 到 4 可单独生成对应方案，例如 `node design/ux/divination/render.mjs 2` 只生成坩埚。在本目录运行下列命令合成对比视频。

```sh
ffmpeg -v error -y -i astrolabe.gif -i tarot.gif -i cauldron.gif -i grimoire.gif -i loom.gif -filter_complex "xstack=inputs=5:layout=0_0|640_0|1280_0|320_512|960_512:fill=0x03090e,format=yuv420p" -c:v libx264 -preset fast -crf 17 -threads 4 -movflags +faststart compare.mp4
```
