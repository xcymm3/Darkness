import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { syncForm } from '../../src/game/growth.ts'
import { make, start } from '../../src/game/state.ts'
import { familiar } from '../../src/game/shadow.ts'
import { description } from '../../src/game/pages.ts'

Object.assign(globalThis, { Path2D })

function scene(evolution: number, quality = 1) {
  const s = start(519)
  const g = make(s, 5, { quality })
  g.l = evolution === -1 ? 1 : 2
  g.evolution = evolution
  g.aff = []
  syncForm(g)
  s.slots[0] = g
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const build = b.builds[0]!
  build.crit = 0
  function enemy(x: number, hp: number) {
    const e = b.spawn(0, { x: b.player.x + x, y: b.player.y })
    e.hp = e.max = hp
    e.speed = 0
    return e
  }
  function ticks(n: number) {
    for (let i = 0; i < n; i++) b.advance(0, 0, true)
  }
  return { b, g, enemy, ticks, power: build.base * (1 + build.damage) }
}

test('芬里尔就近击杀、半径 62 的冲击波和击杀刷新只属于清群路线', () => {
  const { b, g, enemy, ticks, power } = scene(0)
  const prey = enemy(30, 1)
  const edge = enemy(92, 1e4)
  const beyond = enemy(93, 1e5)
  ticks(1)
  assert.equal(prey.hp, 0)
  assert.equal(edge.hp, edge.max - power * 0.8)
  assert.equal(beyond.hp, beyond.max)
  assert.equal(b.cool[0], b.time)
  assert.ok(b.visuals.some((v) => v.style === 'blast' && v.shadow === 'fenrir' && v.r === 62))
  ticks(9)
  assert.equal(b.rounds[0], 2)
  assert.match(description(g, ''), /冲击.*刷新/)
})

test('狼牙连击跳过近身杂兵，镜狼从对侧打同一目标，不增加召唤物或轮次', () => {
  const { b, g, enemy, ticks, power } = scene(1)
  b.builds[0]!.statusChance = 1
  const nearby = enemy(13, 700)
  const target = enemy(66, 1000)
  const rival = enemy(74, 999)
  ticks(5)
  assert.equal(b.companions[0]!.quarry, target.id)
  assert.ok(Math.abs(target.hp - (1000 - power * 1.9 * 1.2)) < 1e-7)
  ticks(8)
  assert.equal(b.companions.length, 1)
  assert.equal(b.rounds[0], 1)
  assert.ok(Math.abs(target.hp - (1000 - 2 * power * 1.9 * 1.2)) < 1e-7)
  assert.equal(nearby.hp, nearby.max)
  assert.equal(rival.hp, rival.max)
  const bites = b.visuals.filter((v) => v.style === 'bite')
  assert.deepEqual(
    bites.map((v) => v.pulse),
    [1, -1],
  )
  assert.equal(bites[1]!.echoWolf, true)
  assert.equal(b.companions[0]!.quarry, target.id)
  assert.match(description(g, ''), /生命最高.*镜狼/)
  target.x = b.cam.x - 1
  ticks(1)
  assert.equal(b.companions[0]!.quarry, rival.id)
})

test('镜狼不能隔空补刀，失去锁定后重新选屏内目标', () => {
  const { b, enemy, ticks } = scene(1)
  const out = enemy(30, 10000)
  const far = enemy(170, 1000)
  ticks(1)
  assert.equal(b.companions[0]!.quarry, out.id)
  out.x = b.cam.x - 1
  const before = out.hp
  ticks(9)
  assert.equal(b.companions[0]!.quarry, far.id)
  assert.equal(far.hp, far.max)
  assert.equal(out.hp, before)
  assert.equal(
    b.visuals.some((v) => v.echoWolf),
    false,
  )
})

test('暗系十二种召唤物按实际形态绘制，静态和动态模式不改变战斗数据', () => {
  const poses = new Set<string>()
  const canvas = createCanvas(156, 150)
  const ctx = canvas.getContext('2d')
  const brush = ctx as unknown as CanvasRenderingContext2D
  for (let quality = 0; quality < 4; quality++) {
    for (let route = -1; route < 2; route++) {
      const { b, ticks, enemy } = scene(route, quality)
      enemy(112, 1e4)
      ticks(20)
      const pet = b.companions[0]!
      const before = JSON.stringify(pet)
      assert.equal(pet.spell, 61 + 3 * quality + route)
      for (const quiet of [false, true]) {
        ctx.resetTransform()
        ctx.clearRect(0, 0, 156, 150)
        ctx.translate(82 - pet.x + pet.side * pet.reach, 94 - pet.y)
        const matrix = ctx.getTransform()
        familiar(brush, pet, b.time, quiet)
        assert.deepEqual(ctx.getTransform(), matrix)
        assert.equal(JSON.stringify(pet), before)
        const rgba = ctx.getImageData(0, 0, 156, 150).data
        assert.ok(rgba.some((v) => v !== 0))
        if (quiet) poses.add(canvas.toBuffer('image/png').toString('base64'))
      }
    }
  }
  assert.equal(poses.size, 12)
})

test('猎物离屏即解除锁定，边缘的可见猎物仍可正常追到', () => {
  const { b, enemy, ticks } = scene(1)
  const first = enemy(90, 100)
  ticks(1)
  assert.equal(b.companions[0]!.quarry, first.id)
  first.x = b.cam.x - 1
  ticks(1)
  assert.equal(b.companions[0]!.quarry, undefined)
  first.x = b.player.x + 40
  const replacement = enemy(110, 130)
  ticks(1)
  assert.equal(b.companions[0]!.quarry, replacement.id)
  // At a clamped camera edge the opposite half can be farther than the
  // leash distance. Never teleport a wolf off its still-visible quarry.
  b.player.x = 10
  b.companions[0]!.x = 10
  replacement.x = 540
  replacement.hp = replacement.max = 10000
  ticks(90)
  assert.ok(replacement.hp < replacement.max)
  assert.equal(first.hp, first.max)
})
