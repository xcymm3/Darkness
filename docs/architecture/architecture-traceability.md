# 架构需求追踪

## Coverage Summary

2026-12-15 初版。12 份 GDD，44 条系统技术需求，全部可追溯至 ADR。按第一项责任决策统计，Foundation 16 条，未覆盖 0。调试能力横跨全部系统，单独按 [ADR-0010](adr-0010-developer.md) 和[调试协议](developer-tools.md)验证。

H 后为原系统验收用例编号，区间含两端。372 项各有一个主需求，可涉及多项决策。编号来自[稳定登记表](tr-registry.yaml)，新增用例只追加，退役保留历史。这里表示架构已有设计方案，尚未执行新版游戏验收。

## Full Matrix

| TR-ID | 来源与用例 | 需求 | 决策 |
| --- | --- | --- | --- |
| TR-run-flow-001 | [01 对局流程](../../design/gdd/run-flow.md) H1-7 | 阶段和胜负 · 无旧档开局，普通波到时和击杀终局分别裁定，九次战备与同刻优先 | [ADR-0001](adr-0001-runtime.md)、[ADR-0002](adr-0002-time-events.md)、[ADR-0007](adr-0007-battle.md) |
| TR-run-flow-002 | [01 对局流程](../../design/gdd/run-flow.md) H8-10 | 战备事务 · 付费序号、合成位置、余额和奖励一致 | [ADR-0006](adr-0006-preparation.md)、[ADR-0005](adr-0005-persistence.md) |
| TR-run-flow-003 | [01 对局流程](../../design/gdd/run-flow.md) H11-18 | 暂停和终局 · 重进、放弃和发奖幂等，累计战斗时长剔除无效尝试 | [ADR-0005](adr-0005-persistence.md)、[ADR-0009](adr-0009-progress.md)、[ADR-0001](adr-0001-runtime.md) |
| TR-elements-and-affixes-001 | [02 元素与词条](../../design/gdd/elements-and-affixes.md) H1-4 | 目录与胚子 · 四维独立生成、初始固定、隐藏区间、实例与品质分开 | [ADR-0004](adr-0004-catalog.md)、[ADR-0003](adr-0003-random.md)、[ADR-0008](adr-0008-presentation.md) |
| TR-elements-and-affixes-002 | [02 元素与词条](../../design/gdd/elements-and-affixes.md) H5-10,16,18-21 | 继承 · 按绑定和上阵态重算全局、异色及阶段例外，拒绝重复身份 | [ADR-0006](adr-0006-preparation.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-elements-and-affixes-003 | [02 元素与词条](../../design/gdd/elements-and-affixes.md) H11-15 | 攻击期望 · 加算、超级暴击和每条额外施放独立按整套判定 | [ADR-0002](adr-0002-time-events.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0003](adr-0003-random.md) |
| TR-elements-and-affixes-004 | [02 元素与词条](../../design/gdd/elements-and-affixes.md) H17 | 溢出 · 只有实收参与库存与发现 | [ADR-0006](adr-0006-preparation.md)、[ADR-0009](adr-0009-progress.md) |
| TR-slot-machine-001 | [03 老虎机与强化](../../design/gdd/slot-machine.md) H1-4,13-16,19 | 计数 · 付费保底、免费券、整抽倍率、返还与按波额度独立 | [ADR-0006](adr-0006-preparation.md)、[ADR-0003](adr-0003-random.md) |
| TR-slot-machine-002 | [03 老虎机与强化](../../design/gdd/slot-machine.md) H5-12,22 | 判线和补盘 · 固定线序、并集下落、连消上限、各档奖励及倍率先后 | [ADR-0003](adr-0003-random.md)、[ADR-0004](adr-0004-catalog.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-slot-machine-003 | [03 老虎机与强化](../../design/gdd/slot-machine.md) H17-18,20-21,23 | 干预与恢复 · 候选排重、补救、确认空盘、逐枚复制和满仓重试 | [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-inventory-and-fusion-001 | [04 仓库合成](../../design/gdd/inventory-and-fusion.md) H1-6,20-21,25-26 | 物品身份 · 持有守恒、锁定主体、原位交换和最后一枚保护 | [ADR-0006](adr-0006-preparation.md)、[ADR-0005](adr-0005-persistence.md) |
| TR-inventory-and-fusion-002 | [04 仓库合成](../../design/gdd/inventory-and-fusion.md) H7-12,23-24 | 填充与发放 · 按筛选和保护条件填空，入库顺序与身份稳定 | [ADR-0006](adr-0006-preparation.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-inventory-and-fusion-003 | [04 仓库合成](../../design/gdd/inventory-and-fusion.md) H13-19,22 | 配方提交 · 熔炉、继承、过期预览和三阶待选只提交一次 | [ADR-0006](adr-0006-preparation.md)、[ADR-0003](adr-0003-random.md)、[ADR-0005](adr-0005-persistence.md) |
| TR-movement-and-combat-001 | [05 移动与战斗](../../design/gdd/movement-and-combat.md) H1-4 | 输入与视野 · 归一移动、朝向、地图裁切、逻辑视口与显示分离 | [ADR-0008](adr-0008-presentation.md)、[ADR-0007](adr-0007-battle.md) |
| TR-movement-and-combat-002 | [05 移动与战斗](../../design/gdd/movement-and-combat.md) H5-9 | 独立计时 · 索敌模式、失效追踪与三槽就绪时序 | [ADR-0002](adr-0002-time-events.md)、[ADR-0007](adr-0007-battle.md) |
| TR-movement-and-combat-003 | [05 移动与战斗](../../design/gdd/movement-and-combat.md) H10-23,31-33 | 技能 · 基础弹、十二路线、轨道盲区、传播与宝箱归属 | [ADR-0007](adr-0007-battle.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-movement-and-combat-004 | [05 移动与战斗](../../design/gdd/movement-and-combat.md) H24-30 | 命中与表现 · 实伤截断、保护与接触并行、结束优先级、清场和预警 | [ADR-0002](adr-0002-time-events.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0008](adr-0008-presentation.md) |
| TR-enemies-and-waves-001 | [06 怪物与波次](../../design/gdd/enemies-and-waves.md) H1-6 | 生成与密度 · 九波双峰、边界换点、上限与名额撤销 | [ADR-0003](adr-0003-random.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-enemies-and-waves-002 | [06 怪物与波次](../../design/gdd/enemies-and-waves.md) H7-15 | 敌人状态 · 光环不叠、冲锋、弹体、分裂与特殊攻击额度 | [ADR-0007](adr-0007-battle.md)、[ADR-0002](adr-0002-time-events.md) |
| TR-enemies-and-waves-003 | [06 怪物与波次](../../design/gdd/enemies-and-waves.md) H16-22,32 | 战斗经济 · 箱子时限、预留、掉袋、有效击杀和波末拾取 | [ADR-0006](adr-0006-preparation.md)、[ADR-0007](adr-0007-battle.md)、[ADR-0003](adr-0003-random.md) |
| TR-enemies-and-waves-004 | [06 怪物与波次](../../design/gdd/enemies-and-waves.md) H23-31 | 首领及重打 · 半血召唤、预警、跨线、退场与恢复同一条件 | [ADR-0007](adr-0007-battle.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0008](adr-0008-presentation.md) |
| TR-gold-and-equipment-shop-001 | [07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md) H1-4,16-17,30,33 | 钱包 · 实际收支、报价和留款按事件结清 | [ADR-0006](adr-0006-preparation.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-gold-and-equipment-shop-002 | [07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md) H5-15,31-32 | 商店 · 按档生成、唯一排重、售罄锁定、箱赠冲突与出售实付 | [ADR-0006](adr-0006-preparation.md)、[ADR-0003](adr-0003-random.md)、[ADR-0005](adr-0005-persistence.md) |
| TR-gold-and-equipment-shop-003 | [07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md) H18-23 | 干预装备 · 锁格与权重保持，空盘只补救一次 | [ADR-0006](adr-0006-preparation.md)、[ADR-0003](adr-0003-random.md) |
| TR-gold-and-equipment-shop-004 | [07 金币与装备商店](../../design/gdd/gold-and-equipment-shop.md) H24-29,34-35 | 装备派生 · 标记读旧值、首次命中、附伤不递归，免死及宝箱边界 | [ADR-0007](adr-0007-battle.md)、[ADR-0002](adr-0002-time-events.md) |
| TR-preparation-ui-001 | [08 战备界面](../../design/gdd/preparation-ui.md) H1-5,12-13 | 抽奖面板 · 强化选择、报价、非法操作拦截、干预和跳过 | [ADR-0008](adr-0008-presentation.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-preparation-ui-002 | [08 战备界面](../../design/gdd/preparation-ui.md) H6-11,14-19,30-32 | 仓库视图 · 实收高亮、换位、比较损益、预览和待选保护 | [ADR-0008](adr-0008-presentation.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-preparation-ui-003 | [08 战备界面](../../design/gdd/preparation-ui.md) H20-26 | 切页出发 · 商店与出发前置、空阵容与未决写入 | [ADR-0001](adr-0001-runtime.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0008](adr-0008-presentation.md) |
| TR-preparation-ui-004 | [08 战备界面](../../design/gdd/preparation-ui.md) H27-29 | 横屏布局 · 安全区、三档布局与键盘触摸等价 | [ADR-0008](adr-0008-presentation.md) |
| TR-results-and-statistics-001 | [09 结算统计](../../design/gdd/results-and-statistics.md) H1-7,18-19,31-32 | 结算展示 · 胜败放弃、致命来源、回执与窄屏导航 | [ADR-0001](adr-0001-runtime.md)、[ADR-0008](adr-0008-presentation.md)、[ADR-0009](adr-0009-progress.md) |
| TR-results-and-statistics-002 | [09 结算统计](../../design/gdd/results-and-statistics.md) H8-17,33-34 | 战斗聚合 · 波次及历史槽、首领筛选、零分母与箱伤分离 | [ADR-0009](adr-0009-progress.md)、[ADR-0007](adr-0007-battle.md) |
| TR-results-and-statistics-003 | [09 结算统计](../../design/gdd/results-and-statistics.md) H20-30 | 经营对账 · 交易、实收、出售与废弃尝试去重 | [ADR-0009](adr-0009-progress.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-crystals-and-talents-001 | [10 水晶与天赋](../../design/gdd/crystals-and-talents.md) H1-13,34 | 永久账目 · 逐波奖励、首通、天赋成本、路径与重试 | [ADR-0009](adr-0009-progress.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-crystals-and-talents-002 | [10 水晶与天赋](../../design/gdd/crystals-and-talents.md) H14-26 | 冻结和保命 · 局初冻结权益、保命优先级与回退次数 | [ADR-0009](adr-0009-progress.md)、[ADR-0002](adr-0002-time-events.md)、[ADR-0007](adr-0007-battle.md) |
| TR-crystals-and-talents-003 | [10 水晶与天赋](../../design/gdd/crystals-and-talents.md) H27-33,35 | 经济与命运 · 扩仓、品质修正、重选与赠券依赖结清事件 | [ADR-0009](adr-0009-progress.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0003](adr-0003-random.md) |
| TR-collection-codex-001 | [11 收藏图鉴](../../design/gdd/collection-codex.md) H1-13,36 | 收集与纪录 · 六类卡、四项原始值和独立来源，溢出不留记录 | [ADR-0009](adr-0009-progress.md)、[ADR-0004](adr-0004-catalog.md) |
| TR-collection-codex-002 | [11 收藏图鉴](../../design/gdd/collection-codex.md) H14-22 | 取得事件 · 形态确认、实购、箱赠与强化选择才生效 | [ADR-0009](adr-0009-progress.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-collection-codex-003 | [11 收藏图鉴](../../design/gdd/collection-codex.md) H23-29 | 有效尝试 · 有效可见性、派生排除、波初恢复与重复入账保护 | [ADR-0009](adr-0009-progress.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0007](adr-0007-battle.md) |
| TR-collection-codex-004 | [11 收藏图鉴](../../design/gdd/collection-codex.md) H30-35 | 历史与可达性 · 印章、未读版本、剪影提示与旧档兼容 | [ADR-0009](adr-0009-progress.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0008](adr-0008-presentation.md) |
| TR-save-and-resume-001 | [12 存档续玩](../../design/gdd/save-and-resume.md) H1-9 | 初始化 · 区分空档、读取错误与旧偏好，原条件恢复、前后台切换 | [ADR-0001](adr-0001-runtime.md)、[ADR-0005](adr-0005-persistence.md)、[ADR-0003](adr-0003-random.md) |
| TR-save-and-resume-002 | [12 存档续玩](../../design/gdd/save-and-resume.md) H10-18,47 | 支付恢复 · 候选、补救、奖励发放、保底和计数重进 | [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md) |
| TR-save-and-resume-003 | [12 存档续玩](../../design/gdd/save-and-resume.md) H19-27,46 | 资产恢复 · 商店、换位、待选形态、局内权益与局外洗点分离 | [ADR-0005](adr-0005-persistence.md)、[ADR-0006](adr-0006-preparation.md)、[ADR-0009](adr-0009-progress.md) |
| TR-save-and-resume-004 | [12 存档续玩](../../design/gdd/save-and-resume.md) H28-37 | 放弃与发奖 · 中断尝试、永久回执、首通和十份战报轮替 | [ADR-0005](adr-0005-persistence.md)、[ADR-0009](adr-0009-progress.md) |
| TR-save-and-resume-005 | [12 存档续玩](../../design/gdd/save-and-resume.md) H38-45 | 写入安全 · 唯一写入代次、防双击、结果未知、空间不足、损坏与格式转换 | [ADR-0005](adr-0005-persistence.md)、[ADR-0001](adr-0001-runtime.md) |

## Known Gaps

正式游戏代码、自动化覆盖率与真机证据留待开发阶段，后续按同一 TR-ID 关联任务和测试。不把原型的经验升级测试算成三选一强化验收。

## Superseded Requirements

首版无退役记录。
