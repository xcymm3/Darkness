import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { heartGem, statusMarks } from '../../src/game/battle-marks.ts'
import { start } from '../../src/game/state.ts'

Object.assign(globalThis, { Path2D })

test('腰间宝石固定在碰撞中心，受击换色且轮廓不扩成保护圈', () => {
  const ctx = createCanvas(64, 64).getContext('2d')
  const g = ctx as unknown as CanvasRenderingContext2D
  const p = { x: 16, y: 16 }
  ctx.scale(2, 2)
  for (const hurt of [false, true]) {
    ctx.clearRect(0, 0, 32, 32)
    heartGem(g, p, hurt)
    const data = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data
    assert.equal(data(32, 32)[3], 255)
    assert.equal(data(32, 29)[1]! < 180, !hurt)
    assert.ok(data(32, 24)[3])
    assert.equal(data(38, 38)[3], 0)
    assert.equal(data(32, 17)[3], 0)
  }
})

test('冰晶和毒瓶独立显示，毒滴只计存续层数，简化动效保留读数', () => {
  const b = new Battle(start(839))
  const e = b.spawn(2, { x: 48, y: 56 })
  e.marks = { 1: 2, 3: 7 }
  e.poison = { until: 7, layers: Array(10).fill(null) }
  const before = structuredClone(e)
  const ctx = createCanvas(96, 100).getContext('2d')
  for (const n of [0, 1, 2, 3, 4, 5, 7]) {
    ctx.clearRect(0, 0, 96, 100)
    statusMarks(ctx as unknown as CanvasRenderingContext2D, e, 42, n, true)
    // Count disjoint silhouettes, allowing for the curved baseline below the creature.
    function count(y: number, h: number) {
      const pixels = ctx.getImageData(0, y, 96, h).data
      const occupied = Array.from({ length: 96 }, (_, x) => {
        for (let j = 0; j < h; j++) if (pixels[(j * 96 + x) * 4 + 3]! > 180) return true
        return false
      })
      return occupied.filter((on, i) => on && !occupied[i - 1]).length
    }
    assert.equal(count(15, 18), Number(n < 2) + Number(n < 7))
    assert.equal(count(65, 25), n < 7 ? 5 : 0)
    assert.equal(count(84, 4) > 0, n < 7)
  }
  assert.deepEqual(e, before)
})
