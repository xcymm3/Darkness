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
  const first = mob(40, 54)
  const nearest = mob(-8, 20)
  const high = mob(-4, 40, -54)
  advance(6)
  assert.equal(first.hp, 0)
  assert.equal(high.hp, 0)
  assert.equal(nearest.hp, 20)
  assert.equal(b.rounds[0], 5)
})

test('普通毒与已过期毒素不能凑数，瘟疫之源能延长有效叠毒窗口', () => {
  const { b, mob, advance, s } = setup(3, 2, 1, 'F4')
  const e = mob(100, 5000)
  b.cool[0] = Infinity
  const c = { b: b.builds[0]!, slot: 0, round: 1, n: 1 }
  const normal = { ...c, b: build(s, make(s, 3, { quality: 0 })) }
  const bursts = () => b.visuals.filter((v) => v.poison === 'rupture' && v.r === 65).length
  for (let i = 0; i < 4; i++) b.dot(e, c, 3)
  advance(260)
  b.dot(e, c, 3)
  advance(1)
  assert.equal(bursts(), 0)
  b.dot(e, normal, 3)
  advance(150)
  for (let i = 0; i < 3; i++) b.dot(e, c, 3)
  advance(1)
  assert.equal(bursts(), 0)
  b.dot(e, c, 3)
  advance(1)
  assert.equal(bursts(), 1)
  b.dot(e, c, 3)
  advance(1)
  assert.equal(bursts(), 1)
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

test('三种异常同时存在时灾厄蝴蝶持续减速，标记过期立即恢复', () => {
  const { b, mob, advance } = setup(0, 0, -1, 'T3')
  const e = mob(150)
  b.cool[0] = Infinity
  e.speed = 60
  e.marks = { 0: 1.01, 3: 2, 5: 2 }
  const start = e.x
  advance(60)
  assert.ok(Math.abs(start - e.x - 42) < 1e-6)
  advance(10)
  assert.ok(Math.abs(start - e.x - 52) < 1e-6)
})

test('永冬王冠和绝对零度只认冰冻，电麻痹不会触发碎冰', () => {
  for (const mark of [1, 2]) {
    const { b, mob, advance } = setup(1, 1, 0, 'F2')
    const e = mob(80, 900)
    e.freeze = e.marks[mark] = 1
    advance(1)
    assert.equal(
      b.visuals.some((v) => v.style === 'shatter'),
      mark === 1,
    )
    assert.ok(Math.abs(e.max - e.hp - b.builds[0]!.base * (mark === 1 ? 6 : 1.65)) < 1e-6)
  }
})
