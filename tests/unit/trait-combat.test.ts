import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, MAX_HP } from '../../src/game/battle.ts'
import { rolledTrait, syncForm } from '../../src/game/growth.ts'
import { make, start } from '../../src/game/state.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

function scene(t: number, kinds: number[], boss = false, evolution = -1) {
  const run = start(319, 'traits', 'campaign')
  run.done = boss ? 19 : 0
  for (let slot = 0; slot < 2; slot++) {
    const g = run.slots[slot] = make(run, t, { quality: 0 })
    g.l = evolution === -1 ? 1 : 2
    g.evolution = evolution
    syncForm(g)
    g.stats[2] = 0
    g.aff = (slot === 0 ? kinds : [20]).map((k) => rolledTrait(k, () => 0))
  }
  const b = new Battle(run)
  b.schedule = []
  if (!boss) b.mobs = []
  b.cool.fill(Infinity)
  const spawn = (k = 0) => b.spawn(k, { x: b.player.x + 100, y: b.player.y })
  const e = b.boss ?? spawn()
  e.hp = e.max = boss ? 120000 : 10000
  e.speed = 0
  e.wait = Infinity
  const cast = (slot = 0, n = 100) => ({ b: b.builds[slot]!, slot, n, round: 1 })
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) b.advance(0, 0)
  }
  return { b, e, cast, spawn, step }
}

test('首击与残血判定读取命中前生命值，满血和狂怒按玩家当前生命换算', () => {
  const { b, e, cast } = scene(0, [5, 6, 7, 16])
  function hit(percentage: number) {
    e.hp = e.max * percentage
    const before = e.hp
    b.damage(e, 100, cast())
    return before - e.hp
  }
  close(hit(1), 130 * 1.8)
  close(hit(0.7), 130)
  b.hp = MAX_HP / 2
  close(hit(0.3), 130)
  close(hit(0.29), 260)
  b.hp = 3
  close(hit(0.5), 154)
})

test('吸血按实际扣血蓄积，宝箱、护盾、溢出、满血和一秒冷却中的伤害不储存', () => {
  const { b, e, cast, spawn } = scene(2, [18])
  b.damage(e, 900, cast())
  b.hp = 10
  const box = spawn(10)
  b.damage(box, 9999, cast())
  e.ward = 800
  b.damage(e, 900, cast())
  const low = spawn()
  low.hp = 100
  b.damage(low, 1e5, cast())
  b.damage(e, 799, cast())
  assert.equal(b.hp, 10)
  b.damage(e, 1, cast())
  b.damage(e, 2000, cast())
  assert.equal(b.hp, 11)
  b.time = 1
  b.damage(e, 999, cast())
  assert.equal(b.hp, 11)
  b.damage(e, 1, cast())
  assert.equal(b.hp, 12)
})

test('禁术加成只给携带元素，接触与特殊伤害均计算受伤代价', () => {
  const { b, e, step } = scene(2, [17])
  close(b.builds[0]!.damage, 0.5)
  close(b.builds[1]!.damage, 0)
  e.x = b.player.x
  step(6)
  close(b.hp, 30 - 2 * 1.15)
  b.later(0, () => b.hurtBy(5, '试验', 1))
  step(1)
  close(b.hp, 30 - 7 * 1.15)
})

test('每系按目标共享冷却，冰电结束后冷却一秒，风瞬发，未触发不消耗机会', () => {
  for (const [t, cd] of [1, 3, 1.5, 1, 1, 1].entries()) {
    const { b, cast, e, spawn } = scene(t, [])
    close(cast().b.statusChance, 0.15)
    cast().b.statusChance = 0
    b.hit(e, cast())
    assert.equal(e.marks[t], undefined)
    b.hit(e, cast(1))
    const end = e.marks[t]!
    assert.ok(end > 0)
    const second = spawn()
    b.hit(second, cast(1))
    assert.equal(second.marks[t], end)
    cast().b.statusChance = 1
    b.time = cd - 1 / 60
    b.hit(e, cast())
    close(e.marks[t]!, end)
    b.time = cd
    b.hit(e, cast())
    close(e.marks[t]!, end + cd)
  }
})

