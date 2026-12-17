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
  content.gear.map(([id, name, cost, desc]) => [
    id!,
    {
      name: name!,
      price: Number(cost),
      tier: rules.prices.findIndex((limit) => Number(cost) <= limit),
      unique: true,
      desc: desc!,
    },
  ]),
)
export const routes = content.routes
export const types = ['火球', '双冰球', '激光', '毒瓶', '风刃', '暗刺']
export const statsFor = (t: number): Gem['stats'] => [
  [10, 10, 14, 5, 3.5, 20][t]!,
  [0.9, 0.6, 0.9, 1, 0.28, 0.72][t]!,
  12,
  170,
]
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
  vouchers: number
  killGold: number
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
  version: 2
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
  version: 2,
  rev: 0,
  receipt: '',
  crystal: 0,
  grants: {},
  won: false,
  reports: [],
  active: null,
  ending: false,
})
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
  phase: 'fight' | 'choose' | 'prep' | 'evolve'
  done: number
  serial: number
  slots: (Gem | null)[]
  bag: (Gem | null)[]
  tray: Gem[]
  gold: number
  vouchers: number
  choices: number[]
  cards: string[]
  options: string[]
  owned: Item[]
  stock: (string | null)[]
  locks: boolean[]
  refresh: number
  spins: number
  total: number
  freeNext: boolean
  wins: number
  bonusSpins: number
  board: number[]
  product: number
  rounds: Payline[]
  fresh: number[]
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
  return {
    id,
    seed,
    rng: {},
    phase: 'prep',
    done: 0,
    serial: 0,
    slots: [null, null, null],
    tray: [],
    bag: Array(rules.capacity).fill(null),
    gold: rules.firstCost,
    vouchers: 0,
    choices: [],
    cards: [],
    options: [],
    owned: [],
    stock: Array(3).fill(null),
    locks: Array(3).fill(false),
    refresh: 0,
    spins: 0,
    total: 0,
    freeNext: false,
    wins: 0,
    bonusSpins: 0,
    board: [],
    product: 0,
    rounds: [],
    fresh: [],
    lost: 0,
    note: '',
    waves: [],
  }
}
export const own = (s: Run, id: string) => s.owned.filter((o) => o.id === id).length
export const has = (s: Run, id: string) => s.cards.includes(id)
export const active = (a: Trait, t: number) => a.bind < 0 || a.bind === t
export const skill = (g: Gem) =>
  g.l < 3 || g.route < 0 ? types[g.t]! : routes[g.t * 4 + g.route]![g.l - 3]!
