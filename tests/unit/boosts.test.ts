import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, end, make, boosts, WILD, seq } from '../../src/game/state.ts'
import {
  offer,
  choose,
  spin,
  spinCost,
  matches,
  rollBoard,
  reelWeights,
  lineType,
} from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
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
test('15 项强化独立抽品质，候选与已选均不重复，允许同流派和三金', () => {
  const pool = Object.entries(boosts)
  assert.equal(pool.length, 15)
  const gold = pool.filter(([, b]) => b.gold).map(([id]) => id)
  assert.deepEqual(gold, ['W5', 'E5', 'Q5'])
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
  assert.equal(s.gold, 5000 - 10 + 3 * 8)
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
test('经济叠加，免费抽仍涨价，不能再赠抽或退款，次数跨波累计', () => {
  const s = prep('E1', 'E2', 'E3', 'E4', 'E5')
  spin(s, hit)
  assert.equal(s.gold, 4998)
  assert.equal(spinCost(s), 10)
  spin(s, miss)
  assert.equal(s.gold, 4993)
  assert.equal(spinCost(s), 0)
  assert.match(new Panel().prep(s), /免费旋转/)
  spin(s, miss)
  assert.equal(s.gold, 4993)
  assert.equal(spinCost(s), 15)
  spin(s, miss)
  assert.equal(s.gold, 4985)
  assert.equal(s.spins, 4)
  s.done = 2
  offer(s)
  assert.equal(spinCost(s), 0)
  spin(s, miss)
  assert.ok(s.fresh.length)
  assert.equal(s.bonusSpins, 5)
  assert.equal(spinCost(s), 10)
})
test('存档恢复只结算一次，十抽独立发一个带九词条的随机进化三级元素', () => {
  const p = empty(),
    s = (p.active = prep('E5', 'Q1', 'Q2', 'Q3', 'Q5', 'W5'))

  for (let i = 0; i < 9; i++) spin(s, hit)
  spin(s, miss)
  assert.equal(s.phase, 'prep')
  const next = validate(structuredClone(p)).active!

  assert.equal(next.total, 10)
  assert.equal(next.bonusSpins, 0)
  assert.equal(next.fresh.length, 1)
  const g = next.tray.find((a) => a?.id === next.fresh[0])!
  assert.equal(g.l, 3)
  assert.ok(g.route >= 0 && g.route < 4)
  assert.equal(g.aff.length, 9)
  assert.ok(g.aff.some((a) => a.q < 2))
  const clean = prep('E5')
  for (let i = 0; i < 10; i++) spin(clean, hit)
  assert.deepEqual({ ...clean.tray.find((a) => a?.l === 3), id: g.id }, g)
})
test('金色基础 15%，黄金时代和优胜劣汰加算，天生优越独立追加词条', () => {
  for (const [cards, rate] of [
    [[], 0.15],
    [['Q1'], 0.25],
    [['Q5'], 0.45],
    [['Q1', 'Q5'], 0.55],
  ] as const) {
    const s = prep(...cards, 'Q3')
    let gold = 0,
      extra = 0
    for (let i = 0; i < 10000; i++) {
      const g = make(s, 1)
      const shiny = Number(g.route >= 0)
      gold += shiny
      extra += g.aff.length - 1 - shiny
      assert.ok(g.aff.every((a) => a.q === 0))
    }
    assert.ok(Math.abs(gold / 10000 - rate) < 0.015)
    assert.ok(Math.abs(extra / 10000 - 0.25) < 0.02)
  }
})
test('优胜劣汰仅破碎一半普通元素，双生同路线不递归，命运馈赠每轮生效', () => {
  const s = prep('Q5', 'Q4', 'Q2')
  let normal = 0,
    gold = 0,
    twins = 0
  for (let i = 0; i < 3000; i++) {
    s.gold = 1e7
    s.tray = []
    if (i % 5 === 0) s.spins = 0
    spin(s, hit)
    const [a, b] = s.tray
    if (i % 5 === 0) assert.ok(a && a.route >= 0)
    if (!a) continue
    if (a.route < 0) {
      normal++
      assert.ok(!b)
      continue
    }
    gold++
    if (b) {
      twins++
      assert.equal(s.tray.length, 2)
      assert.deepEqual([a.t, a.route], [b.t, b.route])
      assert.notEqual(a.id, b.id)
      assert.notEqual(a.aff, b.aff)
    }
  }
  assert.ok(Math.abs(normal / 2400 - 0.275) < 0.035)
  assert.ok(Math.abs((gold - 600) / 2400 - 0.45) < 0.035)
  assert.ok(Math.abs(twins / gold - 0.35) < 0.04)
})
test('满仓时十抽赠品与常规奖励一起留在领奖槽', () => {
  const s = prep('E5')
  s.bonusSpins = 9
  s.bag = s.bag.map(() => make(s, 1))
  spin(s, hit)
  assert.equal(s.tray[0]?.l, 3)
  assert.equal(s.tray[1]?.l, 1)
  assert.deepEqual([s.lost, s.bonusSpins, s.total], [0, 0, 1])
})
test('新版存档拒绝混入旧数据', () => {
  assert.throws(() => validate({ ...empty(), version: 1 } as unknown as ReturnType<typeof empty>))
})
