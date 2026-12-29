import { talentStats } from './talents.ts'
import { growth, imprintExclusions, learnedLevel, syncForm, costFor, yieldXP } from './growth.ts'
import {
  trait,
  start,
  boosts,
  find,
  gears,
  has,
  make,
  own,
  rand,
  rules,
  seq,
  WILD,
  FREE_NUDGES,
  GOLD_REWARD_COST,
  elements,
} from './state.ts'
import type { Gem, Payline, Run } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (s: Run, id: string) => Math.round(gears[id]!.price * (has(s, 'E4') ? 0.7 : 1))
export const cashback = (s: Run, cost: number) =>
  has(s, 'E10') && !s.firstPurchase ? Math.floor(cost / 5) : 0
export const refund = (paid: number, s?: Run) => Math.round(paid * (s && has(s, 'E4') ? 0.8 : 0.2))

// Refunds can take progress below zero, so buying and selling cannot farm the same gold twice.
export function goldRuleRewards(s: Run, amount: number) {
  const rewards: Gem[] = []
  if (has(s, 'E5')) {
    s.netSpent += amount
    while (s.netSpent >= GOLD_REWARD_COST) {
      s.netSpent -= GOLD_REWARD_COST
      const roll = rand(s, 'prize')
      rewards.push(make(s, rand(s, 'prize', elements.length), { quality: roll < 75 ? 1 : roll < 95 ? 2 : 3 }))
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
    s.note = '黄金法则 · 稀有以上 ×' + rewards.length
  }
}
export function sell(s: Run, i: number) {
  const item = s.owned[i]
  check(s.phase === 'prep' && !s.evolution && item)
  const coins = refund(item.paid, s)
  s.gold += coins
  goldRuleRewards(s, -coins)
  s.owned.splice(i, 1)
}
export const spinCost = (s: Run) =>
  rules.firstCost + rules.costStep * s.spins - (s.spins ? 0 : talentStats(s).discount) - (has(s, 'E9') && s.spins >= 2 ? 5 : 0)
export const nudgeCost = (s: Run) => (has(s, 'E3') && s.nudges < FREE_NUDGES ? 0 : spinCost(s))
export const refreshFee = (s: Run) => (has(s, 'E6') && !s.refresh ? 0 : 10 + 5 * s.refresh)
const shelves = [
  [55, 30, 13, 2],
  [35, 35, 25, 5],
  [20, 35, 35, 10],
  [10, 25, 45, 20],
  [5, 15, 50, 30],
]
export function refill(s: Run, paid = true) {
  check(s.done > 0, '守住第一波后商店开放')
  if (paid) {
    check(
      s.phase === 'prep' && !s.evolution && !s.locks.every(Boolean) && s.gold >= refreshFee(s),
      '无法刷新',
    )
    purchase(s, refreshFee(s))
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
  return { stock: i, id, cost, rebate: cashback(s, cost) }
}
export function buy(s: Run, i: number) {
  const { id, cost, rebate } = shopOffer(s, i)
  check(s.owned.length < 6, '装备栏已满，请选择要替换的装备')
  check(s.gold >= cost, '金币不足')
  const net = cost - rebate
  s.firstPurchase = true
  s.owned.push({ id, paid: net, wave: s.done })
  purchase(s, net)
  s.locks[i] = false
  s.stock[i] = null
}

// A quote outlives two dialog screens. Keep values, never live equipment references.
export function exchangeOffer(s: Run, stock: number) {
  const product = shopOffer(s, stock)
  check(s.owned.length === 6 && !s.guide)
  const items = s.owned.map(({ id, paid, wave }) => {
    check(gears[id] && Number.isSafeInteger(paid) && paid >= 0, '装备价格异常')
    return { id, paid, wave, credit: refund(paid, s) }
  })
  return {
    ...product,
    run: s.id,
    wave: s.done,
    refresh: s.refresh,
    locked: s.locks[stock],
    gold: s.gold,
    progress: has(s, 'E5') ? s.netSpent : null,
    items,
  } as const
}
export type ExchangeOffer = ReturnType<typeof exchangeOffer>

export function exchangePreview(offer: ExchangeOffer, slot: number) {
  const item = offer.items[slot]
  check(Number.isInteger(slot) && item)
  // The sale funds the purchase. The first-purchase rebate arrives afterwards.
  const required = Math.max(0, offer.cost - item.credit)
  const short = Math.max(0, required - offer.gold)
  const net = offer.cost - offer.rebate - item.credit
  return { item, required, short, net, balance: offer.gold - net }
}

export function exchange(s: Run, offer: ExchangeOffer, slot: number) {
  const current = exchangeOffer(s, offer.stock)
  check(JSON.stringify(current) === JSON.stringify(offer), '装备或价格已变化，请重新选择')
  const { short } = exchangePreview(current, slot)
  check(!short, '金币不足，还差 ' + short + ' 金')
  // Commit both legs together. Normal sale and purchase rules also settle
  // refunds, first-purchase discounts, stock locks and Golden Rule progress.
  const draft = {
    ...s,
    rng: { ...s.rng },
    owned: [...s.owned],
    stock: [...s.stock],
    locks: [...s.locks],
    tray: [...s.tray],
  }
  sell(draft, slot)
  buy(draft, current.stock)
  draft.owned.splice(slot, 0, draft.owned.pop()!)
  Object.assign(s, draft)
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
  const pools = [[], []] as [string[], string[]]
  for (const [id, card] of Object.entries(boosts)) if (!has(s, id)) pools[card.gold ? 1 : 0].push(id)
  s.options = seq(3).map(() => {
    const tier = rand(s, 'cards') < rules.goldChance + bonus.gold ? 1 : 0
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
  s.firstPurchase = false
  if (has(s, 'E7')) s.gold += 20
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
  // 2(n-1) : (n-2) : ... gives the focused symbol exactly 2/n.
  return seq(count).map((t) => (focus === undefined ? 1 : t === focus ? 2 * (count - 1) : count - 2))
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
  if (canConverge(s, board, col) && rand(s, 'board', 2) === 0) board[col + 3] = board[col]!
}
function shiftColumn(before: number[], column: number, top: number) {
  const next = [...before]
  next[column + 6] = before[column + 3]!
  next[column + 3] = before[column]!
  next[column] = top
  return next
}
// Compare the represented element, even when a wild moves in or out of the line.
export function newNudgeLines(before: number[], after: number[], column: number) {
  return matches(after).filter(
    (line) => line.some((i) => i % 3 === column) && lineType(before, line) !== lineType(after, line),
  )
}
// Enumerate possible faces, never peek at or consume a future random number.
// Keep the moved cards on screen even when convergence might change the middle one.
export function nudgePreview(s: Run, column: number) {
  check(s.board.length === 9 && [0, 1, 2].includes(column), '请先抽奖一次')
  const board = shiftColumn(s.board, column, -1)
  const faces = seq(elements.length)
  if (has(s, 'W5')) faces.push(WILD + 1, WILD + 2)
  if (has(s, 'W1') || has(s, 'W8') || talentStats(s).wild) faces.push(WILD)
  const outcomes: number[][][] = []
  for (const face of faces) {
    const next = shiftColumn(s.board, column, face)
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
  return { board, certain, possible }
}
export function rollBoard(s: Run, first: boolean, fixture?: number[]) {
  const weights = reelWeights(s)
  const board = seq(9).map((i) =>
    i === 4 && first && has(s, 'W2') ? WILD : (fixture?.[i] ?? drawSymbol(s, weights)),
  )
  if (has(s, 'W7') && rand(s, 'board') < 40) board[[0, 2, 6, 8][rand(s, 'board', 4)]!] = WILD
  for (const col of seq(3)) converge(s, board, col)
  return board
}
export function depart(s: Run) {
  check(s.phase === 'prep' && !s.evolution && s.slots.some(Boolean), '至少上阵一枚元素')
  delete s.feeding
  s.phase = 'fight'
}
export function spin(s: Run, fixture?: number[]) {
  resolveSpin(s, -1, fixture)
}
export function nudge(s: Run, column: number, top?: number) {
  check(s.spins > 0 && s.board.length === 9 && [0, 1, 2].includes(column), '请先抽奖一次')
  resolveSpin(s, column, undefined, top)
}
function lineBonuses(s: Run, wins: number[][]) {
  // Use cell positions, since a restored board need not share the original line objects.
  const diagonals = has(s, 'W9')
    ? wins.filter((line) => line[1] === 4 && (line[0] === 0 || line[0] === 2))
    : []
  const extra = has(s, 'W10') && wins.length >= 2
  const multiplier = has(s, 'W5') ? 2 : 1
  return { diagonals, extra, multiplier, factor: multiplier * (1 + Number(extra)) }
}
export function payoutText(s: Run, r: Payline) {
  const n = r.lines.length
  const { diagonals, extra, multiplier, factor } = lineBonuses(s, r.lines)
  const result = `${r.amount} 枚 · +${r.coins} 金`
  // Pre-upgrade records are final, even when their old multiplier gives a different total.
  if (!n || r.amount !== n * factor + diagonals.length * multiplier) return `${n} 线 · ${result}`
  const base = [`连线 ${n}`, diagonals.length ? `镜像 ${diagonals.length}` : '', extra ? `星轨交汇 ${n}` : '']
    .filter(Boolean)
    .join(' + ')
  return (multiplier > 1 ? `（${base}）× 2 赌博升级` : base) + ' → ' + result
}
function resolveSpin(s: Run, column: number, fixture?: number[], top?: number) {
  const cost = column < 0 ? spinCost(s) : nudgeCost(s)
  check(s.phase === 'prep' && !s.evolution && s.gold >= cost, '金币不足')
  if (column >= 0) s.nudges++
  const first = s.spins++ === 0
  let reshuffled = false
  s.total++
  s.gold -= cost
  let board: number[]
  if (column < 0) {
    board = rollBoard(s, first, fixture)
    if (!first && has(s, 'W6') && !matches(board).length) {
      board = rollBoard(s, false)
      reshuffled = true
    }
    while (first && !matches(board).length) board = rollBoard(s, true)
  } else {
    const face = has(s, 'W8') && rand(s, 'board') < 30 ? WILD : (top ?? drawSymbol(s))
    board = shiftColumn(s.board, column, face)
    converge(s, board, column)
  }
  const win = column < 0 ? matches(board) : newNudgeLines(s.board, board, column)
  s.board = board
  const n = win.length
  const { factor, multiplier, diagonals } = lineBonuses(s, win)
  const rebate = !n && has(s, 'E1') ? Math.floor(cost / 2) : 0
  const coins = (n === 2 ? 3 : 0) + rebate + (has(s, 'E8') ? n * 8 : 0)
  s.gold += coins
  const awards = goldRuleRewards(s, cost - rebate)
  const prize = awards.length
  // W9 and W10 grant additional copies of the original line, then W5 doubles
  // the entire line payout. Neither coins nor E5's spending award are multiplied.
  for (let copy = 0; copy < factor; copy++)
    for (const line of win) awards.push(make(s, lineType(board, line)))
  for (const line of diagonals)
    for (let copy = 0; copy < multiplier; copy++) awards.push(make(s, lineType(board, line)))
  const amount = awards.length - prize
  s.rounds = [{ board: s.board, lines: win, amount, coins, factor }]
  s.tray.unshift(...awards)
  s.fresh = awards.map((g) => g.id)
  s.note = [
    reshuffled ? '切牌' : '',
    n ? n + ' 线' : '未中奖',
    prize ? '黄金法则 ×' + prize : '',
    s.fresh.length ? '掉落 ' + s.fresh.length : '',
    coins ? '+' + coins + ' 金' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function eligible(s: Run, base: Gem, g: Gem | null): g is Gem {
  return !!g && g.id !== base.id && !g.lock && !s.slots.includes(g) && find(s, g.id) === g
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
  needed -= ids.reduce((n, id) => n + yieldXP(find(s, id)!), 0)
  for (const g of s.bag) {
    if (needed <= 0) break
    if (eligible(s, base, g) && !needsReview(g) && !ids.includes(g.id)) {
      ids.push(g.id)
      needed -= yieldXP(g)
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
function offerImprint(s: Run, g: Gem) {
  const level = learnedLevel(g) + 1
  if (level > g.l) {
    delete s.evolution
    return
  }
  const known = new Set(g.aff.map((a) => a.kind))
  const offered: number[] = []
  const draw = () => {
    const a = trait(s, imprintExclusions(known, offered), 'thirdTrait')
    offered.push(a.kind)
    return a
  }
  s.evolution = { id: g.id, level, choices: [draw(), draw(), draw()] }
}
export function merge(s: Run, id: number, ids: number[]) {
  const base = find(s, id)
  const parts = ids.map((id) => {
    const g = find(s, id)
    check(g)
    return g
  })
  check(base && canMerge(s, base, parts), '吞噬至少需要一枚未锁定、未上阵的其他元素')
  const next = growth(
    base,
    parts.reduce((n, g) => n + yieldXP(g), 0),
  )
  const previous = base.l
  Object.assign(base, next)
  if (base.l > previous) delete base.legacyHalf
  if (previous === 1 && next.l >= 2) {
    const known = new Set(base.aff.map((a) => a.kind))
    const first = trait(s, imprintExclusions(known, []), 'merge')
    const second = trait(s, imprintExclusions(known, [first.kind]), 'merge')
    s.evolution = {
      id,
      choices: s.guide
        ? [
            { kind: 1, q: 0, bind: -1, v: 8 },
            { kind: 2, q: 0, bind: -1, v: 5 },
          ]
        : [first, second],
    }
  } else if (next.l > previous) offerImprint(s, base)
  s.bag = s.bag.map((g) => (g && parts.includes(g) ? null : g))
  s.tray = s.tray.filter((g) => !parts.includes(g))
  s.fresh = s.fresh.filter((id) => !ids.includes(id))
  const w = s.waves.at(-1)
  if (w) w.fusions++
  return id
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
  g.aff.push(pending.choices[index]!)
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
