import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, find, make, skill, empty, isGold, seq } from '../../src/game/state.ts'
import { nudge, spin, spinCost, beginPrep, merge } from '../../src/game/prep.ts'
import { ready, stageGem, benchWith, autoFill, dismantle } from '../../src/game/inventory.ts'
import { Panel } from '../../src/game/pages.ts'
import { validate } from '../../src/game/save.ts'
import { facts } from '../../src/game/inspect.ts'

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
test('三列微调分别只播放一个短转轮，触发横线和当前列竖线', () => {
  for (const col of seq(3)) {
    const s = start(123)
    s.gold = 1000
    const board = [1, 1, 1, 2, 3, 4, 4, 5, 3]
    board[3 + col] = 1
    spin(s, board)
    nudge(s, col, 1)
    const result = s.rounds[0]!
    assert.ok(result.lines.some((l) => l[0] === 0 && l[1] === 1))
    assert.ok(result.lines.some((l) => l[0] === col && l[1] === col + 3))
    assert.equal(result.amount, result.lines.length)
    const panel = new Panel()
    panel.spinIndex = 0
    panel.nudging = col
    panel.oldColumn = board.filter((_, i) => i % 3 === col)
    const html = panel.prep(s)
    assert.equal(html.match(/data-do="nudge /g)?.length, 3)
    assert.equal(html.match(/strip shift/g)?.length, 1)
    assert.equal(html.match(/class="symbol /g)?.length, 10)
  }
})
test('金色自带两条和特殊攻击，各级金色作主作副都占一格，产物只继承主位', () => {
  for (const mainGold of [false, true])
    for (const l of [1, 2, 3]) {
      const s = start(202)
      const main = (s.slots[0] = { ...make(s, 0, { route: mainGold ? 2 : -1 }), l })
      const side = (s.tray[0] = { ...make(s, 1, { route: mainGold ? -1 : 2 }), l })
      const extra = (s.bag[0] = { ...make(s, 0, { route: -1 }), l })
      assert.equal(main.aff.length + side.aff.length, 3)
      assert.equal(skill(main), mainGold ? '火雨' : '火球')
      if (mainGold) assert.match(facts(s, { id: String(main.id) }), /密集区/)
      const one = stageGem(s, [0, 0, 0], main.id)
      const both = stageGem(s, one, side.id)
      assert.deepEqual(both, [side.id, main.id, 0])
      assert.ok(!ready(s, both))
      assert.throws(() => merge(s, main.id, [side.id]))
      const full = stageGem(s, both, extra.id)
      assert.deepEqual(full, benchWith(s, both, 2, extra.id))
      assert.ok(ready(s, full))
      const g = find(s, merge(s, main.id, [side.id, extra.id]))!
      assert.equal(isGold(g), mainGold)
      assert.equal(g.t, 0)
      assert.equal(skill(g), mainGold ? (l === 3 ? '流星火雨' : '火雨') : '火球')
      assert.equal(s.phase, 'prep')
      assert.equal(s.slots[0], g)
      assert.equal(s.bag[0], null)
      assert.equal(s.tray.length, 0)
    }
})
test('两枚金色不能合成，填充优先普通再补金色；地面销毁不返还且保留最后一枚', () => {
  const s = start(81)
  const [a, b, c] = [1, 2, -1].map((route) => make(s, 0, { route }))
  s.bag.splice(0, 3, a!, b!, c!)
  assert.throws(() => merge(s, a!.id, [b!.id]))
  assert.deepEqual(autoFill(s, [0, a!.id, 0]), [c!.id, a!.id, b!.id])
  assert.deepEqual(autoFill(s, [0, c!.id, 0]), [a!.id, c!.id, b!.id])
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
test('旧存档的未选进化和传奇词条一次性转换，保留元素编号和进度', () => {
  const s = start(17)
  s.bag[0] = { ...make(s, 0), l: 3, route: -1, aff: [{ bind: -1, q: 4, kind: 5 }] }
  Object.assign(s, { phase: 'evolve', product: s.bag[0].id, choices: [2, 0] })
  const p = validate({ ...empty(), active: s })
  assert.equal(s.phase, 'prep')
  assert.equal(skill(s.bag[0]), '火雨')
  assert.deepEqual(s.bag[0].aff, [{ bind: -2, q: 0, kind: 1 }])
  assert.deepEqual(validate(structuredClone(p)), p)
})

test('三枚金色可以一同合成，不能重复使用同一枚材料', () => {
  const s = start(39)
  const gems = [0, 1, 2].map((route) => make(s, 0, { route }))
  s.bag.splice(0, 3, ...gems)
  const [base, a, b] = gems.map((g) => g.id)
  assert.throws(() => merge(s, base!, [a!, a!]))
  merge(s, base!, [a!, b!])
  assert.equal(s.bag[0]?.route, 0)
  assert.equal(s.bag[0]?.l, 2)
  assert.equal(s.bag[0]?.aff.length, 6)
})
