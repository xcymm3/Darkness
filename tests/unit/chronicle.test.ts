import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { historyPage, resultsPage } from '../../src/game/chronicle.ts'
import { start, type Report } from '../../src/game/state.ts'

function record(): Report {
  const stats = new Battle(start(18, 'archive', 'campaign', 5)).report
  return {
    id: 'archive', seed: 18, at: 1600000000000, mode: 'campaign', difficulty: 5,
    done: 1, end: '阵亡', reward: 1, lost: 0, first: false,
    waves: [
      { ...stats, time: 19.9, slots: ['火弹 #1', '火弹 #2', '空槽'], damage: [10, 60, 0] },
      { ...stats, wave: 2, time: 40, slots: ['六重冰球 #7', '火弹 #2', '空槽'],
        damage: [30, 0, 0], boss: [18, 0, 0], cause: '暮芽灵' },
    ],
    gear: [{ id: 'B2', wave: 1, paid: 0 }, { id: 'B7', wave: 2, paid: 90 }],
    cards: ['Q2', 'W2'], cardNames: ['命运馈赠', '旧名称'],
  }
}

test('战报按技能累计，切换首领后逐波明细沿用该统计范围', () => {
  const r = record()
  const all = resultsPage(r, false, 'summary', false)
  assert.match(all, /第 2 波 · 暮芽灵/)
  assert.match(all, /守住 1 \/ 20 波/)
  assert.match(all, /01:00/)
  assert.match(all, /70\.0%/)
  assert.match(all, /30\.0%/)
  assert.match(all, /回到庭园/)
  const boss = resultsPage(r, true, 'summary', true)
  assert.match(boss, /首领伤害 <strong>18<\/strong>/)
  assert.match(boss, /返回战报/)
  const slot = resultsPage(r, true, 0, true)
  assert.match(slot, /六重冰球 #7/)
  assert.match(slot, /<strong>18<\/strong>/)
  assert.doesNotMatch(slot, /火弹 #1|火弹 #2|<strong>30<\/strong>/)
})

test('回看保留旧装备和历史名称，无战斗记录时不显示无效数值', () => {
  const r = record()
  r.gear.push({ id: 'A3', wave: 1, paid: 80 })
  const loadout = resultsPage(r, false, 'loadout', true)
  assert.match(loadout, /噬咒铃/)
  assert.match(loadout, /贪婪之手/)
  assert.match(loadout, /data-gear="B7"/)
  assert.match(loadout, /命运馈赠/)
  assert.match(loadout, /旧名称/)
  const early: Report = { ...r, done: 0, reward: 0, waves: [], end: '放弃' }
  for (const tab of ['summary', 'waves', 1, 'loadout'] as const)
    assert.doesNotMatch(resultsPage(early, false, tab, false), /NaN|undefined|Infinity/)
})

test('战报分页保留原始索引，统计范围覆盖最近十局', () => {
  const reports = Array.from({ length: 10 }, record)
  const first = historyPage(reports)
  assert.match(first, /累计守住 10 波/)
  assert.match(first, /data-do="report 4"/)
  assert.doesNotMatch(first, /data-do="report 5"/)
  const second = historyPage(reports, 1)
  assert.match(second, /data-do="report 9"/)
  assert.doesNotMatch(second, /data-do="report 0"/)
  assert.match(historyPage([]), /完成第一局后在这里回看/)
})
