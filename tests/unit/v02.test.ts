import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, build, empty, start, statsFor, find } from '../../src/game/state.ts'
import { merge } from '../../src/game/prep.ts'
import { Battle } from '../../src/game/battle.ts'
import { validate } from '../../src/game/save.ts'

test('主体决定类型，消除异系词条，兼容词条叠加', () => {
  const s = start(240)
  for (const [i, t] of [0, 0, 1].entries()) {
    const g = make(s, t, { route: -1 })
    g.aff = [
      { bind: t, q: 0, kind: 0 },
      { bind: -1, q: 0, kind: 1 },
    ]
    s.bag[i] = g
  }
  const copy = structuredClone(s)
  const fire = find(s, merge(s, 1, [2, 3]))!,
    ice = find(copy, merge(copy, 3, [1, 2]))!
  assert.deepEqual([fire.t, fire.aff.length, ice.t, ice.aff.length], [0, 5, 1, 4])
  assert.deepEqual(ice.stats, statsFor(1))
  assert.equal(fire.l, 2)
  assert.ok(fire.aff.every((a) => a.bind === -1 || a.bind === 0))
})
test('四级金色自动沿用主体形态，存档恢复不重抽', () => {
  const s = start(34)
  s.bag[0] = { ...make(s, 2, { route: 3 }), l: 3 }
  s.bag[1] = { ...make(s, 1, { route: -1 }), l: 3 }
  s.bag[2] = { ...make(s, 4, { route: 1 }), l: 3 }
  const id = merge(s, 1, [2, 3])
  const restored = validate(structuredClone({ ...empty(), active: s })).active!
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
test('黑猫可独立攻击角色身后的目标，风刃无法击退首领', () => {
  const s = start(1)
  s.slots[0] = make(s, 5, { route: -1 })
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const mob = b.spawn(0, { x: 560, y: 344 })
  b.advance(0, 0)
  assert.equal(b.companions.length, 1)
  for (let i = 0; i < 24; i++) b.advance(0, 0)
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
test('开箱达人翻倍刷新，金币靠近拾取，按出战余额计息一次', () => {
  const p = empty(),
    s = (p.active = start(111))
  s.phase = 'fight'
  s.gold = 400
  s.cards = ['E2']
  s.slots[0] = make(s, 0)
  s.owned = ['B1', 'B3'].map((id) => ({ id, wave: 1, paid: 3 }))
  const b = new Battle(s)
  assert.equal(b.schedule.filter((e) => e.k === 10).length, 2)
  b.coins = Array.from({ length: 5 }, () => ({ ...b.player, box: true, pulled: false }))
  b.pickup()
  b.win = b.over = true
  b.finish(p)
  b.finish(p)
  assert.equal(b.report.boxGold, 5)
  assert.equal(b.report.interest, 80)
  assert.equal(p.active.gold, 485)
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
