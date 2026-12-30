import type { Gem, Trait } from './state.ts'

export const rarities = ['普通', '稀有', '史诗', '传奇']
export const qualityRates = [89, 9, 2, 0]
export const calamityBonus = 0.4
export const frostInterval = 0.5
export const poisonLimit = 5
export const poisonStrength = 0.6
export const poisonRamp = 0.2
export const windCrash = { pressure: 0.75, impact: 1.5, wall: 2, targets: 5 } as const
export const venom = { hits: 5, perLayer: 0.16 } as const
export function qualityRoll(n: number) {
  return qualityRates.findIndex((rate) => (n -= rate) < 0)
}
export const traitRates = [89, 9, 2, 0]
export const traitRoll = (n: number) => traitRates.findIndex(rate => (n -= rate) < 0)
export const MAX_LEVEL = 10
export const MAX_TRAITS = 10
export const roman = (level: number) => ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ'][level] ?? 'Ⅹ'
const fees = [0, 2, 6, 15, 20, 25, 30, 35, 40, 45]
export const costFor = (level: number) => fees[level] ?? Infinity
const totalXP = (g: Gem) => fees.slice(1, g.l).reduce((sum, cost) => sum + cost, 1 + g.xp)
// Feed is a single effect with two strengths, not three stackable kinds.
const feeds = [13, 14]
export const feedBonus = (g: Gem) => {
  const a = g.aff.find((a) => feeds.includes(a.kind))
  return a ? [1, 2][a.q]! : 0
}
// Apply the recovery loss to invested XP only. Feed always grants its full bonus.
const materialXP = (g: Gem) => (g.l === 1 ? 1 : Math.floor((totalXP(g) * 2) / 3))
export const yieldXP = (g: Gem) => materialXP(g) + feedBonus(g)
export const lossXP = (g: Gem) => totalXP(g) - materialXP(g)
export function growth(g: Gem, gain = 0) {
  let l = g.l,
    xp = g.xp + gain
  while (l < MAX_LEVEL && xp >= costFor(l)) {
    xp -= costFor(l)
    l++
  }
  return { l, xp: l >= MAX_LEVEL ? 0 : xp }
}
export function progress(g: Gem) {
  return g.l === MAX_LEVEL ? '已满级' : '经验 ' + g.xp + '/' + costFor(g.l)
}
export const learnedLevel = (g: Gem) =>
  g.aff.length === MAX_TRAITS && g.l === MAX_LEVEL && g.bonusTrait
    ? MAX_LEVEL
    : g.aff.length - Number(!!g.bonusTrait) + (g.legacySkipped ?? 0)

