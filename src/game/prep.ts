import { lit, legacyLit, talentStats } from './talents.ts'
import { MAX_LEVEL, MAX_TRAITS, rolledTrait, traitPool, growth, imprintExclusions, pureExclusions, learnedLevel, syncForm, costFor, yieldXP } from './growth.ts'
import {
  trait,
  start,
  boosts,
  find,
  gears,
  has,
  make,
  maxHealth,
  own,
  rand,
  rules,
  seq,
  WILD,
  REFUNDED_NUDGES,
  TRAVEL_GOLD,
  PARTNER_TARGET,
  FEAST_MIN,
  GOLD_REWARD_COST,
  elements,
} from './state.ts'
import type { Gem, Payline, Run, Trait } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (s: Run, id: string) => Math.round(gears[id]!.price * (lit(s,2,8) ? 75 : 100) / 100)
export const refund = (paid: number) => Math.round(paid * 0.2)

// Refunds can take progress below zero, so buying and selling cannot farm the same gold twice.
export function goldRuleRewards(s: Run, amount: number) {
  const rewards: Gem[] = []
  if (has(s, 'E5')) {
    s.netSpent += amount
    while (s.netSpent >= GOLD_REWARD_COST) {
      s.netSpent -= GOLD_REWARD_COST
      rewards.push(make(s, rand(s, 'prize', elements.length)))
    }
  }
  return rewards
}
function purchase(s: Run, cost: number) {
  s.gold -= cost
  const rewards = goldRuleRewards(s, cost)
  if (rewards.length) {
    s.tray.unshift(...rewards)
    s.fresh = rewards.map((g) => g.id)
    s.note = '黄金法则 ×' + rewards.length
  }
}
export function sell(s: Run, i: number) {
  const item = s.owned[i]
  check(s.phase === 'prep' && !s.evolution && item)
  const coins = refund(item.paid)
  s.gold += coins
  goldRuleRewards(s, -coins)
  s.owned.splice(i, 1)
  if (s.remainingHP !== undefined) s.remainingHP = Math.min(s.remainingHP, maxHealth(s))
}
const currentPrice = (s: Run) =>
  rules.firstCost + rules.costStep * s.spins - (s.spins ? 0 : talentStats(s).discount)
export const spinCost = (s: Run) => s.blessings?.free ? 0 : Math.max(0,currentPrice(s) - (s.blessings?.half ? 5 : 0))
// Settle the refund immediately, even if the player can't front the full price.
// Only the net cost is eligible for 失手返还 or 黄金法则.
export const nudgeRefund = (s: Run) => has(s, 'E3') && s.nudges < REFUNDED_NUDGES ? currentPrice(s) : 0
export const nudgeCost = (s: Run) => currentPrice(s) - nudgeRefund(s)
export const refreshesLeft = (s: Run) => s.done
  ? Math.max(0, (has(s, 'E6') ? 3 : 1) - s.refresh) : 0
const shelves = [
  [55, 30, 13, 2],
  [35, 35, 25, 5],
  [20, 35, 35, 10],
  [10, 25, 45, 20],
  [5, 15, 50, 30],
]
export function refill(s: Run, manual = true) {
  check(s.done > 0, '守住第一波后商店开放')
  if (manual) {
    check(
      s.phase === 'prep' && !s.evolution && !s.locks.every(Boolean) && refreshesLeft(s) > 0,
      '无法刷新',
    )
    s.refresh++
  }
  s.stock = s.stock.map((id, i) => (s.locks[i] ? id : null))
  stockOffers(s)
}
// Save migration replaces only discontinued offers, preserving sold-out slots.
export function stockOffers(s: Run, replace?: number[]) {
  const pool = Object.keys(gears).filter((id) => !own(s, id) && !s.stock.includes(id))
  const odds = shelves[Math.min(shelves.length - 1, Math.floor((s.done - 1) / 2))]!
  s.stock = s.stock.map((id, i) => {
    if (id || (replace && !replace.includes(i))) return id
    const weights = odds.map((n, i) => (pool.some((k) => gears[k]!.tier === i) ? n : 0))
    let roll = rand(
      s,
      'shop',
      weights.reduce((a, b) => a + b, 0),
    )
    const tier = weights.findIndex((n) => (roll -= n) < 0)
    const candidates = pool.filter((k) => gears[k]!.tier === tier)
    const key = candidates[rand(s, 'shop', candidates.length)]!
    pool.splice(pool.indexOf(key), 1)
    return key
  })
}
function shopOffer(s: Run, i: number) {
  check(s.done > 0, '守住第一波后商店开放')
  const id = s.stock[i]
  check(s.phase === 'prep' && !s.evolution && Number.isInteger(i) && id && gears[id] && !own(s, id))
  const cost = price(s, id)
  return { stock: i, id, cost }
}
export function buy(s: Run, i: number) {
  const { id, cost } = shopOffer(s, i)
  check(s.owned.length < 6, '装备栏已满，请先出售一件装备')
  check(s.gold >= cost, '金币不足')
  s.owned.push({ id, paid: cost, wave: s.done })
  purchase(s, cost)
  s.locks[i] = false
  s.stock[i] = null
}

