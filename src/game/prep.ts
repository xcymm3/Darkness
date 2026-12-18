import {
  active,
  isGold,
  units,
  statsFor,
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
import type { Gem, Run } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (s: Run, id: string) => Math.round(gears[id]!.price * (has(s, 'E4') ? 0.7 : 1))
export const refund = (paid: number, s?: Run) => Math.round(paid * (s && has(s, 'E4') ? 0.8 : 0.2))

// Refunds can take progress below zero, so buying and selling cannot farm the same gold twice.
function account(s: Run, amount: number) {
  const rewards: Gem[] = []
  if (has(s, 'E5')) {
    s.netSpent += amount
    while (s.netSpent >= GOLD_REWARD_COST) {
      s.netSpent -= GOLD_REWARD_COST
      rewards.push(make(s, rand(s, 'prize', elements.length), { route: rand(s, 'prize', 4) }))
    }
  }
  return rewards
}
function purchase(s: Run, cost: number) {
  s.gold -= cost
  const rewards = account(s, cost)
  if (rewards.length) {
    s.tray.unshift(...rewards)
    s.fresh = rewards.map((g) => g.id)
    s.note = '黄金法则 · 金色元素 ×' + rewards.length
  }
}
export function sell(s: Run, i: number) {
  const item = s.owned[i]
  check(s.phase === 'prep' && item)
  const coins = refund(item.paid, s)
  s.gold += coins
  account(s, -coins)
  s.owned.splice(i, 1)
}
export const spinCost = (s: Run) => rules.firstCost + rules.costStep * s.spins
export const nudgeCost = (s: Run) => (has(s, 'E3') && s.nudges < FREE_NUDGES ? 0 : spinCost(s))
export const refreshFee = (s: Run) => 10 + 5 * s.refresh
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
    check(s.phase === 'prep' && !s.locks.every(Boolean) && s.gold >= refreshFee(s), '无法刷新')
    purchase(s, refreshFee(s))
    s.refresh++
  }
  s.stock = s.stock.map((id, i) => (s.locks[i] ? id : null))
  stockOffers(s)
}
// Save migration replaces only discontinued offers, preserving sold-out slots.
export function stockOffers(s: Run, replace?: number[]) {
  const pool = Object.keys(gears).filter((id) => !own(s, id) && !s.stock.includes(id))
  const odds = shelves[Math.floor((s.done - 1) / 2)]!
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
export function buy(s: Run, i: number) {
  check(s.done > 0, '守住第一波后商店开放')
  const id = s.stock[i]
  check(s.phase === 'prep' && id && !own(s, id))
  const paid = price(s, id)
  check(s.owned.length < 6, '装备栏已满，请先出售一件装备')
  check(s.gold >= paid, '金币不足')
  s.owned.push({ id, paid, wave: s.done })
  purchase(s, paid)
  s.locks[i] = false
  s.stock[i] = null
}
// Odd waves offer a draft, even waves enter the same preparation without a draft.
export function offer(s: Run) {
  if (s.done % 2 === 0) return beginPrep(s)
  const pools = [[], []] as [string[], string[]]
  for (const [id, card] of Object.entries(boosts)) if (!has(s, id)) pools[card.gold ? 1 : 0].push(id)
  s.options = seq(3).map(() => {
    const tier = rand(s, 'cards') < rules.goldChance ? 1 : 0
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
  s.spins = s.refresh = s.nudges = 0
  s.fresh = []
  s.board = []
  s.rounds = []
  s.note = ''
  refill(s, false)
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
  if (has(s, 'W1') && rand(s, 'board', 40) === 0) return WILD
  let r = rand(s, 'board', total)
  const index = weights.findIndex((weight) => (r -= weight) < 0)
  return index < elements.length ? index : index + 1
}
function converge(s: Run, board: number[], col: number) {
  if (has(s, 'W3')) {
    const top = board[col]!,
      mid = col + 3
    if (
      top < elements.length &&
      top === board[col + 6] &&
      board[mid] !== WILD &&
      rand(s, 'board', 2) === 0
    )
      board[mid] = top
  }
}
export function rollBoard(s: Run, first: boolean, fixture?: number[]) {
  const weights = reelWeights(s)
  const board = seq(9).map((i) =>
    i === 4 && first && has(s, 'W2') ? WILD : (fixture?.[i] ?? drawSymbol(s, weights)),
  )
  for (const col of seq(3)) converge(s, board, col)
  return board
}
export function depart(s: Run) {
  check(s.phase === 'prep' && s.slots.some(Boolean), '至少上阵一枚元素')
  s.phase = 'fight'
}
export function spin(s: Run, fixture?: number[]) {
  resolveSpin(s, -1, fixture)
}
export function nudge(s: Run, column: number, top?: number) {
  check(s.spins > 0 && s.board.length === 9 && [0, 1, 2].includes(column), '请先旋转一次')
  resolveSpin(s, column, undefined, top)
}
function resolveSpin(s: Run, column: number, fixture?: number[], top?: number) {
  const cost = column < 0 ? spinCost(s) : nudgeCost(s)
  check(s.phase === 'prep' && s.gold >= cost, '金币不足')
  if (column >= 0) s.nudges++
  const first = s.spins++ === 0
  s.total++
  s.gold -= cost
  let board: number[]
  if (column < 0) {
    board = rollBoard(s, first, fixture)
    while (first && !matches(board).length) board = rollBoard(s, true)
  } else {
    board = [...s.board]
    board[column + 6] = board[column + 3]!
    board[column + 3] = board[column]!
    board[column] = top ?? drawSymbol(s)
    converge(s, board, column)
  }
  s.board = board
  const win = matches(board).filter((line) => column < 0 || line.some((i) => i % 3 === column))
  const n = win.length
  const factor = has(s, 'W5') ? 2 : 1
  const rebate = !n && has(s, 'E1') ? Math.floor(cost / 2) : 0
  const coins = (n === 2 ? 3 : 0) + rebate
  s.gold += coins
  const awards = account(s, cost - rebate)
  const prize = awards.length
  let broken = 0,
    amount = 0
  for (let copy = 0; copy < factor; copy++) {
    for (const line of win) {
      const g = make(s, lineType(board, line), { guaranteed: first && amount === 0 && has(s, 'Q2') })
      if (!isGold(g) && has(s, 'Q5') && rand(s, 'proc', 2) === 0) {
        broken++
        continue
      }
      awards.push(g)
      amount++
      if (isGold(g) && has(s, 'Q4') && rand(s, 'proc') < 35) {
        awards.push(make(s, g.t, { route: g.route }))
        amount++
      }
    }
  }
  s.rounds = [{ board: s.board, lines: win, amount, coins, factor }]
  s.tray.unshift(...awards)
  s.fresh = awards.map((g) => g.id)
  s.note = [
    n ? n + ' 线' + (factor === 2 ? ' ×2' : '') : '未中奖',
    prize ? '黄金法则 ×' + prize : '',
    broken ? '碎 ' + broken : '',
    s.fresh.length ? '掉落 ' + s.fresh.length : '',
    coins ? '+' + coins + ' 金' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function eligible(s: Run, base: Gem, g: Gem | null): g is Gem {
  return (
    !!g &&
    g.id !== base.id &&
    find(s, g.id) === g &&
    g.l === base.l &&
    g.l < 4 &&
    !g.lock &&
    units(g) + units(base) <= 3
  )
}
export function fill(s: Run, base: Gem, selected: number[]) {
  const ids = [...selected]
  let need = 3 - units(base) - ids.reduce((total, id) => total + units(find(s, id)!), 0)
  const pool = s.bag
    .filter(
      (g): g is Gem =>
        eligible(s, base, g) && !ids.includes(g.id) && g.aff.every((a) => active(a, base.t)),
    )
    .sort(
      (a, b) => units(a) - units(b) || Number(b.t === base.t) - Number(a.t === base.t) || a.id - b.id,
    )
  // 优先保留金色，普通材料不足两份时才用金色补齐。
  if (need === 2 && pool.filter((g) => !isGold(g)).length < 2) {
    const gold = pool.find(isGold)
    if (gold) return [...ids, gold.id]
  }
  for (const g of pool) {
    if (units(g) > need) continue
    ids.push(g.id)
    need -= units(g)
    if (!need) break
  }
  return ids
}
export function canMerge(s: Run, base: Gem, parts: Gem[]) {
  return (
    s.phase === 'prep' &&
    find(s, base.id) === base &&
    new Set(parts).size === parts.length &&
    parts.every((g) => eligible(s, base, g)) &&
    units(base) + parts.reduce((n, g) => n + units(g), 0) === 3
  )
}
export function merge(s: Run, id: number, ids: number[]) {
  const base = find(s, id)
  const parts = ids.map((k) => {
    const g = find(s, k)
    check(g)
    return g
  })
  check(base && canMerge(s, base, parts), '同级合成需要三份，金色抵两份，锁定元素只能作主体')
  const all = [base, ...parts]
  const product: Gem = {
    ...base,
    id: ++s.serial,
    l: base.l + 1,
    stats: statsFor(base.t, base.route, base.l + 1),
    aff: all.flatMap((g) => g.aff).filter((a) => active(a, base.t)),
  }
  const target = s.slots.includes(base) ? base : (s.slots.find((g) => g && all.includes(g)) ?? base)
  for (const list of [s.slots, s.bag]) {
    for (const [i, g] of list.entries())
      if (g && all.includes(g)) list[i] = g === target ? product : null
  }
  s.tray = s.tray.filter((g) => !all.includes(g))
  if (target === base && !find(s, product.id)) s.tray.unshift(product)
  const w = s.waves.at(-1)
  if (w) w.fusions++
  return product.id
}
export function equip(s: Run, id: number, slot: number) {
  const e = find(s, id)
  check(e && !s.tray.includes(e) && s.phase === 'prep' && slot >= 0 && slot < 3)
  const src = s.slots.includes(e) ? s.slots : s.bag
  check(src === s.bag || (s.slots[slot] && s.slots[slot] !== e))
  src[src.indexOf(e)] = s.slots[slot] ?? null
  s.slots[slot] = e
}
