import config from '../catalog/garden.json' with { type: 'json' }
import content from '../catalog/items.json' with { type: 'json' }
import { parseCatalog } from '../catalog/parseCatalog.ts'
export const cfg = parseCatalog(config)
export const { preparation: rules } = cfg
export const elements = ['火', '冰', '电', '毒', '风', '暗'],
  rarities = ['普通', '金色']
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
export const types = ['火球', '双冰球', '激光', '毒瓶', '风刃', '黑猫使魔']
export const statsFor = (t: number, route = -1, level = 1): Gem['stats'] => [
  [10, 10, 14, 5, route < 0 && level === 1 ? 3 : 3.5, 12][t]!,
  [0.9, 0.6, 0.9, 1, 0.28, 0.7][t]!,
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
  bonusGold: number
  missed: number
  income: number
  slots: string[]
  damage: number[]
  boss: number[]
  cause: string
  mobGold: number
  boxGold: number
  interest: number
  spins: number
  fusions: number
  prepMs: number
}
export type Mode = 'prologue' | 'campaign' | 'classic'
export const modeName = (mode?: Mode) =>
  mode === 'campaign' ? '正式战役' : mode === 'prologue' ? '序章' : '原版庭园'
export const CAMPAIGN_HEALTH = 1.25
export const difficulties = ['初月', '金痕', '暴君', '血潮', '金潮', '永夜']
export const validDifficulty = (n: number) => Number.isInteger(n) && n >= 0 && n <= 5
type Stage = { mode?: Mode; difficulty?: number }
export const waveLimit = (s: Stage) => s.mode === 'campaign' && s.difficulty === 5 ? 20 : 10
export function stageName(s: Stage) {
  const n = s.difficulty ?? 0
  if (s.mode !== 'campaign' || !validDifficulty(n)) return modeName(s.mode)
  return '难度 ' + n + ' · ' + difficulties[n]
}
export const isBossWave = (wave: number) => wave === 10 || wave === 20
export function challenge(difficulty: number) {
  return {
    elitePercent: difficulty >= 4 ? 5 : difficulty >= 1 ? 2.5 : 0,
    bossMultiplier: difficulty >= 2 ? 3 : 1,
    healthMultiplier: difficulty >= 3 ? 1.3 : 1,
  }
}
export type Report = {
  difficulty?: number
  mode?: Mode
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
  tutorialSeen: boolean
  crystal: number
  grants: Record<string, number>
  won: boolean
  clearedDifficulties: number[]
  reports: Report[]
  active: Run | null
  ending: boolean
}
// Keep wins outside the ten-report history. Old high-level victories only count
// towards the next tier after any earlier gaps have been cleared.
export function unlockedDifficulty(p: Profile) {
  const first = difficulties.findIndex((_, i) => !p.clearedDifficulties.includes(i))
  return first < 0 ? difficulties.length - 1 : first
}
export function canLaunch(p: Profile, level: number) {
  return validDifficulty(level) && level <= unlockedDifficulty(p)
}
export function recordClear(p: Profile, result: Pick<Report, 'mode' | 'difficulty' | 'end' | 'done'>) {
  const level = result.difficulty ?? 0
  if (
    result.mode === 'campaign' && result.end === '胜利' && validDifficulty(level) &&
    result.done === waveLimit(result) && !p.clearedDifficulties.includes(level)
  ) p.clearedDifficulties.push(level)
}
export type PrologueSetting = 'auto' | 'on' | 'off'

// Older builds let players start a campaign without completing the tutorial.
// An unfinished run or a previous settlement also counts as having played.
export function nextMode(p: Profile, setting: PrologueSetting = 'auto'): 'prologue' | 'campaign' {
  if (setting === 'on') return 'prologue'
  if (setting === 'off') return 'campaign'
  return p.tutorialSeen || p.active || p.reports.length || p.won || Object.keys(p.grants).length
    ? 'campaign'
    : 'prologue'
}