// The sign of the form index selects the original / advanced animation.
// 0 is the basic attack, 1..4 are the four existing attack families.
type Mode = 'normal' | 'hunt' | 'rapid' | 'heavy' | 'echo'
type Pattern = 'standard' | 'sun' | 'corona' | 'snow' | 'hail' | 'trail' | 'flank'
type Form = { name: string; route: number; advanced: boolean; mode: Mode; pattern: Pattern }
function form(name: string, index: number, mode: Mode = 'normal', pattern: Pattern = 'standard'): Form {
  return { name, route: Math.abs(index) - 1, advanced: index < 0, mode, pattern }
}
function line(atk: number, gap: number, base: Form, left: Form, right: Form) {
  return { atk, gap, base, paths: [left, right] as const }
}
export const schools = [
  [
    line(12.5, 0.9, form('火弹', 0), form('三重火弹', 1), form('追踪火弹', 0, 'hunt')),
    line(14, 0.94, form('爆裂火球', 2), form('连锁爆破', -2), form('双生火球', 2, 'echo')),
    line(12, 1.25, form('火雨', 3), form('流星火雨', -3), form('骤雨', 3, 'rapid')),
    line(
      24,
      1.36,
      form('陨日', -3, 'normal', 'sun'),
      form('双日同坠', -3, 'echo', 'sun'),
      form('日冕爆发', -3, 'normal', 'corona'),
    ),
  ],
  [
    line(10, 0.6, form('环绕冰球', 0), form('六重冰球', 1), form('回旋冰刃', 4)),
    line(14, 0.71, form('冰霜新星', 3), form('绝对零度', -3), form('双重新星', 3, 'echo')),
    line(
      18,
      0.78,
      form('暴风雪', -4, 'normal', 'snow'),
      form('极寒星环', -1, 'normal', 'hail'),
      form('霜刃风暴', -4, 'rapid', 'snow'),
    ),
    line(26, 0.49, form('永冻领域', -2), form('极夜冰域', -2, 'heavy'), form('霜潮', -2, 'echo')),
  ],
  [
    line(14, 0.9, form('激光', 0), form('三重激光', 1), form('贯穿光束', 2)),
    line(16, 0.86, form('连锁闪电', 3), form('无限雷链', -3), form('闪电脉冲', 3, 'rapid')),
    line(17, 1.14, form('落雷', 4), form('雷云齐射', 4, 'echo'), form('湮灭电柱', -2)),
    line(22, 1.08, form('雷霆审判', -4), form('双重裁决', -4, 'echo'), form('天罚', -4, 'heavy')),
  ],
  [
    line(6.25, 1, form('毒瓶', 0), form('多重毒瓶', 1), form('致命毒素', 4)),
    line(7, 1.08, form('腐蚀毒池', 2), form('腐化大地', -2), form('双生毒池', 2, 'echo')),
    line(10, 0.84, form('瘟疫传播', 3), form('疫潮', 3, 'rapid'), form('毒性爆发', -4)),
    line(15, 0.78, form('黑死病', -3), form('群疫', -3, 'echo'), form('枯萎', -3, 'heavy')),
  ],
  [
    line(4.2, 0.28, form('风刃', 0), form('三重风刃', 1), form('风暴轨迹', -4, 'normal', 'trail')),
    line(7, 0.62, form('龙卷风', 2), form('双龙卷', 2, 'echo'), form('狂风', 2, 'rapid')),
    line(14, 0.58, form('风暴屏障', 3), form('暴风护盾', -3), form('重压风墙', 3, 'heavy')),
    line(11, 0.72, form('飓风天灾', -2), form('无尽飓风', -2, 'rapid'), form('裂空', -2, 'heavy')),
  ],
  [
    line(12.5, 0.7, form('黑猫使魔', 0), form('幽影猫群', 1), form('夜猎黑猫', 0, 'rapid')),
    line(16, 0.66, form('噬月魔狼', 2), form('芬里尔', -2), form('狼牙连击', 2, 'echo', 'flank')),
    line(18, 0.75, form('送葬渡鸦', 3), form('死亡鸦群', -3), form('急袭渡鸦', 3, 'rapid')),
    line(28, 0.68, form('深渊骑士', 4), form('深渊君王', -4), form('影刃连斩', 4, 'echo')),
  ],
]
export const modeText = {
  normal: '',
  hunt: '伤害 +65%',
  rapid: '攻击间隔缩短 35%',
  heavy: '伤害 +75%',
  echo: '每轮追加一次施放',
}
export const patternText = {
  standard: '',
  sun: '陨日砸向密集区，留下灼热余烬',
  corona: '陨日落地后向外扩散三道火环',
  snow: '身边降下暴风雪，连续三次冻伤敌人',
  hail: '保留暴风雪，扩大范围并在外圈追加冰击',
  flank: '锁定屏内生命最高的目标，镜狼从另一侧夹击',
  trail: '持续发射追踪风刃，移动可蓄力齐射，脚下留下风阵',
}
export const branch = (g: Gem) => schools[g.t]![g.quality]!
export function aspect(g: Gem) {
  const school = branch(g)
  return g.evolution < 0 ? school.base : school.paths[g.evolution]!
}
export function syncForm(g: Gem) {
  const { route, advanced } = aspect(g)
  const { atk, gap } = branch(g)
  Object.assign(g, { route, advanced, stats: [atk, gap, 12, 170] })
}
export const traitPool = [
  [0, 1, 2, 3, 4, 13, 15],
  [5, 6, 8, 9, 14, 18],
  [7, 10, 12, 16, 17, 19],
  [11, 20, 21, 22],
]
// Percentage values use display units. Recovery rolls in tenths of a percent.
type Range = [low: number, high: number, divisor?: number]
type Spec = [value: Range, penalty?: Range]
const ranges: Record<number, Spec> = {
  0: [[8, 15]], 1: [[8, 15]], 2: [[4, 8]], 3: [[20, 40]], 4: [[5, 10]],
  5: [[6, 12, 10]], 6: [[30, 50]], 7: [[100, 160]], 8: [[10, 18]], 9: [[10, 16]],
  10: [[140, 200], [40, 50]], 11: [[20, 35]], 12: [[140, 200], [40, 50]],
  15: [[10, 20]], 16: [[80, 130]], 17: [[50, 90], [15, 30]], 18: [[10, 25, 10]],
  21: [[30, 50]], 22: [[25, 45]],
}
export function rolledTrait(kind: number, rand: (n: number) => number): Trait {
  const q = traitPool.findIndex((row) => row.includes(kind))
  if (q < 0) throw Error('未知词条')
  const roll = ([min, max, div = 1]: Range) => (min + rand(max - min + 1)) / div
  const spec = ranges[kind]
  const a: Trait = { bind: -1, q, kind }
  if (spec) {
    a.v = roll(spec[0])
    if (spec[1]) a.p = roll(spec[1])
  }
  return a
}
function inRange(value: number | undefined, range?: Range) {
  if (!range) return value === undefined
  if (!Number.isFinite(value)) return false
  const [min, max, div = 1] = range
  const tick = Math.round(value! * div)
  return tick >= min && tick <= max && value === tick / div
}
export function validTrait(a: Trait) {
  if (!a || !Number.isInteger(a.q) || !traitPool[a.q]?.includes(a.kind) || a.bind !== -1) return false
  const spec = ranges[a.kind]
  return inRange(a.v, spec?.[0]) && inRange(a.p, spec?.[1])
}
export const excludeFamilies = (kinds: number[]) =>
  kinds.some((k) => feeds.includes(k)) ? [...kinds, ...feeds] : kinds
