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
