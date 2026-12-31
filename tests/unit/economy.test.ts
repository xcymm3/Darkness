import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { facts } from '../../src/game/inspect.ts'
import { beginPrep, buy, refill, refreshesLeft, sell } from '../../src/game/prep.ts'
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

test('商店四档价格覆盖全部装备，每轮刷新一次且不计净消费', () => {
  assert.deepEqual(rules.prices, [25, 40, 80, 200])
  const tiers = [
    ['G1','G2','C1','H1','B8','A1','B9'],
    ['B1','G3','G4','A2'],
    ['T2','B3','G5','C2','H2','P1'],
    ['F1','F2','F3','F4','F5','F6','T1','T3','B7','G6','C3','H3','P2'],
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
  assert.equal(refreshesLeft(s), 1)
  refill(s)
  assert.equal(refreshesLeft(s), 0)
  assert.throws(()=>refill(s))
  assert.deepEqual([s.gold, s.netSpent], [25, 0])
})

test('六道圣印保留旧存档的80金实付记录，商店新购需200金', () => {
  const s = setup(['P2'])
  assert.equal(gears.P2!.name, '六道圣印')
  s.owned[0]!.paid = 80
  const saved = validate({ ...empty(), active: s }).active!
  assert.equal(saved.owned[0]!.paid, 80)
  sell(saved, 0)
  saved.stock[0] = 'P2'
  saved.gold = 199
  assert.throws(() => buy(saved, 0), /金币不足/)
  saved.gold = 200
  buy(saved, 0)
  assert.deepEqual([saved.gold, saved.owned[0]!.paid], [0, 200])
})

test('噬咒铃下架，旧局只退一次实付价，保留其他购买和锁定记录', () => {
  assert.equal(gears.A3, undefined)
  const s = setup(['A1'])
  s.cards = ['E5']
  s.gold = 12
  s.netSpent = 80
  s.owned.push({ id: 'A3', paid: 60, wave: 1 })
  const p = validate({ ...empty(), active: s })
  assert.deepEqual(s.owned.map(o => o.id), ['A1'])
  assert.deepEqual([s.gold, s.netSpent], [72, 20])
  validate(p)
  assert.equal(s.gold, 72)
  s.stock = ['A3', 'A2', null]
  s.locks = [true, true, false]
  validate(p)
  assert.ok(gears[s.stock[0]!])
  assert.deepEqual(s.stock.slice(1), ['A2', null])
  assert.deepEqual(s.locks, [false, true, false])
  assert.equal(s.gold, 72)
})

test('旧装备保留实付价，重购时按当前售价，卖出按实付额冲减黄金法则进度', () => {
  const s = setup(['B7'])
  s.owned[0]!.paid = 150
  s.cards = ['E5']
  s.gold = 170
  const copy = validate({ ...empty(), active: structuredClone(s) }).active!
  assert.match(facts(copy, { gear: 'B7' }), /实付 150 金 · 售出返 30 金/)
  sell(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent], [200, -30])
  copy.stock[0] = 'B7'
  assert.match(facts(copy, { gear: 'B7' }), /售价 200 金/)
  buy(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent, copy.owned[0]!.paid], [0, 70, 200])
  sell(copy, 0)
  assert.deepEqual([copy.gold, copy.netSpent, copy.tray.length], [40, 30, 1])
})

