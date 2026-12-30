import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readingSteps, ROLL_MS, REWARD_MS } from '../../src/game/reading.ts'
import { start, WILD, seq, empty } from '../../src/game/state.ts'
import { lines, payoutText, newNudgeLines, nudge, spin, nudgePreview } from '../../src/game/prep.ts'
import { Panel } from '../../src/game/pages.ts'
import { validate } from '../../src/game/save.ts'

test('铜环是唯一整盘抽牌入口，演出固定 2.5 秒，先拉环再依次停三列并留足领奖时间', () => {
  const s = start(437),
    p = new Panel()
  for (const html of [p.prep(s), p.prep({ ...s, done: 1 })]) {
    assert.equal(html.match(/data-do="pay"/g)?.length, 1)
    assert.match(html, /data-do="pay" class="lever"/)
    assert.doesNotMatch(html, /跳过演出|data-do="skip"/)
  }
  const steps = readingSteps(false)
  assert.deepEqual(
    steps.map((v) => v.kind),
    ['shuffle', 'stop', 'stop', 'stop', 'reveal', 'ready'],
  )
  assert.deepEqual(
    steps.flatMap((v) => (v.kind === 'stop' ? [v.col] : [])),
    [0, 1, 2],
  )
  assert.ok(steps[0]!.at > 0 && steps[1]!.at - steps[0]!.at >= 1000)
  assert.ok(steps.every(({ at }, i) => i === 0 || at > steps[i - 1]!.at))
  assert.equal(ROLL_MS, 2500)
  assert.equal(steps.at(-1)!.at, ROLL_MS)
  assert.equal(steps.at(-2)!.at, ROLL_MS - REWARD_MS)
  assert.deepEqual(readingSteps(true), [
    { at: 460, kind: 'reveal' },
    { at: 460 + REWARD_MS, kind: 'ready' },
  ])
})

test('微调结算经过所调列的中奖线，同系换万能也重复，换系或断开重连可再次得奖', () => {
  const s = start(701)
  s.gold = 500
  spin(s, [0, 0, 0, 1, 2, 3, 4, 4, 1])
  nudge(s, 0, WILD)
  assert.ok(s.rounds[0]!.lines.includes(lines[0]!))
  nudge(s, 0, 3)
  assert.ok(!s.rounds[0]!.lines.includes(lines[0]!))
  nudge(s, 0, 0)
  assert.ok(s.rounds[0]!.lines.includes(lines[0]!))
  spin(s, [0, WILD, WILD, 1, 2, 3, 4, 3, 2])
  nudge(s, 0, 1)
  assert.ok(s.rounds[0]!.lines.includes(lines[0]!))
  assert.equal(s.tray[0]!.t, 1)
  const a = Array<number>(9).fill(2)
  assert.deepEqual(newNudgeLines(a, a, 1), lines.filter(l=>l.some(i=>i%3===1)))
})

test('对照真实微调校验预览，覆盖万能、趋同、污染、提纯、逆位与三列，预览不改存档', () => {
  for (const cards of [[], ['W3'], ['W1', 'W5', 'W8'], ['W3', 'W4', 'W5', 'W8']]) {
    for (let seed = 1; seed <= 120; seed++) {
      const s = start(seed)
      s.cards = cards
      s.gold = 100
      spin(s)
      const saved = structuredClone(s)
      for (const col of seq(3)) {
        const { board, certain, possible } = nudgePreview(s, col)
        assert.equal(board[col], -1)
        assert.equal(board[col + 3], s.board[col])
        assert.equal(board[col + 6], s.board[col + 3])
        const trial = structuredClone(s)
        nudge(trial, col)
        const paid = trial.rounds[0]!.lines
        assert.ok(certain.every((line) => paid.includes(line)))
        assert.ok(paid.every((line) => certain.includes(line) || possible.includes(line)))
        assert.ok(possible.every((line) => !certain.includes(line)))
      }
      assert.deepEqual(s, saved)
    }
  }
})

test('镜像与星轨交汇先相加再翻倍，黄金法则和双线金币不翻倍，每枚可以独立收取', () => {
  const s = start(657)
  s.cards = ['W9', 'W10', 'W5', 'E5', 'E8']
  s.netSpent = 110
  spin(s, [0, 0, 0, 1, 0, 2, 2, 1, 0])
  const round = s.rounds[0]!
  assert.deepEqual(round.lines, [lines[0], lines[6]])
  assert.equal(round.factor, 4)
  assert.equal(
    payoutText(s, structuredClone(round)),
    '（连线 2 + 镜像 1 + 星轨交汇 2）× 2 赌博升级 → 10 枚 · +19 金',
  )
  assert.equal(payoutText(s, { ...round, amount: 7 }), '2 线 · 7 枚 · +19 金')
  assert.equal(round.amount, (2 + 2 + 1) * 2)
  assert.equal(s.fresh.length, 11)
  assert.equal(s.tray.length, 11)
  assert.ok(s.tray[0]!.quality >= 1)
  assert.ok(s.tray.slice(1).every((g) => g.t === 0))
  assert.equal(s.gold, 3 + 2 * 8)
  assert.equal(s.netSpent, 0)
  const html = new Panel().prep(s, true)
  assert.equal(html.match(/data-do="collect /g)?.length, 11)
  assert.equal(new Set(s.fresh).size, 11)
})

test('自然九同只支付八条线与已选强化，刷新恢复不重复，微调重新结算本列发放', () => {
  const s = start(951)
  s.gold = 1000
  s.cards = ['W9', 'W10', 'W5']
  spin(s, Array(9).fill(4))
  assert.equal(s.rounds[0]!.amount, (8 + 8 + 2) * 2)
  assert.equal(s.gold, 990)
  const restored = validate(structuredClone({ ...empty(), active: s })).active!
  assert.equal(restored.tray.length, 36)
  assert.doesNotMatch(new Panel().prep(restored), /tarot-award|prize q\d fall/)
  nudge(restored, 1, 4)
  assert.equal(restored.gold, 975)
  assert.equal(restored.tray.length, 64)
  assert.equal(restored.rounds[0]!.lines.length, 6)
  assert.equal(restored.fresh.length, 28)
})
