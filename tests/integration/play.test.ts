import { prepare, prepareSurvival } from '../../scripts/shopping.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play } from '../../scripts/play.ts'
import { start, empty, make } from '../../src/game/state.ts'
import { Battle } from '../../src/game/battle.ts'

test('固定路径打满二十波，十次强化和含开局的二十次战备，首通只计一次', () => {
  const r = play(33, false, 'classic', 0, { reactionFrames: 8, prepare: prepareSurvival })
  assert.equal(r.end, '胜利')
  assert.equal(r.reward, 130)
  assert.equal(r.waves.length, 20)
  assert.equal(new Set(r.cards).size, 10)
  assert.ok(r.gear.length)
  assert.deepEqual(r.waves.slice(0, 9).map((w) => w.time), [15, 20, 20, 25, 25, 30, 30, 35, 35])
  assert.ok(r.waves[9]!.boss.reduce((a, b) => a + b) > 0)
  assert.equal(r.waves[9]!.income, 80)
  assert.equal(r.waves[19]!.income, 0)
})
test('主动结束时只结算已经完成的普通波', () => {
  const p = empty()
  p.active = start(41)
  p.active.done = 4
  p.active.slots[0] = make(p.active, 1)
  p.active.phase = 'fight'
  const b = new Battle(p.active)
  for (let n = 0; n < 50; n++) b.advance(0, 1)
  b.finish(p, true)
  b.finish(p, true)
  assert.equal(p.active, null)
  assert.equal(p.crystal, 6)
  assert.equal(p.reports[0]!.end, '放弃')
})
test('女皇与角色同刻阵亡时胜利优先，保留末波明细', () => {
  const p = empty()
  p.active = start(2026)
  p.active.done = 19
  p.active.slots[0] = make(p.active, 1)
  p.active.phase = 'fight'
  const b = new Battle(p.active)
  b.hp = 0
  b.boss!.hp = 0
  b.advance(0, 0)
  b.finish(p)
  assert.equal(p.reports[0]!.done, 20)
  assert.equal(p.reports[0]!.end, '胜利')
  assert.equal(p.reports[0]!.waves.at(-1)?.wave, 20)
})

test('满星战役保留先知的第十一项强化，第六位也能完整参战并击败女皇', () => {
  // With persistent wounds use the draw-first shopping policy instead of the four-spin fixture.
  const r = play(1, false, 'campaign', 0, { prepare: s => prepare(s, false, 45) }, [10,10,10,10])
  assert.equal(r.end, '胜利')
  assert.equal(r.done, 20)
  assert.equal(new Set(r.cards).size, 11)
  assert.ok(r.waves.every(w => w.slots.length === 6 && w.damage.length === 6 && w.boss.length === 6))
  assert.ok(r.waves.some(w => w.damage[5]! > 0))
  assert.ok(r.unlocked?.includes('six'))
  assert.ok(r.unlocked?.includes('empress'))
})
