import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boosts, gears, make, start, seq, find, empty, end, build, skill } from '../../src/game/state.ts'
import {
  spin,
  spinCost,
  matches,
  rescue,
  merge,
  evolve,
  fill,
  equip,
  offer,
  choose,
  buy,
  refill,
} from '../../src/game/prep.ts'
import { Battle } from '../../src/game/battle.ts'
import { validate, verifyWrite } from '../../src/game/save.ts'
const miss = [0, 1, 0, 2, 3, 1, 1, 2, 3]
function prep() {
  const s = start(73)
  s.done = 1
  s.gold = 5000
  s.phase = 'prep'
  refill(s, false)
  return s
}
test('Paid fifth is global, tickets do not advance pity and price resets', () => {
  const s = prep()
  assert.equal(matches(miss).length, 0)
  for (const price of [10, 15, 20, 25]) {
    assert.equal(spinCost(s), price)
    spin(s, false, -1, -1, miss)
  }
  s.tickets++
  spin(s, true, -1, -1, miss)
  assert.equal(s.total, 4)
  assert.equal(s.fresh.length, 0)
  offer(s)
  choose(s, s.options[0]!)
  assert.equal(spinCost(s), 10)
  spin(s, false, -1, -1, miss)
  assert.ok(s.fresh.length > 0)
  assert.equal(s.total, 5)
})
test('Eight lines, multiplier order, full bag overflow and capped chains', () => {
  const s = prep()
  s.cards = ['R1', 'R3', 'L1', 'L7']
  s.total = 4
  spin(s, false, -1, -1, Array(9).fill(0))
  assert.equal(s.rounds[0]!.amount, (8 + 3) * 2 * 2 * 2)
  assert.equal(s.fresh.length, 36)
  assert.equal(s.lost, 52)
  assert.equal(new Set(s.fresh).size, 36)
  assert.equal(s.bag[0]!.aff[0]!.q, 4)
  s.cards = Object.keys(boosts)
  assert.equal(s.cards.length, 32)
  for (let i = 0; i < 10; i++) {
    spin(s, false, -1, -1, Array(9).fill(2))
    assert.ok(s.rounds.length <= 10)
  }
})
test('Rescue restores original board without double charging', () => {
  const p = empty(),
    s = (p.active = prep())
  s.owned.push({ id: 'S5', paid: 230, wave: 1 })
  spin(s, false, -1, -1, miss)
  const r = validate(structuredClone(p)).active!
  assert.deepEqual(r.pending!.board, miss)
  rescue(r, 'S5', 1, 0)
  assert.equal(r.total, 1)
  assert.equal(r.gold, 4990)
  assert.equal(r.used.S5, 1)
  assert.throws(() => rescue(r, 'S5', 1, 0))
})
test('Protected base, manual cross-type merge, evolution recovery and Lv4 inheritance', () => {
  const p = empty(),
    s = (p.active = prep())
  let g = s.slots[0]!
  g.lock = true
  const atk = g.stats
  for (const level of [1, 2, 3]) {
    const m = [1, 2].map((t) => ({ ...make(s, t), l: level, aff: [{ bind: t, kind: 0, q: 0 }] }))
    s.bag[0] = m[0]!
    s.bag[1] = m[1]!
    assert.equal(fill(s, g, []).length, 0)
    m[0]!.lock = true
    assert.throws(() =>
      merge(
        s,
        g.id,
        m.map((o) => o.id),
      ),
    )
    m[0]!.lock = false
    g = find(
      s,
      merge(
        s,
        g.id,
        m.map((o) => o.id),
      ),
    )!
    if (level === 2) {
      const r = validate(structuredClone(p)).active!
      assert.equal(r.phase, 'evolve')
      evolve(r, 1)
      assert.equal(r.slots[0]!.route, 1)
      evolve(s, 1)
    }
    assert.ok(g.lock && s.slots[0] === g)
    assert.deepEqual(atk, g.stats)
  }
  assert.equal(g.l, 4)
  assert.equal(g.route, 1)
  assert.equal(build(s, g).damage, 0.04)
  assert.throws(() => merge(s, g.id, [g.id, g.id]))
})
test('All 36 shop entries can be bought, sold-out slots stay empty until refresh, lock persists', () => {
  assert.equal(Object.keys(gears).length, 36)
  for (const id in gears) {
    const s = prep(),
      other = s.stock[2]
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
test('Only bag materials allowed, full bag swap is atomic', () => {
  const s = prep()
  s.bag = seq(36).map(() => make(s, 0))
  const e = s.bag[1]!
  equip(s, e.id, 0)
  assert.equal(s.slots[0], e)
  assert.equal(s.bag[1]!.id, 1)
  assert.throws(() => merge(s, 1, [e.id, s.bag[3]!.id]))
})
test('Each basic and evolved form can hit, same seed and inputs reproduce a checkpoint', () => {
  const forms = new Set<string>()
  for (const t of seq(4))
    for (const l of [1, 3, 4])
      for (const route of l === 1 ? [-1] : seq(3)) {
        const s = start(23),
          g = s.slots[0]!
        Object.assign(g, { t, l, route })
        const b = new Battle(s)
        b.schedule = []
        b.mobs = []
        for (const a of seq(12)) {
          const e = b.spawn(0, {
            x: 640 + 42 * Math.cos((a * Math.PI) / 6),
            y: 344 + 42 * Math.sin((a * Math.PI) / 6),
          })
          e.hp = e.max = 10000
          e.speed = 0
        }
        for (let i = 0; i < 180; i++) b.advance(0, 0, true)
        forms.add(skill(g))
        assert.ok(b.report.damage[0]! > 0, skill(g))
      }
  assert.equal(forms.size, 28)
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
