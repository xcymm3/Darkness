import { poisonLimit, poisonStrength, roman } from './growth.ts'
import { unlockAchievements } from './achievements.ts'
import type { LocalRankings } from './leaderboard.ts'
import { lit, legacyLit, legendaryUnlocked, improvedRoll, talentStats, type Talents } from './talents.ts'
import { aspect, calamityBonus, rolledTrait, imprintExclusions, excludeFamilies, qualityRoll, traitPool, traitRoll, syncForm } from './growth.ts'
export { rarities } from './growth.ts'
import config from '../catalog/garden.json' with { type: 'json' }
import content from '../catalog/items.json' with { type: 'json' }
import { parseCatalog } from '../catalog/parseCatalog.ts'
export const cfg = parseCatalog(config)
export const { preparation: rules } = cfg
export const elements = ['火', '冰', '电', '毒', '风', '暗']
export const reelNames = [...elements, '万能', '污染·裂痕', '污染·枯骨']
export const WILD = elements.length
export const enemies = [...content.enemies, '小芽', '宝箱']
export const boosts = Object.fromEntries(
  content.boosts.map(([id, name, quality, desc]) => [
    id!,
    {
      name: name!,
      gold: quality === '金',
      family: id![0] === 'W' ? '中奖流' : id![0] === 'P' ? '养成' : '经济流',
      desc: desc!,
    },
  ]),
)
export const gears = Object.fromEntries(
  content.gear.map(([id, name, cost, desc, family]) => [
    id!,
    {
      name: name!,
      price: Number(cost),
      tier: rules.prices.findIndex((limit) => Number(cost) <= limit),
      family: family!,
      unique: true,
      desc: desc!,
    },
  ]),
)
export const routes = content.routes
export const types = ['火弹', '环绕冰球', '激光', '毒瓶', '风刃', '黑猫使魔']
export const statsFor = (t: number, route = -1, level = 1): Gem['stats'] => [
  [10, 10, 14, 5, route < 0 && level === 1 ? 3 : 3.5, 12][t]!,
  [0.9, 0.6, 0.9, 1, 0.28, 0.7][t]!,
  12,
  170,
]
export type Trait = { bind: number; q: number; kind: number; v?: number; p?: number } // Only -1 is valid after migrating legacy team bonuses.
export type Gem = {
  quality: number
  xp: number
  mixedFeed?: true
  evolution: number
  bonusTrait?: true
  legacySkipped?: number // Already completed levels that did not award traits in older runs.
  legacyHalf?: true // Preserve an earned pre-migration 5% buff until the next full level.
  advanced?: boolean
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
  eliteGold?: number
  boxGold: number
  interest: number
  clearGold?: number
  departureGold?: number
  spins: number
  fusions: number
  prepMs: number
}
export type Mode = 'prologue' | 'campaign' | 'classic'
export const modeName = (mode?: Mode) =>
  mode === 'campaign' ? '正式战役' : mode === 'prologue' ? '序章' : '原版庭园'