test('燃烧按生命值并受面板上限约束，常规敌人三跳，首领只受十分之一，跳伤不再触发', () => {
  for (const [boss, n, tick] of [[false, 1000, 500], [true, 1000, 600], [true, 10, 30]] as const) {
    const { b, e, cast, step } = scene(0, [20], boss)
    b.hit(e, cast(0, n))
    const rng = b.run.rng.proc
    step(239)
    close(e.max - e.hp, n + tick * 3)
    assert.equal(b.run.rng.proc, rng)
    assert.equal(e.burn, undefined)
  }
})

test('中毒叠至十层后替换最老层，整组刷新，最后一次伤害后过期', () => {
  const { b, e, cast, step } = scene(3, [20], false, 1)
  for (let n = 1; n <= 6; n++) {
    b.hit(e, cast(0, n))
    assert.equal(e.poison!.layers.length, Math.min(10, n * 2))
    step(60)
  }
  assert.deepEqual(e.poison!.layers.map((layer) => layer.n), [2,2,3,3,4,4,5,5,6,6])
  const before = e.hp
  step(180)
  close(before - e.hp, 30)
  step(120)
  close(before - e.hp, 30)
  b.hit(e, cast(0, 7))
  assert.equal(e.poison!.layers.length, 2)
})

test('首领保留麻痹与击退标记，免疫控制，寒冷减半，侵蚀对其他槽位生效', () => {
  for (const t of [1, 2, 4]) {
    const { b, e, cast } = scene(t, [20], true)
    const start = e.x
    b.hit(e, cast())
    assert.ok(e.marks[t]! > 0)
    assert.equal(e.freeze, 0)
    assert.equal(e.x, start)
    if (t === 1) close(e.chill!, 0.25)
  }
  const { b, e, cast } = scene(5, [15, 20])
  b.hit(e, cast())
  b.damage(e, 100, cast(1))
  close(e.max - e.hp, 244)
})

test('深化降低移速最多八成，麻痹最多一秒，麻痹中无接触伤害', () => {
  for (const [t, cap] of [[1, 0.8], [2, 1]] as const) {
    const { b, e, cast, step } = scene(t, [...Array(12).fill(15), 20])
    close(cast().b.status.strength, cap)
    if (t === 1) continue
    e.x = b.player.x
    b.hit(e, cast())
    step(59)
    assert.equal(b.hp, 30)
    step(6)
    assert.equal(b.hp, 28)
  }
})

test('回响每轮只判一次，完整复制三重激光和三只猫的齐射，没有递归', () => {
  for (const t of [2, 5]) {
    const { b, e, step } = scene(t, [21], false, 0)
    const build = b.builds[0]!
    close(build.echoChance, 0.3)
    build.echoChance = 1
    build.statusChance = 0
    b.cool[0] = 0
    step(38)
    close(e.max - e.hp, build.base * 6 * (t === 2 ? 1 : 0.55))
    assert.equal(b.rounds[0], 1)
  }
})

test('双重裁决、双生毒池、狼牙连击触发回响时均复制整套双发', () => {
  for (const [t, q, path, normal] of [[2, 3, 0, 18], [3, 1, 1, 12], [5, 1, 1, 2]] as const) {
    const s = start(643)
    const g = s.slots[0] = make(s, t, { quality: q })
    g.l = 2
    g.evolution = path
    g.aff = [rolledTrait(21, () => 0)]
    syncForm(g)
    const b = new Battle(s)
    b.mobs = []
    b.schedule = []
    const e = b.spawn(0, { x: b.player.x + 29, y: b.player.y })
    e.hp = e.max = 1e6
    e.speed = 0
    const stat = b.builds[0]!
    stat.echoChance = 1
    stat.interval = 10
    stat.statusChance = 0
    stat.crit = 0
    for (let i = 0; i < 125; i++) b.advance(0, 0)
    assert.equal(b.rounds[0], 1)
    close(b.report.damage[0]!, 2 * normal * stat.base * (t === 5 ? 1.9 : 1))
  }
})

test('同系的冷却分敌人独立。普通、精英和首领控制抗性生效', () => {
  for (const t of [1, 2, 4]) {
    const { b, e, cast, spawn } = scene(t, [20])
    const elite = spawn()
    elite.elite = true
    const start = e.x
    b.hit(e, cast())
    b.hit(elite, cast())
    if (t === 1) {
      close(e.chill!, 0.5)
      close(elite.chill!, 0.35)
    } else if (t === 2) {
      close(e.freeze, 0.5)
      close(elite.freeze, 0.25)
    } else {
      close(e.x - start, 30)
      close(elite.x - start, 15)
    }
  }
})
