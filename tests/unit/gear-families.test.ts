import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { battleReadout } from '../../src/game/battle-hud.ts'
import { exchangeBody } from '../../src/game/exchange.ts'
import { gearStatus } from '../../src/game/gear-status.ts'
import { rolledTrait, syncForm } from '../../src/game/growth.ts'
import { facts } from '../../src/game/inspect.ts'
import { Panel } from '../../src/game/pages.ts'
import { buy, exchange, exchangeOffer, refill } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { build, empty, gears, make, seq, start } from '../../src/game/state.ts'
import { waveIncome } from '../../src/game/station.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)
const trait = (kind: number) => rolledTrait(kind, () => 0)
function team(ids: string[], schools = [0], rank = 0) {
  const s = start(3751, 'gear', 'campaign', 0, [0, rank, 0, 0])
  s.done = 3
  s.gold = 150
  s.owned = ids.map(id => ({ id, wave: 1, paid: gears[id]!.price }))
  schools.forEach((t, i) => {
    const g = s.slots[i] = make(s, t, { quality: 0 })
    g.aff = []
  })
  return s
}

test('31 件装备保留内部分组，商店和购入前后的详情只展示效果与交易信息', () => {
  const families: Record<string, number> = {}
  const pool = new Set<string>()
  for (const { family } of Object.values(gears)) families[family] = (families[family] ?? 0) + 1
  assert.deepEqual(families, { 纯系流: 8, 暴击流: 4, 坦克流: 4, 经济流: 5, 通用型: 6, 异常状态流: 4 })
  const s = team([])
  s.slots[0]!.aff = [trait(0)]
  for (let i = 0; i < 500; i++) {
    s.done = 1 + i % 19
    refill(s, false)
    assert.equal(new Set(s.stock).size, 3)
    for (const [slot, id] of s.stock.entries()) {
      assert.ok(id)
      if (pool.has(id)) continue
      pool.add(id)
      const item = gears[id]!
      const shelf = new Panel().prep(s)
      const preview = facts(s, { gear: id })
      assert.ok(shelf.includes('<strong>' + item.name + '</strong>'))
      assert.ok(shelf.includes(`aria-label="${item.name}，${item.price}金币`))
      assert.ok(preview.includes(gearStatus(s, id).detail) && preview.includes('唯一'))
      assert.ok(!shelf.includes(item.family) && !preview.includes(item.family))
      const copy = structuredClone(s)
      buy(copy, slot)
      const saved = validate({ ...empty(), active: structuredClone(copy) }).active!
      const equipped = facts(saved, { gear: id })
      assert.ok(!equipped.includes(item.family) && equipped.includes(gearStatus(saved, id).detail))
      assert.match(equipped, /已装备[\s\S]*售出返/)
      assert.deepEqual(saved.owned, [{ id, wave: s.done, paid: item.price }])
      assert.equal(saved.gold, 150 - item.price)
      assert.equal(saved.stock[slot], null)
    }
  }
  assert.deepEqual([...pool].sort(), Object.keys(gears).sort())
})

test('纯系按上阵数与二级以上人数独立叠加，混色立即失效，六系仍可触发棱镜和蝴蝶', () => {
  for (const t of seq(6)) {
    const s = team(['P1', 'P2', 'T1', 'T3'], [t])
    const main = s.slots[0]!
    assert.equal(gearStatus(s, 'P1').state, 'inactive')
    const next = s.slots[1] = make(s, t, { quality: 0 })
    next.aff = []
    close(build(s, main).damage, 0.24)
    assert.equal(gearStatus(s, 'P2').state, 'inactive')
    next.l = 2
    next.evolution = 0
    syncForm(next)
    close(build(s, main).interval, main.stats[1] / 1.15)
    assert.match(gearStatus(s, 'P2').detail, /攻速 \+15%/)
    s.slots[2] = make(s, (t + 1) % 6)
    close(build(s, main).damage, 0)
    close(build(s, main).interval, main.stats[1])
  }
  const six = team(['P1', 'P2'], Array(6).fill(0), 10)
  six.slots.forEach(g => { g!.l = 2 })
  const leader = six.slots[0]!
  close(build(six, leader).damage, 0.48 + 0.14)
  close(build(six, leader).interval, leader.stats[1] / (1 + 0.45 + 0.12))
  const rainbow = team(['T1', 'T3'], seq(6), 10)
  close(build(rainbow, rainbow.slots[0]!).damage, 0.35 + 0.14)
  assert.match(gearStatus(rainbow, 'T3').detail, /易伤 \+120%，可触发减速/)
  const b = new Battle(rainbow)
  const mob = b.spawn(0, b.player)
  mob.hp = mob.max = 2000
  mob.marks = Object.fromEntries(seq(6).map(i => [i, 1]))
  b.damage(mob, 100, { b: b.builds[5]!, slot: 5, n: 100, round: 1 })
  close(b.report.damage[5]!, 100 * (1 + 1.2 + 0.2))
})