export const WAVE_REWARD = 25
export const MID_BOSS_REWARD = 80
export const CAMPAIGN_HEALTH = 1.25
export const difficulties = ['初月', '金痕', '暴君', '血潮', '金潮', '永夜']
export const validDifficulty = (n: number) => Number.isInteger(n) && n >= 0 && n <= 5
type Stage = { mode?: Mode; difficulty?: number }
export const WAVE_LIMIT = 20
// The old ten-wave target belongs only to finished runs, never a resumed battle.
export const waveLimit = (s: Stage | Report) => 'end' in s ? s.limit ?? WAVE_LIMIT : WAVE_LIMIT
export function stageName(s: Stage) {
  const n = s.difficulty ?? 0
  if (s.mode !== 'campaign' || !validDifficulty(n)) return modeName(s.mode)
  return '难度 ' + n + ' · ' + difficulties[n]
}
export const isBossWave = (wave: number) => wave === 10 || wave === WAVE_LIMIT
export function challenge(difficulty: number) {
  return {
    elitePercent: difficulty >= 4 ? 5 : difficulty >= 1 ? 2.5 : 0,
    bossMultiplier: difficulty >= 2 ? 2 : 1,
    healthMultiplier: (difficulty >= 3 ? 1.3 : 1) * (difficulty >= 5 ? 2 : 1),
  }
}
export function eliteChance(s: Stage, wave: number) {
  if (s.mode !== 'campaign') return 0
  return challenge(s.difficulty ?? 0).elitePercent * (wave === 12 ? 2 : 1)
}
export const EMPRESS_BARS = [0, 200000, 250000, 150000] as const
export const EMPRESS_HP = EMPRESS_BARS.reduce<number>((sum, hp) => sum + hp, 0)
// Boss budgets are independent of ordinary monster HP and never scale with the player's damage.
export function bossMaxHP(s: Stage, wave: number) {
  const finale = wave === WAVE_LIMIT
  if (!finale && s.mode === 'prologue') return wave === 3 ? 600 : 14500
  if (!finale && s.mode !== 'campaign') return cfg.boss.hp
  const rule = challenge(s.difficulty ?? 0)
  const budget = finale ? EMPRESS_HP : 42000
  return Math.round(budget * rule.bossMultiplier * rule.healthMultiplier)
}
export type Report = {
  withdrawn?: true
  unlocked?: string[]
  limit?: 10 | 20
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
  study?: import('./playtest.ts').Study
  // Only an explicit player choice advances this counter. Old saves have no choice.
  sharingChoice?: { revision: number; enabled: boolean }
  sync?: boolean // device preference, excluded from the cloud envelope
  talents?: Talents
  rankings?: LocalRankings
  achievements?: string[]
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
export function recordClear(p: Profile, result: Pick<Report, 'limit' | 'mode' | 'difficulty' | 'end' | 'done'>) {
  const level = result.difficulty ?? 0
  if (
    result.mode === 'campaign' &&
    result.end === '胜利' &&
    validDifficulty(level) &&
    result.done === waveLimit(result) &&
    !p.clearedDifficulties.includes(level)
  )
    p.clearedDifficulties.push(level)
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
  firstWin?: true
  amount: number
  coins: number
}
export type Run = {
  talents?: Talents
  // Absolute HP carried from the last clear. Old checkpoints and fresh runs start full.
  remainingHP?: number
  elementVersion: 2 | 3 | 4 | 5 | 6 | 7
  boostVersion?: 2 | 3
  fortunes?: number[]
  tarotRefreshes?: number
  departureGold?: number
  omenProgress?: number
  blessings?: {
    half?: boolean; free?: boolean; loss?: boolean; combo?: boolean; key?: boolean
    etched?: boolean; rewritten?: number; copies?: Trait[]; copied?: number; refunds?: number[]
    fed?: true; winner?: true
    firstGem?: boolean; firstCommon?: boolean
  }
  feeding?: { base: number; parts: number[] }
  evolution?: { id: number; pureFrom?: number; level?: number; rewritten?: true; choices: [Trait, Trait] | [Trait, Trait, Trait] }
  difficulty: number
  mode: Mode
  guide?: { version?: 2 | 3; cursor: number; bench: [number, number, number, ...number[]] }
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
  partnerProgress?: number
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
            'thirdTrait',
            'secondAff',
            'partner',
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
export function start(seed: number, id = String(seed), mode: Mode = 'classic', difficulty = 0, tree?: Talents): Run {
  if (!validDifficulty(difficulty) || (mode !== 'campaign' && difficulty !== 0)) throw Error('难度无效')
  const talents: Talents | undefined = mode === 'campaign' && tree && (Array.isArray(tree) ? tree : tree.paths).some(Boolean) ? structuredClone(tree) : undefined
  const bonus = talentStats(talents ? { talents } : {})
  return {
    ...(talents ? { talents } : {}),
    mode,
    elementVersion: 7,
    boostVersion: 3,
    difficulty,
    ...(mode === 'prologue' ? { guide: { version: 3 as const, cursor: 0, bench: [0, 0, 0] as [number, number, number] } } : {}),
    id,
    seed,
    rng: {},
    phase: 'prep',
    done: 0,
    serial: 0,
    slots: Array(bonus.slots).fill(null),
    tray: [],
    bag: Array(rules.capacity).fill(null),
    gold: rules.firstCost + bonus.opening,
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
// Legacy animation fixtures may provide a route without a progression descriptor.
export const advanced = (g: Pick<Gem, 'advanced' | 'l'>) => g.advanced ?? g.l >= 4
export const skill = (g: Gem) =>
  g.advanced !== undefined
    ? aspect(g).name
    : g.route < 0
      ? types[g.t]!
      : routes[g.t * 4 + g.route]![advanced(g) ? 1 : 0]!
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
const formIndex = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) =>
  g.route < 0 ? 0 : 1 + 2 * g.route + Number(advanced(g))
export const fireForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => fireForms[formIndex(g)]!
export const iceForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => iceForms[formIndex(g)]!
export const voltForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => voltForms[formIndex(g)]!
export const poisonForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => poisonForms[formIndex(g)]!
export const windForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => windForms[formIndex(g)]!
export const shadowForm = (g: Pick<Gem, 'route' | 'l' | 'advanced'>) => shadowForms[formIndex(g)]!
export const label = (g: Gem | null | undefined) => (g ? skill(g) + ' ' + roman(g.l) : '空槽')
export const find = (s: Run, id: number) =>
  [...s.slots, ...s.bag, ...s.tray].find((g) => g?.id === id) ?? null
export const crystals = (done: number) =>
  done > 10 ? 40 + (done - 10) * 4 : [0, 1, 2, 4, 6, 9, 12, 16, 20, 25, 40][done]!
export const retiredBoosts: Record<string, string> = {
  E4: '原物奉还',
  Q1: '黄金时代',
  Q2: '命运馈赠',
  Q3: '天生优越',
  Q4: '幸运双生',
  Q5: '优胜劣汰',
}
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
      limit: WAVE_LIMIT,
      done: s.done,
      reward,
      first,
      at,
      waves: s.waves,
      cards: s.cards,
      cardNames: s.cards.map((id) => boosts[id]?.name ?? retiredBoosts[id] ?? '旧版强化'),
      gear: s.owned,
      lost: s.lost,
    } satisfies Report,
    ...p.reports,
  ].slice(0, 10)
  recordClear(p, p.reports[0]!)
  unlockAchievements(p, p.reports[0]!)
  p.active = null
  p.ending = true
}
// Preserve the original random streams for ongoing runs. Microglow needs tenths of a percent.
function rollRarity(s:Run, key:string, isTrait:boolean) {
  if (!s.talents && (isTrait || !has(s, 'P5'))) return (isTrait ? traitRoll : qualityRoll)(rand(s,key))
  const roll = lit(s,1,0) ? rand(s,key,1000) : rand(s,key) * 10
  return improvedRoll(s,roll,isTrait)
}
export function trait(s: Run, exclude: number[] = [], key = 'aff', floor = 0): Trait {
  exclude = excludeFamilies(exclude)
  // Reroll unavailable rarities, preserving the odds among the remaining ones.
  if (exclude.length && !traitPool.some((p,q) => (q < 3 || legendaryUnlocked(s)) && p.some(k => !exclude.includes(k))))
    throw Error('没有可选词条')
  if (floor && !traitPool.slice(floor, legendaryUnlocked(s) ? 4 : 3).some(p => p.some(k => !exclude.includes(k)))) floor = 0
  let q, pool
  do {
    q = Math.max(floor, rollRarity(s,key,true))
    if (floor && !traitPool[q]!.some(k => !exclude.includes(k))) {
      q = traitPool.findIndex((p,i) => i >= floor && p.some(k => !exclude.includes(k)))
    }
    pool = traitPool[q]!.filter((k) => !exclude.includes(k))
  } while (!pool.length)
  const kind = pool[rand(s, key, pool.length)]!
  return rolledTrait(kind, (n) => rand(s, key, n))
}
export function make(s: Run, t: number, options: { route?: number; quality?: number } = {}): Gem {
  let quality =
    options.quality ??
    (options.route === undefined
      ? rollRarity(s,'quality',false)
      : Number(options.route >= 0))
  let twin = quality >= 2 && lit(s,1,2)
  if (options.route === undefined && (legacyLit(s,1,4) || legacyLit(s,1,5))) {
    const flags = s.blessings ??= {}
    const qualityPath = legacyLit(s,1,4)
    const limit = qualityPath ? 5 : 3
    const extra = qualityPath ? quality === 0 && !flags.firstCommon && legacyLit(s,1,7) :
      !flags.firstGem && legacyLit(s,1,9)
    flags.firstGem = true
    if (!quality) flags.firstCommon = true
    s.omenProgress = (s.omenProgress ?? 0) + 1 + Number(extra)
    if (s.omenProgress >= limit) {
      s.omenProgress -= limit
      if (qualityPath) quality = Math.max(quality, legacyLit(s,1,6) && rand(s,'quality') < 25 ? 2 : 1)
      else twin = true
    }
  }
  const g: Gem = {
    id: ++s.serial,
    t,
    l: 1,
    xp: 0,
    quality,
    evolution: -1,
    route: -1,
    lock: false,
    stats: statsFor(t),
    aff: [trait(s)],
  }
  const pair = talentStats(s).pair
  if (twin || (pair && rand(s, 'secondAff') < pair)) {
    g.bonusTrait = true
    const first = g.aff[0]!.kind
    const blocked = imprintExclusions(new Set([first]), [first])
    // A guaranteed proc must not cancel the first trait on the same drop.
    if (first === 2) blocked.push(11)
    if (first === 4 || first === 19) blocked.push(20)
    g.aff.push(trait(s, blocked, 'secondAff', legacyLit(s,1,8) ? 1 : 0))
  }
  if (options.route !== undefined && options.route >= 0) {
    g.route = options.route
    g.stats = statsFor(t, g.route)
  } else syncForm(g)
  return g
}
export const familiarCount = (g: Gem) => (g.t !== 5 ? 0 : g.route === 0 ? (advanced(g) ? 5 : 3) : 1)
export function familiarBonus(s: Run) {
  const count = s.slots.reduce((total, g) => total + (g ? familiarCount(g) : 0), 0)
  return { count, percent: Math.min(80, count * 8) }
}
export const REFUNDED_NUDGES = 2
export const GOLD_REWARD_COST = 100
export const TRAVEL_GOLD = 30
export const PARTNER_TARGET = 5
export const FEAST_MIN = 4
export const crownStacks = (s: Run) => (own(s, 'B7') ? Math.min(50, Math.floor(s.gold / 15)) : 0)
export const BASE_HP = 300
export const maxHealth = (s: Run) => (BASE_HP + (lit(s,0,0) ? 100 : 0)) * (100 + talentStats(s).hp + 30 * own(s, 'H1') + 50 * own(s, 'H3')) / 100
export function departureHealth(s: Run) {
  const max = maxHealth(s)
  return own(s, 'H1') ? max : Math.min(s.remainingHP ?? max, max)
}
export const interestGold = (gold: number) => Math.min(100, Math.floor(gold / 4))
export const lowBalanceReward = (gold: number) => gold < 100 ? 20 : 0

