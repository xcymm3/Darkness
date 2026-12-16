import {
  active,
  inherit,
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
  elements,
} from './state.ts'
import type { Gem, Run } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (_: Run, id: string) => gears[id]!.price
export const refund = (paid: number) => Math.max(1, Math.round(paid * 0.2))
export function sell(s: Run, i: number) {
  const item = s.owned[i]
  check(s.phase === 'prep' && item)
  s.vouchers += refund(item.paid)
  s.owned.splice(i, 1)
}
export const spinCost = (s: Run) =>
  s.freeNext ? 0 : rules.firstCost + rules.costStep * Math.floor(s.spins / (has(s, 'E3') ? 2 : 1))
export const refreshFee = (s: Run) => 2 + s.refresh
export function refill(s: Run, paid = true) {
  check(s.done > 0, '守住第一波后商店开放')
  if (paid) {
    check(s.phase === 'prep' && !s.locks.every(Boolean) && s.vouchers >= refreshFee(s), '无法刷新')
    s.vouchers -= refreshFee(s)
    s.refresh++
  }
  s.stock = s.stock.map((id, i) => (s.locks[i] ? id : null))
  const pool = Object.keys(gears).filter((id) => !own(s, id) && !s.stock.includes(id))
  s.stock = s.stock.map((id) => id ?? pool.splice(rand(s, 'shop', pool.length), 1)[0]!)
}
export function buy(s: Run, i: number) {
  check(s.done > 0, '守住第一波后商店开放')
  const id = s.stock[i]
  check(s.phase === 'prep' && id && (!gears[id]!.unique || !own(s, id)))
  const paid = price(s, id)
  check(s.owned.length < 6, '装备栏已满，请先出售一件装备')
  check(s.vouchers >= paid, '兑换券不足')
  s.owned.push({ id, paid, wave: s.done })
  s.vouchers -= paid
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
  s.spins = s.refresh = 0
  s.fresh = []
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
export function rollBoard(s: Run, first: boolean, fixture?: number[]) {
  const weights = reelWeights(s)
  const total = weights.reduce((a, b) => a + b)
  const board = seq(9).map((i) => {
    if (i === 4 && first && has(s, 'W2')) return WILD
    if (fixture) return fixture[i]!
    if (has(s, 'W1') && rand(s, 'board', 40) === 0) return WILD
    let r = rand(s, 'board', total)
    const index = weights.findIndex((weight) => (r -= weight) < 0)
    return index < elements.length ? index : index + 1
  })
  if (has(s, 'W3'))
    for (const col of seq(3)) {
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
  return board
}
export function depart(s: Run) {
  check(s.phase === 'prep' && s.slots.some(Boolean), '至少上阵一枚元素')
  s.phase = 'fight'
}
export function spin(s: Run, fixture?: number[]) {
  const free = s.freeNext,
    cost = spinCost(s)
  check(s.phase === 'prep' && s.gold >= cost, '金币不足')
  s.freeNext = false
  const first = s.spins++ === 0
  s.total++
  s.gold -= cost
  let board = rollBoard(s, first, fixture)
  while (first && !matches(board).length) board = rollBoard(s, true)
  const p = { free, cost, board }
  s.board = p.board
  const win = matches(p.board),
    n = win.length
  const factor = has(s, 'W5') ? 2 : 1
  const coins =
    (n === 2 ? 3 : 0) + (has(s, 'E2') ? 8 * n : 0) + (!n && has(s, 'E1') ? Math.floor(p.cost / 2) : 0)
  s.gold += coins
  s.freeNext = !n && !p.free && has(s, 'E4')
  // Count final results only: rejected first-spin boards never count.
  const epic = has(s, 'Q4') && s.wins === 3
  if (n && has(s, 'Q4')) s.wins = epic ? 1 : s.wins + 1
  const prize = has(s, 'E5') && ++s.bonusSpins === 10
  if (prize) s.bonusSpins = 0
  const awards: Gem[] = []
  if (prize) awards.push(make(s, rand(s, 'prize', elements.length), 0, true))
  let broken = 0,
    amount = 0
  for (let copy = 0; copy < factor; copy++)
    for (const line of win) {
      if (has(s, 'Q5') && rand(s, 'proc', 2) === 0) {
        broken++
        continue
      }
      const min = n === 8 && !amount ? 4 : epic && !amount ? 3 : n >= 4 || (n === 3 && !amount) ? 2 : 0
      awards.push(make(s, lineType(p.board, line), min))
      amount++
    }
  s.rounds = [{ board: s.board, lines: win, amount, coins, factor }]
  s.tray.unshift(...awards)
  s.fresh = awards.map((g) => g.id)
  s.note = [
    n ? n + ' 线' + (factor === 2 ? ' ×2' : '') : '未中奖',
    prize ? '赠 Lv.3' : '',
    broken ? '碎 ' + broken : '',
    s.fresh.length ? '掉落 ' + s.fresh.length : '',
    coins ? '+' + coins + ' 金' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function eligible(s: Run, base: Gem, g: Gem | null): g is Gem {
  return (
    !!g && g.id !== base.id && find(s, g.id) === g && g.l === base.l && g.l < 4 && !(g.lock && base.lock)
  )
}
const quality = (e: Gem) => Math.max(...e.aff.map((a) => a.q))
export function fill(s: Run, base: Gem, selected: number[], filter = -1, need = 2) {
  const rank = (e: Gem) => (e.t === base.t ? Number(!e.aff.every((a) => active(a, base.t))) : 2)
  const pool = s.bag.filter(
    (e): e is Gem =>
      eligible(s, base, e) &&
      !e.lock &&
      !selected.includes(e.id) &&
      (filter === -1 || filter === e.t) &&
      quality(e) < 3 &&
      (base.t === e.t || e.aff.every((a) => active(a, base.t))),
  )
  pool.sort((a, b) => rank(a) - rank(b) || quality(a) - quality(b) || a.id - b.id)
  return [...selected, ...pool.map((e) => e.id)].slice(0, need)
}
export function merge(s: Run, id: number, ids: number[]) {
  const keys = [id, ...ids].sort((a, b) => a - b)
  check(s.phase === 'prep' && keys.length === 3 && new Set(keys).size === 3)
  const parts = keys.map((k) => {
    const g = find(s, k)
    check(g && g.l < 4)
    return g
  })
  const l = parts[0]!.l + 1
  check(
    parts.every((g) => g.l === l - 1) && parts.filter((g) => g.lock).length <= 1,
    '同级三合一，至多一枚锁定',
  )
  const t = parts[rand(s, 'merge', 3)]!.t
  const aff = inherit(
    s,
    parts.flatMap((g) => g.aff),
    t,
  )
  const product: Gem = {
    id: ++s.serial,
    t,
    l,
    route: -1,
    lock: parts.some((g) => g.lock),
    stats: statsFor(t),
    aff,
  }
  let placed = false
  for (const list of [s.slots, s.bag]) {
    for (const [i, g] of list.entries())
      if (g && parts.includes(g)) {
        list[i] = placed ? null : product
        placed = true
      }
  }
  s.tray = s.tray.filter((g) => !parts.includes(g))
  if (!placed) s.tray.unshift(product)
  s.choices =
    l === 3
      ? [0, 1 + rand(s, 'merge', 3)]
      : l === 4
        ? [...new Set(parts.filter((g) => g.t === t).map((g) => g.route))]
        : []
  if (s.choices.length === 1) {
    product.route = s.choices[0]!
    s.choices = []
  } else if (s.choices.length) {
    s.product = product.id
    s.phase = 'evolve'
  }
  const w = s.waves.at(-1)
  if (w) w.fusions++
  return product.id
}
export function evolve(s: Run, route: number) {
  const g = find(s, s.product)
  check(s.phase === 'evolve' && g && s.choices.includes(route))
  g.route = route
  s.choices = []
  s.phase = 'prep'
  s.product = 0
}
export function equip(s: Run, id: number, slot: number) {
  const e = find(s, id)
  check(e && !s.tray.includes(e) && s.phase === 'prep' && slot >= 0 && slot < 3)
  const src = s.slots.includes(e) ? s.slots : s.bag
  check(src === s.bag || (s.slots[slot] && s.slots[slot] !== e))
  src[src.indexOf(e)] = s.slots[slot] ?? null
  s.slots[slot] = e
}
