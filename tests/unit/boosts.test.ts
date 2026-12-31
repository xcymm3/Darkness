import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, make, boosts, WILD, seq, GOLD_REWARD_COST } from '../../src/game/state.ts'
import {
  offer,
  choose,
  spin,
  spinCost,
  buy,
  sell,
  merge,
  evolve,
  nudge,
  nudgeCost,
  matches,
  rollBoard,
  reelWeights,
  lineType,
} from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { boostProgress } from '../../src/game/station.ts'
import { Panel } from '../../src/game/pages.ts'
import { Lesson } from '../../src/game/tutorial.ts'

const hit = [0, 0, 0, 1, 2, 3, 4, 5, 1]
const miss = [0, 1, 2, 3, 4, 5, 1, 5, 4]
function prep(...ids: string[]) {
  const s = start(99217)
  s.phase = 'prep'
  s.done = 1
  s.slots[0] = make(s, 0)
  s.cards = ids
  s.gold = 5000
  return s
}
test('23 项强化独立抽品质，候选与已选均不重复，允许同流派和三金', () => {
  const pool = Object.entries(boosts)
  assert.equal(pool.length, 23)
  const gold = pool.filter(([, b]) => b.gold).map(([id]) => id)
  assert.deepEqual(gold, ['W5', 'W10', 'E5', 'P4', 'P5', 'P6'])
  const s = prep()
  let same = false,
    allGold = false,
    n = 0
  for (let i = 0; i < 5000; i++) {
    offer(s)
    const k = s.options.filter((id) => boosts[id]!.gold).length
    n += k
    same ||= new Set(s.options.map((id) => boosts[id]!.family)).size === 1
    allGold ||= k === 3
    assert.equal(new Set(s.options).size, 3)
  }
  assert.ok(same && allGold)
  assert.ok(Math.abs(n / 15000 - 0.15) < 0.015)
  s.cards = gold
  for (let i = 0; i < 100; i++) {
    offer(s)
    assert.ok(s.options.every((id) => !gold.includes(id)))
  }
})
test('单数波三选一，偶数波补货并重置价格和次数，不重复发卡', () => {
  const s = prep()
  for (let w = 1; w <= 9; w++) {
    s.phase = 'fight'
    s.done = w
    s.spins = 4
    s.stock.fill(null)
    offer(s)
    if (w % 2) {
      assert.ok(s.options.every((id) => !s.cards.includes(id)))
      const id = s.options[0]!
      choose(s, id)
      assert.throws(() => choose(s, id))
    }
    assert.equal(s.phase, 'prep')
    assert.ok(s.stock.every(Boolean))
    assert.equal(s.spins, 0)
    assert.equal(s.cards.length, Math.ceil(w / 2))
  }
})
test('万能可匹配交叉线，纯万能和两种污染均不能获奖，双倍只作用于元素', () => {
  const s = prep('W2', 'W5', 'E2')
  spin(s, [0, 1, 2, 5, 4, 5, 2, 3, 0])
  assert.equal(s.board[4], WILD)
  assert.equal(s.gold, 5000 - 10)
  assert.deepEqual(
    s.tray.slice(0, 6).map((g) => g!.t),
    [5, 0, 2, 5, 0, 2],
  )
  assert.equal(lineType([WILD, WILD, 4], [0, 1, 2]), 4)
  for (const t of [6, 7, 8]) {
    assert.equal(matches(Array(9).fill(t)).length, 0)
    assert.equal(lineType([WILD, t, t], [0, 1, 2]), -1)
  }
  spin(s, miss)
  assert.deepEqual(s.board, miss)
})
test('万能降临按格判定，趋同可覆盖污染，提纯跟随首个出战位并提升 50% 实际概率', () => {
  const s = prep('W1')
  let wild = 0,
    changed = 0
  for (let i = 0; i < 5000; i++) wild += rollBoard(s, false).filter((x) => x === WILD).length
  assert.ok(Math.abs(wild / 45000 - 0.025) < 0.003)
  s.cards = ['W3']
  for (let i = 0; i < 3000; i++) if (rollBoard(s, false, [2, 1, 0, 7, 3, 1, 2, 3, 5])[3] === 2) changed++
  assert.ok(Math.abs(changed / 3000 - 0.75) < 0.035)
  s.cards = ['W4']
  s.slots = [null, make(s, 4), make(s, 5)]
  assert.deepEqual(reelWeights(s), [9, 9, 9, 9, 15, 9])
  s.cards.push('W5')
  s.slots.reverse()
  assert.deepEqual(reelWeights(s), [13, 13, 13, 13, 13, 21, 13, 13])
  const symbols = new Set(seq(100).flatMap(() => rollBoard(s, false)))
  assert.equal(symbols.size, 8)
  assert.ok(symbols.has(7) && symbols.has(8) && !symbols.has(6))
})
test('全返微调推进抽价，退款按实付计算，微调次数每波重置', () => {
  const s = prep('E1', 'E3', 'E5')
  spin(s, hit)
  assert.equal(spinCost(s), 15)
  assert.match(new Panel().prep(s), /微调全返 ×2/)
  for (let j = 0; j < 2; j++) {
    assert.equal(nudgeCost(s), 0)
    nudge(s, 1, 4)
  }
  assert.equal(nudgeCost(s), 25)
  assert.equal(s.netSpent, 10)
  spin(s, miss)
  assert.equal(s.netSpent, 17) // 25 paid, 18 refunded
  s.done = 2
  offer(s)
  assert.equal(nudgeCost(s), 0)
  assert.equal(spinCost(s), 10)
})
test('精打细算零余额时仍全返，既不重复叠加失手返还，也不触发黄金法则', () => {
  const s = prep('E1', 'E3', 'E5')
  s.gold = 10
  s.netSpent = 89
  spin(s, hit)
  assert.equal(s.gold, 0)
  for (const amount of [15, 20]) {
    nudge(s, 1, 4)
    assert.equal(s.rounds[0]!.coins, 0)
    assert.equal(s.gold, 0)
    assert.equal(s.netSpent, 99)
    assert.equal(s.tray.length, 1)
    assert.ok(s.note.includes('微调返还 ' + amount + ' 金'))
  }
  assert.throws(() => nudge(s, 1, 4), /金币不足/)
  assert.equal(s.nudges, 2)
  s.gold = 25
  spin(s, miss)
  assert.equal(s.gold, 18)
  assert.equal(s.netSpent, 6)
  assert.equal(s.tray.length, 2)
})