test('普通波保底 25 金，黄金圣杯按入场余额计息封顶 100，中途首领只给 80 金', () => {
  for (const [wave, gold, interest, clearGold] of [
    [1, 74, 18, 25],
    [9, 700, 100, 25],
    [10, 400, 0, 80],
    [11, 400, 100, 25],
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
  for (const grant of [35, 45, 0]) {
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
    g.aff = []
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

test('燃烧立即跳伤，刷新只转交后续伤害，不推迟也不重复首跳', () => {
  const { damage, apply, advance } = dotFixture(0, [-1, -1])
  apply(0, 1, 40)
  assert.deepEqual(damage, [70, 0, 0])
  advance(55)
  apply(1, 1, 10)
  assert.deepEqual(damage, [70, 0, 0])
  advance(5)
  assert.deepEqual(damage, [70, 30, 0])
  advance(240)
  assert.deepEqual(damage, [70, 90, 0])
})

test('中毒刷新全组时间，逐层保留来源和倍率，致命毒素一次两层', () => {
  const { damage, apply, advance } = dotFixture(3, [-1, 3])
  const tenths = () => damage.map(n => Math.round(n * 10))
  apply(0, 1, 40)
  assert.deepEqual(tenths(), [288, 0, 0])
  advance(120)
  assert.deepEqual(tenths(), [864, 0, 0]) // 0、1、2 秒各一跳，单层 +20%
  apply(1, 1, 20)
  assert.deepEqual(tenths(), [864, 384, 0]) // 只有新增两层立即结算，均按三层增伤
  advance(300)
  assert.deepEqual(tenths(), [2400, 1920, 0]) // 三层再各跳四次，第七秒到期
  advance(60)
  assert.deepEqual(tenths(), [2400, 1920, 0])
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

test('罗盘不改变刷新，四类宝箱生命为 1，35% 加成的小数跨波保留', () => {
  const normal = new Battle(setup([]))
  const s = setup(['B1'])
  s.phase = 'fight'
  const b = new Battle(s)
  assert.deepEqual(b.schedule, normal.schedule)
  const box = b.spawn(10, b.player)
  assert.deepEqual([box.hp, box.max], [1, 1])
  assert.ok(normal.spawn(10, normal.player).hp > 1)
  assert.equal(open(b, 0), 6)
  assert.equal(b.run.gold, s.gold)
  assert.equal(b.run.compassTenths, 7.5)
  const p = { ...empty(), active: s }
  b.over = b.win = true
  b.finish(p)
  const next = new Battle(validate(p).active!)
  assert.equal(open(next, 0), 7)
  assert.equal(open(next, 1), 14)
  assert.equal(open(next, 2), 20)
  assert.equal(next.run.compassTenths, 2.5)
  const control = new Battle({ ...next.run, owned: [] })
  const mystery = open(control, 3)
  assert.ok(mystery >= 20 && mystery <= 30)
  assert.equal(open(next, 3), Math.floor((mystery * 27 + 5) / 20))
  assert.ok(next.coins.every((c) => c.box))
})

test('罗盘兼容旧档整十分位余额，小于半个十分位的异常数据不能读入', () => {
  const s = setup(['B1'])
  s.compassTenths = 5
  const b = new Battle(validate({ ...empty(), active: s }).active!)
  assert.equal(open(b, 0), 7)
  assert.equal(b.run.compassTenths, 2.5)
  s.compassTenths = 0.1
  assert.throws(() => validate({ ...empty(), active: s }), /强化记录异常/)
})

test('黄金王冠按当前持币每15金加一层，拾取即时刷新，满50层停止增长', () => {
  const s = setup(['B7'])
  const g = s.slots[0]!
  g.aff = []
  s.gold = 14
  const base = build(s, g)
  const b = new Battle(s)
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  assert.equal(b.run.gold, 15)
  assert.ok(Math.abs(b.builds[0]!.damage - base.damage - 0.02) < 1e-8)
  assert.ok(Math.abs(b.builds[0]!.crit - base.crit - 0.02) < 1e-8)
  assert.equal(b.builds[0]!.mult, base.mult)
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
  assert.equal(build(s, g).crit, 1)
  assert.equal(build(s, g).mult, base.mult)
  assert.match(facts(s, { gear: 'B7' }), /当前伤害 \+100%　暴击率 \+100%/)
})

test('五件经济装在售，旧档只退一次下架装备，替换对应货架并保留其余锁定和售罄', () => {
  assert.deepEqual(
    Object.keys(gears).filter((id) => id.startsWith('B')),
    ['B1', 'B3', 'B7', 'B8', 'B9'],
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

test('刷新保留锁定商品，免费次数和旧档已用次数在读档后保持，全部锁定不消耗次数',()=>{
  for(const cards of [[],['E6']]){
    const s=setup([])
    s.cards=cards
    s.gold=0
    beginPrep(s)
    const locked=s.stock[0]
    s.locks.fill(true)
    assert.throws(()=>refill(s))
    assert.equal(refreshesLeft(s),1+2*cards.length)
    s.locks[1]=false
    refill(s)
    const copy=validate(structuredClone({...empty(),active:s})).active!
    assert.equal(copy.stock[0],locked)
    assert.equal(refreshesLeft(copy),2*cards.length)
    for(let i=0;i<2*cards.length;i++)refill(copy)
    copy.gold=1e5
    const before=structuredClone(copy)
    assert.throws(()=>refill(copy))
    assert.deepEqual(copy,before)
    copy.refresh=8
    assert.equal(refreshesLeft(validate({...empty(),active:copy}).active!),0)
    beginPrep(copy)
    assert.equal(refreshesLeft(copy),1+2*cards.length)
    assert.equal(copy.stock[0],locked)
  }
})

test('旧版序章已领取第一波补助时只补一次差价，零拾取仍能买下指定装备',()=>{
  const p={...empty(), active:start(753,'old-tutorial','prologue')}
  const l=new Lesson(p.active)
  while(l.step!=='move')assert.ok(l.act(l.command))
  const b=new Battle(p.active)
  b.win=b.over=true
  b.finish(p)
  const s=p.active
  s.waves[0]!.clearGold=30
  s.waves[0]!.income=30
  s.gold=30
  delete s.boostVersion
  const old=validate(structuredClone(p))
  assert.equal(old.active!.gold,35)
  assert.deepEqual(validate(structuredClone(old)),old)
  const lesson=new Lesson(old.active!)
  while(lesson.step!=='move')assert.ok(lesson.act(lesson.command))
  assert.equal(old.active!.owned[0]!.paid,25)
  assert.equal(old.active!.gold,0)
})
