import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { facts } from '../../src/game/inspect.ts'
import { buy, refill, refreshFee, sell } from '../../src/game/prep.ts'
import { build, crownStacks, empty, gears, make, rules, start } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import { Lesson } from '../../src/game/tutorial.ts'

function setup(ids: string[], seed = 11) {
  const s = start(seed)
  s.done = 2
  s.slots[0] = make(s, 0, { route: -1 })
  s.owned = ids.map((id) => ({ id, wave: 1, paid: gears[id]!.price }))
  return s
}

test('商店保留装备档位和刷新递增，按调整后的价格计算净消费', () => {
  assert.deepEqual(rules.prices, [20, 40, 65, 100])
  const tiers = [
    ['G1', 'G2'],
    ['B1', 'G3', 'G4'],
    ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'T2', 'B3', 'G5'],
    ['T1', 'T3', 'B7', 'G6'],
  ]
  assert.equal(Object.keys(gears).length, tiers.flat().length)
  for (const [tier, ids] of tiers.entries())
    for (const id of ids) {
      assert.equal(gears[id]!.tier, tier)
      assert.equal(gears[id]!.price, rules.prices[tier])
    }
  const s = setup([])
  s.cards = ['E5']
  s.gold = 25
  assert.equal(refreshFee(s), 10)
  refill(s)
  assert.equal(refreshFee(s), 15)
  refill(s)
  assert.deepEqual([s.gold, s.netSpent], [0, 25])
})

test('旧装备保留实付价，重购时折扣后再返现，卖出按实付额冲减黄金法则进度', () => {
  const s = setup(['B7'])
  s.owned[0]!.paid = 150
  s.cards = ['E4', 'E5', 'E10']
  s.gold = 0
  const copy = validate({ ...empty(), active: structuredClone(s) }).active!
  assert.match(facts(copy, { gear: 'B7' }), /实付 150 金 · 售出返 120 金/)
  sell(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent], [120, -120])
  copy.stock[0] = 'B7'
  assert.match(facts(copy, { gear: 'B7' }), /首购需 70 金 · 立即返 14 金 · 实付 56 金/)
  buy(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent, copy.owned[0]!.paid], [64, -64, 56])
  sell(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent, copy.tray.length], [109, -109, 0])
})

test('普通波保底 25 金，黄金圣杯按入场余额计息封顶 40，中途首领只给 80 金', () => {
  for (const [wave, gold, interest, clearGold] of [
    [1, 74, 14, 25],
    [9, 400, 40, 25],
    [10, 400, 0, 80],
    [11, 400, 40, 25],
  ] as const) {
    const s = start(137, 'interest-' + wave, 'campaign', 5)
    s.phase = 'fight'
    s.done = wave - 1
    s.gold = gold
    s.slots[0] = make(s, 0)
    s.owned = [{ id: 'B3', paid: 90, wave: 1 }]
    const p = { ...empty(), active: s }
    const b = new Battle(s)
    assert.equal(!!b.boss, wave === 10)
    if (wave === 1) {
      b.coins.push({ ...b.player, box: false, pulled: false })
      b.pickup()
    }
    b.win = b.over = true
    b.finish(p)
    const income = interest + clearGold + Number(wave === 1)
    assert.deepEqual([b.report.interest, b.report.clearGold, b.report.income], [interest, clearGold, income])
    assert.equal(p.active.gold, gold + income)
    assert.equal(p.active.done, wave)
  }
})

test('通关首领和阵亡不结算战备金币或利息', () => {
  for (const [wave, difficulty, win] of [
    [20, 0, true],
    [10, 0, false],
    [20, 5, true],
    [4, 5, false],
  ] as const) {
    const s = start(137, 'last-' + wave, 'campaign', difficulty)
    s.phase = 'fight'
    s.done = wave - 1
    s.gold = 400
    s.slots[0] = make(s, 0)
    s.owned = [{ id: 'B3', paid: 65, wave: 1 }]
    const p = { ...empty(), active: s }
    const b = new Battle(s)
    b.win = win
    b.over = true
    b.finish(p)
    assert.equal(p.active, null)
    assert.deepEqual([b.report.interest, b.report.clearGold, b.report.income], [0, 0, 0])
  }
})

