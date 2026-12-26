import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'
import { drawCoin, collectLight } from '../../src/game/coins.ts'
import { synth } from '../../src/game/sound.ts'

test('连拾只显示一份合计，遗落翻倍和宝箱分账仍独立', () => {
  const s = start(77)
  s.carry = 2
  const b = new Battle(s)
  b.cues = new Set()
  const collect = (box: boolean, time: number) => {
    b.time = time
    b.coins.push({ ...b.player, box, pulled: false })
    b.pickup()
  }
  collect(false, 0)
  collect(false, 0.1)
  collect(true, 0.22)
  assert.equal(b.collection?.amount, 5)
  assert.equal(b.report.mobGold, 2)
  assert.equal(b.report.boxGold, 1)
  assert.equal(b.report.bonusGold, 2)
  assert.ok(b.cues.has('coin'))
  collect(false, 0.9)
  assert.equal(b.collection?.amount, 1)
  assert.equal(b.run.gold, s.gold + 6)
  const audio = synth('coin')
  assert.ok(audio.some((v) => Math.abs(v) > 0.04))
  assert.ok(audio.every((v) => Math.abs(v) < 1))
})

test('实际金币绘制在普通、吸附与减弱动效模式下可见，不修改画笔状态', () => {
  Object.assign(globalThis, { Path2D })
  const canvas = createCanvas(120, 120)
  const brush = canvas.getContext('2d')
  const c = brush as unknown as CanvasRenderingContext2D
  c.scale(2, 2)
  const p = { x: 30, y: 30 }
  const frame = (time: number, pulled: boolean, reduced: boolean) => {
    c.clearRect(0, 0, 60, 60)
    drawCoin(c, { ...p, pulled }, { x: 50, y: 30 }, time, reduced)
    if (!reduced && pulled) collectLight(c, p, 0.4)
    assert.equal(brush.getTransform().a, 2)
    assert.equal(brush.globalAlpha, 1)
    const pixels = brush.getImageData(0, 0, 120, 120).data
    assert.ok(pixels.some((v) => v > 0))
    return pixels
  }
  assert.deepEqual(frame(0.3, false, true), frame(1.5, false, true))
  assert.notDeepEqual(frame(0.3, true, false), frame(0.3, false, false))
  assert.notDeepEqual(frame(0.3, false, false), frame(1.5, false, false))
})