test('孤星之冠按实际空位占比折算，三槽旧值保留，扩容后最多计三分之二', () => {
  for (const [rank, slots, count, damage, speed] of [
    [0, 3, 1, 150, 40], [0, 3, 2, 75, 20], [4, 4, 3, 56.25, 15],
    [7, 5, 4, 45, 12], [10, 6, 1, 150, 40], [10, 6, 4, 75, 20], [10, 6, 5, 37.5, 10], [10, 6, 6, 0, 0],
  ] as const) {
    const s = team(['G6'], seq(count), rank)
    assert.equal(s.slots.length, slots)
    const g = s.slots[0]!
    const before = build({ ...s, owned: [] }, g)
    const after = build(s, g)
    close(after.damage - before.damage, damage / 100)
    close(g.stats[1] / after.interval - g.stats[1] / before.interval, speed / 100)
    if (damage) assert.ok(gearStatus(s, 'G6').detail.includes(`伤害 +${damage}%，攻速 +${speed}%`))
    else assert.equal(gearStatus(s, 'G6').state, 'inactive')
  }
})

test('暴击流按每枚元素的最终暴击率取整，宿命封顶、暴伤代价与直击判定保留', () => {
  const s = team(['G3', 'C1', 'C2', 'C3'])
  const g = s.slots[0]!
  close(build(s, g).crit, 0.59)
  close(build(s, g).damage, 0.4)
  g.aff = [trait(2)]
  close(build(s, g).damage, 0.48)
  g.aff.push(trait(11))
  const b = new Battle(s)
  const stats = b.builds[0]!
  close(stats.crit, 1)
  close(stats.mult, 1.7 + 0.3 + 0.8 - 0.2)
  close(stats.damage, 0.8)
  assert.equal(gearStatus(s, 'C1').state, 'inactive')
  assert.match(gearStatus(s, 'C3').detail, /暴击率 100% · 伤害 \+80%/)
  const e = b.spawn(0, b.player)
  e.hp = e.max = 5000
  const cast = { b: stats, slot: 0, n: 100, round: 1 }
  b.damage(e, 100, cast, { roll: 9999 })
  b.damage(e, 100, cast)
  close(b.report.damage[0]!, 360)
})

test('坦克装与天赋共用生命上限，减伤和禁术乘算，满血、半血与每秒回复均按新上限结算', () => {
  const s = team(['H1', 'H3', 'G4'], [0], 10)
  s.slots[0]!.aff = [trait(6), trait(5), trait(17)]
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  b.cool.fill(Infinity)
  const stats = b.builds[0]!
  const cast = { b: stats, slot: 0, n: 100, round: 1 }
  close(stats.received, 1.15 * 0.8)
  close(stats.damage, 0.4 + 0.14 + 0.5)
  assert.equal(battleReadout(b, false).health, '52 / 52')
  const e = b.spawn(0, { ...b.player, x: b.player.x + 100 })
  e.hp = e.max = 5000
  b.damage(e, 100, cast)
  close(b.report.damage[0]!, 130)
  b.hp = 26
  assert.equal(battleReadout(b, false).life, 50)
  b.damage(e, 100, cast)
  close(b.report.damage[0]!, 260)
  b.later(0, () => b.hurtBy(5, '试验', 1))
  b.advance(0, 0)
  close(b.hp, 26 - 5 * 0.8 * 1.15)
  b.hp = 25
  b.report.kills = 14
  b.damage(e, e.hp, cast)
  assert.equal(b.hp, 31)
  b.hp = 51.5
  b.tick = 59
  b.advance(0, 0)
  assert.equal(b.hp, 52)
})

test('饮血蔷薇与词条共用每秒一点限制，末位元素单独累计，仅使用敌人实际失血', () => {
  const s = team(['H1', 'H2'], seq(6), 10)
  s.slots[5]!.aff = [trait(18)]
  const b = new Battle(s)
  const e = b.spawn(0, b.player)
  e.hp = e.max = 20000
  const cast = (slot: number) => ({ b: b.builds[slot]!, slot, n: 100, round: 1 })
  b.hp = 41
  e.ward = 500
  b.damage(e, 899, cast(5))
  assert.equal(b.hp, 41)
  b.damage(e, 1, cast(5))
  b.damage(e, 5000, cast(5))
  assert.equal(b.hp, 42)
  b.damage(e, 667, cast(0))
  assert.equal(b.hp, 43)
  assert.equal(battleReadout(b, false).siphon, '+2')
  b.time = 1
  b.damage(e, 401, cast(5))
  assert.equal(b.hp, 44)
})

