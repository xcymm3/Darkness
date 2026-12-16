import {
  active,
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
import type { Gem, Run, Rescue } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (s: Run, id: string) =>
  Math.ceil(rules.prices[gears[id]!.tier]! * (own(s, 'B3') ? 0.9 : 1))
export const spinCost = (s: Run) =>
  s.freeNext ? 0 : rules.firstCost + rules.costStep * Math.floor(s.spins / (has(s, 'E3') ? 2 : 1))
export const refreshFee = (s: Run) => 3 + s.refresh * 2
export function gearRoll(s: Run, wave: number, reserved: string[], key = 'shop') {
  const pools = rules.shelfWeights[wave - 1]!.map((weight, i) => ({
    weight,
    pool: Object.keys(gears).filter(
      (id) => gears[id]!.tier === i && (!gears[id]!.unique || (!own(s, id) && !reserved.includes(id))),
    ),
  })).filter((p) => p.weight && p.pool.length)
  let roll = rand(
    s,
    key,
    pools.reduce((v, p) => p.weight + v, 0),
  )
  for (const { pool, weight } of pools) if ((roll -= weight) < 0) return pool[rand(s, key, pool.length)]!
  return 'F1'
}
// Prefer previously locked goods when opening an older four-slot save.
export function compactShelf(s: Run) {
  if (s.stock.length <= 3) return
  const index = s.locks[3] ? s.locks.lastIndexOf(false) : 3
  if (index < 0) return // Four locked items stay available until the first purchase.
  const at = index
  s.stock.splice(at, 1)
  s.locks.splice(at, 1)
}
export function refill(s: Run, paid = true) {
  compactShelf(s)
  if (paid) {
    check(s.phase === 'prep' && !s.locks.every(Boolean) && s.gold >= refreshFee(s), '无法刷新')
    s.gold -= refreshFee(s)
    s.refresh++
  }
  s.stock = s.stock.map((id, i) => (s.locks[i] ? id : null))
  for (let i = 0; i < s.stock.length; i++)
    if (!s.stock[i])
      s.stock[i] = gearRoll(
        s,
        s.done,
        s.stock.map((id) => id ?? ''),
      )
}
export function buy(s: Run, i: number) {
  const id = s.stock[i]
  check(s.phase === 'prep' && id && (!gears[id]!.unique || !own(s, id)))
  const paid = price(s, id)
  check(s.gold >= paid, '金币不足')
  s.owned.push({ id, paid, wave: s.done })
  s.gold -= paid
  s.locks[i] = false
  s.stock[i] = null
  compactShelf(s)
}
// Odd waves offer a draft, even waves enter the same preparation without a draft.
export function offer(s: Run) {
  if (s.done % 2 === 0 && !s.reselect) return beginPrep(s)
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
  if (s.reselect) {
    if (s.cards.length < Math.ceil(s.done / 2)) return offer(s)
    s.phase = s.reselect
    delete s.reselect
    return
  }
  beginPrep(s)
}
export function beginPrep(s: Run) {
  s.options = []
  s.phase = 'prep'
  s.spins = s.refresh = 0
  s.used = {}
  s.fresh = []
  s.loss = []
  s.rounds = []
  s.note = ''
  refill(s, false)
}
const limits: Record<string, number> = { S1: 3, S2: 2, S3: 2, S4: 1, S5: 1 }
export function left(s: Run, id: string) {
  return own(s, id) ? (limits[id] ?? 0) - (s.used[id] ?? 0) : 0
}
export function use(s: Run, id: string) {
  check(left(s, id) > 0, '本波次数不足')
  s.used[id] = (s.used[id] ?? 0) + 1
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

export function reelWeights(s: Run, bias = -1) {
  const count = elements.length + (has(s, 'W5') ? 2 : 0)
  const focus = has(s, 'W4') ? s.slots.find((g) => g)?.t : undefined
  // 2(n-1) : (n-2) : ... gives the focused symbol exactly 2/n.
  return seq(count).map(
    (t) => (focus === undefined ? 1 : t === focus ? 2 * (count - 1) : count - 2) * (t === bias ? 2 : 1),
  )
}
export function rollBoard(s: Run, bias: number, lock: number, first: boolean, fixture?: number[]) {
  const weights = reelWeights(s, bias)
  const total = weights.reduce((a, b) => a + b)
  const board = seq(9).map((i) => {
    if (i === 4 && first && has(s, 'W2')) return WILD
    if (i === lock) return s.board[i]!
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
        mid !== lock &&
        board[mid] !== WILD &&
        rand(s, 'board', 2) === 0
      )
        board[mid] = top
    }
  return board
}
export const needsPrizeSlot = (s: Run) => has(s, 'E5') && s.bonusSpins === 9 && !s.bag.includes(null)
export function spin(s: Run, ticket = false, bias = -1, lock = -1, fixture?: number[]) {
  const free = ticket || s.freeNext
  const cost = free ? 0 : spinCost(s)
  check(s.phase === 'prep' && (!ticket || s.tickets > 0) && s.gold >= cost, '余额或券不足')
  check(!needsPrizeSlot(s), '十抽奖励即将发放，请先腾出一格')
  if (lock >= 0) {
    check(
      s.board[lock] != null && !(lock === 4 && !s.spins && has(s, 'W2')),
      '首抽中心为万能符号，请改锁其他格',
    )
    use(s, 'S1')
  }
  if (bias >= 0) {
    check(bias < elements.length)
    use(s, 'S2')
  }
  if (ticket && !s.freeNext) s.tickets--
  s.freeNext = false
  const first = s.spins === 0
  s.spins++
  s.total++
  s.gold -= cost
  let board = rollBoard(s, bias, lock, first, fixture)
  while (first && !matches(board).length) board = rollBoard(s, bias, lock, true)
  const p = { free, cost, bias, lock, board }
  if (!matches(board).length && ['S3', 'S4', 'S5'].some((id) => left(s, id))) {
    s.pending = p
    s.phase = 'rescue'
    return
  }
  settle(s, p)
}
export function changeBoard(p: Rescue, id: string, a: number, b: number) {
  const x = p.board.slice()
  if (id === 'S4') {
    check(x[a] != null && x[b] != null && a !== b)
    ;[x[a], x[b]] = [x[b]!, x[a]!]
  }
  if (id === 'S5') {
    check(x[a] != null && b >= 0 && b < elements.length && x[a] !== b)
    x[a] = b
  }
  return x
}
export function rescue(s: Run, id = '', a = -1, b = -1) {
  const p = s.pending
  check(s.phase === 'rescue' && p && ['', 'S3', 'S4', 'S5'].includes(id))
  if (id) use(s, id)
  const board = id === 'S3' ? rollBoard(s, p.bias, p.lock, false) : changeBoard(p, id, a, b)
  settle(s, { ...p, board })
}
function settle(s: Run, p: Rescue) {
  s.pending = null
  s.phase = 'prep'
  s.fresh = []
  s.loss = elements.map(() => 0)
  s.board = p.board
  const win = matches(p.board),
    n = win.length
  const factor = has(s, 'W5') ? 2 : 1
  const coins =
    (n === 2 ? 3 : 0) + (has(s, 'E2') ? 8 * n : 0) + (!n && has(s, 'E1') ? Math.floor(p.cost / 2) : 0)
  s.gold += coins
  s.freeNext = !n && !p.free && has(s, 'E4')
  // Count final results only: rescue attempts and rejected first-spin boards never count.
  const epic = has(s, 'Q4') && s.wins === 3
  if (n && has(s, 'Q4')) s.wins = epic ? 1 : s.wins + 1
  const prize = has(s, 'E5') && ++s.bonusSpins === 10
  if (prize) s.bonusSpins = 0
  function give(g: Gem) {
    const i = s.bag.indexOf(null)
    if (i < 0) {
      s.loss[g.t] = s.loss[g.t]! + 1
      s.lost++
      return
    }
    s.bag[i] = g
    s.fresh.push(g.id)
  }
  // Reserve space for the guaranteed Lv.3 before filling remaining slots.
  if (prize) give(make(s, rand(s, 'prize', elements.length), 0, true))
  let broken = 0,
    amount = 0
  for (let copy = 0; copy < factor; copy++)
    for (const line of win) {
      if (has(s, 'Q5') && rand(s, 'proc', 2) === 0) {
        broken++
        continue
      }
      const min = n === 8 && !amount ? 4 : epic && !amount ? 3 : n >= 4 || (n === 3 && !amount) ? 2 : 0
      give(make(s, lineType(p.board, line), min))
      amount++
    }
  s.rounds = [{ board: s.board, lines: win, amount, coins, factor }]
  const lost = s.loss.reduce((a, b) => a + b, 0)
  s.note = [
    n ? n + ' 线' + (factor === 2 ? ' ×2' : '') : '未中奖',
    prize ? '赠 Lv.3' : '',
    broken ? '碎 ' + broken : '',
    s.fresh.length ? '入库 ' + s.fresh.length : '',
    coins ? '+' + coins + ' 金' : '',
    lost ? '损失 ' + lost : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function eligible(s: Run, base: Gem, g: Gem | null): g is Gem {
  return !!g && g.id !== base.id && s.bag.includes(g) && !g.lock && g.l === base.l && base.l < 4
}
const quality = (e: Gem) => Math.max(...e.aff.map((a) => a.q))
export function fill(s: Run, base: Gem, selected: number[], filter = -1, need = 2) {
  const rank = (e: Gem) => (e.t === base.t ? Number(!e.aff.every((a) => active(a, base.t))) : 2)
  const pool = s.bag.filter(
    (e): e is Gem =>
      eligible(s, base, e) &&
      !selected.includes(e.id) &&
      (filter === -1 || filter === e.t) &&
      quality(e) < 3 &&
      (base.t === e.t || e.aff.every((a) => active(a, base.t))),
  )
  pool.sort((a, b) => rank(a) - rank(b) || quality(a) - quality(b) || a.id - b.id)
  return [...selected, ...pool.map((e) => e.id)].slice(0, need)
}
export function merge(s: Run, id: number, ids: number[]) {
  const base = find(s, id)
  check(base && s.phase === 'prep' && ids.length === 2 && new Set(ids).size === ids.length)
  const mats = ids.map((key) => {
    const e = find(s, key)
    check(eligible(s, base, e))
    return e
  })
  const aff = [base, ...mats].flatMap((e) => e.aff.map((a) => ({ ...a })))
  mats.forEach((e) => (s.bag[s.bag.indexOf(e)] = null))
  const list = s.slots.includes(base) ? s.slots : s.bag
  const product = { ...base, id: ++s.serial, aff, l: base.l + 1 }
  list[list.indexOf(base)] = product
  if (product.l === 3) {
    s.product = product.id
    s.phase = 'evolve'
  }
  const w = s.waves.at(-1)
  if (w) w.fusions++
  return product.id
}
export function evolve(s: Run, route: number) {
  const g = find(s, s.product)
  check(s.phase === 'evolve' && g && [0, 1, 2].includes(route))
  g.route = route
  s.phase = 'prep'
  s.product = 0
}
export function equip(s: Run, id: number, slot: number) {
  const e = find(s, id)
  check(e && s.phase === 'prep' && slot >= 0 && slot < 3)
  const src = s.slots.includes(e) ? s.slots : s.bag
  check(src === s.bag || (s.slots[slot] && s.slots[slot] !== e))
  src[src.indexOf(e)] = s.slots[slot] ?? null
  s.slots[slot] = e
}
