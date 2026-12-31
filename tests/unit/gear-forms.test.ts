import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { syncForm } from '../../src/game/growth.ts'
import { facts } from '../../src/game/inspect.ts'
import { build, familiarBonus, gears, make, start } from '../../src/game/state.ts'

function setup(t: number, quality: number, evolution: number, gear: string) {
  const s = start(605)
  const g = make(s, t, { quality })
  g.evolution = evolution
  g.l = evolution < 0 ? 1 : 2
  g.aff = []
  syncForm(g)
  s.slots[0] = g
  s.owned = [{ id: gear, paid: gears[gear]!.price, wave: 1 }]
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  b.rounds[0] = 4
  b.builds[0]!.crit = 0
  function mob(x: number, hp = 500, y = 0) {
    const e = b.spawn(0, { x: b.player.x + x, y: b.player.y + y })
    e.hp = e.max = hp
    e.speed = 0
    return e
  }
  function advance(n: number) {
    for (let i = 0; i < n; i++) b.advance(0, 0)
  }
  return { s, b, mob, advance }
}

test('沙漏追加激光按原射程重选活目标，不多计攻击轮次', () => {
  for (const d of [65, 180]) {
    const { b, mob, advance } = setup(2, 0, -1, 'G5')
    const first = mob(45, 1)
    const other = mob(d)
    advance(9)
    assert.equal(first.hp, 0)
    assert.equal(other.hp < other.max, d === 65)
    assert.equal(b.rounds[0], 5)
  }
})

test('沙漏重放风暴轨迹的同一轮齐射，蓄力只扣一次', () => {
  for (const charge of [0, 100, 150]) {
    const { b, mob, advance } = setup(4, 0, 1, 'G5')
    b.travel = charge
    mob(220)
    advance(9)
    assert.equal(b.shots.length, charge ? 14 : 2)
    assert.equal(b.travel, charge ? charge - 75 : 0)
    assert.equal(b.rounds[0], 5)
  }
})

test('暗骑士追加攻击依然以近身最高生命目标为先', () => {
  const { b, mob, advance } = setup(5, 3, -1, 'G5')
  b.builds[0]!.statusChance = 1
  const first = mob(40, 54)
  const nearest = mob(-8, 20)
  const high = mob(-4, 40, -54)
  advance(6)
  assert.equal(first.hp, 0)
  assert.equal(high.hp, 0)
  assert.equal(nearest.hp, 20)
  assert.equal(b.rounds[0], 5)
})

test('瘟疫之源可叠十层，毒性爆发仍每五次施毒触发一次且保留毒层', () => {
  const { b, mob, advance } = setup(3, 2, 1, 'F4')
  const e = mob(100, 5000)
  b.cool[0] = Infinity
  const c = { b: b.builds[0]!, slot: 0, round: 1, n: 1 }
  c.b.statusChance = 1
  for (let i = 1; i <= 10; i++) {
    b.hit(e, c)
    assert.equal(e.poison?.layers.length, i)
    assert.equal(e.marks[3], b.time + 5)
    advance(1)
    assert.equal(b.visuals.some((v) => v.poison === 'rupture' && v.r === 65), i % 5 === 0)
    advance(59)
  }
})

test('万兽之王按全队实际使魔数展示加成，预览与战斗一致', () => {
  const { s } = setup(5, 0, 0, 'F6')
  const g = s.slots[0]!
  s.slots[1] = make(s, 5, { quality: 1 })
  s.slots[2] = make(s, 0, { quality: 0 })
  assert.deepEqual(familiarBonus(s), { count: 4, percent: 32 })
  const withGear = build(s, g).base
  assert.match(facts(s, { gear: 'F6' }), /4 只 · 当前伤害 \+32%/)
  s.owned = []
  assert.match(facts(s, { gear: 'F6' }), /购入后伤害 \+32%/)
  assert.ok(Math.abs(withGear / build(s, g).base - 1.32) < 1e-6)
})