const repeatable = new Set([0, 1, 2, 3, 4, 15])
export function imprintExclusions(known: Set<number>, offered: number[]) {
  const exclude = [...known].filter((k) => !repeatable.has(k))
  // Only a picked guarantee suppresses later chance rolls. Offers are alternatives.
  if (known.has(20)) exclude.push(4, 19)
  if (known.has(11)) exclude.push(2)
  return excludeFamilies([...exclude, ...offered])
}
// A long pure streak can exhaust the six epic kinds before level X. Only
// when fewer than three remain may additive epic stats recur on later levels.
export function pureExclusions(known: Set<number>, offered: number[]) {
  const blocked = imprintExclusions(known, [])
  if (traitPool[2]!.filter(k => !blocked.includes(k)).length >= 3) return [...blocked, ...offered]
  return [...blocked.filter(k => ![7,16,17].includes(k)), ...offered]
}
export function validImprints(aff: Trait[], choices: Trait[], pure = false) {
  const exclusions = pure ? pureExclusions : imprintExclusions
  const known = new Set<number>()
  for (const a of aff) {
    if (exclusions(known, []).includes(a.kind)) return false
    known.add(a.kind)
  }
  const offered: number[] = []
  for (const a of choices) {
    if (exclusions(known, offered).includes(a.kind)) return false
    offered.push(a.kind)
  }
  return true
}
export function traitText(a: Trait) {
  const { v, p } = a
  switch (a.kind) {
    case 0: return `伤害 +${v}%`
    case 1: return `攻速 +${v}%`
    case 2: return `暴击率 +${v}%`
    case 3: return `暴击伤害 +${v}%`
    case 4: return `异常触发率 +${v}%`
    case 5: return `每损失 1% 生命，伤害 +${v}%`
    case 6: return `满血时伤害 +${v}%`
    case 7: return `目标生命低于 30% 时伤害 +${v}%`
    case 8: return `每个同系出战元素使伤害 +${v}%`
    case 9: return `每种出战系别使攻速 +${v}%`
    case 10: return `攻击 +${v}%，攻速 −${p}%`
    case 11: return `必定暴击，暴击伤害 −${v}%`
    case 12: return `攻速 +${v}%，攻击 −${p}%`
    case 13: return '被吞噬时，提供的经验 +1'
    case 14: return '被吞噬时，提供的经验 +2'
    case 15: return `异常效果 +${v}%`
    case 16: return `目标生命高于 70% 时伤害 +${v}%`
    case 17: return `伤害 +${v}%，受到伤害 +${p}%`
    case 18: return `直接命中回复 ${v}% 最大生命，每秒一次`
    case 19: return '异常触发概率翻倍'
    case 20: return `必定触发异常，同系触发间隔内直击伤害 +${calamityBonus * 100}%`
    case 21: return `每轮有 ${v}% 概率额外施放一次`
    case 22: return `全体同系出战元素伤害 +${v}%`
    default: throw Error('未知词条')
  }
}