test('失手返还按整抽和付费微调的实付额向下取整，黄金法则只累计净支出', () => {
  const s = prep('E1', 'E5')
  spin(s, hit)
  const before = s.gold
  nudge(s, 1, 4)
  assert.deepEqual([s.gold, s.netSpent, s.rounds[0]!.coins], [before - 4, 14, 11])
  spin(s, miss)
  assert.deepEqual([s.gold, s.netSpent, s.rounds[0]!.coins], [before - 9, 19, 15])
})

test('黄金法则按实付净消费跨波结算，出售返还实付价的两成', () => {
  const s = prep('E5')
  s.stock[0] = 'B3'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 80)
  assert.equal(s.tray.length, 0)
  assert.match(boostProgress(s), /80\/100/)
  s.done = 2
  offer(s)
  assert.equal(validate({ ...empty(), active: structuredClone(s) }).active!.netSpent, 80)
  s.stock[0] = 'G3'
  buy(s, 0)
  assert.equal(s.netSpent, 20)
  assert.equal(s.tray[0]!.l, 1)
  sell(s, 0)
  const next = validate(structuredClone({ ...empty(), active: s })).active!
  assert.equal(next.netSpent, 4)
  assert.equal(next.tray.length, 1)
  next.stock[0] = 'B3'
  buy(next, 0)
  assert.equal(next.tray.length, 1)
  assert.equal(next.netSpent, 84)
})
test('强化池覆盖中奖、经济、养成，独立奖励与商店费用按每轮重置', () => {
  assert.deepEqual([...new Set(Object.values(boosts).map((b) => b.family))], ['中奖流', '经济流', '养成'])
  const s = prep('E6', 'E7', 'E8', 'W9', 'W6')
  s.done = 2
  offer(s)
  assert.equal(s.gold, 5030)
  s.stock[0] = 'G1'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 25)
  sell(s, 0)
  s.stock[0] = 'G1'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 25)
  const gold = s.gold
  spin(s, Array(9).fill(1))
  assert.equal(s.tray.length, 18)
  assert.equal(s.gold, gold - 10 + 64)
  s.spins = 2
  assert.equal(spinCost(s), 20)
  s.spins = 3
  assert.equal(spinCost(s), 25)
})
test('开局选择路费，当轮和下轮各领 30 金，旧局已领的 20 金不会重复发放', () => {
  const s = start(150, 'draft', 'campaign', 0, {version:2,paths:[0,0,0b101011]})
  offer(s)
  s.options = ['E7','W4','E2']
  const opening = s.gold
  choose(s,'E7')
  assert.equal(s.gold, opening + 30)
  const reload = () => validate({ ...empty(), active: structuredClone(s) }).active!
  assert.deepEqual(reload(), s)
  s.boostVersion = 2
  s.gold = opening + 20
  const old = reload()
  assert.equal(old.gold, opening + 20)
  const next = validate({ ...empty(), active: structuredClone(old) }).active!
  assert.deepEqual(next, old)
  next.done = 2
  offer(next)
  assert.equal(next.gold, opening + 50)
})

