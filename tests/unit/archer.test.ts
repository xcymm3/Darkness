import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'

function arena() {
  const b = new Battle(start(227))
  b.mobs = []
  b.schedule = []
  return b
}

test('灯弓偶在屏外或超过 230 时继续接近，进入可见射程才瞄准', () => {
  const b = arena()
  const above = b.spawn(4, { x: 640, y: 150 })
  const far = b.spawn(4, { x: 871, y: 344 })
  b.enemy(above)
  b.enemy(far)
  assert.equal(above.warn, null)
  assert.ok(above.y > 150)
  assert.equal(far.warn, null)
  assert.ok(far.x < 871)
  const edge = b.spawn(4, { x: 870, y: 344 })
  b.enemy(edge)
  assert.equal(edge.warn?.kind, '瞄准')
  assert.equal(edge.warn?.end, 0.8)
})

test('普通与精英瞄准 0.8 秒后沿锁定方向只放一箭，放箭后冷却 3.2 秒', () => {
  for (const elite of [false, true]) {
    const b = arena()
    const bow = b.spawn(4, { x: 840, y: 344 })
    bow.elite = elite
    b.enemy(bow)
    const theta = bow.warn!.theta
    b.player.y += 40
    for (let i = 0; i < 47; i++) b.advance(0, 0)
    assert.equal(b.shots.length, 0)
    b.advance(0, 0)
    assert.equal(b.shots.length, 1)
    const arrow = b.shots[0]!
    assert.equal(arrow.theta, theta)
    assert.equal(arrow.target, null)
    assert.equal(arrow.speed, 125)
    assert.equal(bow.ready, 4)
    for (let i = 0; i < 191; i++) b.advance(0, 0)
    assert.equal(Boolean(bow.warn), false)
    assert.equal(b.hp, 30)
    b.advance(0, 0)
    assert.equal(bow.warn?.start, 4)
  }
})

test('三只弓手同时蓄力，阵亡与放箭均让出名额，其他预警独立', () => {
  const b = arena()
  const archers = Array.from({ length: 7 }, (_, i) => b.spawn(4, { x: 820, y: 310 + 10 * i }))
  for (const e of archers) b.enemy(e)
  assert.equal(archers.filter((e) => e.warn).length, 3)
  const mushroom = b.spawn(5, { x: 680, y: 344 })
  b.enemy(mushroom)
  assert.equal(mushroom.warn?.kind, '自爆')
  archers[0]!.hp = 0
  b.enemy(archers[3]!)
  assert.equal(archers[3]!.warn?.kind, '瞄准')
  for (let i = 0; i < 48; i++) {
    b.advance(0, 0)
    assert.ok(b.mobs.filter((e) => e.k === 4 && e.warn).length <= 3)
  }
  assert.equal(b.shots.length, 3)
  assert.ok(archers.slice(4).every((e) => e.warn?.kind === '瞄准'))
})

test('灯弓偶箭矢命中扣 6 点，齐射共享 0.4 秒特殊伤害保护', () => {
  const b = arena()
  for (let i = 0; i < 3; i++) b.enemy(b.spawn(4, { x: 670, y: 344 }))
  for (let i = 0; i < 56; i++) b.advance(0, 0)
  assert.equal(b.shots.length, 0)
  assert.equal(b.hp, 24)
  assert.equal(b.source, '灯弓偶')
  assert.equal(b.guard, b.time + 0.4)
})
