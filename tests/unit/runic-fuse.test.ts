import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { danger } from '../../src/game/actors.ts'
import { Battle } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'
import { runicFuse } from '../../src/game/runic-fuse.ts'
import { threats } from '../../src/game/threats.ts'

Object.assign(globalThis, { Path2D })

test('符文沿伤害区向内收束，空冕与缺月的安全内圈保持空白', () => {
  const ctx = createCanvas(340, 340).getContext('2d')
  ctx.translate(170, 170)
  for (const [shape, radius, inner] of [
    ['disk', threats.mushroom, 0],
    ['disk', threats.moon, 0],
    ['cross', threats.starReach, 0],
    ['ring', threats.crownOuter, threats.crownInner],
    ['crescent', threats.outer, threats.inner],
  ] as const) {
    let previous = radius
    for (const p of [0, 0.5, 0.99]) {
      ctx.clearRect(-170, -170, 340, 340)
      runicFuse(ctx as unknown as CanvasRenderingContext2D, shape, radius, inner, p)
      const line = ctx.getImageData(0, 170, 170, 1).data
      // All designs have a tip on the left spoke. Scan from the centre out.
      let tip = 1
      while (tip < 170 && !line[(170 - tip) * 4 + 3]) tip++
      assert.ok(tip >= inner && tip < previous, shape + ' ' + p)
      previous = tip
    }
  }
})

test('预警定格到解冻时仍保留缺月出口、空冕中心和倾斜星裁的安全区', () => {
  const b = new Battle(start(939))
  const e = b.spawn(8, { x: 0, y: 0 })
  const ctx = createCanvas(340, 340).getContext('2d')
  ctx.translate(170, 170)
  const alpha = (x: number, y: number) => ctx.getImageData(170 + x, 170 + y, 1, 1).data[3]
  for (const kind of ['缺月', '空冕', '星裁']) {
    e.warn = { kind, x: 0, y: 0, length: 0, theta: Math.PI / 4, start: 0, end: 1 }
    for (const now of [0.1, 0.6, 1.2]) {
      ctx.clearRect(-170, -170, 340, 340)
      danger(ctx as unknown as CanvasRenderingContext2D, e, now)
      assert.ok(alpha(-52, -52))
      assert.equal(alpha(136, 0), 0)
      if (kind === '星裁') assert.equal(alpha(72, 0), 0)
      else assert.equal(alpha(0, 0), 0)
      if (kind === '缺月') assert.equal(alpha(52, 52), 0)
    }
  }
})
