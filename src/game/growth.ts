import type { Gem, Trait } from './state.ts'

export const rarities = ['普通', '稀有', '史诗', '传奇']
export const qualityRates = [87, 9, 3, 1]
export function qualityRoll(n: number) {
  return qualityRates.findIndex((rate) => (n -= rate) < 0)
}
export const traitRoll = (n: number) => (n < 75 ? 0 : n < 95 ? 1 : 2)
// The early milestones still cost 2, 6 and 18. From Lv.4 the next
// imprint costs 20 XP. Keep this tail linear, including for large feeds.
const lateCost = 20
export const costFor = (level: number) => (level >= 4 ? lateCost : [0, 2, 6, 18][level]!)
const totalXP = (g: Gem) => (g.l < 4 ? [0, 1, 3, 9][g.l]! : 27 + (g.l - 4) * lateCost) + g.xp
// Lv.1 always gives one. A developed material returns two thirds of
// its invested XP including the leftover, rounded down once.
export const yieldXP = (g: Gem) => (g.l === 1 ? 1 : Math.floor((totalXP(g) * 2) / 3))
export const lossXP = (g: Gem) => totalXP(g) - yieldXP(g)
export function growth(g: Gem, gain = 0) {
  let l = g.l,
    xp = g.xp + gain
  while (l < 4 && xp >= costFor(l)) {
    xp -= costFor(l)
    l++
  }
  if (l >= 4) {
    l += Math.floor(xp / lateCost)
    xp %= lateCost
  }
  return { l, xp }
}
export function progress(g: Gem) {
  return '经验 ' + g.xp + '/' + costFor(g.l)
}
export const learnedLevel = (g: Gem) => g.aff.length + (g.legacySkipped ?? 0)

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
    line(10, 0.9, form('火弹', 0), form('三重火弹', 1), form('追踪火弹', 0, 'hunt')),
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
    line(5, 1, form('毒瓶', 0), form('多重毒瓶', 1), form('致命毒素', 4)),
    line(7, 1.08, form('腐蚀毒池', 2), form('腐化大地', -2), form('双生毒池', 2, 'echo')),
    line(10, 0.84, form('瘟疫传播', 3), form('疫潮', 3, 'rapid'), form('毒性爆发', -4)),
    line(15, 0.78, form('黑死病', -3), form('群疫', -3, 'echo'), form('枯萎', -3, 'heavy')),
  ],
  [
    line(3, 0.28, form('风刃', 0), form('三重风刃', 1), form('风暴轨迹', -4, 'normal', 'trail')),
    line(7, 0.62, form('龙卷风', 2), form('双龙卷', 2, 'echo'), form('狂风', 2, 'rapid')),
    line(14, 0.58, form('风暴屏障', 3), form('暴风护盾', -3), form('重压风墙', 3, 'heavy')),
    line(11, 0.72, form('飓风天灾', -2), form('无尽飓风', -2, 'rapid'), form('裂空', -2, 'heavy')),
  ],
  [
    line(12, 0.7, form('黑猫使魔', 0), form('幽影猫群', 1), form('夜猎黑猫', 0, 'rapid')),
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
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12],
]
// Prefer unowned kinds. Once fewer than three remain, fill the other
// slots with stackable bonuses only. Unique effects such as guaranteed
// criticals cannot be repeated, and each offer has three distinct cards.
const repeatable = [0, 1, 3, 4, 8, 9]
const kinds = traitPool.flat()
export function imprintExclusions(known: Set<number>, offered: number[]) {
  const fresh = kinds.some((k) => !known.has(k) && !offered.includes(k))
  return kinds.filter((k) => offered.includes(k) || (fresh ? known.has(k) : !repeatable.includes(k)))
}
export function validImprints(aff: Trait[], choices: Trait[]) {
  const known = new Set<number>()
  for (const a of aff) {
    if (known.has(a.kind) && (known.size < kinds.length - 2 || !repeatable.includes(a.kind))) return false
    known.add(a.kind)
  }
  const offered: number[] = []
  for (const a of choices) {
    if (imprintExclusions(known, offered).includes(a.kind)) return false
    offered.push(a.kind)
  }
  return true
}
const descriptions = [
  '自身伤害 +8%',
  '自身攻速 +8%',
  '自身暴击率 +5%',
  '自身暴击伤害 +25%',
  '全体伤害 +4%',
  '每损失 1% 生命，自身伤害 +1%',
  '满血时自身伤害 +40%',
  '目标生命低于 30% 时自身伤害 +80%',
  '每个同系出战元素使自身伤害 +15%',
  '每种出战系别使自身攻速 +12%',
  '自身攻击 ×2.8，攻速减半',
  '自身必定暴击，攻速降低 25%',
  '每三轮攻击中的第三轮伤害 ×3',
]
export const traitText = (a: Trait) => descriptions[a.kind]!
export const validTrait = (a: Trait) =>
  !!a && !!traitPool[a.q]?.includes(a.kind) && a.bind === (a.kind === 4 ? -2 : -1)
