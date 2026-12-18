import assert from 'node:assert/strict'
import test from 'node:test'
import { Lesson, DRILL_SECONDS } from '../../src/game/tutorial.ts'
import { Battle } from '../../src/game/battle.ts'
import { Panel } from '../../src/game/pages.ts'
import { empty, skill, start } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import { VERSION } from '../../src/game/version.ts'

test('主菜单始终显示包版本和演练入口，已有正式局仍可继续', () => {
  const p = empty(),
    panel = new Panel()
  for (const s of [null, start(37)]) {
    p.active = s
    const html = panel.home(p)
    assert.ok(html.includes(VERSION))
    assert.match(VERSION, /^v\d+\.\d+\.\d+\+[a-f0-9]{8}$/)
    assert.match(html, /data-do="lesson"/)
    assert.match(html, s ? /data-do="resume"/ : /data-do="start"/)
  }
})
test('演练从中奖、微调、金色合成到试战、强化与购物，练习按钮和右键均可完成', () => {
  for (const auto of [true, false]) {
    const lesson = new Lesson(auto),
      s = lesson.run
    const panel = new Panel()
    panel.lesson = lesson
    const step = (cmd: string, expected: Lesson['step']) => {
      assert.ok(lesson.act(cmd), cmd)
      assert.equal(lesson.step, expected)
      panel.bench = lesson.bench
      if (s.phase === 'prep') {
        const html = panel.prep(s)
        assert.match(html, /data-do="lessonExit"/)
        assert.match(html, /学徒手记/)
      }
    }
    assert.equal(lesson.step, 'spin')
    assert.equal(lesson.act('go'), false)
    step('pay', 'collect')
    assert.equal(s.tray.length, 1)
    assert.equal(skill(s.tray[0]!), '三重火球')
    step('collect 1', 'equip')
    step(auto ? 'gem 1' : 'deploy', 'nudge')
    assert.equal(s.gold, 15)
    assert.ok(!lesson.act('nudge 2'))
    step('nudge 1', 'main')
    assert.deepEqual(s.rounds[0]!.lines, [[3, 4, 5]])
    assert.equal(s.gold, 0)
    assert.equal(s.tray[0]!.route, -1)
    assert.ok(!lesson.act('stagePrize 2'))
    step(auto ? 'stagePrize 1' : 'lessonStage', 'material')
    step(auto ? 'stagePrize 2' : 'lessonStage', 'merge')
    assert.deepEqual(lesson.bench, [2, 1, 0])
    step('merge', 'go')
    assert.equal(s.slots[0]?.l, 2)
    assert.equal(skill(s.slots[0]!), '三重火球')
    step('go', 'move')
    const b = new Battle(s)
    for (let i = 0; i < DRILL_SECONDS * 60; i++) b.advance(Math.cos(i / 65), Math.sin(i / 65), true)
    assert.ok(b.report.kills > 0)
    lesson.finishDrill(b.report)
    assert.equal(lesson.step, 'choose')
    assert.match(panel.choose(s), /10 \/ 12/)
    assert.equal(lesson.act('choose Q5'), false)
    step('choose W2', 'buy')
    assert.equal(s.vouchers, 3)
    step('buy 0', 'complete')
    assert.equal(s.vouchers, 1)
    assert.equal(s.owned[0]?.id, 'G1')
    assert.ok(!lesson.act('buy 0'))
    const real = start(2)
    assert.equal(real.gold, 10)
    assert.deepEqual([real.total, real.waves.length, real.owned.length, real.cards.length], [0, 0, 0, 0])
  }
})
test('旧引导中断或曾经选中已消耗的材料，恢复时去掉强制任务并原样保留正式局', () => {
  const p = empty()
  p.active = start(88)
  const copy = structuredClone(p)
  Object.assign(p.active, { tutorial: { step: 'fusion', materials: [31, 32, 33] } })
  assert.deepEqual(validate(p), copy)
})
