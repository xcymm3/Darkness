import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boosts, gears, make, start, seq, find, empty, end, build, skill } from '../../src/game/state.ts'
import {
  spin,
  spinCost,
  matches,
  merge,
  evolve,
  fill,
  equip,
  offer,
  buy,
  refill,
} from '../../src/game/prep.ts'
import { Battle } from '../../src/game/battle.ts'
import { validate, verifyWrite } from '../../src/game/save.ts'
const miss = [0, 1, 0, 2, 3, 1, 1, 2, 3]
function prep() {
  const s = start(73)
  s.done = 1
  s.slots[0] = make(s, 0)
  s.slots[0].aff = [{ kind: 0, q: 0, bind: 0 }]
  s.gold = 5000
  s.phase = 'prep'
  refill(s, false)
  return s
}
test('首抽必中，第五抽不再保底。偶数波照常刷新战备', () => {
  const s = prep()
  assert.equal(matches(miss).length, 0)
  for (const price of [10, 15, 20, 25, 30]) {
    assert.equal(spinCost(s), price)
    spin(s, miss)
    assert.equal(s.fresh.length > 0, price === 10)
  }
  s.done = 2
  offer(s)
  assert.equal(s.phase, 'prep')
  assert.equal(spinCost(s), 10)
  spin(s, miss)
  assert.ok(s.fresh.length > 0)
  assert.equal(s.total, 6)
})
test('八线双倍、满仓和稀有保底', () => {
  const s = prep()
  s.cards = ['W5']
  s.bag.fill(null)
  for (let n = 0; n < 3; n++) spin(s, Array(9).fill(0))
  assert.equal(s.rounds[0]!.amount, 16)
  assert.equal(s.lost, 0)
  assert.equal(s.fresh.length, 16)
  assert.equal(new Set(s.tray.map((g) => g.id)).size, 48)
  assert.equal(s.tray[0]!.aff[0]!.q, 4)
  assert.ok(s.bag.every((g) => !g))
  assert.equal(Object.keys(boosts).length, 15)
})
test('同系三合一，锁定随产物保留，进化候选读档一致', () => {
  const p = empty(),
    s = (p.active = prep())
  s.slots[0]!.lock = true
  for (const l of [1, 2, 3]) {
    const a = s.slots[0]!
    const m = [0, 1].map((i) => (s.bag[i] = { ...make(s, a.t), l, route: l === 3 ? 0 : -1 }))
    m[0]!.lock = true
    assert.throws(() =>
      merge(
        s,
        a.id,
        m.map((x) => x.id),
      ),
    )
    m[0]!.lock = false
    merge(
      s,
      a.id,
      m.map((x) => x.id),
    )
    if (l === 2) {
      const r = validate(structuredClone(p)).active!
      assert.deepEqual(r.choices, s.choices)
      assert.equal(r.choices.length, 2)
      assert.equal(r.choices[0], 0)
      evolve(s, 0)
    }
    assert.ok(s.slots[0]!.lock)
  }
  assert.equal(s.slots[0]!.l, 4)
  assert.equal(s.slots[0]!.route, 0)
})
test('All 18 shop entries can be bought, sold-out slots stay empty until refresh, lock persists', () => {
  assert.equal(Object.keys(gears).length, 18)
  for (const id in gears) {
    const s = prep(),
      other = s.stock[2]
    s.vouchers = 20
    s.stock[0] = id
    s.locks[2] = true
    buy(s, 0)
    assert.equal(s.stock[0], null)
    assert.equal(s.owned[0]!.id, id)
    assert.throws(() => buy(s, 0))
    refill(s)
    assert.equal(s.stock[2], other)
    assert.ok(s.stock[0])
  }
})
test('Same item twice rejected, full bag swap is atomic', () => {
  const s = prep()
  s.bag = seq(36).map(() => make(s, 0))
  const e = s.bag[1]!
  equip(s, e.id, 0)
  assert.equal(s.slots[0], e)
  assert.equal(s.bag[1]!.id, 1)
  assert.throws(() => merge(s, e.id, [e.id, s.bag[3]!.id]))
})
test('Each basic and evolved form can hit, same seed and inputs reproduce a checkpoint', () => {
  const forms = new Set<string>()
  for (const t of seq(6))
    for (const l of [1, 3, 4])
      for (const route of l === 1 ? [-1] : seq(4)) {
        const s = start(23),
          g = (s.slots[0] = make(s, t))
        Object.assign(g, { t, l, route })
        const b = new Battle(s)
        b.schedule = []
        b.mobs = []
        for (const a of seq(12)) {
          const e = b.spawn(0, {
            x: 640 + (a % 2 ? 76 : 40) * Math.cos((a * Math.PI) / 6),
            y: 344 + (a % 2 ? 76 : 40) * Math.sin((a * Math.PI) / 6),
          })
          e.hp = e.max = 10000
          e.speed = 0
        }
        for (let i = 0; i < 180; i++) b.advance(0, 0, true)
        forms.add(skill(g))
        assert.ok(b.report.damage[0]! > 0, skill(g))
      }
  assert.equal(forms.size, 54)
  const s = start(12),
    copy = structuredClone(s)
  const run = () => {
    const b = new Battle(s)
    for (let i = 0; i < 1800; i++) b.advance(1, 0, true)
    assert.ok(b.player.x < 1280)
    return b.report
  }
  assert.deepEqual(run(), run())
  assert.deepEqual(s, copy)
})
test('No stacked contact, wave deadline wins ties, boss is untimed, defeat grants once', () => {
  const p = empty(),
    s = (p.active = start(91))
  s.slots[0] = make(s, 0)
  s.phase = 'fight'
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  b.cool[0] = 100
  for (let i = 0; i < 4; i++) b.spawn(0, b.player)
  for (let i = 0; i < 6; i++) b.advance(0, 0)
  assert.equal(b.hp, 98)
  b.hp = 2
  b.tick = 3599
  b.contact = 5
  b.advance(0, 0)
  assert.ok(b.win && b.over && b.hp <= 0)
  b.finish(p)
  b.finish(p)
  assert.equal(p.active.done, 1)
  const next = p.active
  next.phase = 'fight'
  next.done = 9
  const boss = new Battle(next)
  boss.tick = 7200
  boss.advance(0, 0)
  assert.equal(boss.over, false)
  boss.hp = 0
  boss.advance(0, 0)
  boss.finish(p)
  boss.finish(p)
  assert.equal(p.crystal, 25)
  assert.equal(p.reports.length, 1)
})
test('Only ten reports but durable reward receipts; save conflicts and malformed state rejected', () => {
  const p = empty()
  for (let i = 0; i < 12; i++) {
    p.active = start(i + 1)
    p.active.done = 10
    end(p, '胜利', Date.now())
    end(p, '胜利', Date.now())
  }
  assert.equal(p.reports.length, 10)
  assert.equal(p.crystal, 530)
  assert.equal(Object.keys(p.grants).length, 12)
  const q = { ...p, rev: 1, receipt: 'A' }
  assert.ok(verifyWrite(p, q))
  assert.equal(verifyWrite(q, q), false)
  assert.throws(() => verifyWrite(q, { ...q, receipt: 'B' }))
  const bad = start(11)
  bad.bag.pop()
  assert.throws(() => validate({ ...p, active: bad }))
})