export const label = (g: Gem | null | undefined) => (g ? skill(g) + ' Lv.' + g.l : '空槽')
export const find = (s: Run, id: number) =>
  [...s.slots, ...s.bag, ...s.tray].find((g) => g?.id === id) ?? null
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
export const legends = ['双重施法', '极限超载', '玻璃大炮', '致命节奏', '奥术共鸣', '迅捷共鸣']
const effects = [
  '15%概率额外施放',
  '伤害+35%，间隔+15%',
  '伤害+30%，受伤+10%',
  '每第5轮必暴击',
  '全体伤害+8%',
  '全体攻速+8%',
]
export function value(a: Trait) {
  if (a.q === 4) return [15, 35, 30, 100, 8, 8][a.kind]!
  return (
    a.bind >= 0
      ? [4, 6, 8, 12]
      : a.bind === -2
        ? [1, 1.5, 2.5, 4]
        : a.kind === 3
          ? [10, 15, 25, 40]
          : [2, 3, 5, 8]
  )[a.q]!
}
export function traitName(a: Trait) {
  return (
    (a.bind === -2 ? '全体' : a.bind === -1 ? '自身' : elements[a.bind] + '系') +
    ['伤害', '攻速', '暴击率', '暴击伤害'][a.kind]
  )
}
export function describe(a: Trait, t: number) {
  return a.q === 4
    ? '★ ' + legends[a.kind] + ' · ' + effects[a.kind]
    : rarities[a.q] + ' ' + traitName(a) + ' +' + value(a) + '%'
}
export function inherit(s: Run, traits: Trait[], t: number, key = 'merge') {
  const kept = traits.filter((a) => a.q < 4 && active(a, t))
  let pool = traits.filter((a) => a.q === 4)
  for (let i = 0; i < 2 && pool.length; i++) {
    const a = pool[rand(s, key, pool.length)]!
    kept.push(a)
    pool = pool.filter((b) => b.kind !== a.kind)
  }
  return kept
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
  if (q === 4) return { bind: -1, q, kind: rand(s, key, 6) }
  const bind = scope < 55 ? t : scope < 90 ? -1 : -2
  return { bind, q, kind: bind >= 0 ? 0 : rand(s, key, bind === -2 ? 2 : 4) }
}
export function make(s: Run, t: number, min = 0, prize = false): Gem {
  const r = (n: number) => rand(s, prize ? 'prize' : 'aff', n)
  const stats = statsFor(t)
  const aff = [trait(s, t, min, prize)]
  const extra = prize ? 8 : (has(s, 'Q2') && r(100) < 25 ? 1 : 0) + (has(s, 'Q5') ? 2 : 0)
  for (let i = 0; i < extra; i++) aff.push(trait(s, t, 0, prize))
  return {
    id: ++s.serial,
    t,
    l: prize ? 3 : 1,
    route: prize ? r(4) : -1,
    lock: false,
    stats,
    aff: inherit(s, aff, t, prize ? 'prize' : 'aff'),
  }
}
export function build(s: Run, g: Gem) {
  const team = s.slots.filter((x): x is Gem => !!x)
  const colors = new Set(team.map((x) => x.t)).size
  const all = team.flatMap((x) => x.aff)
  const traits = [...all.filter((a) => a.bind === -2), ...g.aff.filter((a) => a.bind !== -2)]
  const sum = (k: number) =>
    traits.reduce((n, a) => n + (a.q !== 4 && a.kind === k ? value(a) / 100 : 0), 0)
  const hasLegend = (k: number) => Number(g.aff.some((a) => a.q === 4 && a.kind === k))
  const global = (k: number) => 0.08 * all.filter((a) => a.q === 4 && a.kind === k).length
  const gear = (id: string) => own(s, id)
  const triple = colors === 3 ? gear('T1') : 0
  const pair = colors === 2 && s.slots[0] ? gear('T2') : 0
  const support = g.t !== s.slots[0]?.t ? pair : 0
  const vacant = (3 - team.length) * gear('G6')
  const [atk, gap, chance, mult] = g.stats
  const speed =
    sum(1) +
    global(5) +
    0.2 * triple +
    0.6 * support +
    0.2 * vacant +
    0.15 * gear('G2') +
    (g.t === 4 ? 0.4 * gear('F5') : 0)
  const boost =
    sum(0) +
    global(4) +
    0.35 * hasLegend(1) +
    0.3 * hasLegend(2) +
    0.35 * triple +
    0.75 * vacant +
    Math.min(0.45, Math.floor(s.gold / 20) * 0.03) * gear('B3')
  return {
    g,
    base: atk * [0, 1, 2.15, 3.5, 8][g.l]! * (1 + 0.2 * gear('G1')),
    damage: (1 + boost) * (1 + 0.6 * pair - support) - 1,
    interval: (gap * (1 + 0.15 * hasLegend(1))) / (1 + speed),
    crit: chance / 100 + sum(2) + 0.15 * gear('G3'),
    mult: mult / 100 + sum(3) + 0.3 * gear('G3'),
    echo: !!hasLegend(0),
    rhythm: !!hasLegend(3),
    risk: 0.1 * hasLegend(2),
  }
}
export type Build = ReturnType<typeof build>
