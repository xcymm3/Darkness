import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, MAX_HP } from '../../src/game/battle.ts'
import { traitPool } from '../../src/game/growth.ts'
import { empty, make, start } from '../../src/game/state.ts'

function fight(groups: number[][], { wave = 1, gold = 0, crit = 0, type = 0 } = {}) {
  const run = start(319, 'trait-test', 'campaign')
  run.phase = 'fight'
  run.done = wave - 1
  run.gold = gold
  groups.forEach((kinds, slot) => {
    const gem = make(run, type, { quality: 0 })
    gem.stats = [100, 1, crit, 150]
    gem.aff = kinds.map((kind) => ({ kind, bind: -1, q: traitPool.findIndex((pool) => pool.includes(kind)) }))
    run.slots[slot] = gem
  })
  const battle = new Battle(run)
  battle.schedule = []
  battle.cool.fill(Infinity)
  return battle
}

function cast(battle: Battle, n: number, slot = 0) {
  return { b: battle.builds[slot]!, n, slot, round: 1 }
}

function target(battle: Battle, hp = 10000, dx = 0) {
  const mob = battle.spawn(0, { x: battle.player.x + 140 + dx, y: battle.player.y })
  mob.hp = mob.max = hp
  mob.speed = 0
  return mob
}

function close(value: number, expected: number) {
  assert.ok(Math.abs(value - expected) < 1e-6, `${value} ≠ ${expected}`)
}

test('淘金按槽独立累计击杀，宝箱不凑数，普通波每槽最多六枚，首领召唤不掉', () => {
  const bonus = fight([[16], [16]])
  const base = fight([[], []])
  const extra = () => bonus.coins.length - base.coins.length
  function kill(slot: number, count: number, kind = 0) {
    for (const b of [bonus, base])
      for (let i = 0; i < count; i++) b.damage(b.spawn(kind, b.player), 999, cast(b, 999, slot))
  }
  kill(0, 7)
  kill(1, 7)
  kill(1, 1, 10)
  assert.equal(extra(), 0)
  kill(0, 1)
  assert.equal(extra(), 1)
  kill(1, 1, 9)
  assert.equal(extra(), 2)
  kill(1, 48)
  assert.equal(extra(), 7)
  assert.equal(bonus.run.gold, 0)
  for (const b of [bonus, base]) b.pickup()
  assert.equal(bonus.report.mobGold - base.report.mobGold, 7)
  assert.equal(bonus.run.gold - base.run.gold, 7)
  const boss = fight([[16]], { wave: 10 })
  for (let i = 0; i < 8; i++) boss.damage(target(boss), 1e6, cast(boss, 1e6))
  assert.equal(boss.coins.length, 0)
})

test('淘金漏捡时按普通金币计入战报与下一波补偿', () => {
  function finish(kinds: number[]) {
    const b = fight([kinds])
    for (let i = 0; i < 8; i++) b.damage(target(b), 1e6, cast(b, 1e6))
    const p = { ...empty(), active: structuredClone(b.run) }
    b.over = b.win = true
    b.finish(p)
    assert.equal(b.report.missed, p.active.carry)
    return p.active.carry
  }
  assert.equal(finish([16]), finish([]) + 1)
})

test('拾取跨越 25、50 金时即刻重算对应战斗属性，达到上限后停止增长', () => {
  const b = fight([[4], [17], []], { gold: 24 })
  const pick = (count: number) => {
    for (let i = 0; i < count; i++) b.coins.push({ ...b.player, box: i % 2 === 0, pulled: false })
    b.pickup()
  }
  const stats = () => b.builds.map((build) => [build!.damage, build!.crit, build!.mult])
  const initial = stats()
  pick(1)
  const first = stats()
  close(b.builds[0]!.damage, 0.02)
  assert.deepEqual(first.slice(1), initial.slice(1))
  pick(25)
  close(b.builds[1]!.crit, 0.05)
  close(b.builds[1]!.mult, 1.75)
  assert.deepEqual(stats()[2], initial[2])
  pick(150)
  const cap = stats()
  pick(50)
  assert.deepEqual(stats()[0], cap[0])
  close(b.builds[0]!.damage, 0.16)
  close(b.builds[1]!.crit, 0.25)
  close(b.builds[1]!.mult, 2.75)
  const final = stats()
  pick(100)
  assert.deepEqual(stats(), final)
})

test('汲血只累计实际损血，排除宝箱、护盾与溢伤，冷却期间及满血不储存', () => {
  const b = fight([[18]])
  const mob = target(b)
  const deal = (n: number) => b.damage(mob, n, cast(b, n))
  deal(99)
  b.hp = 10
  b.damage(b.spawn(10, b.player), 999, cast(b, 999))
  b.damage(target(b, 5), 999, cast(b, 999))
  mob.ward = 100
  deal(194)
  assert.equal(b.hp, 10)
  deal(1)
  assert.equal(b.hp, 11)
  b.time = 3.99
  deal(999)
  b.time = 4
  deal(99)
  assert.equal(b.hp, 11)
  deal(1000)
  assert.equal(b.hp, 12)
  b.time = 8
  deal(1)
  assert.equal(b.hp, 12)
})

