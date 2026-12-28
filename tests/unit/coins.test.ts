import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'
import { drawCoin, collectLight, drawReceipt } from '../../src/game/coins.ts'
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

test('宝箱在击破处抛出金币，弹起期间吸附仍按原速度和面值入账', () => {
  const s = start(77)
  s.slots[0] = make(s, 0, { quality: 0 })
  const b = new Battle(s)
  const p = b.player
  const chest = b.spawn(10, { x: p.x + 70, y: p.y })
  chest.chest = 1
  b.damage(chest, 1000, { slot: 0, b: b.builds[0]!, n: 1000, round: 1 })
  assert.equal(b.coins.length, 10)
  assert.ok(b.coins.every((c, i) => c.source?.x === chest.x && c.source.y === chest.y && c.order === i))
  const first = b.coins[0]!
  b.time = .1
  b.pickup()
  assert.deepEqual(first.pull, { x: p.x + 70, y: p.y, time: .1, distance: 70 })
  assert.equal(first.x, p.x + 63)
  assert.equal(b.report.boxGold, 0)
  // The outermost coin lands beyond the magnet even as the arc crosses it.
  assert.ok(b.coins.some(c => !c.pulled))
  p.x += 10
  for (let i = 1; i <= 12; i++) {
    b.time = .1 + i / 60
    b.pickup()
  }
  assert.equal(b.coins.length, 0)
  assert.equal(b.report.boxGold, 10)
  assert.equal(b.collection?.amount, 10)
  assert.equal(b.run.gold, s.gold + 10)
})

test('弧线只改变画面坐标，低动态按落点绘制，合计到时消失', () => {
  Object.assign(globalThis, { Path2D })
  const c = createCanvas(150, 150).getContext('2d') as unknown as CanvasRenderingContext2D
  const p = { x: 35, y: 140 }
  const coin = { x: 75, y: 140, box: false, pulled: true, pull: { x: 115, y: 140, distance: 80, time: 1 } }
  const before = structuredClone(coin)
  const visible = (x: number, y: number) => c.getImageData(x, y, 20, 16).data.some(v => v > 0)
  drawCoin(c, coin, p, 1.1, false)
  assert.ok(visible(65, 108))
  assert.deepEqual(coin, before)
  c.clearRect(0, 0, 150, 150)
  drawCoin(c, coin, p, 1.1, true)
  assert.ok(!visible(65, 108) && visible(65, 127))
  const show = (now: number) => {
    c.clearRect(0, 0, 150, 150)
    drawReceipt(c, p, { x: 0, y: 0 }, { amount: 25, last: 1, pulse: 1 }, now, false)
    assert.equal(c.globalAlpha, 1)
    return visible(20, 51)
  }
  assert.ok(show(1.1))
  assert.ok(!show(1.55))
})
