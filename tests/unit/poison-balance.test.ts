import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { syncForm } from '../../src/game/growth.ts'
import { make, start, skill } from '../../src/game/state.ts'

test('毒瓶的首发半径、伤害跳数和标记持续时间按品质与分支生效', () => {
  for (const [quality, radius, ticks] of [
    [0, 27, 2],
    [1, 52, 6],
    [2, 42, 3],
    [3, 48, 3],
  ] as const) {
    for (const evolution of [-1, 0, 1]) {
      const s = start(127)
      const g = make(s, 3, { quality })
      s.slots[0] = g
      g.evolution = evolution
      g.l = evolution < 0 ? 1 : 2
      syncForm(g)
      const b = new Battle(s)
      b.schedule = []
      b.mobs = []
      const enemy = b.spawn(2, { x: b.player.x + 100, y: b.player.y })
      enemy.speed = 0
      b.advance(0, 0, true)
      const shot = b.shots[0]!
      if (quality === 0 && evolution === 1) {
        assert.equal(shot.poison, 'venom')
        assert.equal(shot.target, enemy)
        assert.equal(shot.landing, undefined)
        shot.apply(enemy)
        const attached = b.visuals.find((v) => v.style === 'zone')!
        assert.equal(attached.to, enemy)
        assert.equal(attached.pulse, 5)
        assert.equal(attached.end - attached.start, 1)
        continue
      }
      const landing = shot.landing!
      const before = b.events.length
      landing.burst(landing.point)
      assert.equal(b.events.length - before, ticks, skill(g))
      const zone = b.visuals.find((v) => v.style === 'zone')!
      assert.equal(zone.r, radius, skill(g))
      assert.ok(Math.abs(zone.end - zone.start - ticks * 0.3) < 1e-6, skill(g))
    }
  }
})

test('高阶毒池第一跳按可见边界命中，旧版毒瓶保留原判定', () => {
  for (const [quality, radius] of [
    [-1, 27],
    [2, 42],
    [3, 48],
  ] as const) {
    const s = start(128)
    const g = make(s, 3, quality === -1 ? { route: 2 } : { quality })
    s.slots[0] = g
    const b = new Battle(s)
    b.schedule = []
    b.mobs = []
    const fixed = (offset: number) => {
      const enemy = b.spawn(2, { x: b.player.x + 100 + offset, y: b.player.y })
      enemy.speed = 0
      return enemy
    }
    fixed(0)
    const edge = fixed(radius)
    const outside = fixed(radius + 1)
    for (let tick = 0; tick < 20; tick++) b.advance(0, 0, true)
    assert.ok(edge.hp < edge.max, skill(g))
    assert.equal(outside.hp, outside.max, skill(g))
  }
})
