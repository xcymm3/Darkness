import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { cameraAt, center, viewW, worldH } from '../../src/game/arena.ts'
import { omenPlan, type Omen } from '../../src/game/omens.ts'
import { omenFront, omenFloor } from '../../src/game/omen-ink.ts'
import { renderBudget } from '../../src/game/render-budget.ts'
import { start } from '../../src/game/state.ts'

const kinds: Omen[] = ['月蚀之雨', '星轨交错', '荆棘牢笼', '猩红月轮', '星落', '黑潮']
function scene(wave = 14) {
  const run = start(9156, 'omen', 'campaign', 0)
  run.done = wave - 1
  run.phase = 'fight'
  const b = new Battle(run)
  b.schedule.length = 0
  b.mobs = []
  return b
}
function step(b: Battle, n: number, x = 0, y = 0) {
  for (let i = 0; i < n; i++) b.advance(x, y)
}
function one(kind: Omen) {
  const b = scene()
  b.omens.plan.length = 0
  b.omens.plan.push({ at: 0, kind })
  return b
}

test('永夜异象从第十波按波次渐进，每个图案都有首秀，不影响刷怪掉落随机流', () => {
  const totals = Array.from({ length: 20 }, (_, i) => omenPlan(i + 1, 35).length)
  assert.deepEqual(totals, [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6])
  const debut = [10, 11, 12, 13].flatMap((wave) => omenPlan(wave, 35).map((x) => x.kind))
  assert.deepEqual(new Set(debut), new Set(kinds))
  for (const wave of [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    const b = scene(wave)
    const rng = { ...b.run.rng }
    const seen = []
    for (let i = 0; i < 60 * (b.boss ? 60 : 35); i++) {
      const old = b.omens.title
      b.advance(0, 0, true)
      if (!old && b.omens.title) seen.push(b.omens.title)
      if (b.wave === 18 && b.fields.length) {
        assert.equal(b.omens.shots.length, 0)
        assert.equal(b.omens.seals.length, 0)
      }
    }
    assert.deepEqual(
      seen,
      b.omens.plan.map((p) => p.kind),
    )
    assert.deepEqual(rng, b.run.rng)
    assert.equal(b.omens.shots.length + b.omens.seals.length, 0)
  }
})

test('永夜终曲开始后不再引入异象，死亡后场地状态冻结', () => {
  const b = scene(20)
  b.queen!.phase = 3
  b.boss!.hp = 1
  b.ritual = undefined
  step(b, 60 * 50)
  assert.equal(b.omens.shots.length, 0)
  assert.equal(b.omens.title, '')
  const c = one('荆棘牢笼')
  c.hp = 1
  step(c, 55)
  assert.equal(c.over, true)
  assert.equal(c.report.cause, '永夜异象 · 荆棘牢笼')
  const state = structuredClone(c.omens)
  step(c, 90)
  assert.deepEqual(structuredClone(c.omens), state)
})

test('三种天幕弹道按地图锁定，旋转月轮以场地中心为原点，月雨从视野上方进入', () => {
  const rain = one('月蚀之雨')
  step(rain, 1)
  const first = rain.omens.shots[0]!
  assert.equal(first.y, rain.cam.y)
  assert.ok(rain.omens.shots.length >= 30)
  const x = first.x
  step(rain, 34, 1, 0)
  assert.equal(first.x, x)
  assert.ok(rain.cam.x > center.x - viewW / 2)
  step(rain, 42)
  assert.ok(first.y > rain.cam.y)
  const stars = one('星轨交错')
  step(stars, 1)
  assert.ok(stars.omens.shots.some((a) => a.vx < 0 && a.vy > 0))
  assert.ok(stars.omens.shots.some((a) => a.vx > 0 && a.vy < 0))
  const wheel = one('猩红月轮')
  wheel.player.x = 12
  step(wheel, 1)
  const volley = wheel.omens.shots
  for (const s of volley) assert.ok(Math.abs(Math.hypot(s.x - center.x, s.y - center.y) - 38) < 1e-5)
  assert.equal(new Set(volley.map((a) => a.start)).size, 5)
  assert.ok(volley[0]!.theta !== volley[6]!.theta)
})

test('黑潮从远端横穿地图，缺口可在基础移速下抵达且不随人物移动', () => {
  for (const x of [10, center.x, 800])
    for (const y of [10, center.y, worldH - 10]) {
      const b = one('黑潮')
      b.player = { x, y }
      step(b, 1)
      const { y: gap, side } = b.omens.tide!
      assert.equal(side, x < center.x ? -1 : 1)
      assert.ok(Math.abs(y - gap) <= 81)
      assert.ok(b.omens.shots.every((a) => Math.abs(a.y - gap) >= 57))
      for (let i = 0; i < 360; i++)
        b.advance(0, Math.abs(b.player.y - gap) < 2 ? 0 : Math.sign(gap - b.player.y))
      assert.equal(b.hurt, 0)
      assert.equal(b.omens.tide, undefined)
    }
})

test('荆棘逐次锁脚，行走可避开；星落圈可复现，全身离开边线后安全', () => {
  const moving = one('荆棘牢笼')
  moving.player.x = 100
  step(moving, 200, 1)
  assert.equal(moving.hurt, 0)
  const still = one('荆棘牢笼')
  step(still, 200)
  assert.equal(still.hp, 300 - 4 * 32 + 12)
  for (const miss of [true, false]) {
    const b = one('星落'),
      copy = one('星落')
    step(b, 1)
    step(copy, 1)
    assert.deepEqual(b.omens.seals, copy.omens.seals)
    const s = b.omens.seals[0]!
    b.player = { x: s.x + (miss ? s.r + 11 : s.r + 1), y: s.y }
    step(b, 68)
    assert.equal(b.hurt, 0)
    step(b, 1)
    assert.equal(b.incoming, miss ? 0 : 40)
    step(b, 1)
    assert.equal(b.incoming, 0)
  }
})

test('异象可被风盾拦截，命中时没有保护期，低特效模式仍显示全部预警与弹幕', () => {
  Object.assign(globalThis, { Path2D })
  for (const kind of kinds) {
    const b = one(kind)
    step(b, 35)
    const config = renderBudget(b, { skillOpacity: 0, tier: 5 })
    assert.equal(config.opacity, 0)
    const draw = () => {
      const ctx = createCanvas(640, 344).getContext('2d')
      const g = ctx as unknown as CanvasRenderingContext2D
      g.translate(-b.cam.x, -b.cam.y)
      omenFloor(g, b, true)
      omenFront(g, b, true)
      assert.ok(
        ctx.getImageData(0, 0, 640, 344).data.some((x) => x > 0),
        kind,
      )
    }
    draw()
    step(b, kind === '黑潮' ? 110 : 54)
    draw()
  }
  for (const shield of [false, true]) {
    const b = one('月蚀之雨')
    step(b, 1)
    const a = b.omens.shots[0]!
    b.player = { x: a.x, y: a.y + 4 }
    b.cam = cameraAt(b.player)
    b.shield = shield ? 3 : 0
    step(b, 75)
    assert.ok(!b.omens.shots.includes(a))
    assert.equal(b.hurt > 0, !shield)
    assert.equal(b.source, shield ? '' : '永夜异象 · 月蚀之雨')
  }
})
