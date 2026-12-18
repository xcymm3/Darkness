import assert from 'node:assert/strict'
import test from 'node:test'
import { Lesson } from '../../src/game/tutorial.ts'
import { Battle } from '../../src/game/battle.ts'
import { spinCost, nudgeCost } from '../../src/game/prep.ts'
import { placeGuide } from '../../src/game/guide.ts'
import { Panel, terms } from '../../src/game/pages.ts'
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
    assert.match(html, /<nav aria-label="主菜单">/)
    for (const cmd of ['history', 'help', 'settings', 'resetLesson'])
      assert.ok(html.includes(`data-do="${cmd}"`))
    assert.equal(html.includes('data-do="replace"'), !!s)
    assert.match(html, s ? /data-do="resume"/ : /data-do="start"/)
  }
})
test('旧引导中断或曾经选中已消耗的材料，恢复时去掉强制任务并原样保留正式局', () => {
  const p = empty()
  p.active = start(88)
  const copy = structuredClone(p)
  Object.assign(p.active, { tutorial: { step: 'fusion', materials: [31, 32, 33] } })
  assert.deepEqual(validate(p), copy)
})

test('三关仅接受指定操作，固定抽奖与货架，异系合成后练习资源不流入正式局', () => {
  for (const auto of [false, true]) {
    const l = new Lesson(auto),
      s = l.run
    const step = (cmd: string, next: Lesson['step']) => {
      const before = structuredClone(s)
      for (const wrong of [
        'skip',
        'go',
        'refresh',
        'pay',
        'buy 2',
        'sell 0',
        'lessonNext',
        'choose W1',
        'nudge 0',
        'stagePrize 3',
      ]) {
        if (wrong !== cmd) assert.equal(l.act(wrong), false, wrong)
      }
      assert.deepEqual(s, before)
      assert.ok(l.act(cmd), cmd)
      assert.equal(l.step, next)
    }
    function battle() {
      const b = l.battle()
      l.finishDrill(b)
      assert.equal(l.step, 'move')
      assert.equal(l.act('go'), false)
      while (!b.over && b.tick < 6000)
        b.advance(auto ? Math.cos(b.tick / 65) : 0, auto ? Math.sin(b.tick / 65) : 0)
      assert.ok(b.win)
      assert.ok(b.hp >= 1)
      l.finishDrill(b)
      return b
    }
    step('pay', 'collect')
    assert.equal(skill(s.tray[0]!), '三重火球')
    step('collect 1', 'inspect')
    step('inspect 1', 'read')
    step('lessonNext', 'equip')
    step('gem 1', 'go')
    step('go', 'move')
    assert.equal(battle().time, 12)
    assert.deepEqual(s.options, ['E3', 'E2', 'Q2'])
    step('choose E3', 'refresh')
    assert.deepEqual(s.stock, ['F2', 'G2', 'B1'])
    step('refresh', 'buy')
    assert.deepEqual(s.stock, ['G1', 'G3', 'F1'])
    step('buy 0', 'sale')
    step('lessonNext', 'spin')
    assert.equal(s.owned[0]?.id, 'G1')
    step('pay', 'collect')
    step('collect 2', 'nudge')
    const gold = s.gold
    assert.equal(spinCost(s), 15)
    assert.equal(nudgeCost(s), 0)
    step('nudge 1', 'collect')
    assert.equal(spinCost(s), 20)
    assert.equal(s.gold, gold)
    assert.deepEqual(s.rounds.at(-1)?.lines, [[3, 4, 5]])
    step('collect 3', 'main')
    assert.equal(l.acceptsDrop(1, 0), false)
    assert.equal(l.acceptsDrop(2, 1), false)
    assert.ok(l.acceptsDrop(1, 1))
    step('stagePrize 1', 'fire')
    assert.ok(l.acceptsDrop(2, 0))
    step('stagePrize 2', 'ice')
    assert.ok(l.acceptsDrop(3, 2))
    assert.equal(l.act('merge'), false)
    step('stagePrize 3', 'merge')
    assert.deepEqual(l.bench, [2, 1, 3])
    step('merge', 'result')
    assert.equal(s.slots[0]?.l, 2)
    assert.equal(skill(s.slots[0]!), '三重火球')
    assert.match(terms(s.slots[0]!), /火系伤害.*8%/)
    assert.match(terms(s.slots[0]!), /自身攻速.*2%/)
    assert.doesNotMatch(terms(s.slots[0]!), /冰系/)
    step('lessonNext', 'go')
    step('go', 'move')
    assert.equal(battle().time, 16)
    step('pay', 'collect')
    assert.equal(skill(s.tray[0]!), '三重激光')
    step('collect 5', 'equip')
    step('gem 5', 'go')
    step('go', 'move')
    assert.equal(battle().boss?.max, 600)
    assert.equal(l.step, 'complete')
    assert.equal(s.done, 3)
    const real = start(2)
    assert.deepEqual([real.gold, real.waves.length, real.owned.length, real.cards.length], [10, 0, 0, 0])
  }
})

test('只有练习战斗会在致命接触时保留 1 点生命', () => {
  const l = new Lesson()
  while (l.step !== 'move') assert.ok(l.act(l.command))
  for (const practice of [true, false]) {
    const b = practice ? l.battle() : new Battle(l.run)
    b.hp = 1
    b.schedule = []
    b.cool = [999, 999, 999]
    b.contact = 5
    b.spawn(0, { ...b.player })
    b.advance(0, 0)
    assert.equal(b.over, !practice)
    if (practice) assert.equal(b.hp, 1)
  }
})
test('横屏边角和中间的提示均在安全区内，不遮挡操作目标', () => {
  for (const width of [540, 844, 1280]) {
    const frame = { left: 20, top: 10, width, height: 300 }
    for (const left of [20, width / 2, width - 40])
      for (const top of [10, 120, 250]) {
        const { tx, ty } = placeGuide(
          { left, top, width: 60, height: 50 },
          { width: 211, height: 156 },
          frame,
        )
        assert.ok(tx >= 20 && tx + 211 <= width + 20 && ty >= 10 && ty + 156 <= 310)
        assert.ok(tx + 211 <= left || tx >= left + 60 || ty + 156 <= top || ty >= top + 50)
      }
  }
})
