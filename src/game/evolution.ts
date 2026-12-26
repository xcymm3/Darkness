import { branch, syncForm } from './growth.ts'
import { build, type Gem, type Run } from './state.ts'

// The comparison uses the same ordering as schools. Counts describe one
// normal round, before conditional effects such as the hourglass's fifth hit.
type Specification = [metric: string, base: string, left: string, right: string]
const specifications: Specification[][] = [
  [
    ['火弹数量', '1 枚', '3 枚', '1 枚追踪'],
    ['命中爆炸', '1 次', '击杀后连爆', '2 次施放'],
    ['每轮落点', '5 处', '9 处 + 余火', '5 处'],
    ['余烬半径', '62', '62 × 双陨日', '最大 136'],
  ],
  [
    ['冰球轨迹', '2 枚环绕', '6 枚环绕', '往返各 1 击'],
    ['冻结目标倍率', '×1.65', '×4', '×1.65 · 双发'],
    ['降雪半径', '120', '152', '120'],
    ['每轮施放', '1 次', '1 次', '2 次'],
  ],
  [
    ['激光打击', '单体', '3 击', '贯穿 · 射程 250'],
    ['连锁目标', '最多 6 个', '击杀返还次数', '最多 6 个'],
    ['打击方式', '5 道落雷', '10 道落雷', '5 道贯穿光束'],
    ['每轮落雷', '9 道', '18 道', '9 道'],
  ],
  [
    ['毒瓶数量', '1 瓶', '3 瓶', '1 瓶 · 可叠毒'],
    ['毒池半径', '52', '52 → 87', '52 × 双池'],
    ['毒素效果', '死亡传染', '死亡传染', '叠 5 层引爆'],
    ['每轮施放', '1 次', '2 次', '1 次'],
  ],
  [
    ['每轮风刃', '1 枚', '3 枚', '蓄满追加 6 枚'],
    ['龙卷数量', '1 道', '2 道', '1 道'],
    ['屏障半径', '115', '115 · 拦截弹幕', '115'],
    ['旋风数量', '3 道', '3 道', '3 道'],
  ],
  [
    ['黑猫数量', '1 只', '3 只', '1 只'],
    ['每轮扑击', '1 次', '1 次 + 冲击波', '2 次'],
    ['羽击效果', '范围伤害', '追加至多 4 枚', '范围伤害'],
    ['每轮挥斩', '1 次', '1 次 + 生命伤害', '2 次'],
  ],
]

// The level and XP were committed when the materials were consumed. Only
// Lv.1 opens this choice, even when a single feeding has already crossed Lv.3.
// Replace the slot before building stats so a new party trait or familiar
// actually contributes to the preview. Bench gems are shown in isolation.
export function compareEvolution(s: Run, g: Gem, index: number) {
  const choice = s.evolution!.choices[index]!
  const before: Gem = { ...g, l: 1, xp: 0, evolution: -1 }
  const after: Gem = { ...g, aff: [...g.aff, choice], evolution: index }
  syncForm(before)
  syncForm(after)
  const equipped = s.slots.some((slot) => slot?.id === g.id)
  const evaluate = (gem: Gem) =>
    build(
      equipped
        ? { ...s, slots: s.slots.map((slot) => (slot?.id === g.id ? gem : slot)) }
        : { ...s, slots: [gem, null, null], owned: [] },
      gem,
    )
  const current = evaluate(before),
    next = evaluate(after)
  const spec = specifications[g.t]![g.quality]!
  const rows = [
    [spec[0], spec[1], spec[index + 2]!],
    ['攻击力', display(current.base * (1 + current.damage)), display(next.base * (1 + next.damage))],
    ['攻击间隔', display(current.interval) + ' 秒', display(next.interval) + ' 秒'],
  ]
  if (current.crit !== next.crit)
    rows.push(['暴击率', display(current.crit * 100) + '%', display(next.crit * 100) + '%'])
  if (current.mult !== next.mult)
    rows.push(['暴击伤害', display(current.mult * 100) + '%', display(next.mult * 100) + '%'])
  return { before, after, equipped, choice, name: branch(g).paths[index]!.name, rows }
}
function display(value: number) {
  return String(Number(value.toFixed(2)))
}
