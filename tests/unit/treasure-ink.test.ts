import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'
import { compassPins, drawChest, timerOffset } from '../../src/game/treasure-ink.ts'

test('四档宝箱有不同剪影与锁扣，简化动效保留秒数、停下流沙，不改变过期时间', () => {
  Object.assign(globalThis, { Path2D })
  const b = new Battle(start(913))
  const chest = b.spawn(10, b.player)
  const ctx = createCanvas(96, 112).getContext('2d')
  const frame = (quiet: boolean) => {
    ctx.resetTransform()
    ctx.clearRect(0, 0, 96, 112)
    ctx.scale(2, 2)
    ctx.translate(24 - chest.x, 20 - chest.y)
    drawChest(ctx as unknown as CanvasRenderingContext2D, chest, b, quiet)
    return Buffer.from(ctx.getImageData(0, 0, 96, 112).data)
  }
  const locks = [0, 1, 2, 3].map(kind => {
    chest.chest = kind
    return frame(true).subarray(0, 96 * 72 * 4).toString('base64')
  })
  assert.equal(new Set(locks).size, 4)
  const still = frame(true)
  const animated = frame(false)
  b.time += .58
  assert.ok(still.equals(frame(true)))
  assert.ok(!animated.equals(frame(false)))
  b.time += 12
  assert.ok(!still.equals(frame(true)))
  assert.equal(chest.expire, 15)
})

test('罗盘只指向存活的屏外宝箱，同向指针错开且避让左右两种布局的战斗栏', () => {
  const b = new Battle(start(914))
  b.mobs = []
  const box = (x: number, y: number) => b.spawn(10, { x: b.cam.x + x, y: b.cam.y + y })
  box(0, 0)
  box(641, 173).hp = 0
  box(-10, 168).expire = b.time
  b.spawn(1, { x: b.cam.x - 10, y: b.cam.y + 22 })
  assert.deepEqual(compassPins(b), [])
  const chests = [box(700, 144), box(689, 127), box(320, -30), box(60, 371), box(560, 367)]
  const pins = compassPins(b)
  assert.equal(pins.length, chests.length)
  for (const [i, p] of pins.entries()) {
    const e = chests[i]!
    assert.equal(p.angle, Math.atan2(e.y - b.cam.y - p.y, e.x - b.cam.x - p.x))
    assert.ok(p.x >= 20 && p.x <= 620 && p.y >= 67 && p.y <= 324)
    assert.ok(p.y < 262 || (p.x >= 178 && p.x <= 462))
    for (const other of pins.slice(0, i)) assert.ok(Math.hypot(p.x - other.x, p.y - other.y) >= 30)
  }
})

test('沙漏在魔女帽檐经过时让到箱顶，空间不足则留在侧边，离开后归位', () => {
  const b = new Battle(start(919))
  const chest = b.spawn(10, { x: b.player.x, y: b.player.y - 77 })
  assert.deepEqual(timerOffset(chest, b), { x: 0, y: -25 })
  chest.y = b.player.y - 40
  assert.ok(Math.abs(timerOffset(chest, b).x) >= 39)
  chest.x += 68
  assert.deepEqual(timerOffset(chest, b), { x: 0, y: 23 })
})
