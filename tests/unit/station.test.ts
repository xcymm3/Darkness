import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gears, make, start, find } from '../../src/game/state.ts'
import { buy, sell, merge, refill } from '../../src/game/prep.ts'
import {
  arrange,
  autoFill,
  benchWith,
  dismantle,
  moveGem,
  qualityOf,
  ready,
} from '../../src/game/inventory.ts'
import { Panel } from '../../src/game/pages.ts'
import { gearArt } from '../../src/game/station.ts'

function fixture() {
  const s = start(1729)
  s.phase = 'prep'
  s.done = 1
  s.slots[0] = make(s, 0)
  s.gold = 500
  refill(s, false)
  for (const [i, t] of [0, 2, 1, 3, 0].entries()) {
    const g = make(s, t)
    g.aff = [{ kind: 0, bind: -1, q: i % 3 }]
    s.bag[i] = g
  }
  return s
}
test('Three shelf slots, nine reels symbols, 36 movable cells, two sets of three, individual item artwork', () => {
  const s = fixture(),
    html = new Panel().prep(s)
  assert.equal(s.stock.length, 3)
  assert.equal(s.locks.length, 3)
  assert.equal(html.match(/data-do="quote /g)?.length, 3)
  assert.equal(html.match(/class="symbol /g)?.length, 9)
  assert.equal(html.match(/data-zone="bag"/g)?.length, 36)
  for (const zone of ['slots', 'bench'])
    assert.equal(html.split('data-zone="' + zone + '"').length - 1, 3)
  assert.ok(!html.includes('data-do="work"') && !html.includes('data-do="shop"'))
  assert.equal(new Set(Object.keys(gears).map(gearArt)).size, 18)
  assert.ok(Object.keys(gears).every((k) => !gearArt(k).includes('-20%')))
})
test('用券买六件唯一装备，卖出才可换装，刷新逐次涨价', () => {
  const s = fixture()
  s.vouchers = 100
  for (const [i, id] of Object.keys(gears).slice(0, 6).entries()) {
    s.stock[0] = id
    buy(s, 0)
    assert.equal(s.owned.length, i + 1)
    s.stock[0] = id
    assert.throws(() => buy(s, 0))
  }
  s.stock[0] = 'G6'
  assert.throws(() => buy(s, 0))
  sell(s, 0)
  buy(s, 0)
  sell(s, 5)
  assert.equal(s.vouchers, 57)
  refill(s)
  refill(s)
  assert.equal(s.vouchers, 52)
  assert.equal(s.gold, 500)
  assert.ok(s.stock.every((id) => !s.owned.some((o) => o.id === id)))
})
test('Drag to free space, exchange locked items, move on and off the team, including full bag', () => {
  const s = fixture(),
    a = s.bag[0]!,
    b = s.bag[1]!,
    startGem = s.slots[0]!
  a.lock = true
  moveGem(s, a.id, 'bag', 35)
  assert.equal(s.bag[0], null)
  moveGem(s, a.id, 'bag', 1)
  assert.equal(s.bag[35], b)
  moveGem(s, a.id, 'slots', 1)
  assert.equal(s.slots[1], a)
  moveGem(s, a.id, 'slots', 0)
  assert.equal(s.slots[1], startGem)
  moveGem(s, a.id, 'slots', 2)
  assert.equal(s.slots[0], null)
  s.bag = s.bag.map((g) => g ?? make(s, 1))
  moveGem(s, a.id, 'bag', 35)
  assert.equal(s.slots[2], b)
  assert.ok(s.bag[35]?.lock)
  assert.throws(() => moveGem(s, a.id, 'bag', 36))
  assert.equal(new Set([...s.bag, ...s.slots].filter(Boolean)).size, 38)
})
test('Both sorts preserve workbench IDs, quality uses best trait, result replaces locked active base', () => {
  const s = fixture(),
    base = s.slots[0]!
  base.lock = true
  s.bag[1]!.aff.push({ kind: 5, bind: -1, q: 4 })
  let bench = benchWith(s, [0, 0, 0], 2, s.bag[1]!.id)
  bench = benchWith(s, bench, 0, s.bag[2]!.id)
  bench = benchWith(s, bench, 1, base.id)
  arrange(s, 'quality')
  assert.deepEqual(
    s.bag.slice(0, 5).map((g) => qualityOf(g!)),
    [4, 2, 1, 0, 0],
  )
  arrange(s, 'type')
  assert.deepEqual(
    s.bag.slice(0, 5).map((g) => g!.t),
    [0, 0, 1, 2, 3],
  )
  assert.ok(ready(s, bench))
  const product = merge(s, bench[1], [bench[0], bench[2]])
  assert.equal(s.slots[0]!.id, product)
  assert.ok(s.slots[0]!.lock)
  assert.equal(s.slots[0]!.l, 2)
  assert.equal(qualityOf(s.slots[0]!), 4)
  assert.equal(s.bag.filter(Boolean).length, 3)
})
test('Workbench rejects protected or incompatible ingredients and supports constrained autofill', () => {
  const s = fixture(),
    e = s.bag[0]!
  e.lock = true
  s.bag[1]!.l = 2
  const base = benchWith(s, [0, 0, 0], 1, e.id)
  assert.equal(benchWith(s, base, 0, s.slots[0]!.id)[0], s.slots[0]!.id)
  s.slots[0]!.lock = true
  assert.throws(() => benchWith(s, base, 0, s.slots[0]!.id))
  assert.throws(() => benchWith(s, base, 2, s.bag[1]!.id))
  assert.deepEqual(benchWith(s, base, 0, e.id), [e.id, 0, 0])
  const filled = autoFill(s, base)
  assert.ok(ready(s, filled))
  assert.notEqual(filled[0], filled[2])
  assert.equal(ready(s, [filled[0], filled[1], 0]), false)
})
test('Successive single-click dismantling never sells, never deletes a protected or final gem', () => {
  const s = fixture(),
    e = s.bag[0]!
  e.lock = true
  assert.throws(() => dismantle(s, e.id))
  assert.throws(() => dismantle(s, s.slots[0]!.id))
  moveGem(s, s.slots[0]!.id, 'bag', 30)
  for (const g of s.bag) if (g && !g.lock) dismantle(s, g.id)
  e.lock = false
  assert.throws(() => dismantle(s, e.id))
  assert.equal(find(s, e.id), e)
  assert.equal(s.gold, 500)
})
