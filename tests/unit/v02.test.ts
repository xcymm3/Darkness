import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, build, empty, start, statsFor, find } from '../../src/game/state.ts'
import { merge, evolve } from '../../src/game/prep.ts'
import { Battle } from '../../src/game/battle.ts'
import { validate } from '../../src/game/save.ts'

test('同级异系合成与放入顺序无关，删除错系词条，最多两种传奇', () => {
  const s = start(240)
  for (const [i, t] of [0, 0, 1].entries()) {
    const g = make(s, t)
    g.aff = [
      { bind: t, q: 1, kind: 0 },
      { bind: -1, q: 4, kind: i },
      { bind: -1, q: 4, kind: i },
    ]
    s.bag[i] = g
  }
  const copy = structuredClone(s)
  const g = find(s, merge(s, 1, [2, 3]))!
  assert.deepEqual(g, find(copy, merge(copy, 3, [1, 2])))
  assert.deepEqual(g.stats, statsFor(g.t))
  assert.equal(g.l, 2)
  assert.equal(new Set(g.aff.filter((a) => a.q === 4).map((a) => a.kind)).size, 2)
  assert.equal(g.aff.filter((a) => a.q === 4).length, 2)
  assert.ok(g.aff.every((a) => a.bind === -1 || a.bind === g.t))
})
test('四级只允许从同系材料的已有形态选，存档恢复不重抽', () => {
  const s = start(34)
  for (const i of [0, 1, 2]) s.bag[i] = { ...make(s, 2), l: 3, route: i + 1 }
  const id = merge(s, 3, [2, 1])
  const restored = validate(structuredClone({ ...empty(), active: s })).active!
  assert.deepEqual(restored.choices, [1, 2, 3])
  assert.throws(() => evolve(restored, 0))
  evolve(restored, 3)
  assert.equal(find(restored, id)!.route, 3)
  assert.equal(restored.phase, 'prep')
})
test('同系、双系主副、三系阵容按上阵元素重新计算', () => {
  const s = start(21)
  const [a, b, c] = [0, 1, 2].map((t) => ({ ...make(s, t), aff: [] }))
  s.owned = ['T1', 'T2'].map((id) => ({ id, paid: 6, wave: 1 }))
  s.slots = [a!, null, null]
  assert.equal(build(s, a!).damage, 0)
  s.slots[1] = b!
  assert.ok(Math.abs(build(s, a!).damage - 0.6) < 1e-8)
  assert.ok(Math.abs(build(s, b!).damage + 0.4) < 1e-8)
  s.slots[2] = c!
  assert.ok(Math.abs(build(s, a!).damage - 0.35) < 1e-8)
})
test('暗刺背面不空放，转身后命中，风刃无法击退首领', () => {
  const s = start(1)
  s.slots[0] = make(s, 5)
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const mob = b.spawn(0, { x: 560, y: 344 })
  b.advance(0, 0)
  assert.equal(b.rounds[0], 0)
  b.advance(-1, 0)
  assert.equal(b.rounds[0], 1)
  assert.ok(mob.hp <= 0)
  s.done = 9
  s.slots[0] = make(s, 4)
  const boss = new Battle(s)
  boss.boss!.speed = 0
  const x = boss.boss!.x
  for (let i = 0; i < 40; i++) boss.advance(0, 0)
  assert.equal(x, boss.boss!.x)
  assert.ok(boss.boss!.hp < boss.boss!.max)
})
test('普通波发券，赏金与神秘箱结算一次，金币独立计息', () => {
  const p = empty(),
    s = (p.active = start(111))
  s.phase = 'fight'
  s.gold = 400
  s.slots[0] = make(s, 0)
  s.owned = ['B1', 'B2', 'B3'].map((id) => ({ id, wave: 1, paid: 3 }))
  const b = new Battle(s)
  assert.equal(b.schedule.filter((e) => e.k === 10).length, 4)
  b.report.boxes = 2
  b.report.boxKinds[3] = 1
  b.win = b.over = true
  b.finish(p)
  b.finish(p)
  assert.equal(p.active.vouchers, 6)
  assert.equal(b.report.interest, 30)
  assert.equal(p.active.gold, 450)
})
test('火球持续刷新燃烧仍会跳伤，初始只命中单个目标', () => {
  const s = start(7)
  s.slots[0] = make(s, 0)
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  for (const d of [40, 45]) {
    const m = b.spawn(0, { x: 640 + d, y: 344 })
    m.hp = m.max = 500
    m.speed = 0
  }
  for (let i = 0; i < 65; i++) b.advance(0, 0)
  const hp = b.mobs[0]!.hp
  for (let i = 0; i < 10; i++) b.advance(0, 0)
  assert.ok(b.mobs[0]!.hp < hp)
  assert.equal(b.mobs[1]!.hp, 500)
})