test('灾厄蝴蝶只计算生效中的异常，三种异常不再造成额外减速', () => {
  const { b, mob, advance } = setup(0, 0, -1, 'T3')
  const e = mob(150)
  b.cool[0] = Infinity
  e.speed = 60
  e.marks = { 0: 1.01, 3: 2, 4: 2 }
  const cast = { b: b.builds[0]!, n: 100, slot: 0, round: 1 }
  b.damage(e, 100, cast)
  assert.equal(e.hp, 310)
  const start = e.x
  advance(60)
  assert.ok(Math.abs(start - e.x - 60) < 1e-6)
  advance(10)
  assert.ok(Math.abs(start - e.x - 70) < 1e-6)
  b.damage(e, 100, cast)
  assert.equal(e.hp, 150)
})

test('永冬王冠和绝对零度只认寒冷，电麻痹不会触发碎冰', () => {
  for (const mark of [1, 2]) {
    const { b, mob, advance } = setup(1, 1, 0, 'F2')
    const e = mob(80, 900)
    e.marks[mark] = 1
    if (mark === 2) e.freeze = 1
    advance(1)
    assert.equal(
      b.visuals.some((v) => v.style === 'shatter'),
      mark === 1,
    )
    assert.ok(Math.abs(e.max - e.hp - b.builds[0]!.base * (mark === 1 ? 6 : 1.65)) < 1e-6)
  }
})
function equipped(school: number) {
  const scene = setup(school, 0, -1, 'F' + (school + 1))
  const { b } = scene
  b.cool[0] = Infinity
  const stats = b.builds[0]!
  stats.statusChance = 1
  return { ...scene, cast: { b: stats, slot: 0, round: 1, n: 100 } }
}

test('余烬的爆炸点燃相邻敌人，致死传火可连锁，范围外目标不受伤', () => {
  const { b, mob, cast } = equipped(0)
  const first = mob(100, 50), second = mob(140, 60), third = mob(180, 400), far = mob(240)
  b.hit(first, cast)
  assert.equal(first.hp + second.hp, 0)
  assert.equal(b.report.kills, 2)
  assert.equal(third.hp, 400 - 70 - 100 - 40)
  assert.equal(third.marks[0], 3)
  assert.equal(far.hp, far.max)
  assert.equal(b.visuals.filter(f => f.style === 'blast').length, 2)
})

test('雷神之心随麻痹连锁三跳，拒绝重复弹回、宝箱和二次触发', () => {
  const { b, mob, cast } = equipped(2)
  const first = mob(-190)
  const box = b.spawn(10, { x: first.x + 10, y: first.y })
  const others = [-90, 10, 110, 210].map(x => mob(x))
  b.hit(first, cast)
  assert.equal(first.max - first.hp, 250)
  assert.deepEqual(others.map(e => e.max - e.hp), [150, 150, 150, 0])
  assert.ok(others.every(e => !e.marks[2]))
  assert.equal(box.hp, box.max)
  assert.equal(b.visuals.filter(f => f.volt === 'chain').length, 3)
  b.hit(first, cast)
  assert.equal(b.visuals.filter(f => f.volt === 'chain').length, 3)
})

test('雷神之心对孤立首领追加落雷，麻痹免控仍生效，未触发时无落雷', () => {
  const { b, cast } = equipped(2)
  const boss = b.spawn(8, { x: b.player.x + 100, y: b.player.y })
  boss.hp = boss.max = 2000
  cast.b.statusChance = 0
  b.hit(boss, cast)
  assert.equal(boss.hp, 1900)
  cast.b.statusChance = 1
  b.hit(boss, cast)
  assert.equal(boss.hp, 1450)
  assert.equal(boss.freeze, 0)
  assert.equal(b.visuals.filter(f => f.volt === 'bolt').length, 1)
})

test('瘟疫之源只翻倍毒层上限，不再附带额外爆发、延时或死亡传播', () => {
  const { b, cast, mob } = equipped(3)
  const e = mob(100, 5000), near = mob(140, 5000)
  const plain = build({ ...b.run, owned: [] }, cast.b.g)
  assert.equal(plain.status.poisonLimit, 5)
  assert.equal(cast.b.status.poisonLimit, 10)
  assert.equal(cast.b.status.duration, 5)
  for (let i = 1; i <= 11; i++) {
    b.time = i * 0.5
    const before = e.hp
    b.hit(e, cast)
    assert.equal(e.poison!.layers.length, Math.min(i, 10))
    // 直伤 + 新增层首跳。满层后替换最早的一层，没有首跳。
    assert.ok(Math.abs(before - e.hp - 100 - (i > 10 ? 0 : 60 * (1 + 0.2 * i))) < 1e-6)
  }
  b.damage(e, e.hp, cast)
  assert.equal(near.poison, undefined)
  assert.equal(near.hp, near.max)
})

