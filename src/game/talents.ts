import type { Profile } from './state.ts'
import { qualityRates, traitRates } from './growth.ts'

export const branches = ['星辉', '战意', '命运', '铭文'] as const
export const cost = [3, 5, 8, 12, 16, 22, 30, 40, 50, 64]
export type Talents = [number, number, number, number]
export const unlit = (): Talents => [0, 0, 0, 0]
type Holder = { talents?: Talents }

// Each node describes one increment. Percentages move weight out of common
// without changing the proportions of the other rare grades.
type Bonus = 'rare' | 'epic' | 'legend' | 'hp' | 'damage' | 'speed' | 'slots'
  | 'opening' | 'wild' | 'discount' | 'gold' | 'draft' | 'traitRare' | 'traitEpic' | 'traitLegend' | 'pair'
type Node = [string, Bonus, number]
export const tree: Node[][] = [
  [
    ['微光', 'rare', 2], ['银露', 'rare', 2], ['星尘', 'epic', 1], ['夜露', 'rare', 2],
    ['彗星', 'legend', 1], ['幽光', 'epic', 1], ['星河', 'rare', 3], ['极光', 'epic', 2],
    ['月桂', 'rare', 3], ['日蚀', 'legend', 2],
  ],
  [
    ['血芽', 'hp', 3], ['锋芒', 'damage', 6], ['战鼓', 'speed', 5], ['第四星位', 'slots', 1],
    ['铁心', 'hp', 4], ['利刃', 'damage', 8], ['第五星位', 'slots', 1], ['狂热', 'speed', 7],
    ['不屈', 'hp', 5], ['第六星位', 'slots', 1],
  ],
  [
    ['启程', 'opening', 15], ['初占', 'discount', 1], ['逆位', 'wild', 1], ['金边', 'gold', 3],
    ['先知', 'draft', 1], ['星币', 'opening', 20], ['读心', 'discount', 2], ['镜面', 'wild', 1],
    ['黄昏', 'gold', 4], ['命运之轮', 'wild', 2],
  ],
  [
    ['细笔', 'traitRare', 3], ['刻痕', 'traitEpic', 1], ['复写', 'pair', 5], ['秘墨', 'traitRare', 4],
    ['金印', 'traitLegend', 1], ['双月', 'pair', 5], ['符文', 'traitEpic', 3], ['真名', 'traitRare', 5],
    ['圣印', 'traitLegend', 2], ['重奏', 'pair', 10],
  ],
]
export function benefit([, key, n]: Node) {
  const effects: Record<Bonus, string> = {
    rare: '稀有元素', epic: '史诗元素', legend: '传奇元素', hp: '生命上限', damage: '全体伤害',
    speed: '全体攻速', slots: '出战位', opening: '开局金币', wild: '每格额外万能概率',
    discount: '每轮首抽减费', gold: '金色强化概率', draft: '开局先选一次强化',
    traitRare: '稀有词条', traitEpic: '史诗词条', traitLegend: '传奇词条', pair: '初始双词条概率',
  }
  if (key === 'draft') return effects[key]
  return effects[key] + ' +' + n + (['opening', 'hp', 'slots', 'discount'].includes(key) ? '' : '%')
}
export const validTree = (v: unknown): v is Talents =>
  Array.isArray(v) && v.length === tree.length &&
  [...v].every(n => Number.isInteger(n) && n >= 0 && n <= cost.length)
export function talentStats(s: Holder) {
  const sum: Record<Bonus, number> = {
    rare: 0, epic: 0, legend: 0, hp: 0, damage: 0, speed: 0, slots: 3,
    opening: 0, wild: 0, discount: 0, gold: 0, draft: 0, traitRare: 0, traitEpic: 0, traitLegend: 0, pair: 0,
  }
  s.talents?.forEach((rank, b) => {
    for (let i = 0; i < rank; i++) {
      const [, key, n] = tree[b]![i]!
      sum[key] += n
    }
  })
  return { ...sum, damage: sum.damage / 100, speed: sum.speed / 100 }
}
export function rarityWeights(s: Holder, trait: boolean) {
  const a = talentStats(s)
  const base = trait ? traitRates : qualityRates
  const inc = trait ? [a.traitRare, a.traitEpic, a.traitLegend] : [a.rare, a.epic, a.legend]
  return [base[0]! - inc[0]! - inc[1]! - inc[2]!, ...inc.map((n, i) => base[i + 1]! + n)]
}
export const improvedRoll = (s: Holder, n: number, trait: boolean) =>
  rarityWeights(s, trait).findIndex(rate => (n -= rate) < 0)

export function invest(p: Profile, branch: number, rank: number) {
  const t = p.talents ?? unlit()
  const price = cost[rank]
  if (p.active || !Number.isInteger(branch) || !Number.isInteger(rank) ||
      t[branch] !== rank || !price || price > p.crystal) throw Error('无法点亮此星位')
  p.crystal -= price
  t[branch] = rank + 1
  p.talents = t
}
export function spent(p: Holder) {
  return (p.talents ?? unlit()).reduce((v, n) => v + cost.slice(0, n).reduce((a, b) => a + b, 0), 0)
}
export function respec(p: Profile) {
  if (p.active) throw Error('本局结束后可重置天赋')
  p.crystal += spent(p)
  p.talents = unlit()
}