// The opening draft is a single saved choice, never repeated on resume.
export function openRun(...args: Parameters<typeof start>) {
  const s = start(...args)
  if (talentStats(s).draft) offer(s)
  return s
}

// Odd waves offer a draft, even waves enter the same preparation without a draft.
export function offer(s: Run) {
  const bonus = talentStats(s)
  if (s.done === 0 && !bonus.draft) return
  if (s.done && s.done % 2 === 0) return beginPrep(s)
  drawOptions(s)
}
export function refreshes(s:Run) {
  return lit(s,2,1) ? 2 - (s.tarotRefreshes ?? 0) : 0
}
export function redraw(s:Run) {
  check(s.phase === 'choose' && refreshes(s) > 0)
  drawOptions(s, s.options)
  s.tarotRefreshes = (s.tarotRefreshes ?? 0) + 1
}
function drawOptions(s:Run, previous: string[] = []) {
  const bonus = talentStats(s)
  const pools = [[], []] as [string[], string[]]
  for (const [id, card] of Object.entries(boosts)) if (!has(s, id) && !previous.includes(id)) pools[card.gold ? 1 : 0].push(id)
  const goldSlot = !s.cards.length && lit(s,2,2) ? rand(s,'cards',3) : -1
  s.options = seq(3).map((i) => {
    const tier = i === goldSlot || rand(s, 'cards') < rules.goldChance + bonus.gold ? 1 : 0
    const pool = pools[tier].length ? pools[tier] : pools[1 - tier]!
    check(pool.length, '强化池不足')
    return pool.splice(rand(s, 'cards', pool.length), 1)[0]!
  })
  s.phase = 'choose'
}
export function choose(s: Run, id: string) {
  check(s.phase === 'choose' && boosts[id] && s.options.includes(id) && !has(s, id))
  s.cards.push(id)
  s.options = []
  beginPrep(s)
}
export function beginPrep(s: Run) {
  s.options = []
  s.phase = 'prep'
  delete s.blessings
  if (has(s, 'E7')) s.gold += TRAVEL_GOLD
  s.spins = s.refresh = s.nudges = 0
  s.fresh = []
  s.board = []
  s.rounds = []
  s.note = ''
  if (s.done) refill(s, false)
}
export const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]
// A wild may represent a different element on each crossing line.
// A line needs at least one real element and cannot include either pollutant.
export function lineType(board: number[], line: number[]) {
  let kind = -1
  for (const i of line) {
    const t = board[i]!
    if (t === WILD) continue
    if (!Number.isInteger(t) || t < 0 || t >= elements.length || (kind !== -1 && kind !== t)) return -1
    kind = t
  }
  return kind
}
export const matches = (board: number[]) => lines.filter((line) => lineType(board, line) >= 0)

