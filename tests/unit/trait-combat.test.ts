import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, MAX_HP } from '../../src/game/battle.ts'
import { rolledTrait, syncForm } from '../../src/game/growth.ts'
import { gears, make, start } from '../../src/game/state.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

function scene(t: number, kinds: number[], boss = false, evolution = -1, gear: string[] = []) {
  const run = start(319, 'traits', 'campaign')
  run.done = boss ? 19 : 0
  run.owned = gear.map(id => ({ id, paid: gears[id]!.price, wave: 1 }))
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
  b.ritual = undefined // Keep this stationary damage fixture free of the queen's opening guards.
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
  b.hp = 30
  close(hit(0.5), 154)
})

test('吸血按最大生命触发，宝箱、护盾、持续伤害、满血和一秒冷却中的伤害不储存', () => {
  const { b, e, cast, spawn } = scene(2, [18])
  b.damage(e, 900, cast())
  b.hp = 10
  b.damage(spawn(10), 9999, cast())
  e.ward = 800
  b.damage(e, 800, cast())
  b.damage(e, 100, cast(), {dot:true})
  assert.equal(b.hp, 10)
  b.damage(e, 1, cast())
  b.damage(e, 2000, cast())
  assert.equal(b.hp, 13)
  b.tick = 59
  b.damage(e, 999, cast())
  assert.equal(b.hp, 13)
  b.tick = 60
  b.damage(e, 1, cast())
  assert.equal(b.hp, 16)
})

test('禁术加成只给携带元素，接触与特殊伤害均计算受伤代价', () => {
  const { b, e, step } = scene(2, [17])
  close(b.builds[0]!.damage, 0.5)
  close(b.builds[1]!.damage, 0)
  e.x = b.player.x
  step(6)
  close(b.hp, 300 - 12 * 1.15)
  b.later(0, () => b.hurtBy(5, '试验', 1))
  step(1)
  close(b.hp, 300 - (2 * 12 + 5) * 1.15)
})

