import { wavePlan } from '../../src/game/waves.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle, PICKUP_RADIUS } from '../../src/game/battle.ts'
import { empty, make, start } from '../../src/game/state.ts'

function fight(wave: number) {
  const s = start(1810, 'paced', 'campaign', 5)
  s.phase = 'fight'
  s.done = wave - 1
  s.slots[0] = make(s, 0, { quality: 0 })
  return new Battle(s)
}

test('前九波共 235 秒，弓手在万箭齐发达到峰值，后期随高等弓手占比增加而减少', () => {
  const times = [15, 20, 20, 25, 25, 30, 30, 35, 35]
  assert.equal(
    times.reduce((n, t) => n + t),
    235,
  )
  const bows = [0, 0, 3, 5, 8, 12, 15, 18, 22, 0, 15, 16, 24, 16, 15, 14, 12, 10, 10]
  const sprouts = [21, 29, 36, 46, 65, 79, 109, 125, 169, 0, 145, 194, 214, 210, 229, 282, 253, 339, 305]
  for (let wave = 1; wave <= 20; wave++) {
    const b = fight(wave)
    const population = [...b.mobs, ...b.schedule].filter((e) => e.k < 8)
    if (wave % 10 === 0) {
      assert.equal(b.duration, Infinity)
      assert.equal(population.length, 0)
      continue
    }
    assert.equal(b.duration, times[wave - 1] ?? 35)
    assert.equal(population.length, wavePlan(wave).population)
    assert.equal(population.filter((e) => e.k === 4).length, bows[wave - 1])
    assert.equal(population.filter((e) => e.k === 0).length, sprouts[wave - 1])
    if (wave <= 3) assert.ok(population.length < [35, 55, 80][wave - 1]!)
    assert.ok(b.schedule.every((e) => e.time < (b.duration * 56) / 60))
  }
})

test('按有效击杀均匀掉整枚金币，分裂物共享进度，宝箱和首领召唤物不挤占掉落', () => {
  for (const wave of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 19]) {
    const b = fight(wave)
    const { population, coinDrops } = wavePlan(wave)
    const cast = { slot: 0, b: b.builds[0]!, n: 9999, round: 1 }
    b.mobs = []
    const open = b.spawn(10, b.player)
    open.chest = 0
    b.damage(open, 9999, cast)
    for (let i = 1; i <= population; i++) {
      const foe = b.spawn(i % 7 ? 0 : 9, b.player)
      b.damage(foe, 9999, cast)
      const dropped = b.coins.filter((c) => !c.box && !c.elite).length
      assert.ok(Math.abs(dropped - (i * coinDrops) / population) < 1)
      if (i === 1) assert.equal(dropped, 1)
    }
    assert.equal(b.coins.length, coinDrops + 5 + b.eliteDrops)
    assert.equal(b.report.kills + b.report.children, population)
    assert.equal(b.income(), 0)
    // The outer chest coin can still be travelling after the first fixed step.
    b.pickup()
    b.pickup()
    assert.equal(b.report.mobGold, coinDrops + b.eliteDrops)
    assert.equal(b.report.eliteGold ?? 0, b.eliteDrops)
    assert.equal(b.report.boxGold, 5)
  }
  const boss = fight(10)
  boss.damage(boss.spawn(0, boss.player), 9999, { slot: 0, b: boss.builds[0]!, n: 9999, round: 1 })
  assert.equal(boss.coins.length, 0)
})

test('金币在 80 以内开始吸附，追至角色，结束时只结算已吸附的金币', () => {
  const b = fight(2)
  assert.equal(PICKUP_RADIUS, 80)
  const coin = (d: number) => ({ x: b.player.x + d, y: b.player.y, pulled: false, box: false })
  b.coins = [coin(80), coin(81)]
  b.pickup()
  assert.deepEqual(
    b.coins.map((c) => c.pulled),
    [true, false],
  )
  b.player.x -= 10
  b.time = b.duration - 0.5
  b.pickup()
  assert.deepEqual(
    b.coins.map((c) => c.pulled),
    [true, false],
  )
  b.time = b.duration
  b.pickup()
  assert.equal(b.report.mobGold, 1)
  assert.equal(b.coins.length, 1)
  const profile = { ...empty(), active: structuredClone(b.run) }
  b.win = b.over = true
  b.finish(profile)
  b.finish(profile)
  assert.deepEqual([b.report.clearGold, b.report.missed, profile.active.carry], [25, 1, 1])
  const next = new Battle(profile.active)
  next.coins = [
    { ...next.player, box: true, pulled: false },
    { ...next.player, box: false, pulled: false },
  ]
  next.pickup()
  assert.deepEqual([next.run.carry, next.income()], [0, 3])
})

test('首领前的未拾取金币不会穿过首领战变成下一幕的额外收入', () => {
  for (const wave of [9, 19]) {
    const b = fight(wave)
    const p = { ...empty(), active: structuredClone(b.run) }
    b.coins = [{ x: 90, y: 90, box: false, pulled: false }]
    b.win = b.over = true
    b.finish(p)
    assert.equal(b.report.missed, 1)
    assert.equal(p.active.carry, 0)
  }
})
