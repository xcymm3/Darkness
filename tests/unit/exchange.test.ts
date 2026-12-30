import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exchangeBody } from '../../src/game/exchange.ts'
import { buy, exchange, exchangeOffer, exchangePreview, sell } from '../../src/game/prep.ts'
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

test('满栏购买先挑选再确认，两层预览均不出售、不购买、不消耗随机数', () => {
  const s = full('E10')
  const before = structuredClone(s)
  rejectsUnchanged(s, () => buy(s, 1))
  const offer = exchangeOffer(s, 1)
  const choices = exchangeBody(offer)
  assert.equal(choices.match(/data-do="exchangePick /g)?.length, 6)
  assert.doesNotMatch(choices, /exchangeConfirm|data-do="(buy|sell|sold) /)
  assert.ok(choices.includes(gears.B7!.desc))
  assert.ok(!choices.includes(gears.B7!.family))
  for (const [slot, { id }] of s.owned.entries()) {
    assert.ok(choices.includes('data-gear="' + id + '"'))
    assert.ok(choices.includes(gears[id]!.name))
    const detail = exchangeBody(offer, slot)
    assert.ok(!detail.includes(gears[id]!.family) && !detail.includes(gears.B7!.family))
    assert.ok(detail.includes(gears[id]!.desc))
    assert.ok(detail.includes(gears.B7!.desc))
    assert.match(detail, /data-do="exchangeBack"/)
    assert.match(detail, /data-do="exchangeConfirm"[^>]*>确认替换/)
    assert.doesNotMatch(detail, /exchangePick|data-do="(buy|sell|sold) /)
  }
  assert.deepEqual(s, before)
})

test('原位替换只清空和解锁购买格，售款抵扣后刚好达到黄金法则时只赠送一枚', () => {
  const s = full('E5')
  s.netSpent = 33
  s.gold = 87
  const existing = make(s, 0)
  s.tray.push(existing)
  const initial = structuredClone(s)
  const offer = exchangeOffer(s, 1)
  assert.match(exchangeBody(offer, 2), /黄金法则赠送/)
  exchange(s, offer, 2)
  assert.deepEqual(
    s.owned.map((o) => o.id),
    ['G1', 'G2', 'B7', 'G5', 'G3', 'B1'],
  )
  assert.deepEqual(s.owned[2], { id: 'B7', paid: 100, wave: 5 })
  assert.deepEqual(s.stock, ['T1', null, 'B3'])
  assert.deepEqual(s.locks, [true, false, false])
  assert.deepEqual([s.gold, s.netSpent, s.firstPurchase], [0, 0, true])
  assert.equal(s.tray.length, 2)
  assert.deepEqual(s.tray[1], existing)
  assert.ok(s.tray[0]!.quality >= 1)
  assert.deepEqual(s.fresh, [initial.serial + 1])
  assert.deepEqual(validate({ ...empty(), active: structuredClone(s) }).active, s)
  rejectsUnchanged(s, () => exchange(s, offer, 2))

  // The same transactions separately must give identical money, progress and random rewards.
  sell(initial, 2)
  buy(initial, 1)
  initial.owned.splice(2, 0, initial.owned.pop()!)
  assert.deepEqual(s, initial)
})

test('幸运商人先折价，满月回馈后返现。售款加持币必须够支付折后全价', () => {
  const s = full('E4', 'E5', 'E10')
  s.netSpent = 95
  s.gold = 37
  const short = exchangeOffer(s, 1)
  assert.equal(exchangePreview(short, 4).short, 1)
  assert.match(exchangeBody(short, 4), /data-do="exchangeConfirm"[^>]*disabled[^>]*>还差 1 金/)
  rejectsUnchanged(s, () => exchange(s, short, 4))
  s.gold++
  const offer = exchangeOffer(s, 1)
  const body = exchangeBody(offer, 4)
  for (const amount of [
    '原价 100 金 · 折后 70 金',
    '售出 +32 金',
    '需自付</dt><dd>38 金',
    '首购返还</dt><dd>14 金',
    '净支出</dt><dd>24 金',
    '换后余额</dt><dd>14 金',
  ])
    assert.ok(body.includes(amount), amount)
  assert.doesNotMatch(body, /黄金法则赠送/)
  exchange(s, offer, 4)
  assert.deepEqual([s.gold, s.netSpent, s.tray.length, s.owned[4]!.paid], [14, 119, 0, 56])
  assert.equal(exchangeOffer(s, 0).rebate, 0)
})

test('沿用旧装备实付价。售款高于售价时余额增加，净消费允许回退至负数', () => {
  const s = full('E4', 'E5', 'E10')
  s.owned[5] = { id: 'T3', paid: 150, wave: 1 }
  s.gold = 0
  const offer = exchangeOffer(s, 1)
  const body = exchangeBody(offer, 5)
  assert.match(body, /实付 150 金 · 售出 \+120 金/)
  assert.match(body, /净收入<\/dt><dd>64 金/)
  assert.equal(exchangePreview(offer, 5).required, 0)
  exchange(s, offer, 5)
  assert.deepEqual([s.gold, s.netSpent, s.owned[5]!.paid], [64, -64, 56])
})

test('陈旧确认、已售罄、换波、锁变动、栏位失效都不能误售或扣款', () => {
  const changes: ((s: Run) => void)[] = [
    (s) => {
      s.id = 'other'
    },
    (s) => {
      s.done++
    },
    (s) => {
      s.phase = 'fight'
    },
    (s) => {
      s.evolution = { id: 1, choices: [s.slots[0]!.aff[0]!, s.slots[0]!.aff[0]!] }
    },
    (s) => {
      s.gold++
    },
    (s) => {
      s.netSpent++
    },
    (s) => {
      s.owned[2]!.id = 'F4'
    },
    (s) => {
      s.owned[2]!.paid--
    },
    (s) => {
      s.owned.pop()
    },
    (s) => {
      s.stock[1] = 'T2'
    },
    (s) => {
      s.stock[1] = 'G1'
    },
    (s) => {
      s.stock[1] = null
    },
    (s) => {
      s.refresh++
    },
    (s) => {
      s.locks[1] = false
    },
    (s) => {
      s.cards.push('E4')
    },
    (s) => {
      s.firstPurchase = true
    },
  ]
  for (const change of changes) {
    const s = full('E5', 'E10')
    const offer = exchangeOffer(s, 1)
    change(s)
    rejectsUnchanged(s, () => exchange(s, offer, 2))
  }
  const s = full()
  for (const i of [-1, 0.5, 6]) {
    rejectsUnchanged(s, () => exchangeOffer(s, i))
    rejectsUnchanged(s, () => exchange(s, exchangeOffer(s, 1), i))
  }
})