test('致命毒素双层施毒最高十层，停毒五秒后从两层重新开始', () => {
  const { b, mob } = setup(3, 0, 1, 'F4')
  const e = mob(100, 5000)
  const cast = { b: b.builds[0]!, slot: 0, round: 1, n: 10 }
  cast.b.statusChance = 1
  for (let i = 1; i <= 6; i++) {
    b.time = i * 0.5
    b.hit(e, cast)
    assert.equal(e.poison!.layers.length, Math.min(2 * i, 10))
  }
  b.time += 5
  b.hit(e, cast)
  assert.equal(e.poison!.layers.length, 2)
})

test('瘟疫传播自身的传染保留，每代仅由直接施毒的载体传播', () => {
  const { b, mob } = setup(3, 2, -1, 'F4')
  const first = mob(45, 150), second = mob(95, 60), last = mob(145, 300)
  const cast = { b: b.builds[0]!, slot: 0, round: 1, n: 100 }
  cast.b.statusChance = 1
  b.hit(first, cast)
  assert.equal(first.hp + second.hp, 0)
  assert.equal(b.report.kills, 2)
  assert.equal(last.hp, last.max)
})

test('风暴之眼同时强化击退与碰撞，仅碰撞掉落的金币远距离飞回并正常结算', () => {
  const { b, cast, mob, advance } = equipped(4)
  const p = b.player
  const pushed = mob(160, 1000), victim = mob(210, 180)
  victim.elite = true
  assert.ok(Math.abs(cast.b.interval * 1.3 - cast.b.g.stats[1]) < 1e-6)
  b.hit(pushed, cast)
  assert.equal(pushed.x, p.x + 220)
  assert.equal(pushed.hp, 600)
  assert.equal(victim.hp, 0)
  assert.equal(b.coins.length, 4)
  assert.ok(b.coins.every(c => c.pulled))
  const direct = mob(-150, 90)
  b.hit(direct, cast)
  assert.equal(b.report.mobGold, 0)
  advance(1)
  assert.ok(b.coins[0]!.pull && b.coins[0]!.x < victim.x + 9)
  advance(39)
  assert.equal(b.report.mobGold, 4)
  assert.equal(b.report.eliteGold, 3)
  assert.equal(b.coins.length, 1)
  assert.equal(b.coins[0]!.pulled, false)
})

test('风暴之眼落空不翻倍，撞墙和免疫击退的首领按强化碰撞伤害结算', () => {
  const { b, cast, mob } = equipped(4)
  const alone = mob(80)
  b.hit(alone, cast)
  assert.equal(alone.max - alone.hp, 175)
  const wall = mob(-400, 900)
  b.hit(wall, cast)
  assert.equal(wall.hp, 900 - 100 - 400)
  const boss = b.spawn(8, b.player)
  boss.hp = boss.max = 1500
  b.hit(boss, cast)
  assert.equal(boss.hp, 1100)
})

test('万兽之王伤害最多增加80%，不再加速，非使魔不受益', () => {
  const { s } = equipped(5)
  const cat = s.slots[0]!
  s.slots[1] = make(s, 5, { route: 0 })
  assert.deepEqual(familiarBonus(s), { count: 4, percent: 32 })
  s.slots = [cat, ...[0, 0, 1, 2, 3].map(route => ({ ...make(s, 5, { route }), l: 4 }))]
  assert.deepEqual(familiarBonus(s), { count: 14, percent: 80 })
  const plain = { ...s, owned: [] }
  assert.equal(build(s, cat).interval, build(plain, cat).interval)
  assert.ok(Math.abs(build(s, cat).base / build(plain, cat).base - 1.8) < 1e-6)
  const fire = make(s, 0)
  assert.equal(build(s, fire).interval, build(plain, fire).interval)
  assert.equal(build(s, fire).base, build(plain, fire).base)
})