export function reelWeights(s: Run) {
  const count = elements.length + (has(s, 'W5') ? 2 : 0)
  const focus = has(s, 'W4') ? s.slots.find((g) => g)?.t : undefined
  // 3(n-1) : (2n-3) : ... gives the focused symbol exactly 1.5/n, including pollution.
  return seq(count).map((t) => (focus === undefined ? 1 : t === focus ? 3 * (count - 1) : 2 * count - 3))
}
function drawSymbol(s: Run, weights = reelWeights(s)) {
  const total = weights.reduce((a, b) => a + b)
  const wild = talentStats(s).wild
  if (wild && rand(s, 'board') < wild) return WILD
  if (has(s, 'W1') && rand(s, 'board', 40) === 0) return WILD
  let r = rand(s, 'board', total)
  const index = weights.findIndex((weight) => (r -= weight) < 0)
  return index < elements.length ? index : index + 1
}
function canConverge(s: Run, board: number[], col: number) {
  const top = board[col]!
  return has(s, 'W3') && top < elements.length && top === board[col + 6] && board[col + 3] !== WILD
}
function converge(s: Run, board: number[], col: number) {
  if (canConverge(s, board, col) && rand(s, 'board', 4) < 3) board[col + 3] = board[col]!
}
function shiftColumn(before: number[], column: number, face: number, up:boolean) {
  const next = [...before]
  const entry = up ? column + 6 : column, exit = up ? column : column + 6
  next[exit] = before[column + 3]!
  next[column + 3] = before[entry]!
  next[entry] = face
  return next
}
// The price buys a fresh evaluation of every line touched by this column.
export function newNudgeLines(_before: number[], after: number[], column: number) {
  return matches(after).filter(
    (line) => line.some((i) => i % 3 === column),
  )
}
// Enumerate possible faces, never peek at or consume a future random number.
// Keep the moved cards on screen even when convergence might change the middle one.
const wildTop = (s: Run) => (s.nudges === 0 && legacyLit(s,2,5)) || (s.nudges === 1 && legacyLit(s,2,8))
export function nudgePreview(s: Run, column: number, up = false) {
  check(!up || lit(s,2,7), '需点亮倒悬')
  check(s.board.length === 9 && [0, 1, 2].includes(column), '请先抽奖一次')
  const board = shiftColumn(s.board, column, -1, up)
  const faces = seq(elements.length)
  if (has(s, 'W5')) faces.push(WILD + 1, WILD + 2)
  if (has(s, 'W1') || has(s, 'W8') || talentStats(s).wild) faces.push(WILD)
  if (wildTop(s)) faces.splice(0, faces.length, WILD)
  const outcomes: number[][][] = []
  for (const face of faces) {
    const next = shiftColumn(s.board, column, face, up)
    outcomes.push(newNudgeLines(s.board, next, column))
    if (canConverge(s, next, column) && next[column + 3] !== face) {
      next[column + 3] = face
      outcomes.push(newNudgeLines(s.board, next, column))
    }
  }
  const certain = lines.filter((line) => outcomes.every((wins) => wins.includes(line)))
  const possible = lines.filter(
    (line) => !certain.includes(line) && outcomes.some((wins) => wins.includes(line)),
  )
  if (wildTop(s)) board[column] = WILD
  return { board, certain, possible }
}
export function rollBoard(s: Run, first: boolean, fixture?: number[]) {
  const weights = reelWeights(s)
  const board = seq(9).map((i) =>
    i === 4 && first && (has(s, 'W2') || legacyLit(s,2,4)) ? WILD : (fixture?.[i] ?? drawSymbol(s, weights)),
  )
  if (has(s, 'W7') && rand(s, 'board') < 40) board[[0, 2, 6, 8][rand(s, 'board', 4)]!] = WILD
  const corner = () => {
    const options = [0,2,6,8].filter(i => board[i] !== WILD)
    if (options.length) board[options[rand(s,'board',options.length)]!] = WILD
  }
  if (first && legacyLit(s,2,4) && has(s,'W2')) corner()
  if (legacyLit(s,2,11) && rand(s,'board') < 15) corner()
  // Reserve three distinct cells even when the opening spin has to be redrawn.
  const focus = s.fortunes?.[0]
  const fixed = new Set<number>()
  if (focus !== undefined) {
    const vacant = seq(9).filter(i => board[i] !== WILD)
    // Even an all-wild roll can spare three cells outside the corners and centre.
    const spare = [1,3,5,7].filter(i => board[i] === WILD)
    for (let n = 0; n < 3; n++) {
      const pool = vacant.length ? vacant : spare
      const i = pool.splice(rand(s, 'fortune', pool.length), 1)[0]!
      fixed.add(i)
      board[i] = focus
    }
  }
  for (const col of seq(3)) if (!fixed.has(col + 3)) converge(s, board, col)
  return board
}
export const departureBonus = (s:Run) => lit(s,2,4) ? Math.min(50, 5 * Math.floor(s.gold / 20)) : 0
export function depart(s: Run) {
  check(s.phase === 'prep' && !s.evolution && s.slots.some(Boolean), '至少上阵一枚元素')
  delete s.feeding
  const bonus = departureBonus(s)
  if (bonus) {
    s.gold += bonus
    s.departureGold = bonus
  }
  s.phase = 'fight'
}
export function spin(s: Run, fixture?: number[]) {
  resolveSpin(s, -1, fixture)
}
export function nudge(s: Run, column: number, top?: number, up = false) {
  check(!up || lit(s,2,7), '需点亮倒悬')
  check(s.spins > 0 && s.board.length === 9 && [0, 1, 2].includes(column), '请先抽奖一次')
  resolveSpin(s, column, undefined, top, up)
}
function lineBonuses(s: Run, wins: number[][], firstWin = false) {
  // Use cell positions, since a restored board need not share the original line objects.
  const diagonals = has(s, 'W9')
    ? wins.filter((line) => line[1] === 4 && (line[0] === 0 || line[0] === 2))
    : []
  const extra = has(s, 'W6') && wins.length >= 2
  const multiplier = (has(s, 'W5') ? 2 : 1) * (firstWin ? 2 : 1)
  return { diagonals, extra, multiplier, factor: multiplier * (1 + Number(extra)) }
}
export function payoutText(s: Run, r: Payline) {
  const n = r.lines.length
  const { diagonals, extra, multiplier, factor } = lineBonuses(s, r.lines, r.firstWin)
  const result = `${r.amount} 枚 · +${r.coins} 金`
  // Pre-upgrade records are final, even when their old multiplier gives a different total.
  if (!n || r.amount !== n * factor + diagonals.length * multiplier) return `${n} 线 · ${result}`
  const base = [`连线 ${n}`, diagonals.length ? `镜像 ${diagonals.length}` : '', extra ? `星轨交汇 ${n}` : '']
    .filter(Boolean)
    .join(' + ')
  const doubles = [has(s,'W5') ? '超级加倍' : '', r.firstWin ? '头号赢家' : ''].filter(Boolean)
  return (doubles.length ? '（' + base + '）× 2 ' + doubles.join(' × 2 ') : base) + ' → ' + result
}
function resolveSpin(s: Run, column: number, fixture?: number[], top?: number, up = false) {
  const cost = column < 0 ? spinCost(s) : nudgeCost(s)
  check(s.phase === 'prep' && !s.evolution && s.gold >= cost, '金币不足')
  const returned = column < 0 ? 0 : nudgeRefund(s)
  const forced = wildTop(s)
  const flags = s.blessings ??= {}
  const comeback = column < 0 && flags.free
  if (column >= 0) s.nudges++
  else {
    delete flags.free
    delete flags.half
  }
  const first = s.spins++ === 0
  const fortune = column < 0 ? s.fortunes?.[0] : undefined
  s.total++
  s.gold -= cost
  let board: number[]
  if (column < 0) {
    board = rollBoard(s, first, fixture)
    while ((first || (comeback && legacyLit(s,2,17))) && !matches(board).length) board = rollBoard(s, first)
    if (fortune !== undefined) {
      s.fortunes!.shift()
      if (!s.fortunes!.length) delete s.fortunes
    }
  } else {
    const face = forced || (has(s, 'W8') && rand(s, 'board') < 30) ? WILD : (top ?? drawSymbol(s))
    board = shiftColumn(s.board, column, face, up)
    converge(s, board, column)
  }
  const win = column < 0 ? matches(board) : newNudgeLines(s.board, board, column)
  s.board = board
  const n = win.length
  const firstWin = !!n && !flags.winner && has(s, 'W10')
  if (firstWin) flags.winner = true
  const { factor, multiplier, diagonals } = lineBonuses(s, win, firstWin)
  const firstMiss = !n && !flags.loss
  const rebate = Math.min(cost, (!n && has(s, 'E1') ? Math.floor(cost * 3 / 4) : 0)
    + (firstMiss && legacyLit(s,2,12) ? Math.floor(cost / 5) : 0))
  const combo = !!n && flags.combo && legacyLit(s,2,13)
  let coins = (n === 2 ? 3 : 0) + rebate + (has(s, 'E8') ? n * 8 : 0)
  if (first && legacyLit(s,2,6)) coins += 3 * n
  if (first && n >= 2 && legacyLit(s,2,7)) flags.half = true
  if (column >= 0 && n >= 2 && !flags.key && legacyLit(s,2,9)) {
    coins += 5
    flags.key = true
  }
  if (combo && legacyLit(s,2,15)) coins += 5
  if (n && comeback && legacyLit(s,2,18)) coins += 5
  if (legacyLit(s,2,13) && !(firstMiss && legacyLit(s,2,16))) flags.combo = !!n && !combo
  if (firstMiss && legacyLit(s,2,14)) flags.free = true
  if (!n && (legacyLit(s,2,12) || legacyLit(s,2,14) || legacyLit(s,2,16))) flags.loss = true
  if (!Object.keys(flags).length) delete s.blessings
  s.gold += coins
  const awards = goldRuleRewards(s, cost - rebate)
  const prize = awards.length
  // W9 and W6 add copies of the original line, then W5 and W10 multiply
  // the entire line payout. Neither coins nor E5's spending award are multiplied.
  for (let copy = 0; copy < factor; copy++)
    for (const line of win) awards.push(make(s, lineType(board, line)))
  for (const line of diagonals)
    for (let copy = 0; copy < multiplier; copy++) awards.push(make(s, lineType(board, line)))
  if (combo) awards.push(make(s, lineType(board,win[0]!)))
  const amount = awards.length - prize
  s.rounds = [{ board: s.board, lines: win, amount, coins, factor, ...(firstWin && {firstWin: true}) }]
  s.tray.unshift(...awards)
  s.fresh = awards.map((g) => g.id)
  s.note = [
    combo ? '连庄' : flags.free ? '翻盘 · 下次整盘免费' : fortune !== undefined ? '转运 · ' + elements[fortune] : '',
    n ? n + ' 线' : '未中奖',
    returned ? '微调返还 ' + returned + ' 金' : '',
    prize ? '黄金法则 ×' + prize : '',
    s.fresh.length ? '掉落 ' + s.fresh.length : '',
    coins ? '+' + coins + ' 金' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function eligible(s: Run, base: Gem, g: Gem | null): g is Gem {
  return base.l < MAX_LEVEL && !!g && g.id !== base.id && !g.lock && !s.slots.includes(g) && find(s, g.id) === g
}
export function materialGain(s:Run | undefined, g:Gem) {
  return yieldXP(g) + Number(!!s && lit(s,1,5) && g.quality >= 2)
}
export function feedBonuses(s: Run | undefined, count: number) {
  const nurture = s && count && has(s,'P1') && !s.blessings?.fed ? 2 : 0
  const feast = s && count >= FEAST_MIN && has(s,'P2') ? 2 : 0
  return { nurture, feast, total: nurture + feast }
}
export function feedOutcome(base: Gem, parts: Gem[], s?: Run) {
  const bonuses = feedBonuses(s, parts.length)
  const gain = parts.reduce((n,g) => n + materialGain(s,g), bonuses.total)
  const next = growth(base, gain)
  // All XP in a mixed batch has the same provenance, independent of drag order.
  const mixed = parts.some(g => g.t !== base.t)
  const from = base.l + (base.mixedFeed ? 2 : 1)
  const pureFrom = s && has(s,'P4') && !mixed && from <= next.l ? from : undefined
  const mixedFeed = !!next.xp && (mixed || (next.l === base.l && base.mixedFeed))
  return { bonuses, gain, next, pureFrom, mixedFeed }
}
export type FillGoal = 'next' | 'max' | 'all'
export function needsReview(g: Gem) {
  return g.quality > 0 || g.aff.some((a) => a.q > 0) || g.l > 1 || g.xp > 0
}
export function fill(s: Run, base: Gem, selected: number[], goal: FillGoal = 'next') {
  const ids = [...selected]
  let needed = costFor(base.l) - base.xp
  if (goal === 'max') {
    if (base.l >= 4) return ids
    for (let level = base.l + 1; level < 4; level++) needed += costFor(level)
  } else if (goal === 'all') needed = Infinity
  needed -= ids.reduce((n, id) => n + materialGain(s,find(s, id)!), 0)
  for (const g of s.bag) {
    if (needed <= feedBonuses(s, ids.length).total) break
    if (eligible(s, base, g) && !needsReview(g) && !ids.includes(g.id)) {
      ids.push(g.id)
      needed -= materialGain(s,g)
    }
  }
  return ids
}
export function canMerge(s: Run, base: Gem, parts: Gem[]) {
  return (
    s.phase === 'prep' &&
    !s.evolution &&
    find(s, base.id) === base &&
    parts.length > 0 &&
    new Set(parts).size === parts.length &&
    parts.every((g) => eligible(s, base, g))
  )
}
// XP and the target level are committed once. Only roll the next missing
// choice after the previous one is picked. Rendering and restoring never roll.
function imprintFloor(s: Run) {
  if (!legacyLit(s,1,19) || s.blessings?.etched) return 0
  ;(s.blessings ??= {}).etched = true
  return 2
}
export function rewrites(s: Run) {
  if (lit(s,1,4)) return Number(!!s.evolution && !s.evolution.rewritten)
  return !legacyLit(s,1,13) ? 0 : (legacyLit(s,1,15) ? 2 : 1) - (s.blessings?.rewritten ?? 0)
}
export function rewrite(s: Run) {
  check(s.evolution && s.phase === 'prep' && rewrites(s) > 0 && (s.evolution.choices.length === 3 || lit(s,1,4)))
  const g = find(s,s.evolution.id)
  check(g)
  if (lit(s,1,4)) {
    if (s.evolution.choices.length === 2) s.evolution.choices = evolutionTraits(s,g)
    else offerImprint(s,g)
    s.evolution!.rewritten = true
    return
  }
  ;(s.blessings ??= {}).rewritten = (s.blessings?.rewritten ?? 0) + 1
  offerImprint(s,g,legacyLit(s,1,16) ? 1 : 0)
}
export function copiesAvailable(s: Run) {
  const e = s.evolution, g = e && find(s,e.id)
  if (!e || !g || e.choices.length !== 3 || !legacyLit(s,1,14) || s.blessings?.copied === e.level) return []
  // The old copy talent replaces the last candidate. Keep a sole guaranteed legend intact.
  if (s.partnerProgress === PARTNER_TARGET && e.choices[2].q === 3 && e.choices.slice(0, 2).every(a => a.q !== 3)) return []
  const known = new Set(g.aff.map(a=>a.kind))
  const blocked = imprintExclusions(known,e.choices.slice(0,2).map(a=>a.kind))
  return (s.blessings?.copies ?? []).filter(a => !blocked.includes(a.kind))
}
export function trace(s: Run, index: number) {
  const a = copiesAvailable(s)[index]
  check(s.phase === 'prep' && s.evolution?.level && s.blessings && a)
  s.evolution.choices[2] = { ...a }
  s.blessings.copied = s.evolution.level
}
// Roll the guarantee independently of the normal rarity pool, including before
// 微光. A fully exhausted legendary pool keeps the reward for the next element.
function withPartner<T extends [Trait, Trait] | [Trait, Trait, Trait]>(s: Run, g: Gem, choices: T): T {
  if (s.partnerProgress !== PARTNER_TARGET || choices.some(a => a.q === 3)) return choices
  const pool = traitPool[3]!.filter(kind => !g.aff.some(a => a.kind === kind))
  if (pool.length) {
    const roll = (n: number) => rand(s, 'partner', n)
    const at = roll(choices.length)
    choices[at] = rolledTrait(pool[roll(pool.length)]!, roll)
  }
  return choices
}
function offerImprint(s: Run, g: Gem, floor = 0, pureFrom = s.evolution?.pureFrom) {
  const level = learnedLevel(g) + 1
  if (level > g.l || g.aff.length >= MAX_TRAITS) {
    delete s.evolution
    if (s.blessings) {
      delete s.blessings.copied
      delete s.blessings.copies
    }
    return
  }
  floor = Math.max(floor, imprintFloor(s))
  const known = new Set(g.aff.map((a) => a.kind))
  const pure = pureFrom !== undefined && level >= pureFrom
  const offered: number[] = []
  const draw = () => {
    const blocked = pure ? pureExclusions(known, offered) : imprintExclusions(known, offered)
    const a = trait(s, blocked, 'thirdTrait', pure ? 2 : offered.length ? 0 : floor)
    offered.push(a.kind)
    return a
  }
  s.evolution = { id: g.id, level, ...(pureFrom && {pureFrom}), choices: withPartner(s, g, [draw(), draw(), draw()]) }
}
function evolutionTraits(s: Run, g: Gem, pureFrom = s.evolution?.pureFrom): [Trait,Trait] {
  const known = new Set(g.aff.map(a => a.kind))
  const floor = pureFrom === 2 ? 2 : 0
  const first = trait(s, imprintExclusions(known, []), 'merge', Math.max(floor, imprintFloor(s)))
  return withPartner(s, g, [first, trait(s, imprintExclusions(known, [first.kind]), 'merge', floor)])
}
export function merge(s: Run, id: number, ids: number[]) {
  const base = find(s, id)
  const parts = ids.map((id) => {
    const g = find(s, id)
    check(g)
    return g
  })
  check(base && canMerge(s, base, parts), '吞噬至少需要一枚未锁定、未上阵的其他元素')
  const { next, pureFrom, mixedFeed } = feedOutcome(base, parts, s)
  if (!s.blessings?.fed && (has(s,'P1') || has(s,'P3'))) {
    ;(s.blessings ??= {}).fed = true
    if (has(s,'P3')) (s.fortunes ??= []).push(base.t)
  }
  if (mixedFeed) base.mixedFeed = true
  else delete base.mixedFeed
  const previous = base.l
  Object.assign(base, next)
  if (base.l > previous) delete base.legacyHalf
  if (legacyLit(s,1,14) && next.l > previous && next.l >= 3 && base.aff.length < MAX_TRAITS) {
    ;(s.blessings ??= {}).copies = parts.at(-1)!.aff.slice(0,legacyLit(s,1,17) ? 2 : 1)
  }
  // A double-affix element may reach X without room for another choice.
  if (base.aff.length === MAX_TRAITS && next.l > previous) advancePartner(s)
  if (previous === 1 && next.l >= 2) {
    const choices = evolutionTraits(s,base,pureFrom)
    s.evolution = {
      id, ...(pureFrom && {pureFrom}),
      choices: s.guide
        ? [
            { kind: 1, q: 0, bind: -1, v: 8 },
            { kind: 2, q: 0, bind: -1, v: 5 },
          ]
        : choices,
    }
  } else if (next.l > previous) offerImprint(s, base, 0, pureFrom)
  s.bag = s.bag.map((g) => (g && parts.includes(g) ? null : g))
  s.tray = s.tray.filter((g) => !parts.includes(g))
  s.fresh = s.fresh.filter((id) => !ids.includes(id))
  const w = s.waves.at(-1)
  if (w) w.fusions++
  return id
}
function advancePartner(s: Run, legendaryOffered = false) {
  if (!has(s, 'P6')) return
  const count = s.partnerProgress ?? 0
  if (count < PARTNER_TARGET) s.partnerProgress = count + 1
  else if (legendaryOffered) s.partnerProgress = 0
}
export function evolve(s: Run, index: number) {
  const pending = s.evolution
  check(
    s.phase === 'prep' && pending && Number.isInteger(index) && index >= 0 && index < pending.choices.length,
  )
  const g = find(s, pending.id)
  check(g && g.l > learnedLevel(g))
  if (pending.choices.length === 3) {
    check(g.evolution >= 0 && pending.level === learnedLevel(g) + 1)
  } else {
    check(g.evolution === -1 && learnedLevel(g) === 1)
    g.evolution = index
    syncForm(g)
  }
  check(g.aff.length < MAX_TRAITS)
  g.aff.push(pending.choices[index]!)
  advancePartner(s, pending.choices.some(a => a.q === 3))
  if (index === 2 && legacyLit(s,1,18) && s.blessings?.copied === pending.level &&
      !s.blessings?.refunds?.includes(g.id) && g.l < MAX_LEVEL) {
    ;(s.blessings!.refunds ??= []).push(g.id)
    Object.assign(g,growth(g,1))
  }
  if (g.aff.length === MAX_TRAITS && g.l > (pending.level ?? 2)) advancePartner(s)
  offerImprint(s, g)
}
export function equip(s: Run, id: number, slot: number) {
  const e = find(s, id)
  check(e && !s.tray.includes(e) && s.phase === 'prep' && !s.evolution && Number.isInteger(slot) && slot >= 0 && slot < s.slots.length)
  const src = s.slots.includes(e) ? s.slots : s.bag
  check(src === s.bag || (s.slots[slot] && s.slots[slot] !== e))
  src[src.indexOf(e)] = s.slots[slot] ?? null
  s.slots[slot] = e
}
