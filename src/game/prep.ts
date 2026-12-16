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
  shuffle,
  trait,
  elements,
} from './state.ts'
import type { Gem, Run, Rescue } from './state.ts'

export function check(ok: unknown, msg = '操作已失效，请重新选择'): asserts ok {
  if (!ok) throw Error(msg)
}
export const price = (s: Run, id: string) =>
  Math.ceil(rules.prices[gears[id]!.tier]! * (own(s, 'B3') ? 0.9 : 1))
export const spinCost = (s: Run) =>
  Math.ceil(
    (rules.firstCost + rules.costStep * Math.floor(s.paid / (has(s, 'E2') ? 2 : 1))) *
      (has(s, 'R3') ? 1.5 : 1),
  )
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
export function offer(s: Run) {
  const possible = Object.keys(boosts).filter(
    (id) =>
      !has(s, id) &&
      (id === 'L7'
        ? s.cards.some((c) => c.startsWith('L'))
        : boosts[id]!.requires === '无' || has(s, id.startsWith('C') ? 'C1' : 'M1')),
  )
  s.options = shuffle(s, 'cards', possible).slice(0, 3)
  s.phase = 'choose'
}
export function choose(s: Run, id: string) {
  check(s.phase === 'choose' && s.options.includes(id) && !has(s, id))
  s.cards.push(id)
  s.options = []
  s.phase = 'prep'
  s.paid = s.refresh = 0
  s.used = {}
  s.fresh = []
  s.loss = []
  s.rounds = []
  s.note = ''
  if (has(s, 'E1')) s.tickets++
  refill(s, false)
}
const limits: Record<string, number> = { S1: 3, S2: 2, S3: 2, S4: 1, S5: 1, M1: 1, M2: 1 }
export function left(s: Run, id: string) {
  return (id.startsWith('S') ? own(s, id) : has(s, id)) ? limits[id]! - (s.used[id] ?? 0) : 0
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
export const matches = (board: number[]) => lines.filter((l) => l.every((i) => board[i] === board[l[0]!]))
function cell(s: Run, bias: number) {
  const t = rand(s, 'board', bias < 0 ? 4 : 5)
  return t === 4 ? bias : t
}
export function jackpot(s: Run, board: number[]) {
  if (has(s, 'R5'))
    for (let t = 0; t < 4; t++) if (board.filter((x) => x === t).length >= 7) return board.fill(t)
  return board
}
function generate(s: Run, bias: number, lock: number) {
  return jackpot(
    s,
    seq(9).map((i) => (i === lock ? s.board[i]! : cell(s, bias))),
  )
}
export function spin(s: Run, free = false, bias = -1, lock = -1, fixture?: number[]) {
  const cost = free ? 0 : spinCost(s)
  check(s.phase === 'prep' && (free ? s.tickets > 0 : s.gold >= cost), '余额或券不足')
  if (lock >= 0) {
    check(s.board[lock] != null)
    use(s, 'S1')
  }
  if (bias >= 0) {
    check(bias < 4)
    use(s, 'S2')
  }
  if (free) s.tickets--
  else {
    s.paid++
    s.total++
    s.gold -= cost
  }
  const pity = !free && s.total % rules.pityEvery === 0
  let board = fixture ? jackpot(s, [...fixture]) : generate(s, bias, lock)
  while (pity && !matches(board).length) board = generate(s, bias, lock)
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
    check(x[a] != null && b >= 0 && b <= 3 && x[a] !== b)
    x[a] = b
  }
  return x
}
export function rescue(s: Run, id = '', a = -1, b = -1) {
  const p = s.pending
  check(s.phase === 'rescue' && p && ['', 'S3', 'S4', 'S5'].includes(id))
  if (id) use(s, id)
  const board = id === 'S3' ? generate(s, p.bias, p.lock) : jackpot(s, changeBoard(p, id, a, b))
  settle(s, { ...p, board })
}
function settle(s: Run, p: Rescue) {
  const on = (id: string) => has(s, id)
  s.pending = null
  s.phase = 'prep'
  s.fresh = []
  s.rounds = []
  s.loss = [0, 0, 0, 0]
  let board = p.board,
    twin = false,
    credit = 0,
    num = 0
  const success = matches(board).length > 0
  const multiplier =
    (on('R2') && success && rand(s, 'proc') < 8 ? 3 : 1) *
    (p.free ? 1 : (on('R3') ? 2 : 1) * (on('R1') && s.total % rules.pityEvery === 0 ? 2 : 1))
  const give = (gem: Gem) => {
    const i = s.bag.indexOf(null)
    if (i < 0) {
      s.loss[gem.t] = s.loss[gem.t]! + 1
      s.lost++
      return
    }
    s.bag[i] = gem
    s.fresh.push(gem.id)
  }
  for (let round = 0; round < (on('C5') ? 10 : on('C1') ? 5 : 1); round++) {
    const win = matches(board),
      n = win.length
    s.board = board
    if (!n) {
      s.rounds.push({ board, lines: [], amount: 0, coins: 0, factor: 1 })
      break
    }
    const kinds = win.map((l) => board[l[0]!]!),
      award = kinds.slice()
    const extra = (fn: (l: number[]) => boolean, k = 1) =>
      win.forEach((l, i) => {
        if (fn(l)) for (let j = 0; j < k; j++) award.push(kinds[i]!)
      })
    if (on('L1')) extra((l) => l[1]! - l[0]! === 1)
    if (on('L2')) extra((l) => l[1]! - l[0]! === 3)
    if (on('L3')) extra((l) => lines.indexOf(l) >= 6, 2)
    if (on('L4')) extra((l) => l.includes(4))
    if (on('L5'))
      board.forEach((v, i) => {
        if (win.filter((l) => l.includes(i)).length >= 2) award.push(v)
      })
    if (on('L6') && n >= 2) award.push(...kinds)
    if (on('C2')) for (let j = 0; j < round; j++) award.push(...kinds)
    if (!p.free && !round && on('R4')) award.push(...Array(s.miss).fill(kinds[0]))
    const factor = multiplier * (n >= 3 && on('L7') ? 2 : 1),
      amount = award.length * factor
    const coins = (n === 2 ? 3 : 0) + (round && on('C3') ? 3 : 0) + (on('E4') ? n * 2 : 0)
    credit += coins
    num += n
    s.rounds.push({ board, lines: win, amount, coins, factor })
    for (let i = 0; i < amount; i++) {
      if (on('Q2')) s.created++
      const floor =
        n === 8 && !i
          ? 4
          : n >= 4 || (n === 3 && !i) || (round >= 2 && on('C4')) || (on('Q2') && s.created % 5 === 0)
            ? 2
            : 0
      const gem = make(s, award[i % award.length]!, floor)
      give(gem)
      if (on('Q5') && !twin && gem.aff[0]!.q === 4) {
        twin = true
        give({ ...structuredClone(gem), id: ++s.serial })
      }
    }
    if (!on('C1') || round === (on('C5') ? 9 : 4)) break
    const cleared = new Set(win.flat()),
      next = board.slice()
    for (let c = 0; c < 3; c++) {
      const col = [c + 6, c + 3, c].filter((i) => !cleared.has(i)).map((i) => board[i]!)
      for (let j = 0; j < 3; j++) next[c + 6 - j * 3] = col[j] ?? cell(s, p.bias)
    }
    board = jackpot(s, next)
  }
  if (!p.free) {
    if (!success && on('E3')) credit += Math.floor(p.cost / 2)
    if (on('R4')) s.miss = success ? 0 : Math.min(3, s.miss + 1)
    if (success && on('E5') && ++s.wins % 5 === 0) s.tickets++
  }
  s.gold += credit
  const lost = s.loss
    .map((n, i) => (n ? elements[i] + '×' + n : ''))
    .filter(Boolean)
    .join(' ')
  s.note =
    (success ? num + ' 线 · 入库 ' + s.fresh.length : '未连线') +
    (credit ? ' · +' + credit + ' 金' : '') +
    (lost ? ' · 损失 ' + lost : '')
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
export function merge(s: Run, id: number, ids: number[], furnace = false) {
  const base = find(s, id)
  check(base && s.phase === 'prep' && ids.length === (furnace ? 1 : 2) && new Set(ids).size === ids.length)
  const mats = ids.map((key) => {
    const e = find(s, key)
    check(eligible(s, base, e))
    return e
  })
  if (furnace) {
    check(base.l <= 2)
    use(s, 'M' + base.l)
  }
  const aff = [base, ...mats].flatMap((e) => e.aff.map((a) => ({ ...a })))
  if (has(s, 'M4')) for (const a of aff) if (!active(a, base.t) && rand(s, 'merge') < 30) a.bind = base.t
  const low = aff.filter((a) => a.q <= 1)
  if (has(s, 'M5') && low.length) low[rand(s, 'merge', low.length)]!.q++
  if (has(s, 'M3') && !furnace && mats.every((e) => e.t === base.t)) aff.push(trait(s, base.t, 0, 'merge'))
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
