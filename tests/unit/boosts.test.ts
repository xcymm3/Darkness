import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, end, make, boosts, WILD, seq } from '../../src/game/state.ts'
import {
  offer,
  choose,
  spin,
  spinCost,
  rescue,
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
    s.used = { S1: 2 }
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
    assert.deepEqual(s.used, {})
  }
})
test('万能可匹配交叉线，纯万能和两种污染均不能获奖，双倍只作用于元素', () => {
  const s = prep('W2', 'W5', 'E2')
  spin(s, false, -1, -1, [0, 1, 2, 5, 4, 5, 2, 3, 0])
  assert.equal(s.board[4], WILD)
  assert.equal(s.gold, 5000 - 10 + 3 * 8)
  assert.deepEqual(
    s.bag.slice(0, 6).map((g) => g!.t),
    [5, 0, 2, 5, 0, 2],
  )
  assert.equal(lineType([WILD, WILD, 4], [0, 1, 2]), 4)
  for (const t of [6, 7, 8]) {
    assert.equal(matches(Array(9).fill(t)).length, 0)
    assert.equal(lineType([WILD, t, t], [0, 1, 2]), -1)
  }
  spin(s, false, -1, -1, miss)
  assert.deepEqual(s.board, miss)
})
test('万能降临按格判定，趋同可覆盖污染，提纯跟随首个出战位并翻倍实际概率', () => {
  const s = prep('W1')
  let wild = 0,
    changed = 0
  for (let i = 0; i < 5000; i++) wild += rollBoard(s, -1, -1, false).filter((x) => x === WILD).length
  assert.ok(Math.abs(wild / 45000 - 0.025) < 0.003)
  s.cards = ['W3']
  for (let i = 0; i < 3000; i++)
    if (rollBoard(s, -1, -1, false, [2, 1, 0, 7, 3, 1, 2, 3, 5])[3] === 2) changed++
  assert.ok(Math.abs(changed / 3000 - 0.5) < 0.035)
  s.cards = ['W4']
  s.slots = [null, make(s, 4), make(s, 5)]
  assert.deepEqual(reelWeights(s), [4, 4, 4, 4, 10, 4])
  s.cards.push('W5')
  s.slots.reverse()
  assert.deepEqual(reelWeights(s), [6, 6, 6, 6, 6, 14, 6, 6])
  const symbols = new Set(seq(100).flatMap(() => rollBoard(s, -1, -1, false)))
  assert.equal(symbols.size, 8)
  assert.ok(symbols.has(7) && symbols.has(8) && !symbols.has(6))
})
test('经济叠加，免费抽仍涨价，不能再赠抽或退款，次数跨波累计', () => {
  const s = prep('E1', 'E2', 'E3', 'E4', 'E5')
  spin(s, false, -1, -1, hit)
  assert.equal(s.gold, 4998)
  assert.equal(spinCost(s), 10)
  spin(s, false, -1, -1, miss)
  assert.equal(s.gold, 4993)
  assert.equal(spinCost(s), 0)
  assert.match(new Panel().prep(s), /免费旋转/)
  spin(s, false, -1, -1, miss)
  assert.equal(s.gold, 4993)
  assert.equal(spinCost(s), 15)
  spin(s, false, -1, -1, miss)
  assert.equal(s.gold, 4985)
  assert.equal(s.spins, 4)
  s.done = 2
  offer(s)
  assert.equal(spinCost(s), 0)
  spin(s, false, -1, -1, miss)
  assert.ok(s.fresh.length)
  assert.equal(s.bonusSpins, 5)
  assert.equal(spinCost(s), 10)
})
test('补救和存档恢复只结算一次，十抽独立发一个带九词条的随机进化三级元素', () => {
  const p = empty(),
    s = (p.active = prep('E5', 'Q1', 'Q2', 'Q3', 'Q5', 'W5'))
  s.owned.push({ id: 'S5', wave: 1, paid: 100 })
  for (let i = 0; i < 9; i++) spin(s, false, -1, -1, hit)
  spin(s, false, -1, -1, miss)
  assert.equal(s.phase, 'rescue')
  const next = validate(structuredClone(p)).active!
  rescue(next)
  assert.equal(next.total, 10)
  assert.equal(next.bonusSpins, 0)
  assert.equal(next.fresh.length, 1)
  const g = next.bag.find((a) => a?.id === next.fresh[0])!
  assert.equal(g.l, 3)
  assert.ok(g.route >= 0 && g.route < 3)
  assert.equal(g.aff.length, 9)
  assert.ok(g.aff.some((a) => a.q < 2))
  const clean = prep('E5')
  for (let i = 0; i < 10; i++) spin(clean, false, -1, -1, hit)
  assert.deepEqual({ ...clean.bag.find((a) => a?.l === 3), id: g.id }, g)
  assert.throws(() => rescue(next))
})
test('品质保底作用于所有追加词条，传奇 6%，天生优越 25%，优胜劣汰逐枚破碎', () => {
  const s = prep('Q1', 'Q2', 'Q3', 'Q5')
  let total = 0,
    extra = 0,
    legend = 0
  for (let i = 0; i < 5000; i++) {
    const g = make(s, 1)
    total += g.aff.length
    extra += g.aff.length - 3
    for (const a of g.aff) {
      assert.ok(a.q >= 2)
      if (a.q === 4) legend++
    }
  }
  assert.ok(Math.abs(legend / total - 0.06) < 0.01)
  assert.ok(Math.abs(extra / 5000 - 0.25) < 0.025)
  s.cards = ['W5', 'Q5']
  let kept = 0
  for (let n = 0; n < 200; n++) {
    s.gold = 5000
    s.bag.fill(null)
    spin(s, false, -1, -1, Array(9).fill(0))
    kept += s.fresh.length
    assert.ok(s.bag.every((g) => !g || g.aff.length === 3))
  }
  assert.ok(Math.abs(kept / 3200 - 0.5) < 0.04)
})
test('幸运双生按中奖旋转计数，空盘不耗资格，第四次中奖首枚至少史诗', () => {
  const s = prep('Q4')
  for (let i = 0; i < 3; i++) spin(s, false, -1, -1, Array(9).fill(1))
  assert.equal(s.wins, 3)
  spin(s, false, -1, -1, miss)
  assert.equal(s.wins, 3)
  s.done = 2
  offer(s)
  spin(s, false, -1, -1, hit)
  assert.ok(s.bag[24]!.aff[0]!.q >= 3)
  assert.equal(s.wins, 1)
})
test('十抽奖励优先入库，仓满时拒绝扣款和消耗抽数', () => {
  const s = prep('E5')
  s.bonusSpins = 9
  s.bag = s.bag.map(() => make(s, 1))
  assert.throws(() => spin(s, false, -1, -1, hit), /腾出一格/)
  assert.deepEqual([s.gold, s.total, s.bonusSpins], [5000, 0, 9])
  s.bag[10] = null
  spin(s, false, -1, -1, hit)
  assert.equal(s.bag.find((g) => g?.l === 3)?.id, s.fresh[0])
  assert.deepEqual([s.lost, s.bonusSpins], [1, 0])
})
test('旧局按已过波次重选，不重置资产，旧战报名保留，读档不重复迁移', () => {
  const p = empty(),
    s = (p.active = prep('E1', 'C1', 'M1', 'R1'))
  s.done = 4
  s.phase = 'fight'
  Reflect.deleteProperty(s, 'boostVersion')
  const archive = empty()
  archive.active = prep('E1')
  end(archive, '放弃', 0)
  p.reports = archive.reports
  delete p.reports[0]!.cardNames
  const migrated = validate(structuredClone(p))
  assert.deepEqual(migrated.reports[0]!.cardNames, ['开门红'])
  const copy = migrated.active!
  assert.equal(copy.phase, 'choose')
  assert.equal(copy.options.length, 3)
  choose(copy, copy.options[0]!)
  const back = validate({ ...empty(), active: structuredClone(copy) }).active!
  choose(back, back.options[0]!)
  assert.equal(back.phase, 'fight')
  assert.equal(back.cards.length, 2)
  assert.equal(back.spins, 0)
  assert.equal(back.gold, s.gold)
  assert.deepEqual(back.slots, s.slots)
})
