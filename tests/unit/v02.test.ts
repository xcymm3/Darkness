import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, build, empty, start } from '../../src/game/state.ts'
import { Battle } from '../../src/game/battle.ts'

test('同系、双系主副、三系阵容按上阵元素重新计算', () => {
  const s = start(21)
  const [a, b, c] = [0, 1, 2].map((t) => ({ ...make(s, t), aff: [] }))
  s.owned = ['T1', 'T2'].map((id) => ({ id, paid: 6, wave: 1 }))
  s.slots = [a!, null, null]
  assert.ok(Math.abs(build(s, a!).damage - 0.6) < 1e-8)
  assert.ok(Math.abs(build(s, a!).interval - a!.stats[1] / .75) < 1e-8)
  s.slots[1] = b!
  assert.ok(Math.abs(build(s, a!).damage - 0.6) < 1e-8)
  assert.ok(Math.abs(build(s, b!).damage) < 1e-8)
  assert.equal(build(s, b!).interval, b!.stats[1])
  s.slots[2] = c!
  assert.ok(Math.abs(build(s, a!).damage - (1.4 * 1.6 - 1)) < 1e-8)
  assert.ok(Math.abs(build(s, a!).interval - a!.stats[1] / (1.2 * .75)) < 1e-8)
  assert.ok(Math.abs(build(s, b!).interval - b!.stats[1] / 1.2) < 1e-8)
})
test('黑猫可独立攻击角色身后的目标，风刃无法击退首领', () => {
  const s = start(1)
  s.slots[0] = make(s, 5, { route: -1 })
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const mob = b.spawn(0, { x: b.player.x - 80, y: b.player.y })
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
  assert.equal(b.schedule.filter((e) => e.k === 10).length, 4)
  b.coins = Array.from({ length: 5 }, () => ({ ...b.player, box: true, pulled: false }))
  b.pickup()
  b.win = b.over = true
  b.finish(p)
  b.finish(p)
  assert.equal(b.report.boxGold, 5)
  assert.equal(b.report.interest, 100)
  assert.equal(p.active.gold, 530)
})
test('火球持续刷新燃烧仍会跳伤，初始只命中单个目标', () => {
  const s = start(7)
  s.slots[0] = make(s, 0, { quality: 0 })
  s.slots[0].aff = [{ kind: 20, q: 3, bind: -1 }]
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  for (const d of [40, 45]) {
    const m = b.spawn(0, { x: b.player.x + d, y: b.player.y })
    m.hp = m.max = 500
    m.speed = 0
  }
  for (let i = 0; i < 65; i++) b.advance(0, 0)
  const hp = b.mobs[0]!.hp
  for (let i = 0; i < 10; i++) b.advance(0, 0)
  assert.ok(b.mobs[0]!.hp < hp)
  assert.equal(b.mobs[1]!.hp, 500)
})