// Only unlocked slots count as vacancies. Count each same-school ally including the bearer.
export function formation(s: Run) {
  const team = s.slots.filter((x): x is Gem => !!x)
  const colors = new Set(team.map((x) => x.t)).size
  return { team, colors, vacancies: s.slots.length - team.length }
}
export const levelPower = (level: number) => level <= 4 ? 1 + (level - 1) * 1.25 : 4.75 + (level - 4) * 0.75
export function build(s: Run, g: Gem) {
  const { team, colors, vacancies } = formation(s)
  const talents = talentStats(s)
  // Rolled values use display units. Convert percentage points once at build time.
  const value = (kind: number) => g.aff.reduce((n, a) => n + (a.kind === kind ? a.v ?? 0 : 0), 0) / 100
  const penalty = (kind: number) => (g.aff.find((a) => a.kind === kind)?.p ?? 0) / 100
  const hasTrait = (kind: number) => g.aff.some((a) => a.kind === kind)
  const same = team.filter((x) => x.t === g.t)
  const party = team.flatMap((x) => x.aff)
  const aura = same.reduce((n, x) => n + (x.aff.find((a) => a.kind === 22)?.v ?? 0), 0) / 100
  const received = 1 + party.reduce((n, a) => n + (a.kind === 17 ? a.p ?? 0 : 0), 0) / 100
  const form = g.advanced === undefined ? undefined : aspect(g)
  const mode = form?.mode ?? 'normal'
  const pattern = form?.pattern ?? 'standard'
  const gear = (id: string) => own(s, id)
  const triple = colors === 3 ? gear('T1') : 0
  const main = g.t === s.slots[0]?.t && gear('T2')
  const pack = g.t === 5 && gear('F6') ? familiarBonus(s) : null
  const storm = g.t === 4 && gear('F5')
  const [atk, gap, chance, mult] = g.stats
  const crown = crownStacks(s) * 0.02
  const crit = hasTrait(11) ? 1 : Math.min(1,
    chance / 100 + (lit(s,0,2) ? 0.05 : 0) + value(2) + 0.15 * gear('G3') + 0.15 * gear('C1') + crown)
  const critMultiplier =
    mult / 100 + (legacyLit(s,0,6) ? 0.2 : 0) + (legacyLit(s,0,17) ? team.length * 0.05 : 0) +
    value(3) + 0.3 * gear('G3') + 0.8 * gear('C2') - value(11)
  const speed =
    (legacyLit(s,0,16) && g.id === s.slots[0]?.id ? 0.1 : 0) + (legacyLit(s,0,18) ? colors * 0.02 : 0) +
    talents.speed + value(1) + value(9) * colors + 0.2 * triple + 0.1 * same.length * gear('P1') +
    0.15 * gear('G2') + (storm ? 0.3 : 0)
  const boost =
    (legacyLit(s,0,14) ? team.length * 0.02 : 0) + talents.damage + value(0) + value(8) * same.length + value(17) + aura +
    0.4 * triple + 0.55 * vacancies * gear('G6') + crown + 0.2 * colors * gear('P2')
  // Multiplicative trade-offs keep the cost of 重炮 and 狂风 meaningful together.
  const rate = (1 + speed) * (1 - penalty(10)) * (1 + value(12)) * (main ? 0.75 : 1)
  const statusPower = 1 + value(15) + 0.5 * gear('A2')
  const guaranteed = hasTrait(20)
  const statusChance = guaranteed ? 1 : Math.min(1, (0.15 + value(4) + 0.2 * gear('A1')) * (hasTrait(19) ? 2 : 1))
  const burn = statusPower * (1 + gear('F1'))
  const shock = Math.min(1, 0.5 * statusPower)
  const status = {
    duration: [3, 2 * (1 + gear('F2')), shock, 5, 0, 3][g.t]!,
    strength: [
      0.05 * burn, Math.min(0.8, 0.5 * statusPower), shock,
      poisonStrength * statusPower, (storm ? 60 : 30) * statusPower, 0.2 * statusPower,
    ][g.t]!,
    // Per-tick flat burn, frost pulse, shock or one secondary wind collision.
    attackRatio: [0.5 * burn, 0.5 * statusPower, 1.5 * statusPower, 0, statusPower, 0][g.t]!,
    collision: storm ? 2 : 1,
    poisonLimit: poisonLimit * (1 + gear('F4')),
    cooldown: g.t === 3 ? 0.5 : 1,
    cap: g.t === 0 ? 3 * burn : 0,
  }
  const interval = (gap * (mode === 'rapid' ? 0.65 : 1)) / rate
  return {
    g,
    base:
      atk *
      (mode === 'heavy' ? 1.75 : mode === 'hunt' ? 1.65 : 1) *
      (1 + value(10)) * (1 - penalty(12)) *
      (1 + (pack?.percent ?? 0) / 100) *
      (levelPower(g.l) + (g.legacyHalf ? 0.4 : 0)) *
      (1 + 0.2 * gear('G1')),
    damage: (1 + boost) * (main ? 1.6 : 1) - 1,
    interval,
    // Add 100 percentage points to the same speed pool as other equipment.
    frenzyInterval: interval * (1 + speed) / (2 + speed),
    pattern,
    mode,
    // 狂怒 is a bonus per 1% HP lost. Combat multiplies by the missing fraction.
    wounded: value(5) * 100, full: value(6), execute: value(7), high: value(16),
    status, statusChance, statusPower, calamity: guaranteed ? calamityBonus : 0,
    received: received * (1 - 0.2 * gear('H3')),
    leech: value(18), echoChance: value(21),
    crit,
    mult: critMultiplier * (gear('C3') ? 2 : 1),
  }
}
export type Build = ReturnType<typeof build>
