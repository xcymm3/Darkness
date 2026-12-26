import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, make, boosts, WILD, seq } from '../../src/game/state.ts'
import {
  offer,
  choose,
  spin,
  spinCost,
  buy,
  sell,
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
test('20 项强化独立抽品质，候选与已选均不重复，允许同流派和三金', () => {
  const pool = Object.entries(boosts)
  assert.equal(pool.length, 20)
  const gold = pool.filter(([, b]) => b.gold).map(([id]) => id)
  assert.deepEqual(gold, ['W5', 'E5', 'W10', 'E10'])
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
test('万能降临按格判定，趋同可覆盖污染，提纯跟随首个出战位并翻倍实际概率', () => {
  const s = prep('W1')
  let wild = 0,
    changed = 0
  for (let i = 0; i < 5000; i++) wild += rollBoard(s, false).filter((x) => x === WILD).length
  assert.ok(Math.abs(wild / 45000 - 0.025) < 0.003)
  s.cards = ['W3']
  for (let i = 0; i < 3000; i++) if (rollBoard(s, false, [2, 1, 0, 7, 3, 1, 2, 3, 5])[3] === 2) changed++
  assert.ok(Math.abs(changed / 3000 - 0.5) < 0.035)
  s.cards = ['W4']
  s.slots = [null, make(s, 4), make(s, 5)]
  assert.deepEqual(reelWeights(s), [4, 4, 4, 4, 10, 4])
  s.cards.push('W5')
  s.slots.reverse()
  assert.deepEqual(reelWeights(s), [6, 6, 6, 6, 6, 14, 6, 6])
  const symbols = new Set(seq(100).flatMap(() => rollBoard(s, false)))
  assert.equal(symbols.size, 8)
  assert.ok(symbols.has(7) && symbols.has(8) && !symbols.has(6))
})
test('免费微调推进抽价，退款按实付计算，微调次数每波重置', () => {
  const s = prep('E1', 'E3', 'E5')
  spin(s, hit)
  assert.equal(spinCost(s), 15)
  assert.match(new Panel().prep(s), /免费微调 ×2/)
  for (let j = 0; j < 2; j++) {
    assert.equal(nudgeCost(s), 0)
    nudge(s, 1, 4)
  }
  assert.equal(nudgeCost(s), 25)
  assert.equal(s.netSpent, 10)
  spin(s, miss)
  assert.equal(s.netSpent, 23)
  s.done = 2
  offer(s)
  assert.equal(nudgeCost(s), 0)
  assert.equal(spinCost(s), 10)
})
test('黄金法则按实付净消费跨波结算，商人退回实际买价的八成', () => {
  const s = prep('E4', 'E5')
  s.stock[0] = 'B7'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 105)
  s.stock[0] = 'B3'
  buy(s, 0)
  assert.equal(s.netSpent, 18)
  assert.equal(s.tray.length, 1)
  assert.match(boostProgress(s), /18\/150/)
  assert.equal(validate({ ...empty(), active: structuredClone(s) }).active!.netSpent, 18)
  s.stock[0] = 'G3'
  buy(s, 0)
  assert.equal(s.netSpent, 53)
  assert.ok(s.tray[0]!.route >= 0)
  assert.equal(s.tray[0]!.l, 1)
  sell(s, 0)
  const next = validate(structuredClone({ ...empty(), active: s })).active!
  assert.equal(next.netSpent, -31)
  assert.equal(next.tray.length, 1)
  next.stock[0] = 'B7'
  buy(next, 0)
  assert.equal(next.tray.length, 1)
})
test('强化池只保留两流派，独立奖励与商店费用按每轮重置', () => {
  assert.deepEqual([...new Set(Object.values(boosts).map((b) => b.family))], ['中奖流', '经济流'])
  const s = prep('E6', 'E7', 'E8', 'E9', 'E10', 'W9', 'W10')
  s.done = 2
  offer(s)
  assert.equal(s.gold, 5012)
  s.stock[0] = 'G1'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 20)
  sell(s, 0)
  s.stock[0] = 'G1'
  buy(s, 0)
  assert.equal(s.owned[0]!.paid, 25)
  const gold = s.gold
  spin(s, Array(9).fill(1))
  assert.equal(s.tray.length, 18)
  assert.equal(s.gold, gold - 10 + 32)
  s.spins = 3
  assert.equal(spinCost(s), 20)
})
test('满仓时黄金法则赠品与常规奖励一起留在领奖槽', () => {
  const s = prep('E5')
  s.netSpent = 140
  s.bag = s.bag.map(() => make(s, 1))
  spin(s, hit)
  assert.equal(s.tray[0]?.l, 1)
  assert.ok(s.tray[0]!.route >= 0)
  assert.equal(s.tray[1]?.l, 1)
  assert.deepEqual([s.lost, s.netSpent, s.total], [0, 0, 1])
})
test('新版存档拒绝混入旧数据', () => {
  assert.throws(() => validate({ ...empty(), version: 1 } as unknown as ReturnType<typeof empty>))
})
