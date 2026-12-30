import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buy, sell } from '../../src/game/prep.ts'
import { empty, gears, make, start, type Run } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'

function full(...cards: string[]) {
  const s = start(5301)
  s.done = 5
  s.cards = cards
  s.gold = 100
  s.slots[0] = make(s, 2)
  s.owned = ['G1', 'G2', 'F1', 'G5', 'G3', 'B1'].map((id) => ({
    id,
    paid: gears[id]!.price,
    wave: 3,
  }))
  s.stock = ['T1', 'B7', 'B3']
  s.locks = [true, true, false]
  return s
}

function rejectsUnchanged(s: Run, action: () => void) {
  const before = structuredClone(s)
  assert.throws(action)
  assert.deepEqual(s, before)
}

test('满栏购买不会出售、扣款、解锁或消耗随机数', () => {
  const s = full('E10')
  for (const i of [0, 1, 2, -1, 3]) rejectsUnchanged(s, () => buy(s, i))
  for (const i of [-1, 6]) rejectsUnchanged(s, () => sell(s, i))
})

test('手动出售再买入只清空和解锁购买格，售款抵扣后刚好达到黄金法则时只赠送一枚', () => {
  const s = full('E5')
  s.netSpent = 33
  s.gold = 87
  const existing = make(s, 0)
  s.tray.push(existing)
  const initial = structuredClone(s)
  sell(s, 2)
  buy(s, 1)
  assert.deepEqual(
    s.owned.map((o) => o.id),
    ['G1', 'G2', 'G5', 'G3', 'B1', 'B7'],
  )
  assert.deepEqual(s.owned[5], { id: 'B7', paid: 100, wave: 5 })
  assert.deepEqual(s.stock, ['T1', null, 'B3'])
  assert.deepEqual(s.locks, [true, false, false])
  assert.deepEqual([s.gold, s.netSpent, s.firstPurchase], [0, 0, true])
  assert.equal(s.tray.length, 2)
  assert.deepEqual(s.tray[1], existing)
  assert.ok(s.tray[0]!.quality >= 1)
  assert.deepEqual(s.fresh, [initial.serial + 1])
  assert.deepEqual(validate({ ...empty(), active: structuredClone(s) }).active, s)
  rejectsUnchanged(s, () => buy(s, 1))
})

test('幸运商人先折价，满月回馈后返现。售款加持币必须够支付折后全价', () => {
  const s = full('E4', 'E5', 'E10')
  s.netSpent = 95
  s.gold = 37
  sell(s, 4)
  assert.equal(s.gold, 69)
  rejectsUnchanged(s, () => buy(s, 1))
  s.gold++
  buy(s, 1)
  assert.deepEqual([s.gold, s.netSpent, s.tray.length, s.owned[5]!.paid], [14, 119, 0, 56])
})

test('沿用旧装备实付价。售款高于售价时余额增加，净消费允许回退至负数', () => {
  const s = full('E4', 'E5', 'E10')
  s.owned[5] = { id: 'T3', paid: 150, wave: 1 }
  s.gold = 0
  sell(s, 5)
  assert.equal(s.gold, 120)
  buy(s, 1)
  assert.deepEqual([s.gold, s.netSpent, s.owned[5]!.paid], [64, -64, 56])
})
