import { branch, syncForm, venom } from './growth.ts'
import { combatPreview } from './practice-stats.ts'
import type { Gem, Run } from './state.ts'

// The comparison uses the same ordering as schools. Counts describe one
// normal round, before conditional effects such as the hourglass's fifth hit.
type Specification = [metric: string, base: string, left: string, right: string]
export const specifications: Specification[][] = [
  [
    ['火弹数量', '1 枚', '3 枚', '1 枚追踪'],
    ['命中爆炸', '1 次', '击杀后连爆', '2 次施放'],
    ['每轮落点', '5 处', '9 处 + 余火', '5 处'],
    ['余烬半径', '62', '62 × 双陨日', '最大 136'],
  ],
  [
    ['冰球轨迹', '2 枚环绕', '6 枚环绕', '往返各 1 击'],
    ['寒冷目标倍率', '×1.65', '×4', '×1.65 · 双发'],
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
    ['攻击方式', '1 瓶', '3 瓶', `毒针 · ${venom.hits} 连击`],
    ['毒池半径', '52', '52 → 87', '52 × 双池'],
    ['毒素效果', '死亡传染', '死亡传染', '累计 5 层引爆'],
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
    ['扑击方式', '就近撕咬', '半径 62 冲击', '单体夹击 2 次'],
    ['羽击效果', '范围伤害', '追加至多 4 枚', '范围伤害'],
    ['每轮挥斩', '1 次', '1 次 + 生命伤害', '2 次'],
  ],
]

// The level and XP were committed when the materials were consumed. Only
// Lv.2 previews the selected route up to the actual level already reached,
// without guessing which traits the player will pick at Lv.3 and beyond.
// Replace the slot before building stats so new team synergies or familiars
// actually contribute to the preview, just as on the inspection card.
export function compareEvolution(s: Run, g: Gem, index: number) {
  const choice = s.evolution!.choices[index]!
  const before: Gem = { ...g, l: 1, xp: 0, evolution: -1 }
  const after: Gem = { ...g, aff: [...g.aff, choice], evolution: index }
  syncForm(before)
  syncForm(after)
  const { stats: current, equipped } = combatPreview(s, before)
  const { stats: next } = combatPreview(s, after)
  const spec = specifications[g.t]![g.quality]!
  const rows = [
    [spec[0], spec[1], spec[index + 2]!],
    ['攻击力', display(current.base * (1 + current.damage)), display(next.base * (1 + next.damage))],
    ['攻击间隔', display(current.interval) + ' 秒', display(next.interval) + ' 秒'],
  ]
  const fromCrit = Math.min(1, current.crit)
  const toCrit = Math.min(1, next.crit)
  if (fromCrit !== toCrit) rows.push(['暴击率', display(fromCrit * 100) + '%', display(toCrit * 100) + '%'])
  if (current.mult !== next.mult)
    rows.push(['暴击伤害', display(current.mult * 100) + '%', display(next.mult * 100) + '%'])
  if (current.statusChance !== next.statusChance)
    rows.push(['异常概率', display(current.statusChance * 100) + '%', display(next.statusChance * 100) + '%'])
  if (current.statusPower !== next.statusPower)
    rows.push(['异常强度', display(current.statusPower * 100) + '%', display(next.statusPower * 100) + '%'])
  return { before, after, equipped, choice, name: branch(g).paths[index]!.name, rows, effect: effects[g.t]![g.quality]![index]! }
}
function display(value: number) {
  return String(Number(value.toFixed(2)))
}

// Always-visible mechanical changes. The comparison table above covers exact
// totals, including the paired trait, equipped party and permanent gear.
const effects = [
  [
    ['同时发射 3 枚火弹，分击附近目标', '火弹追踪并重新索敌，伤害 +65%'],
    ['爆炸击杀的每个目标都会再次引爆', '每轮连发 2 枚火球，命中各爆炸一次'],
    ['落点从 5 处增至 9 处，余火追加伤害', '每轮仍落下 5 颗火球，攻击间隔缩短 35%'],
    ['每轮陨日从 1 颗增至 2 颗，各留下余烬', '余烬变为 3 道扩散火环，最远波及 136'],
  ],
  [
    ['环绕冰球从 2 枚增至 6 枚', '改为掷出冰刃，飞出和返回各攻击一次'],
    ['对寒冷目标的倍率从 1.65 倍升至 4 倍', '每轮连续释放 2 次冰霜新星'],
    ['范围从 120 扩至 152，外圈冰击更强', '保留三段降雪，攻击间隔缩短 35%'],
    ['冰域每击伤害 +75%，范围不变', '每轮连续释放 2 次永冻领域'],
  ],
  [
    ['每轮激光从 1 击增至 3 击，可重复命中', '改为射程 250 的光束，贯穿沿途所有敌人'],
    ['每击杀一个目标，返还 1 次弹射', '最多连锁 6 个目标，攻击间隔缩短 35%'],
    ['每轮落雷从 5 道增至 10 道', '改为连续 5 道贯穿光束，每道重新瞄准'],
    ['每轮优先轰击高生命目标，落雷增至 18 道', '保留 9 道落雷，每击伤害 +75%'],
  ],
  [
    ['每轮投出 3 瓶，留下 3 片毒池清理怪群', `追击生命最高者 ${venom.hits} 次，中毒叠 2 层，毒针每层增伤 ${venom.perLayer * 100}%`],
    ['毒池半径从 52 逐渐扩张至 87', '每轮连续投放 2 片腐蚀毒池'],
    ['保留死亡传染，攻击间隔缩短 35%', '每累计施加 5 层毒素引爆一次，保留毒层'],
    ['每轮连续散播 2 次瘟疫', '保留死亡毒池，每击伤害 +75%'],
  ],
  [
    ['每轮追踪风刃从 1 枚增至 3 枚', '移动留下风阵，蓄满追加 6 枚追踪风刃'],
    ['每轮从 1 道龙卷增至 2 道', '龙卷数量不变，攻击间隔缩短 35%'],
    ['保留击退，护盾可拦截敌方弹幕', '保留范围击退，伤害 +75%'],
    ['保留 3 道追踪旋风，攻击间隔缩短 35%', '保留 3 道追踪旋风，每击伤害 +75%'],
  ],
  [
    ['召唤 3 只黑猫齐射，每只造成 55% 伤害', '黑猫数量不变，攻击间隔缩短 35%'],
    ['就近扑咬，冲击波造成 80% 伤害，击杀主目标刷新扑击', '锁定屏内生命最高者，本体与镜狼各咬 1 次'],
    ['暗羽爆开后最多分裂出 4 枚飞羽', '保留范围羽击，攻击间隔缩短 35%'],
    ['重斩追加目标最大生命 8% 的伤害，首领有上限', '每轮连续挥剑 2 次，优先追击高生命目标'],
  ],
]
