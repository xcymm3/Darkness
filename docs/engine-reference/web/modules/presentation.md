# 手机输入和绘制

[Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)按 pointerId 绑定摇杆，结束、取消、丢失捕获、失焦或转后台时归零。只限制战斗手势区，保留面板滚动与辅助缩放。

[requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)只负责前台调度。按时间差累计逻辑步，恢复时重设基准。参考 [Canvas 优化](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)缓存重复图形，按可见区域绘制。先验证基本 Canvas 2D 路径，不把离屏线程或特定解码接口作为启动条件。

音频从首次主动交互后尝试启用，失败保留视觉提示。危险预警优先。缩放、静音或减少动效不改变时序。
