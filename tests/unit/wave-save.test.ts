import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { historyPage, resultsPage } from '../../src/game/chronicle.ts'
import { validate } from '../../src/game/save.ts'
import { empty, end, make, start, unlockedDifficulty, type Report } from '../../src/game/state.ts'

function oldReport(difficulty: number, done: number, result: Report['end']): Report {
  return {
    id: 'old-' + difficulty, difficulty, done, end: result, mode: 'campaign',
    seed: 12, at: 0, first: false, reward: 0, lost: 0, waves: [], cards: [], gear: [],
  }
}

test('旧战报保留当时的目标，恢复十波通关解锁，混存新战报不重发奖励', () => {
  const p = empty()
  p.crystal = 73
  p.won = true
  p.reports = [
    oldReport(0, 10, '胜利'),
    oldReport(1, 7, '阵亡'),
    oldReport(5, 7, '放弃'),
    { ...oldReport(0, 10, '胜利'), mode: 'prologue', id: 'old-prologue' },
  ]
  Reflect.deleteProperty(p, 'clearedDifficulties')
  validate(p)
  assert.equal(unlockedDifficulty(p), 1)
  assert.equal(p.crystal, 73)
  assert.deepEqual(p.grants, {})
  assert.match(resultsPage(p.reports[0]!, false, 'summary', true), /守住 10 \/ 10 波/)

  p.active = start(74, 'new', 'campaign', 1)
  p.active.done = 7
  end(p, '阵亡', 1)
  const saved = validate(structuredClone(p))
  assert.deepEqual(saved.reports.map(r => r.limit), [20, 10, 10, 20, 10])
  const history = historyPage(saved.reports)
  assert.match(history, /7 \/ 10 波/)
  assert.equal(history.match(/7 \/ 20 波/g)?.length, 2)
  assert.equal(unlockedDifficulty(saved), 1)
})

test('十波版的未结算战役在庭主战后进入第十一波，旧解锁不受影响', () => {
  const p = empty()
  p.clearedDifficulties = [0, 1, 2]
  const s = p.active = start(611, 'resume', 'campaign', 2)
  s.slots[0] = make(s, 0)
  s.phase = 'fight'
  s.done = 9
  const saved = validate(structuredClone(p))
  const b = new Battle(saved.active!)
  b.boss!.hp = 0
  b.advance(0, 0)
  b.finish(saved)
  const next = validate(structuredClone(saved))
  assert.deepEqual(next.clearedDifficulties, [0, 1, 2])
  assert.deepEqual(next.reports, [])
  assert.deepEqual(next.grants, {})
  assert.equal(next.active?.phase, 'prep')
  assert.equal(new Battle(next.active!).wave, 11)
})