test('汲血可由燃烧跳伤触发，不能触发血契和血牙，满血时清空跨槽积累', () => {
  const b = fight([[18, 19, 20], [18]], { crit: 100 })
  const mob = target(b)
  b.hp = 10
  b.dot(mob, cast(b, 400), 0)
  for (let i = 0; i < 60; i++) b.advance(0, 0)
  assert.equal(b.hp, 12, '燃烧回 1，整秒自然恢复 1')
  b.hp = 29
  b.damage(mob, 99, cast(b, 99, 1))
  b.hit(mob, cast(b, 100))
  assert.equal(b.hp, MAX_HP)
  b.hp = 20
  b.damage(mob, 1, cast(b, 1, 1))
  assert.equal(b.hp, 20)
})

test('血契与血牙各槽独立，多段、多个目标和金币重算都不能绕过冷却', () => {
  const b = fight([[4, 19, 20], [19, 20]], { crit: 100, gold: 24 })
  b.hp = 14
  const chest = b.spawn(10, b.player)
  b.hit(chest, cast(b, 1))
  const shield = target(b)
  shield.ward = 10
  b.hit(shield, cast(b, 1))
  assert.equal(b.hp, 14)
  b.hit(target(b), cast(b, 1))
  assert.equal(b.hp, 18)
  b.hp = 10
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  b.hit(target(b), cast(b, 1))
  assert.equal(b.hp, 10)
  b.hit(target(b), cast(b, 1, 1))
  assert.equal(b.hp, 14)
  b.time = 2
  b.hit(target(b), cast(b, 1))
  assert.equal(b.hp, 15)
  b.time = 4
  b.hit(target(b), cast(b, 1))
  assert.equal(b.hp, 16)
  b.hp = 14
  b.hit(target(b), cast(b, 1))
  assert.equal(b.hp, 17)
})

test('伏击仅满血生效，猎心在命中前检查目标血量，催化按未过期的异常种类封顶', () => {
  const b = fight([[21, 22, 25]])
  const mob = target(b, 1000)
  const hit = (roll: number) => {
    const before = mob.hp
    b.damage(mob, 10, cast(b, 10), { roll })
    return before - mob.hp
  }
  assert.equal(hit(1999), 15)
  assert.equal(hit(0), 10)
  mob.marks = { 1: 1, 2: 1, 3: 1, 4: 1 }
  mob.hp = 500
  assert.equal(hit(2999), 15)
  assert.equal(hit(2999), 25)
  assert.equal(hit(3000), 10)
  b.time = 1
  assert.equal(hit(0), 10)
})

test('溢能只转换新增的超额暴击，催化与蚀痕都计入本击新施加的燃烧', () => {
  for (const [crit, excess] of [[65, 0.15], [95, 0.45]] as const) {
    const b = fight([[21, 23, 24, 25]], { crit })
    const mob = target(b)
    b.hit(mob, cast(b, 10))
    close(b.report.damage[0]!, 10 * (1.5 + excess * 4) * 1.15)
  }
})

test('必暴、金辉、溢能和条件暴击叠加，拾取后的新施法使用新倍率，延迟命中保留施法时数值', () => {
  const b = fight([[11, 17, 21, 23]], { gold: 49 })
  const delayed = cast(b, 100)
  close(delayed.b.crit, 1.2)
  close(delayed.b.mult, 2.3)
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  const current = cast(b, 100)
  close(current.b.crit, 1.25)
  close(current.b.mult, 2.75)
  const mob = target(b)
  b.hit(mob, delayed)
  close(b.report.damage[0]!, 310)
  b.hit(mob, current)
  close(b.report.damage[0]!, 310 + 275)
  b.hit(target(b), current)
  close(b.report.damage[0]!, 310 + 275 + 355)
})

test('灾厄按槽每秒引爆一次，仅覆盖半径 60 内，爆炸不递归、不汲血，不能重复结算死亡', () => {
  const b = fight([[18, 26], [26]])
  b.hp = 10
  const strike = (slot = 0) => {
    const mob = target(b, 110)
    mob.marks[1] = b.time + 1
    b.hit(mob, cast(b, 60, slot))
    return mob.hp
  }
  const near = target(b, 1000, 60)
  near.marks = { 1: 3, 4: 3 }
  const far = target(b, 1000, 61)
  const chest = b.spawn(10, near)
  chest.marks[1] = 1
  b.hit(chest, cast(b, 1))
  assert.equal(strike(), 0)
  assert.equal(b.hp, 10)
  assert.equal(b.report.kills, 1)
  assert.equal(near.hp, 910)
  assert.equal(far.hp, 1000)
  assert.equal(strike(), 50)
  assert.equal(b.hp, 11)
  assert.equal(strike(1), 0)
  assert.equal(near.hp, 820)
  b.time = 1
  assert.equal(strike(), 0)
  assert.equal(near.hp, 730)
  assert.equal(b.visuals.filter((v) => v.style === 'blast' && v.shadow === 'flock').length, 3)
})
