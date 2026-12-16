import config from '../catalog/garden.json' with { type: 'json' }
import content from '../catalog/items.json' with { type: 'json' }
import { parseCatalog } from '../catalog/parseCatalog.ts'
export const cfg = parseCatalog(config)
export const { preparation: rules } = cfg
export const elements = ['火', '冰', '电', '毒', '风', '暗'],
  rarities = ['普通', '优秀', '稀有', '史诗', '传奇']
export const reelNames = [...elements, '万能', '污染·裂痕', '污染·枯骨']
export const WILD = elements.length
export const enemies = [...content.enemies, '小芽', '宝箱']
export const boosts = Object.fromEntries(
  content.boosts.map(([id, name, quality, desc]) => [
    id!,
    {
      name: name!,
      gold: quality === '金',
      family: id![0] === 'W' ? '中奖流' : id![0] === 'E' ? '经济流' : '品质流',
      desc: desc!,
    },
  ]),
)
export const gears = Object.fromEntries(
  content.gear.map(([id, name, rank, mode, desc]) => [
    id!,
    {
      name: name!,
      tier: ['普通', '稀有', '史诗', '传说'].indexOf(rank!),
      unique: mode === '唯一',
      desc: desc!,
    },
  ]),
)
export const routes = content.routes
export const types = ['火球', '冰锥', '落雷', '毒液', '风刃', '暗刺']
export type Trait = { bind: number; q: number; kind: number } // -1 自身、-2 全局，其余对应原元素
export type Gem = {
  id: number
  t: number
  l: number
  route: number
  lock: boolean
  stats: [number, number, number, number]
  aff: Trait[]
}
export type Item = { id: string; paid: number; wave: number }
export type WaveStats = {
  wave: number
  time: number
  kills: number
  children: number
  boxes: number
  boxDamage: number
  boxKinds: number[]
  best: number
  items: Record<string, number>
  bags: number
  income: number
  slots: string[]
  damage: number[]
  boss: number[]
  cause: string
  free: string[]
  bagGold: number
  boxGold: number
  interest: number
  spins: number
  fusions: number
  prepMs: number
}
export type Report = {
  id: string
  end: '胜利' | '阵亡' | '放弃'
  done: number
  reward: number
  first: boolean
  waves: WaveStats[]
  cards: string[]
  cardNames?: string[]
  gear: Item[]
  lost: number
  seed: number
  at: number
}
export type Profile = {
  version: 1
  rev: number
  receipt: string
  crystal: number
  grants: Record<string, number>
  won: boolean
  reports: Report[]
  active: Run | null
  ending: boolean
}
export const empty = (): Profile => ({
  version: 1,
  rev: 0,
  receipt: '',
  crystal: 0,
  grants: {},
  won: false,
  reports: [],
  active: null,
  ending: false,
})
export type Rescue = { board: number[]; bias: number; lock: number; free: boolean; cost: number }
export type Payline = {
  board: number[]
  lines: number[][]
  factor: number
  amount: number
  coins: number
}
export type Run = {
  id: string
  seed: number
  rng: Record<string, number>
  phase: 'fight' | 'choose' | 'prep' | 'rescue' | 'evolve'
  done: number
  serial: number
  slots: (Gem | null)[]
  bag: (Gem | null)[]
  gold: number
  cards: string[]
  options: string[]
  owned: Item[]
  stock: (string | null)[]
  locks: boolean[]
  refresh: number
  used: Record<string, number>
  boostVersion: 2
  reselect?: 'fight' | 'prep' | 'evolve' | 'rescue'
  spins: number
  total: number
  tickets: number
  freeNext: boolean
  wins: number
  bonusSpins: number
  board: number[]
  pending: Rescue | null
  product: number
  rounds: Payline[]
  fresh: number[]
  loss: number[]
  lost: number
  note: string
  waves: WaveStats[]
}
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
export function rand(s: Run, key: string, n = 100) {
  let x =
    s.rng[key] ??
    s.seed ^
      Math.imul(
        0x9e3779b9,
        1 +
          [
            'mob',
            'loot',
            'cards',
            'board',
            'proc',
            'aff',
            'merge',
            'shop',
            'battle',
            'chest',
            'prize',
          ].indexOf(key),
      )
  if (!x) x = 12345
  // xorshift32 在非零状态上循环，转成从 0 开始的等概率结果
  do {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    x >>>= 0
  } while (x > Math.floor(4294967295 / n) * n)
  s.rng[key] = x
  return (x - 1) % n
}
export function shuffle<T>(s: Run, key: string, list: T[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rand(s, key, i + 1)
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}
export function start(seed: number, id = String(seed)): Run {
  const fire: Gem = {
    id: 1,
    t: 0,
    l: 1,
    route: -1,
    lock: false,
    stats: [12, 2, 12, 170],
    aff: [{ kind: 0, q: 0, bind: 0 }],
  }
  return {
    id,
    seed,
    rng: {},
    phase: 'fight',
    done: 0,
    serial: 1,
    slots: [fire, null, null],
    bag: Array(rules.capacity).fill(null),
    gold: 0,
    cards: [],
    options: [],
    owned: [],
    stock: Array(3).fill(null),
    locks: Array(3).fill(false),
    refresh: 0,
    used: {},
    boostVersion: 2,
    spins: 0,
    total: 0,
    tickets: 0,
    freeNext: false,
    wins: 0,
    bonusSpins: 0,
    board: [],
    pending: null,
    product: 0,
    rounds: [],
    fresh: [],
    loss: [],
    lost: 0,
    note: '',
    waves: [],
  }
}
export const own = (s: Run, id: string) => s.owned.filter((o) => o.id === id).length
export const has = (s: Run, id: string) => s.cards.includes(id)
export const active = (a: Trait, t: number) => a.bind < 0 || a.bind === t
export const skill = (g: Gem) =>
  g.l < 3 || g.route < 0 ? types[g.t]! : routes[g.t * 3 + g.route]![g.l - 3]!
export const label = (g: Gem | null | undefined) => (g ? skill(g) + ' Lv.' + g.l : '空槽')
export const find = (s: Run, id: number) => [...s.slots, ...s.bag].find((g) => g?.id === id) ?? null
export const crystals = (done: number) => [0, 1, 2, 4, 6, 9, 12, 16, 20, 25, 40][done]!
export function end(p: Profile, result: Report['end'], at: number) {
  const s = p.active
  if (!s || Object.hasOwn(p.grants, s.id)) return
  const first = result === '胜利' && !p.won
  const reward = crystals(s.done) + (first ? 50 : 0)
  p.won ||= first
  p.grants[s.id] = reward
  p.crystal += reward
  p.reports = [
    {
      id: s.id,
      seed: s.seed,
      end: result,
      done: s.done,
      reward,
      first,
      at,
      waves: s.waves,
      cards: s.cards,
      cardNames: s.cards.map((id) => boosts[id]!.name),
      gear: s.owned,
      lost: s.lost,
    },
    ...p.reports,
  ].slice(0, 10)
  p.active = null
  p.ending = true
}
const values = [
  [[4, 6, 8, 12], [3, 5, 7, 10], [3, 5, 7, 10], [15, 25, 35, 50], [16, 8], [15]],
  [[2, 3, 5, 8], [2, 3, 5, 8], [2, 3, 5, 8], [10, 15, 25, 40], [10, 5], [10]],
  [[1, 1.5, 2.5, 4], [1, 1.5, 2.5, 4], [1, 1.5, 2.5, 4], [5, 8, 12, 20], [6, 5], [5]],
]
export function value(a: Trait, risk = false) {
  return values[Math.max(0, -a.bind)]![a.kind]![a.kind < 4 ? a.q : Number(risk)]!
}
export function describe(a: Trait, t: number) {
  const scope = a.bind === -2 ? '全体' : a.bind === -1 ? '自身' : elements[a.bind] + '系'
  const tag = ['伤害', '攻速', '暴击率', '暴击伤害', '伤害', '额外施放'][a.kind]
  return (
    (active(a, t) ? '' : '未激活 · ') +
    rarities[a.q] +
    ' ' +
    scope +
    tag +
    ' +' +
    value(a) +
    '%' +
    (a.kind === 4 ? ' / 受伤 +' + value(a, true) + '%' : '')
  )
}
// Bonus Lv.3 rewards use an isolated stream and the unmodified trait table.
function trait(s: Run, t: number, min = 0, prize = false): Trait {
  const key = prize ? 'prize' : 'aff'
  const scope = rand(s, key)
  const roll = rand(s, key) + (!prize && has(s, 'Q3') ? 5 : 0)
  const q = Math.max(
    min,
    !prize && has(s, 'Q1') ? 2 : 0,
    roll < 55 ? 0 : roll < 80 ? 1 : roll < 93 ? 2 : roll < 99 ? 3 : 4,
  )
  return {
    bind: scope < 55 ? t : scope < 90 ? -1 : -2,
    q,
    kind: q === 4 ? 5 : rand(s, key, q === 3 ? 5 : 4),
  }
}
export function make(s: Run, t: number, min = 0, prize = false): Gem {
  const r = (n: number) => rand(s, prize ? 'prize' : 'aff', n)
  const stats: Gem['stats'] = [
    t === 4 ? 4 : t === 5 ? 21 : 9 + r(7),
    t === 4 ? 0.36 : t === 5 ? 1.55 : (16 + r(9)) / 10,
    5 + r(16),
    140 + r(61),
  ]
  const aff = [trait(s, t, min, prize)]
  const extra = prize ? 8 : (has(s, 'Q2') && r(100) < 25 ? 1 : 0) + (has(s, 'Q5') ? 2 : 0)
  for (let i = 0; i < extra; i++) aff.push(trait(s, t, 0, prize))
  return { id: ++s.serial, t, l: prize ? 3 : 1, route: prize ? r(3) : -1, lock: false, stats, aff }
}
export function build(s: Run, g: Gem) {
  const global = s.slots.flatMap((x) => x?.aff.filter((a) => a.bind === -2) ?? [])
  const aff = [...global, ...g.aff.filter((a) => a.bind !== -2 && active(a, g.t))]
  const sum = (k: number) => aff.filter((a) => a.kind === k).reduce((v, a) => v + value(a), 0) / 100
  const [atk, gap, chance, mult] = g.stats
  const matched = s.slots.filter((o) => o?.t === g.t).length >= 2
  const atkSpeed = sum(1) + (matched ? 0.18 * own(s, 'T3') : 0)
  const damage =
    sum(0) +
    sum(4) +
    (new Set(s.slots.flatMap((x) => (x ? [x.t] : []))).size === 3 ? 0.2 * own(s, 'T4') : 0) +
    (own(s, 'B4') ? Math.min(0.3, Math.floor(s.gold / 10) / 100) : 0)
  return {
    g,
    base: atk * [0, 1, 2.2, 5, 12][g.l]!,
    damage,
    interval: Math.round((gap * 1e6) / (1 + atkSpeed)) / 1e6,
    crit: chance / 100 + sum(2),
    mult: mult / 100 + sum(3),
    extra: aff.filter((a) => a.kind === 5).map((a) => value(a)),
  }
}
export type Build = ReturnType<typeof build>
