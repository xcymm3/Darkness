import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, threats } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'

function arena() {
  const b = new Battle(start(227))
  b.mobs = []
  b.schedule = []
  return b
}

test('灯弓偶在屏外或超过 250 时继续接近，进入可见射程才瞄准', () => {
  const b = arena()
  const above = b.spawn(4, { x: b.player.x, y: b.player.y - 194 })
  const far = b.spawn(4, { x: b.player.x + 251, y: b.player.y })
  b.enemy(above)
  b.enemy(far)
  assert.equal(above.warn, null)
  assert.ok(above.y > b.player.y - 194)
  assert.equal(far.warn, null)
  assert.ok(far.x < b.player.x + 251)
  const edge = b.spawn(4, { x: b.player.x + 250, y: b.player.y })
  b.enemy(edge)
  assert.equal(edge.warn?.kind, '瞄准')
  assert.equal(edge.warn?.end, 0.8)
})

test('普通单箭与精英三箭各瞄准 0.8 秒，按起手方向射击，冷却 2.8 秒', () => {
  for (const elite of [false, true]) {
    const b = arena()
    const bow = b.spawn(4, { x: b.player.x + 200, y: b.player.y })
    bow.elite = elite
    b.enemy(bow)
    const theta = bow.warn!.theta
    b.player.y += 85
    for (let i = 0; i < 47; i++) b.advance(0, 0)
    assert.equal(b.shots.length, 0)
    b.advance(0, 0)
    const spread = (14 * Math.PI) / 180
    assert.deepEqual(
      b.shots.map((s) => s.theta),
      elite ? [theta - spread, theta, theta + spread] : [theta],
    )
    for (const arrow of b.shots) {
      assert.equal(arrow.target, null)
      assert.equal(arrow.speed, 130)
      assert.equal(arrow.hostile, 'arrow')
      assert.equal(arrow.harm, elite ? 3 : 4)
    }
    assert.ok(Math.abs(bow.ready - 3.6) < 1e-6)
    for (let i = 0; i < 167; i++) b.advance(0, 0)
    assert.equal(Boolean(bow.warn), false)
    assert.equal(b.hp, 30)
    b.advance(0, 0)
    assert.equal(bow.warn?.start, 3.6)
  }
})

test('弓手错峰蓄力，上限四只，阵亡与放箭均让出名额，其他预警独立', () => {
  const b = arena()
  const bows = Array.from({ length: 7 }, (_, i) => b.spawn(4, { x: b.player.x + 180, y: b.player.y - 34 + 10 * i }))
  for (const e of bows) b.enemy(e)
  assert.equal(bows.filter((e) => e.warn).length, 1)
  const mushroom = b.spawn(5, { x: b.player.x + 40, y: b.player.y })
  b.enemy(mushroom)
  assert.equal(mushroom.warn?.kind, '自爆')
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) {
      b.advance(0, 0, true)
      assert.ok(b.mobs.filter((e) => e.k === 4 && e.warn).length <= 4)
    }
  }
  advance(44)
  assert.equal(bows.filter((e) => e.warn).length, 4)
  bows[0]!.hp = 0
  b.enemy(bows[4]!)
  assert.equal(bows[4]!.warn?.kind, '瞄准')
  const starts = bows.slice(0, 5).map((e) => e.warn!.start)
  for (let i = 1; i < starts.length; i++)
    assert.ok(starts[i]! - starts[i - 1]! >= threats.archerSpacing - 1e-6)
  advance(18)
  assert.equal(b.shots.length, 1)
  assert.equal(bows[5]!.warn?.kind, '瞄准')
  assert.equal(bows[6]!.warn, null)
})

test('灯弓偶单箭扣 4 点，精英扇射每枚 3 点，重叠箭矢共享 0.4 秒特殊伤害保护', () => {
  for (const elite of [false, true]) {
    const b = arena()
    const bow = b.spawn(4, { x: b.player.x + 30, y: b.player.y })
    bow.elite = elite
    b.enemy(bow)
    let impact = -1
    for (let i = 0; i < 59; i++) {
      b.advance(0, 0)
      if (impact < 0 && b.hp < 30) impact = b.time
    }
    assert.equal(b.shots.length, 0)
    assert.equal(b.hp, elite ? 27 : 26)
    assert.equal(b.source, '灯弓偶')
    assert.equal(b.guard, impact + 0.4)
  }
})
