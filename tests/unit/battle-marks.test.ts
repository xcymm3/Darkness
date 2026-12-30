import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { statusMarks } from '../../src/game/battle-marks.ts'
import { poisonLimit } from '../../src/game/growth.ts'
import { start } from '../../src/game/state.ts'

Object.assign(globalThis, { Path2D })

test('冰晶和毒瓶独立显示，毒滴只计存续层数，简化动效保留读数', () => {
  const b = new Battle(start(839))
  const e = b.spawn(2, { x: 48, y: 56 })
  e.marks = { 1: 2, 3: 7 }
  e.poison = { until: 7, layers: Array(poisonLimit).fill(null) }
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
    assert.equal(count(84, 4), 0, '五层满毒只占一排')
  }
  assert.deepEqual(e, before)
})
