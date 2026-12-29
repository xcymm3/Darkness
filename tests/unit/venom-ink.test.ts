import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import type { Fx, Missile } from '../../src/game/battle.ts'
import { drawSpellEffect, drawSpellShot } from '../../src/game/spell-effects.ts'

Object.assign(globalThis, { Path2D })

function frame(draw: (g: CanvasRenderingContext2D) => void) {
  const g = createCanvas(180, 96).getContext('2d')
  draw(g as unknown as CanvasRenderingContext2D)
  return (x = 0, y = 0, w = 180, h = 96) => g.getImageData(x, y, w, h).data.some(Boolean)
}

test('致命毒素的追踪毒针沿飞行方向绘制，减效时只去掉尾迹', () => {
  const dart: Missile = {
    t: 3,
    poison: 'venom',
    x: 90,
    y: 48,
    theta: Math.PI / 2,
    speed: 300,
    until: 1,
    target: null,
    apply() {},
  }
  for (const quiet of [false, true]) {
    const ink = frame((g) => drawSpellShot(g, dart, 0, quiet))
    assert.ok(ink(87, 56, 6, 6))
    assert.equal(ink(85, 18, 10, 12), !quiet)
  }
})

test('毒牙跟随目标并逐击收束，减效时静止，目标死亡立即消失', () => {
  const to = { x: 45, y: 48, hp: 10 }
  const mark: Fx = {
    type: 3,
    poison: 'venom',
    style: 'zone',
    x: to.x,
    y: to.y,
    to,
    r: 22,
    start: 3,
    end: 4,
    pulse: 5,
  }
  const render = (t: number, quiet = false) => frame((g) => drawSpellEffect(g, mark, 3 + t, quiet))
  to.x = 135
  const bites = (ink: ReturnType<typeof frame>) => ink(to.x - 17, 0, 6, 96) && ink(to.x + 11, 0, 6, 96)
  for (let i = 0; i < 5; i++) {
    const ink = render(i / 5)
    assert.ok(bites(ink))
    assert.ok(!ink(0, 0, 90, 96) && !ink(to.x - 11, 0, 22, 96))
    assert.ok(!bites(render(i / 5 + 0.1)))
    const quiet = render(i / 5, true)
    assert.ok(quiet() && !bites(quiet))
  }
  assert.ok(!render(1)())
  to.hp = 0
  assert.ok(!render(0.4)())
})