test('拾金袋只计实际怪物金币，空囊契约和圣杯按出战余额结算且首领战停发', () => {
  for (const [wave, gold, win] of [[4, 49, true], [4, 50, true], [4, 49, false], [10, 49, true]] as const) {
    const s = team(['B8', 'B9', 'B3'])
    s.phase = 'fight'
    s.done = wave - 1
    s.gold = gold
    s.carry = 10
    const b = new Battle(s)
    const p = { ...empty(), active: s }
    if (wave === 10) {
      assert.equal(gearStatus(s, 'B9').state, 'inactive')
      assert.equal(gearStatus(s, 'B8').state, 'inactive')
    } else {
      b.coins = seq(9).map(i => ({ ...b.player, box: i >= 4, pulled: false }))
      b.pickup()
      assert.equal(b.run.gold, gold + 18)
      b.coins = seq(65).map(() => ({ ...b.player, box: false, pulled: false }))
      b.pickup()
      assert.equal(b.run.gold, gold + 69 + 5 + 10 + 12)
      assert.equal(b.report.items.B8, 12)
    }
    b.win = win
    b.over = true
    b.finish(p)
    b.finish(p)
    const reward = wave === 4 && win && gold < 50 ? 18 : 0
    const interest = wave === 4 && win ? Math.floor(gold / 5) : 0
    assert.equal(b.report.items.B9 ?? 0, reward)
    assert.equal(b.report.interest, interest)
    const income = (wave === 4 ? 96 : 0) + (win ? wave === 4 ? 25 : 80 : 0) + interest + reward
    assert.equal(b.report.income, income)
    assert.equal(b.run.gold, gold + income)
    if (reward) assert.match(waveIncome(b.report).details, /拾金袋 \+12.*空囊契约 \+18.*利息 \+9/)
  }
})

test('异常装备与催化、天灾及六系实际效果联动，冰电从效果结束后计算 0.6 秒同系冷却', () => {
  for (const [t, strength] of [0.0625, 0.625, 0.625, 0.3125, 37.5, 0.25].entries()) {
    const s = team(['A1', 'A2', 'A3'], [t, t])
    const first = s.slots[0]!
    first.aff = [trait(4), trait(19)]
    close(build(s, first).statusChance, (0.15 + 0.05 + 0.1) * 2)
    first.aff.push(trait(20))
    s.slots[1]!.aff = [trait(20)]
    assert.equal(gearStatus(s, 'A1').state, 'inactive')
    const b = new Battle(s)
    const e = b.spawn(0, b.player)
    e.hp = e.max = 10000
    const cast = (slot: number) => ({ b: b.builds[slot]!, slot, round: 1, n: 10 })
    const stats = cast(0).b
    close(stats.status.strength, strength)
    close(stats.status.cooldown, 0.6)
    assert.match(facts(s, { id: String(first.id) }), /冷却 0\.6 秒/)
    b.hit(e, cast(0))
    const mark = e.marks[t]!
    const cd = 0.6 + (t === 1 || t === 2 ? stats.status.duration : 0)
    b.time = cd - 1 / 60
    b.hit(e, cast(1))
    close(e.marks[t]!, mark)
    b.time = cd
    b.hit(e, cast(1))
    close(e.marks[t]!, mark + cd)
  }
})

test('换装预览移除旧件后重算生命、暴击和折后余额，数值与成交一致且预览不改存档', () => {
  const s = team(['H1', 'G4', 'C1', 'G3', 'B9', 'B3'])
  s.cards = ['E4', 'E10']
  s.gold = 80
  s.stock = ['H3', 'C3', 'T1']
  const snapshot = structuredClone(s)
  const armor = exchangeOffer(s, 0)
  const quote = exchangeBody(armor, 0, s)
  assert.match(quote, /data-quote-sold="H1"/)
  assert.match(quote, /生命上限 30 点 · 全体伤害 \+0%/)
  assert.match(quote, /嗜血獠牙 · 每波重新累计，生命低于 15/)
  assert.match(quote, /空囊契约 · 按 40 金出战，守住可得 18 金/)
  const mask = exchangeOffer(s, 1)
  const detail = exchangeBody(mask, 2, s)
  assert.match(detail, /购入后暴击率 47% · 伤害 \+32%/)
  assert.deepEqual(s, snapshot)
  exchange(s, mask, 2)
  assert.equal(s.gold, 40)
  assert.match(gearStatus(s, 'C3').detail, /当前暴击率 47% · 伤害 \+32%/)
})
