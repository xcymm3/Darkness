# S1 · 十波可玩样板

2026-12-15 开始，单人串行，以可复现结果交付。首次迭代无实测速率，使用 10 份相对工作量，2 份留给联调、存档和发布复测，不作日历承诺。

| 顺序 | 模块 | 依赖 | 工作量 | 可检查出口 |
| --- | --- | --- | --- | --- |
| A | 01、02、12 | 目录与 ADR 01～05 | 1 | 可重现随机，读档异常不覆写 |
| B | 03、04、07 | A | 2 | 第五抽、爆仓、换装与锁货 |
| C | 05、06 | A、B | 2 | 定步十波、半血、形态与装备 |
| D | 08、09、10 水晶 | A～C | 2 | 可跳过引导，结算只发一次，回营重开 |
| E | 美术、调试、发布 | D | 1 | 单一正式入口，隔离测试局、手机布局和两个上传目标 |

- [开局、九次波间和目标优先结算](../epics/run-flow/EPIC.md)
- [随机胚子、作用域、独立施放与超暴](../epics/elements-and-affixes/EPIC.md)
- [九格、连锁、32 强化与干预](../epics/slot-machine/EPIC.md)
- [36 格和锁定、材料、形态、熔炉](../epics/inventory-and-fusion/EPIC.md)
- [四方向移动、四系与二十四形态](../epics/movement-and-combat/EPIC.md)
- [九波怪群、宝箱和两阶段庭主](../epics/enemies-and-waves/EPIC.md)
- [金币收支与 36 件装备](../epics/gold-and-equipment-shop/EPIC.md)
- [横屏战备、引导与触控](../epics/preparation-ui/EPIC.md)
- [按波战报、槽位和首领贡献](../epics/results-and-statistics/EPIC.md)
- [水晶与首通账本，天赋推迟](../epics/crystals-and-talents/EPIC.md)
- [收藏图鉴推迟](../epics/collection-codex/EPIC.md)
- [本机原子存档与中断恢复](../epics/save-and-resume/EPIC.md)

各系统按登记表将工作项和对应测试放在同一文件。天赋树、收藏、额外地图和角色不在这轮。先只验证零天赋，聚焦 5 抽停手、合成压力与后期爆发。
