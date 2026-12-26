import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, dist } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'

function arena() {
  const s = start(617, 'elites', 'campaign', 4)
  s.slots[0] = make(s, 0, { quality: 0 })
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  b.cool[0] = Infinity
  // Spawn through the production elite roll, not by mutating the flag after creation.
  function spawn(k: number, x: number, elite = true) {
    for (let n = 0; n < 500; n++) {
      const e = b.spawn(k, { x: b.player.x + x, y: b.player.y })
      if (e.elite === elite) return e
      b.mobs.pop()
    }
    throw Error('未命中指定精英类型')
  }
  const cast = { b: b.builds[0]!, n: 1, round: 1, slot: 0 }
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) b.advance(0, 0, true)
  }
  return { b, cast, spawn, advance }
}

test('暮芽灵精英移速提升四分之一，夜翼蝠精英靠近才会短暂加速', () => {
  const { b, spawn } = arena()
  const normal = spawn(0, 200, false)
  const sprout = spawn(0, 200)
  assert.equal(sprout.speed, normal.speed * 1.25)
  assert.equal(sprout.max, normal.max * 2)
  const bat = spawn(1, 110)
  b.enemy(bat)
  assert.equal(bat.surgeUntil, undefined)
  const delta = () => {
    const x = bat.x
    b.enemy(bat)
    return (x - bat.x) * 60
  }
  bat.x = b.player.x + 95
  assert.ok(Math.abs(delta() - 1.5 * bat.speed) < 1e-6)
  assert.equal(bat.surgeUntil, 0.5)
  b.time = 0.51
  assert.ok(Math.abs(delta() - bat.speed) < 1e-6)
  b.time = 3
  assert.ok(Math.abs(delta() - 1.5 * bat.speed) < 1e-6)
})

test('苔甲卫额外护盾先吸收伤害，破盾溢出正确扣血，战报只计有效伤害', () => {
  const { b, spawn, cast } = arena()
  const guard = spawn(2, 90)
  const shield = guard.max * 0.25
  assert.equal(guard.ward, shield)
  b.damage(guard, 5, cast)
  assert.equal(guard.hp, guard.max)
  assert.equal(guard.ward, shield - 5)
  b.damage(guard, shield, cast)
  assert.equal(guard.ward, 0)
  assert.equal(guard.hp, guard.max - 5)
  b.damage(guard, 10000, cast)
  assert.equal(guard.hp, 0)
  assert.equal(b.report.damage[0], guard.max + shield)
  assert.equal(b.report.kills, 1)
})

test('精英棘角兽先预警再冲锋，折返仅一次，第二次沿原路不追踪', () => {
  const { b, spawn, advance } = arena()
  const horn = spawn(3, 115)
  const origin = { x: horn.x, y: horn.y }
  advance(1)
  const direction = horn.warn!.theta
  assert.equal(horn.warn!.kind, '冲锋')
  advance(93)
  assert.equal(horn.warn!.kind, '折返')
  assert.ok(Math.abs(horn.warn!.end - horn.warn!.start - 0.9) < 1e-6)
  assert.ok(Math.abs(horn.warn!.theta - direction - Math.PI) < 1e-6)
  b.player.y += 50
  advance(94)
  assert.ok(!horn.warn && !horn.dash)
  assert.ok(dist(origin, horn) < 1e-6)
  assert.ok(horn.ready > b.time)
})

test('精英烬灯菇自爆后留下危险区，普通菇或提前击杀均不留火', () => {
  for (const elite of [false, true]) {
    const { b, spawn, cast, advance } = arena()
    const spore = spawn(5, 50, elite)
    const dead = spawn(5, 50, elite)
    b.damage(dead, 999, cast)
    assert.equal(b.fields.length, 0)
    advance(1)
    assert.equal(spore.warn!.kind, '自爆')
    advance(66)
    assert.equal(spore.hp, 0)
    assert.equal(b.fields.length > 0, elite)
    advance(360)
    assert.equal(b.fields.length, 0)
  }
})

test('双生荚精英生成四只幼芽，普通仍为两只，均受存活上限约束', () => {
  for (const elite of [false, true]) {
    const { b, spawn, cast } = arena()
    const pod = spawn(6, 85, elite)
    b.damage(pod, 100000, cast)
    const buds = b.mobs.filter((e) => e.k === 9)
    assert.equal(buds.length, elite ? 4 : 2)
    assert.equal(new Set(buds.map((e) => e.x)).size, buds.length)
    assert.ok(buds.every((e) => e.wait > b.time))
  }
  const { b, spawn, cast } = arena()
  const pod = spawn(6, 80)
  for (let i = 0; i < 149; i++) b.spawn(0, { x: 35, y: 35 })
  b.damage(pod, 100000, cast)
  assert.equal(b.mobs.filter((e) => e.k === 9).length, 1)
})

test('铃兰使精英光环扩大到140，加速不叠加，超过范围即解除', () => {
  for (const elite of [false, true]) {
    const { b, spawn } = arena()
    const bell = spawn(7, 200, elite)
    const target = spawn(0, 80, false)
    b.enemy(bell)
    assert.equal(bell.attackAt === 0, elite)
    spawn(7, 200, elite)
    const x = target.x
    b.enemy(target)
    assert.ok(Math.abs((x - target.x) * 60 - target.speed * (elite ? 1.2 : 1)) < 1e-6)
    target.x = b.player.x + 40
    b.enemy(target)
    assert.ok(Math.abs((b.player.x + 40 - target.x) * 60 - target.speed) < 1e-6)
  }
})
