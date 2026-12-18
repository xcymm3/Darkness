# 月影庭园 · 占卜装置动效对比

[五版同步播放](compare.mp4) · 6.6 秒 · 25 帧/秒 · 无声

五种装置共用一组符号，右侧机关全部拉到底后才启动抽奖。每个 GIF 为 640 × 512，共 165 帧，循环播放。

| 独立动图 | 启动机关 | 转动与开奖 |
| --- | --- | --- |
| [A 命运星盘](astrolabe.gif) | 沿弧形齿轨压下月牙扳杆 | 月相外环逆转，星芒沿中奖线划过。 |
| [B 魔女塔罗](tarot.gif) | 下拉铜环，抽出眼纹牌 | 三列牌背高速洗牌，停下时依次翻出牌面。 |
| [C 炼金坩埚](cauldron.gif) | 拉下活塞，药液沿铜管注入锅内 | 浮空符文球逐列停下，火焰落入药液，溅起结晶。 |
| [D 魔导书](grimoire.gif) | 下拉红缎书签，让封蜡与纸上月印重合 | 书页飞翻，符文随纸页滚动，逐列展开。 |
| [E 命运织机](loom.gif) | 拉动流苏金环，滑轮带动配重上升 | 绣带纵向滚动，梭子穿过三枚火焰织出红线。 |

### 微信转发版

[A-命运星盘](wechat/A-命运星盘.gif) · [B-魔女塔罗](wechat/B-魔女塔罗.gif) · [C-炼金坩埚](wechat/C-炼金坩埚.gif) · [D-魔导书](wechat/D-魔导书.gif) · [E-命运织机](wechat/E-命运织机.gif)

每张小于 1 MB，320 × 256，15 帧/秒，保留完整的 6.6 秒和无限循环。上表链接保留原始分辨率。

### 时序

- 0.00–0.36 秒，机关出现下拉提示，盘面静止。
- 0.36–1.00 秒，拉动机关直至触底。
- 1.00–1.24 秒，短暂停顿，亮光从机关传向盘面。
- 1.24 秒，三列开始加速，机关弹回原位。
- 2.92、3.52、4.36 秒，左、中、右列依次定格，随后中排三火连线并凝聚成火元素。

## 重绘

这些文件仅供美术选型，游戏运行时不加载。渲染脚本复用项目元素 SVG，其余装置由 Canvas 绘制。使用 Node.js 22.23.1、项目依赖和 FFmpeg，中文标题优先使用宋体。

在仓库根目录运行 `node design/ux/divination/render.mjs` 可生成五个 GIF。传入 0 到 4 可单独生成对应方案，例如 `node design/ux/divination/render.mjs 2` 只生成坩埚。在本目录运行下列命令合成对比视频。

```sh
ffmpeg -v error -y -i astrolabe.gif -i tarot.gif -i cauldron.gif -i grimoire.gif -i loom.gif -filter_complex "xstack=inputs=5:layout=0_0|640_0|1280_0|320_512|960_512:fill=0x03090e,format=yuv420p" -c:v libx264 -preset fast -crf 17 -threads 4 -movflags +faststart compare.mp4
```