test('序章前三波零拾取也能完成购买与进化，固定补给不叠加普通波金币', () => {
  const p = { ...empty(), active: start(315, 'lesson', 'prologue') }
  for (const grant of [15, 40, 0]) {
    const step = new Lesson(p.active)
    while (step.step !== 'move') assert.ok(step.act(step.command))
    const before = p.active.gold
    const b = new Battle(p.active)
    if (b.wave === 2) b.coins.push({ x: 80, y: 80, box: false, pulled: false })
    b.win = b.over = true
    b.finish(p)
    if (b.wave === 2) assert.equal(p.active.carry, 0, '教学首领前应清空遗落奖励')
    assert.equal(p.active.gold, before + grant)
    assert.deepEqual([b.report.clearGold, b.report.income], [grant, grant])
  }
  assert.equal(p.active.guide, undefined)
  assert.equal(p.active.done, 3)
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
  const target = b.spawn(0, { x: b.player.x + 100, y: b.player.y })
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

function open(fight: Battle, chest: number) {
  const box = fight.spawn(10, { x: 400, y: 300 })
  box.chest = chest
  const before = fight.coins.length
  fight.damage(box, 1000, { slot: 0, b: fight.builds[0]!, n: 1000, round: 1 })
  return fight.coins.length - before
}

test('普通波刷新一至两次宝箱，开箱达人每次翻倍，首领波不刷', () => {
  for (let wave = 1; wave <= 20; wave++) {
    const s = start(615, 'boxes-' + wave, 'campaign', 5)
    s.done = wave - 1
    const count = wave % 10 === 0 ? 0 : wave === 3 || wave === 4 ? 1 : 2
    const times = () => new Battle(s).schedule.filter((e) => e.k === 10).map((e) => e.time)
    const normal = times()
    assert.equal(normal.length, count)
    s.cards = ['E2']
    assert.deepEqual(
      times(),
      normal.flatMap((time) => [time, time]),
    )
  }
})

test('普通宝箱掉 5、10、15 金，神秘宝箱掉 20 至 30 金，都要拾取才到账', () => {
  const b = new Battle(setup([]))
  const before = b.run.gold
  assert.deepEqual(
    [0, 1, 2].map((kind) => open(b, kind)),
    [5, 10, 15],
  )
  const samples = Array.from({ length: 80 }, () => open(b, 3))
  assert.equal(Math.min(...samples), 20)
  assert.equal(Math.max(...samples), 30)
  assert.equal(b.run.gold, before)
  assert.ok(b.coins.every((c) => c.box))
})

test('罗盘不改变刷新，四类宝箱加成只在掉落时计算，小数跨波保留', () => {
  const normal = new Battle(setup([]))
  const s = setup(['B1'])
  s.phase = 'fight'
  const b = new Battle(s)
  assert.deepEqual(b.schedule, normal.schedule)
  assert.equal(open(b, 0), 6)
  assert.equal(b.run.gold, s.gold)
  assert.equal(b.run.compassTenths, 5)
  const p = { ...empty(), active: s }
  b.over = b.win = true
  b.finish(p)
  const next = new Battle(validate(p).active!)
  assert.equal(open(next, 0), 7)
  assert.equal(open(next, 1), 13)
  assert.equal(open(next, 2), 19)
  assert.equal(next.run.compassTenths, 5)
  const control = new Battle({ ...next.run, owned: [] })
  const mystery = open(control, 3)
  assert.ok(mystery >= 20 && mystery <= 30)
  assert.equal(open(next, 3), Math.floor((mystery * 13 + 5) / 10))
  assert.ok(next.coins.every((c) => c.box))
})

test('黄金王冠按当前持币每15金加一层，拾取即时刷新，满50层停止增长', () => {
  const s = setup(['B7'])
  const g = s.slots[0]!
  s.gold = 14
  const base = build(s, g)
  const b = new Battle(s)
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  assert.equal(b.run.gold, 15)
  assert.ok(Math.abs(b.builds[0]!.damage - base.damage - 0.02) < 1e-8)
  assert.ok(Math.abs(b.builds[0]!.mult - base.mult - 0.1) < 1e-8)
  for (const [gold, layers] of [
    [0, 0],
    [14, 0],
    [15, 1],
    [749, 49],
    [750, 50],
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