test('每系按目标共享冷却，冰电结束后冷却一秒，风瞬发，未触发不消耗机会', () => {
  for (const [t, cd] of [1, 3, 1.5, 0.5, 1, 1].entries()) {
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

test('燃烧立即首跳，共三跳，首领仅生命比例部分降至十分之一，总伤害受上限约束', () => {
  for (const [boss, n, tick] of [[false, 1000, 1000], [true, 1000, 1100], [true, 10, 30]] as const) {
    const { b, e, cast, step } = scene(0, [20], boss)
    b.hit(e, cast(0, n))
    close(e.max - e.hp, n + tick)
    const rng = b.run.rng.proc
    step(239)
    close(e.max - e.hp, n + tick * 3)
    assert.equal(b.run.rng.proc, rng)
    assert.equal(e.burn, undefined)
  }
})

test('小怪燃烧固定伤害不看血量，余烬与深化同时提高两部分伤害和上限', () => {
  for (const hp of [240, 480, 20000]) {
    const { b, e, cast } = scene(0, [20, 15], false, -1, ['F1'])
    e.hp = e.max = hp
    b.hit(e, cast())
    close(hp - e.hp, 100 + Math.min(660, 110 + hp * 0.11))
  }
})

test('寒冷立即及每半秒造成冰伤，王冠延长至八跳，跳伤不触发吸血或额外判定', () => {
  for (const crown of [false, true]) {
    const { b, e, cast, step } = scene(1, [20, 18], false, -1, crown ? ['F2'] : [])
    b.hp = 100
    b.hit(e, cast())
    close(e.max - e.hp, 150)
    const rng = b.run.rng.proc
    step(29)
    close(e.max - e.hp, 150)
    step(1)
    close(e.max - e.hp, 200)
    step(240)
    close(e.max - e.hp, crown ? 500 : 300)
    close(b.hp, 100 + 3 + Math.floor(270 / 12))
    assert.equal(b.run.rng.proc, rng)
  }
})

test('麻痹在触发帧追加一次电伤，精英只减免控制，暴击仅作用于直击', () => {
  const { b, e, cast, step } = scene(2, [20])
  e.elite = true
  const c = cast()
  c.b.crit = 1
  c.b.mult = 2
  b.hit(e, c)
  close(e.freeze, 0.25)
  close(e.max - e.hp, 350)
  assert.deepEqual(b.visuals.flatMap(v => v.popup ? [v.popup.crit] : []), [true, false])
  b.hit(e, c)
  step(60)
  close(e.max - e.hp, 350 + 280)
})

test('风压落空、撞墙、撞群分别结算，碰撞不会递归击退、暴击或攻击宝箱', () => {
  const { b, e, cast, spawn } = scene(4, [20])
  const c = cast()
  b.hit(e, c)
  close(e.max - e.hp, 175)
  const wall = spawn()
  wall.hp = wall.max = 1000
  wall.x = 20
  b.hit(wall, c)
  close(wall.x, 10)
  close(wall.max - wall.hp, 300)
  const pushed = spawn()
  pushed.hp = pushed.max = 1000
  pushed.x = 30
  const box = spawn(10)
  box.x = 25
  const group = Array.from({ length: 6 }, (_, i) => {
    const other = spawn()
    other.x = 24 - i
    other.hp = other.max = 1000
    return other
  })
  const side = spawn()
  side.x = 25
  side.y += 23
  c.b.crit = 1
  c.b.mult = 2
  b.hit(pushed, c)
  close(pushed.max - pushed.hp, 200 + 150 + 200)
  assert.deepEqual(group.map(m => m.max - m.hp), [100, 100, 100, 100, 100, 0])
  assert.ok(group.every((m, i) => m.x === 24 - i && !m.marks[4]))
  assert.equal(side.hp, side.max)
  assert.equal(box.hp, box.max)
  assert.equal(wall.marks[4], 1)
})

test('风系沿途碰撞击杀计入原槽并正常掉落金币', () => {
  const { b, e, cast, spawn } = scene(4, [20])
  const victim = spawn()
  victim.x += 20
  victim.hp = victim.max = 50
  b.hit(e, cast())
  close(e.max - e.hp, 250)
  close(b.report.damage[0]!, 300)
  assert.equal(b.report.kills, 1)
  assert.equal(b.coins.length, 1)
})

test('单层中毒在直击后立即结算，基础五秒共五跳，到期再中毒重新起算', () => {
  const { b, e, cast, step } = scene(3, [20])
  b.hit(e, cast())
  close(e.max - e.hp, 100 + 72)
  step(59)
  close(e.max - e.hp, 100 + 72)
  step(1)
  close(e.max - e.hp, 100 + 2 * 72)
  step(240)
  close(e.max - e.hp, 100 + 5 * 72)
  b.hit(e, cast())
  close(e.max - e.hp, 200 + 6 * 72)
  assert.equal(e.poison?.layers.length, 1)
})

test('毒针从四层补至五层只结算一次新增伤害，满层刷新不重复结算', () => {
  const { b, e, cast } = scene(3, [20], false, 1)
  b.hit(e, cast())
  b.time = 0.5
  b.hit(e, cast())
  const before = e.hp
  b.time = 1
  b.hit(e, cast())
  assert.equal(e.poison?.layers.length, 5)
  close(before - e.hp, 100 + 120)
  b.time = 1.5
  b.hit(e, cast())
  close(before - e.hp, 200 + 120)
})

test('满五层后反复叠毒仍以每秒六倍攻击跳伤，不推迟旧层时钟', () => {
  const { b, e, cast, step } = scene(3, [20], false, 1)
  // 两层一组，连续三次填满，下一次替换时距首组跳伤还剩半秒。
  for (let i = 0; i < 3; i++) {
    b.hit(e, cast())
    step(30)
  }
  const before = e.hp
  for (let i = 0; i < 2; i++) {
    b.hit(e, cast())
    step(30)
  }
  close(before - e.hp, 200 + 600)
})

test('中毒叠至五层后替换最老层，整组刷新，最后一次伤害后过期', () => {
  const { b, e, cast, step } = scene(3, [20], false, 1)
  for (let n = 1; n <= 6; n++) {
    b.hit(e, cast(0, n))
    assert.equal(e.poison!.layers.length, Math.min(5, n * 2))
    step(60)
  }
  assert.deepEqual(e.poison!.layers.map((layer) => layer.n), [4,5,5,6,6])
  const before = e.hp
  step(240)
  close(before - e.hp, 3 * 26 * 1.2)
  step(120)
  close(before - e.hp, 3 * 26 * 1.2)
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
    close(e.max - e.hp, t === 1 ? 150 : 250)
    close(b.report.boss[0]!, e.max - e.hp)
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
    assert.equal(b.hp, 300)
    step(1)
    assert.equal(b.hp, 289) // 麻痹结束即受伤，同一帧回复 1 点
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
    elite.hp = elite.max = 10000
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