export const empty = (): Profile => ({
  version: 2,
  rev: 0,
  receipt: '',
  tutorialSeen: false,
  crystal: 0,
  grants: {},
  won: false,
  clearedDifficulties: [],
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
  difficulty: number
  mode: Mode
  guide?: { cursor: number; bench: [number, number, number] }
  id: string
  seed: number
  rng: Record<string, number>
  phase: 'fight' | 'choose' | 'prep'
  done: number
  serial: number
  slots: (Gem | null)[]
  bag: (Gem | null)[]
  tray: Gem[]
  gold: number
  carry: number
  compassTenths: number
  cards: string[]
  options: string[]
  owned: Item[]
  stock: (string | null)[]
  locks: boolean[]
  refresh: number
  spins: number
  total: number
  nudges: number
  netSpent: number
  board: number[]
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
            'quality',
            'elite',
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
export function start(seed: number, id = String(seed), mode: Mode = 'classic', difficulty = 0): Run {
  if (!validDifficulty(difficulty) || (mode !== 'campaign' && difficulty !== 0))
    throw Error('难度无效')
  return {
    mode,
    difficulty,
    ...(mode === 'prologue' ? { guide: { cursor: 0, bench: [0, 0, 0] as [number, number, number] } } : {}),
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
    carry: 0,
    compassTenths: 0,
    cards: [],
    options: [],
    owned: [],
    stock: Array(3).fill(null),
    locks: Array(3).fill(false),
    refresh: 0,
    spins: 0,
    total: 0,
    nudges: 0,
    netSpent: 0,
    board: [],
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
// 特殊路线随金色品质生成，升到四级时沿用同一条路线的进阶形态。
export const isGold = (g: Gem) => g.route >= 0
export const skill = (g: Gem) => (!isGold(g) ? types[g.t]! : routes[g.t * 4 + g.route]![g.l === 4 ? 1 : 0]!)
// Base, then one pair per route in catalog order (gold, level four).
export const fireForms = [
  'ember',
  'triple',
  'salvo',
  'burst',
  'chain',
  'rain',
  'meteor',
  'breath',
  'inferno',
] as const
export type FireForm = (typeof fireForms)[number]
export const iceForms = [
  'twins',
  'six',
  'halo',
  'ring',
  'domain',
  'nova',
  'zero',
  'rebound',
  'storm',
] as const
export type IceForm = (typeof iceForms)[number]
export const voltForms = [
  'laser',
  'trident',
  'web',
  'pierce',
  'erase',
  'chain',
  'infinite',
  'bolt',
  'judgment',
] as const
export type VoltForm = (typeof voltForms)[number]
export const poisonForms = [
  'vial',
  'brew',
  'deluge',
  'acid',
  'blight',
  'plague',
  'pestilence',
  'venom',
  'rupture',
] as const
export type PoisonForm = (typeof poisonForms)[number]
export const windForms = [
  'blade',
  'flight',
  'squall',
  'twister',
  'hurricane',
  'barrier',
  'aegis',
  'step',
  'wake',
] as const
export type WindForm = (typeof windForms)[number]
export const shadowForms = [
  'cat',
  'clowder',
  'parade',
  'wolf',
  'fenrir',
  'raven',
  'flock',
  'knight',
  'king',
] as const
export type ShadowForm = (typeof shadowForms)[number]
const formIndex = (g: Pick<Gem, 'route' | 'l'>) => (g.route < 0 ? 0 : 1 + 2 * g.route + Number(g.l === 4))
export const fireForm = (g: Pick<Gem, 'route' | 'l'>) => fireForms[formIndex(g)]!
export const iceForm = (g: Pick<Gem, 'route' | 'l'>) => iceForms[formIndex(g)]!
export const voltForm = (g: Pick<Gem, 'route' | 'l'>) => voltForms[formIndex(g)]!
export const poisonForm = (g: Pick<Gem, 'route' | 'l'>) => poisonForms[formIndex(g)]!
export const windForm = (g: Pick<Gem, 'route' | 'l'>) => windForms[formIndex(g)]!
export const shadowForm = (g: Pick<Gem, 'route' | 'l'>) => shadowForms[formIndex(g)]!
export const label = (g: Gem | null | undefined) => (g ? skill(g) + ' Lv.' + g.l : '空槽')
export const find = (s: Run, id: number) =>
  [...s.slots, ...s.bag, ...s.tray].find((g) => g?.id === id) ?? null
export const crystals = (done: number) =>
  done > 10 ? 40 + (done - 10) * 4 : [0, 1, 2, 4, 6, 9, 12, 16, 20, 25, 40][done]!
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
      mode: s.mode,
      difficulty: s.difficulty,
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
  recordClear(p, p.reports[0]!)
  p.active = null
  p.ending = true
}
export function value(a: Trait) {
  return a.bind >= 0 ? 4 : a.bind === -2 ? 1 : a.kind === 3 ? 10 : 2
}
export function traitName(a: Trait) {
  return (
    (a.bind === -2 ? '全体' : a.bind === -1 ? '自身' : elements[a.bind] + '系') +
    ['伤害', '攻速', '暴击率', '暴击伤害'][a.kind]
  )
}
function trait(s: Run, t: number, key: string): Trait {
  const scope = rand(s, key)
  const bind = scope < 55 ? t : scope < 90 ? -1 : -2
  return { bind, q: 0, kind: bind >= 0 ? 0 : rand(s, key, bind === -2 ? 2 : 4) }
}
export const goldRate = (s: Run) => 15 + (has(s, 'Q1') ? 10 : 0) + (has(s, 'Q5') ? 30 : 0)
export function make(
  s: Run,
  t: number,
  options: { route?: number; guaranteed?: boolean; prize?: boolean } = {},
): Gem {
  const { prize, guaranteed } = options
  const route = prize
    ? rand(s, 'prize', 4)
    : (options.route ?? (guaranteed || rand(s, 'quality') < goldRate(s) ? rand(s, 'quality', 4) : -1))
  const count = prize ? 9 : (route >= 0 ? 2 : 1) + Number(has(s, 'Q3') && rand(s, 'aff') < 25)
  return {
    id: ++s.serial,
    t,
    l: prize ? 3 : 1,
    route,
    lock: false,
    stats: statsFor(t, route, prize ? 3 : 1),
    aff: seq(count).map(() => trait(s, t, prize ? 'prize' : 'aff')),
  }
}
export const familiarCount = (g: Gem) => (g.t !== 5 ? 0 : g.route === 0 ? (g.l === 4 ? 5 : 3) : 1)
export const FREE_NUDGES = 2
export const GOLD_REWARD_COST = 200
export const crownStacks = (s: Run) => (own(s, 'B7') ? Math.min(50, Math.floor(s.gold / 50)) : 0)
export function build(s: Run, g: Gem) {
  const team = s.slots.filter((x): x is Gem => !!x)
  const colors = new Set(team.map((x) => x.t)).size
  const all = team.flatMap((x) => x.aff)
  const traits = [...all.filter((a) => a.bind === -2), ...g.aff.filter((a) => a.bind !== -2)]
  const sum = (k: number) => traits.reduce((n, a) => n + (a.kind === k ? value(a) / 100 : 0), 0)
  const gear = (id: string) => own(s, id)
  const triple = colors === 3 ? gear('T1') : 0
  const pair = colors === 2 && s.slots[0] ? gear('T2') : 0
  const support = g.t !== s.slots[0]?.t ? pair : 0
  const vacant = (3 - team.length) * gear('G6')
  const [atk, gap, chance, mult] = g.stats
  const speed =
    sum(1) +
    0.2 * triple +
    0.6 * support +
    0.2 * vacant +
    0.15 * gear('G2') +
    (g.t === 4 ? 0.4 * gear('F5') : 0)
  const boost = sum(0) + 0.35 * triple + 0.75 * vacant + crownStacks(s) * 0.02
  return {
    g,
    base:
      atk *
      (g.t === 5 && gear('F6')
        ? 1 + Math.min(0.8, team.reduce((n, x) => n + familiarCount(x), 0) * 0.08)
        : 1) *
      [0, 1, 2.15, 3.5, 8][g.l]! *
      (1 + 0.2 * gear('G1')),
    damage: (1 + boost) * (1 + 0.6 * pair - support) - 1,
    interval: gap / (1 + speed),
    crit: chance / 100 + sum(2) + 0.15 * gear('G3'),
    mult: mult / 100 + crownStacks(s) * 0.1 + sum(3) + 0.3 * gear('G3'),
  }
}
export type Build = ReturnType<typeof build>
