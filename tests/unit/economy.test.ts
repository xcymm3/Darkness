import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { facts } from '../../src/game/inspect.ts'
import { build, crownStacks, empty, gears, make, start } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'

function setup(ids: string[], seed = 11) {
  const s = start(seed)
  s.done = 2
  s.slots[0] = make(s, 0, { route: -1 })
  s.owned = ids.map((id) => ({ id, wave: 1, paid: gears[id]!.price }))
  return s
}

test('黄金圣杯只为普通波计息，难度 5 的第十波首领不会发利息', () => {
  for (const [wave, expected] of [
    [9, 80],
    [10, 0],
    [11, 80],
  ] as const) {
    const s = start(137, 'interest-' + wave, 'campaign', 5)
    s.phase = 'fight'
    s.done = wave - 1
    s.gold = 400
    s.slots[0] = make(s, 0)
    s.owned = [{ id: 'B3', paid: 90, wave: 1 }]
    const p = { ...empty(), active: s }
    const b = new Battle(s)
    assert.equal(!!b.boss, wave === 10)
    b.win = b.over = true
    b.finish(p)
    assert.equal(b.report.interest, expected)
    assert.equal(p.active.gold, 400 + expected)
    assert.equal(p.active.done, wave)
  }
})

function dotFixture(t: number, routes: number[]) {
  const s = start(401)
  for (const [slot, route] of routes.entries()) {
    const g = make(s, t, { route })
    g.aff = [{ kind: 12, q: 2, bind: -1 }]
    s.slots[slot] = g
  }
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  b.cool.fill(Infinity)
  const target = b.spawn(0, { x: 740, y: 344 })
  target.speed = 0
  target.hp = target.max = 1000
  return {
    damage: b.report.damage,
    apply: (slot: number, round: number, n: number) =>
      b.dot(target, { slot, round, n, b: b.builds[slot]! }, t),
    advance(frames: number) {
      for (let i = 0; i < frames; i++) b.advance(0, 0)
    },
  }
}

test('燃烧和普通中毒刷新沿用原计时，按最新槽位、攻击力和第三轮词条结算', () => {
  for (const t of [0, 3]) {
    const { damage, apply, advance } = dotFixture(t, [-1, -1])
    const tick = t === 0 ? 5 : 10
    apply(0, 3, 40)
    advance(55)
    apply(1, 2, 20)
    advance(5)
    assert.deepEqual(damage, [0, tick, 0])
    apply(1, 3, 20)
    advance(60)
    assert.deepEqual(damage, [0, 4 * tick, 0])
    apply(0, 4, 40)
    advance(60)
    assert.deepEqual(damage, [2 * tick, 4 * tick, 0])
  }
})

test('叠层毒逐层保留来源和轮次，不能延长同一目标的普通中毒', () => {
  const { damage, apply, advance } = dotFixture(3, [-1, 3, 3])
  apply(0, 1, 10)
  advance(60)
  apply(1, 3, 20)
  apply(2, 4, 40)
  advance(60)
  assert.deepEqual(damage, [10, 30, 20])
  advance(60)
  assert.deepEqual(damage, [10, 60, 40])
  advance(60)
  assert.deepEqual(damage, [10, 60, 40])
})

test('罗盘不改变刷新，四类宝箱加成只在掉落时计算，小数跨波保留', () => {
  const normal = new Battle(setup([]))
  const s = setup(['B1'])
  s.phase = 'fight'
  const b = new Battle(s)
  assert.deepEqual(b.schedule, normal.schedule)
  const open = (fight: Battle, chest: number) => {
    const box = fight.spawn(10, { x: 400, y: 300 })
    box.chest = chest
    const before = fight.coins.length
    fight.damage(box, 1000, { slot: 0, b: fight.builds[0]!, n: 1000, round: 1 })
    return fight.coins.length - before
  }
  assert.equal(open(b, 0), 6)
  assert.equal(b.run.gold, s.gold)
  assert.equal(b.run.compassTenths, 5)
  const p = { ...empty(), active: s }
  b.over = b.win = true
  b.finish(p)
  const next = new Battle(validate(p).active!)
  assert.equal(open(next, 0), 7)
  assert.equal(open(next, 1), 13)
  assert.equal(open(next, 2), 26)
  const control = new Battle({ ...next.run, owned: [] })
  const mystery = open(control, 3)
  assert.ok(mystery >= 25 && mystery <= 40)
  assert.equal(open(next, 3), Math.floor((mystery * 13) / 10))
  assert.ok(next.coins.every((c) => c.box))
})

test('黄金王冠按当前持币每50金加一层，拾取即时刷新，满50层停止增长', () => {
  const s = setup(['B7'])
  const g = s.slots[0]!
  s.gold = 49
  const base = build(s, g)
  const b = new Battle(s)
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  assert.equal(b.run.gold, 50)
  assert.ok(Math.abs(b.builds[0]!.damage - base.damage - 0.02) < 1e-8)
  assert.ok(Math.abs(b.builds[0]!.mult - base.mult - 0.1) < 1e-8)
  for (const [gold, layers] of [
    [0, 0],
    [49, 0],
    [50, 1],
    [2499, 49],
    [2500, 50],
    [10000, 50],
  ] as const) {
    s.gold = gold
    assert.equal(crownStacks(s), layers)
  }
  assert.ok(Math.abs(build(s, g).damage - base.damage - 1) < 1e-8)
  assert.ok(Math.abs(build(s, g).mult - base.mult - 5) < 1e-8)
  assert.match(facts(s, { gear: 'B7' }), /当前伤害 \+100%　暴伤 \+500%/)
})

test('三件经济装在售，旧档只退一次下架装备，替换对应货架并保留其余锁定和售罄', () => {
  assert.deepEqual(
    Object.keys(gears).filter((id) => id.startsWith('B')),
    ['B1', 'B3', 'B7'],
  )
  const s = setup(['B3'])
  s.gold = 20
  s.cards = ['E5']
  s.netSpent = 120
  s.owned.push({ id: 'B2', paid: 63, wave: 2 }, { id: 'B4', paid: 18, wave: 1 })
  s.stock = ['B5', 'B1', null]
  s.locks = [true, true, false]
  Reflect.deleteProperty(s, 'compassTenths')
  Object.assign(s, { handCount: 4 })
  const p = validate({ ...empty(), active: s })
  assert.equal(s.compassTenths, 0)
  assert.deepEqual(
    s.owned.map((o) => o.id),
    ['B3'],
  )
  assert.ok(gears[s.stock[0]!] && !['B1', 'B3'].includes(s.stock[0]!))
  assert.deepEqual(s.stock.slice(1), ['B1', null])
  assert.deepEqual(s.locks, [false, true, false])
  assert.equal(s.gold, 101)
  assert.equal(s.netSpent, 39)
  const snapshot = structuredClone(p)
  assert.deepEqual(validate(p), snapshot)
})
