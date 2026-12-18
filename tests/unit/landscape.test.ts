import { test } from 'node:test'
import assert from 'node:assert/strict'
import { landscape, moved, holdAction, HOLD_MS } from '../../src/game/viewport.ts'
import { make, start } from '../../src/game/state.ts'
import { collect, moveGem, stageGem } from '../../src/game/inventory.ts'

test('同一横屏在正常窗口和竖向宿主中保持一致的区域和方向', () => {
  for (const [w, h] of [
    [640, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [1366, 768],
  ] as const) {
    const a = landscape(w, h),
      b = landscape(h, w)
    assert.equal(b.width, w)
    assert.equal(b.height, h)
    for (const [x, y] of [
      [0, 0],
      [w, h],
      [w / 2, h / 2],
      [w * 0.2, h * 0.75],
      [w - 40, 28],
    ] as const) {
      assert.deepEqual(b.point(h - y, x), a.point(x, y))
    }
    const rect = a.rect({ left: 56, top: 12, width: 124, height: 80 })
    assert.deepEqual(b.rect({ left: h - 92, top: 56, width: 80, height: 124 }), rect)
    const origin = b.point(210, 140)
    for (const [dx, dy] of [
      [40, 0],
      [0, 40],
      [-40, 0],
      [0, -40],
      [24, -32],
    ] as const) {
      const end = b.point(210 - dy, 140 + dx)
      assert.deepEqual([end.x - origin.x, end.y - origin.y], [dx, dy])
    }
  }
})

test('触摸容差、长按查看和教学备料有独立判定', () => {
  assert.equal(HOLD_MS, 480)
  assert.equal(moved('touch', 6, 6), false)
  assert.equal(moved('mouse', 6, 0), true)
  assert.equal(moved('touch', 6, -8), true)
  assert.equal(moved('touch', -10, 0), true)
  assert.equal(holdAction(true, false), 'stage')
  assert.equal(holdAction(false, false), 'inspect')
  for (const zone of ['bag', 'slots']) {
    assert.equal(holdAction(false, false, zone), 'inspect')
    assert.equal(holdAction(false, true, zone), 'stage')
  }
  assert.equal(holdAction(false, true, 'bench'), 'inspect')
})

test('领取、上阵、交换和长按备料保持同一枚元素，格子位置可复核', () => {
  const run = start(802)
  const first = make(run, 0),
    second = make(run, 1)
  run.tray = [first, second]
  collect(run, first.id)
  assert.equal(run.bag[0], first)
  moveGem(run, first.id, 'slots', 0)
  moveGem(run, second.id, 'bag', 35)
  moveGem(run, first.id, 'bag', 35)
  assert.equal(run.bag[35], first)
  assert.equal(run.slots[0], second)
  const prize = make(run, 3)
  run.tray.push(prize)
  assert.deepEqual(stageGem(run, [0, 0, 0], prize.id), [0, prize.id, 0])
  assert.equal(run.tray[0], prize)
  assert.equal(run.bag[0], null)
})
