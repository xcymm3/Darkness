import { test } from 'node:test'
import assert from 'node:assert/strict'
import { celebration, rewardCue } from '../../src/game/celebration.ts'
import { Panel } from '../../src/game/pages.ts'
import { matches, nudge, spin } from '../../src/game/prep.ts'
import { REWARD_MS } from '../../src/game/reading.ts'
import { sampleRate, synth } from '../../src/game/sound.ts'
import { make, start, WILD } from '../../src/game/state.ts'

function draw(board: number[]) {
  const s = start(582)
  s.gold = 100
  spin(s, board)
  for (const g of s.tray) g.quality = 0
  return s
}

test('一至四条中奖线依次触发描边、双环、法阵和红色爆发，不增加奖励或消耗随机数', () => {
  for (const [n, board, tier, cue] of [
    [1, [0, 0, 0, 1, 2, 3, 4, 5, 1], 'single', 'win'],
    [2, [0, 0, 0, 1, 1, 1, 2, 3, 4], 'double', 'winDouble'],
    [3, [0, 0, 0, 1, 1, 1, 2, 2, 2], 'triple', 'winTriple'],
    [4, [0, 0, 0, 0, 0, 0, 0, 1, 2], 'burst', 'winBurst'],
  ] as const) {
    const s = draw([...board])
    const initial = structuredClone(s)
    assert.equal(s.rounds[0]!.lines.length, n)
    assert.equal(rewardCue(s), cue)
    const html = celebration(s)
    assert.ok(html.includes('tarot-award ' + tier))
    assert.equal(html.includes('tarot-seal'), n >= 3)
    assert.match(html, /aria-hidden="true"/)
    assert.doesNotMatch(html, /data-do|button|tarot-omen/)
    assert.deepEqual(s, initial)
  }
})

test('微调只演出实际结算的线，未付奖的相邻竖线不重复演出', () => {
  const s = draw([0, 1, 0, 0, 1, 0, 3, 1, 2])
  nudge(s, 0, 0)
  assert.equal(matches(s.board).length, 2)
  assert.deepEqual(s.rounds[0]!.lines, [[0, 3, 6]])
  assert.match(celebration(s), /tarot-award single/)
  nudge(s, 0, 0)
  assert.match(celebration(s), /tarot-award single/)
  assert.ok(rewardCue(s))
})

test('只有九张相同的自然元素牌触发全盘魔眼，万能补成八线仍为爆发', () => {
  const s = draw(Array(9).fill(5))
  const before = structuredClone(s)
  assert.equal(rewardCue(s), 'winFull')
  assert.match(celebration(s), /tarot-omen/)
  assert.deepEqual(s, before)
  const wild = draw([5, 5, 5, 5, WILD, 5, 5, 5, 5])
  assert.equal(wild.rounds[0]!.lines.length, 8)
  assert.equal(rewardCue(wild), 'winBurst')
  assert.doesNotMatch(celebration(wild), /tarot-omen/)
})

test('旧掉落不干扰本抽，未连线的额外掉落也按本抽最高品质播放一个音效', () => {
  const s = start(412)
  assert.equal(rewardCue(s), undefined)
  assert.equal(celebration(s), '')
  s.tray.push(make(s, 3, { quality: 3 }))
  s.gold = 100
  s.spins = 1
  spin(s, [0, 1, 2, 3, 4, 5, 0, 1, 2])
  assert.equal(rewardCue(s), undefined)
  assert.equal(celebration(s), '')
  for (const [quality, cue] of [
    [1, 'win'],
    [2, 'winEpic'],
    [3, 'winLegendary'],
  ] as const) {
    const g = make(s, 0, { quality })
    s.tray.unshift(g)
    s.fresh.push(g.id)
    assert.equal(rewardCue(s), cue)
    if (quality === 2) assert.match(celebration(s), /epic/)
    if (quality === 3) assert.match(celebration(s), /legendary.*tarot-seal/)
  }
})

test('史诗和传奇同时掉落时仅在揭牌帧添加一次法阵，普通战备重绘不会重播', () => {
  const panel = new Panel()
  const s = draw([0, 0, 0, 1, 1, 1, 2, 3, 4])
  s.tray[0]!.quality = 2
  s.tray[1]!.quality = 3
  panel.spinIndex = 0
  assert.doesNotMatch(panel.prep(s), /tarot-award|prize q[23] fall/)
  panel.spinIndex = -1
  const reveal = panel.prep(s, true)
  assert.equal(reveal.match(/tarot-award double legendary/g)?.length, 1)
  assert.equal(reveal.match(/tarot-seal/g)?.length, 1)
  assert.match(reveal, /prize q2 fall/)
  assert.match(reveal, /prize q3 fall/)
  assert.equal(rewardCue(s), 'winLegendary')
  assert.doesNotMatch(panel.prep(s), /tarot-award|prize q[23] fall|win-lines reveal/)
})

test('七种塔罗奖励音效均在锁定结束前播完', () => {
  for (const cue of [
    'win',
    'winDouble',
    'winTriple',
    'winBurst',
    'winEpic',
    'winLegendary',
    'winFull',
  ] as const) {
    assert.ok(synth(cue).length <= (sampleRate * REWARD_MS) / 1000, cue)
  }
})
