import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, end, crystals, make, empty, seq } from '../../src/game/state.ts'
import { nudge, spin, spinCost, beginPrep, merge } from '../../src/game/prep.ts'
import { autoFill, dismantle } from '../../src/game/inventory.ts'
import { Panel } from '../../src/game/pages.ts'
import { validate } from '../../src/game/save.ts'

test('微调只推动选中列，旧竖线不重复发奖，免费微调推进价格但不计净消费', () => {
  const s = start(4)
  s.gold = 100
  s.cards = ['E3', 'E5', 'E2']
  assert.throws(() => nudge(s, 0))
  spin(s, [0, 1, 2, 0, 3, 4, 0, 4, 5])
  assert.equal(s.gold, 90)
  nudge(s, 1, 5)
  assert.deepEqual(s.board, [0, 5, 2, 0, 1, 4, 0, 3, 5])
  assert.deepEqual(s.rounds[0]!.lines, [])
  assert.deepEqual([s.gold, s.total, s.netSpent, spinCost(s)], [90, 2, 10, 20])
  nudge(s, 1, 2)
  assert.deepEqual([s.gold, s.total, s.netSpent, spinCost(s)], [90, 3, 10, 25])
  nudge(s, 2, 4)
  assert.deepEqual([s.gold, s.nudges, s.netSpent, spinCost(s)], [65, 3, 35, 30])
  s.gold = 24
  const copy = structuredClone(s)
  assert.throws(() => nudge(s, 1))
  assert.throws(() => nudge(s, 3))
  assert.deepEqual(s, copy)
  s.done = 1
  beginPrep(s)
  assert.throws(() => nudge(s, 0))
})
test('三列微调分别只播放一个短转轮，旧横线不再发奖，结算新竖线', () => {
  for (const col of seq(3)) {
    const s = start(123)
    s.gold = 1000
    const board = [1, 1, 1, 2, 3, 4, 4, 5, 3]
    board[3 + col] = 1
    spin(s, board)
    nudge(s, col, 1)
    const result = s.rounds[0]!
    assert.ok(!result.lines.some((l) => l[0] === 0 && l[1] === 1))
    assert.ok(result.lines.some((l) => l[0] === col && l[1] === col + 3))
    assert.equal(result.amount, result.lines.length)
    const panel = new Panel()
    panel.spinIndex = 0
    panel.nudging = col
    panel.previousBoard = board
    const html = panel.prep(s)
    assert.equal(html.match(/data-do="nudge /g)?.length, 3)
    assert.equal(html.match(/strip shift/g)?.length, 1)
    assert.equal(html.match(/class="symbol /g)?.length, 10)
  }
})
test('吞噬自动填充只选一级双普通，主动销毁无返还并保留最后一枚', () => {
  const s = start(41)
  const [a, b, c] = [1, 2, 0].map((quality) => make(s, 0, { quality }))
  c!.aff = [{ kind: 0, bind: -1, q: 0, v: 8 }]
  s.bag.splice(0, 3, a!, b!, c!)
  assert.deepEqual(autoFill(s, [0, a!.id, 0]), [c!.id, a!.id, 0])
  assert.deepEqual(autoFill(s, [0, c!.id, 0]), [0, c!.id, 0])
  const panel = new Panel()
  panel.bench = [c!.id, a!.id, 0]
  const html = panel.prep(s)
  assert.match(html, /data-zone="trash"/)
  assert.doesNotMatch(html, /占用|抵两份|金抵二|data-do="break"/)
  assert.match(html, /class="lid"/)
  assert.doesNotMatch(html, /分解/)
  s.tray.push(make(s, 3))
  dismantle(s, s.tray[0]!.id)
  assert.equal(s.tray.length, 0)
  dismantle(s, a!.id)
  dismantle(s, b!.id)
  assert.throws(() => dismantle(s, c!.id))
  assert.equal(s.gold, 10)
})
test('等待确认期间旧进化记录原样保留，确认结算只发放一次', () => {
  const s = start(17)
  Reflect.deleteProperty(s, 'elementVersion')
  s.done = 4
  s.cards = ['Q2']
  Object.assign(s, { phase: 'evolve', product: 5, choices: [2, 0] })
  const p = { ...empty(), active: s }
  assert.deepEqual(validate(structuredClone(p)), p)
  end(p, '放弃', 123)
  end(p, '放弃', 124)
  assert.equal(p.crystal, crystals(4))
  assert.equal(p.reports.length, 1)
  assert.equal(p.reports[0]?.cardNames?.[0], '命运馈赠')
})
test('可以吞噬不同品质，不能重复使用同一枚材料', () => {
  const s = start(39)
  const gems = [0, 1, 2].map((route) => make(s, 0, { route }))
  s.bag.splice(0, 3, ...gems)
  const [base, a, b] = gems.map((g) => g.id)
  assert.throws(() => merge(s, base!, [a!, a!]))
  merge(s, base!, [a!, b!])
  assert.equal(s.bag[0]?.route, 0)
  assert.equal(s.bag[0]?.l, 2)
  assert.equal(s.bag[0]?.aff.length, 1)
})