test('满仓时黄金法则赠品与常规奖励一起留在领奖槽', () => {
  const s = prep('E5')
  s.netSpent = 90
  s.bag = s.bag.map(() => make(s, 1))
  spin(s, hit)
  assert.equal(s.tray[0]?.l, 1)
  assert.equal(s.tray.length, 2)
  assert.equal(s.tray[1]?.l, 1)
  assert.deepEqual([s.lost, s.netSpent, s.total], [0, 0, 1])
})
test('黄金法则旧档按 100 金结算已达标的部分，保留余数、待领取奖励与原进度', () => {
  assert.equal(GOLD_REWARD_COST, 100)
  for (const spent of [-31, 0, 99, 100, 119, 120, 149]) {
    const s = prep('E5')
    s.netSpent = spent
    const prior = make(s, 1)
    s.tray.push(prior)
    s.fresh = [prior.id]
    const saved = { ...empty(), active: s }
    const migrated = validate(structuredClone(saved)).active!
    const earned = spent >= 100 ? 1 : 0
    assert.deepEqual(migrated.tray[0], prior)
    assert.equal(migrated.tray.length, 1 + earned)
    assert.equal(migrated.netSpent, spent - 100 * earned)
    assert.equal(migrated.gold, s.gold)
    if (earned) {
      assert.equal(migrated.tray[1]!.l, 1)
      assert.equal(migrated.tray[1]!.aff.length, 1)
    }
    // Closing before a write replays the same reward; after a write there is no second reward.
    assert.deepEqual(validate(structuredClone(saved)).active, migrated)
    const copy = structuredClone(migrated)
    validate({ ...empty(), active: copy })
    assert.deepEqual(copy, migrated)
  }
  const invalid = prep('E5')
  invalid.netSpent = 150
  assert.throws(() => validate({ ...empty(), active: invalid }))
  const missing = prep()
  missing.netSpent = 100
  assert.throws(() => validate({ ...empty(), active: missing }))
})
test('黄金法则补发不改战斗、进化选项或序章指定的领奖目标', () => {
  const fight = prep('E5')
  fight.phase = 'fight'
  const pending = prep('E5')
  pending.tray.push(make(pending, 1), make(pending, 2))
  merge(pending, 1, [2, 3])
  const lesson = start(315, 'lesson', 'prologue')
  const guide = new Lesson(lesson)
  assert.ok(guide.act('pay'))
  lesson.cards = ['E5']
  for (const s of [fight, pending, lesson]) {
    s.netSpent = 149
    const next = validate({ ...empty(), active: structuredClone(s) }).active!
    assert.equal(next.phase, s.phase)
    assert.equal(next.netSpent, 49)
    assert.equal(next.tray.length, s.tray.length + 1)
    assert.deepEqual(next.evolution, s.evolution)
    if (next.evolution) evolve(next, 0)
    if (next.guide) {
      const resumed = new Lesson(next)
      assert.equal(resumed.command, guide.command)
      assert.ok(resumed.act(guide.command))
    }
  }
})
test('新版存档拒绝混入旧数据', () => {
  assert.throws(() => validate({ ...empty(), version: 1 } as unknown as ReturnType<typeof empty>))
})
