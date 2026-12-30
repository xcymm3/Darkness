import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { Panel } from '../../src/game/pages.ts'
import { cfg, empty, isBossWave, start } from '../../src/game/state.ts'
import { waveIncome } from '../../src/game/station.ts'
import { wavePlan, waveTitle } from '../../src/game/waves.ts'

test('十八个普通波的主题各有不同的投放比例，四段名额、耗时和经济与对应基础波一致', () => {
  const names = new Set<string>()
  const mixes = new Set<string>()
  for (let wave = 1; wave <= 20; wave++) {
    assert.ok(waveTitle(wave))
    names.add(waveTitle(wave))
    if (isBossWave(wave)) continue
    const base = cfg.waves[Math.min(9, wave) - 1]!
    const plan = wavePlan(wave)
    assert.equal(plan.duration, base.duration)
    assert.equal(plan.chests, base.chests)
    assert.equal(plan.coinDrops, base.coinDrops)
    assert.equal(plan.population, wave <= 9 ? base.population : [300,310,320,350,380,430,460,510,560][wave-11])
    assert.equal(plan.peaks.length, 4)
    assert.equal(
      plan.peaks.reduce((n, k) => n + k, 0),
      plan.population,
    )
    const counts = cfg.enemies.map(({ id }) => plan.spawn[id]!)
    assert.ok(counts.every((n) => Number.isInteger(n) && n >= 0))
    assert.equal(
      counts.reduce((n, k) => n + k, 0),
      plan.population,
    )
    mixes.add(counts.join(','))
    if (wave <= 9) assert.deepEqual(plan, base)
    else assert.ok(plan.spawn.archer! > 0)
  }
  assert.equal(names.size, 20)
  assert.equal(mixes.size, 18)
})

test('同一主题保持数量配比，随机顺序可按种子重现', () => {
  function order(seed: number) {
    const s = start(seed, 'night', 'campaign', 5)
    s.done = 12
    const b = new Battle(s)
    return [...b.mobs, ...b.schedule].filter((e) => e.k < 8).map((e) => e.k)
  }
  const a = order(731)
  const b = order(732)
  assert.deepEqual(a, order(731))
  assert.notDeepEqual(a, b)
  assert.deepEqual(a.sort(), b.sort())
  const counts = cfg.enemies.map((_, i) => a.filter((k) => k === i).length)
  assert.deepEqual(
    counts,
    cfg.enemies.map(({ id }) => wavePlan(13).spawn[id]),
  )
})

test('永夜九波各自突出高速、护卫、弓手、冲锋、爆炸、分裂和加速，末波大批敌人压轴', () => {
  const waves = Array.from({ length: 9 }, (_, i) => wavePlan(11 + i))
  for (const [index, kind] of ['bat', 'guard', 'archer', 'horn', 'ember', 'pod', 'bell'].entries()) {
    const counts = waves.map((wave) => wave.spawn[kind]! / wave.population)
    assert.equal(counts.indexOf(Math.max(...counts)), index)
  }
  assert.equal(waveTitle(18), '星落前兆')
  assert.ok(waves[8]!.peaks[3]! > Math.max(...waves.slice(0, 8).map((wave) => wave.peaks[3]!)))
})

test('战备标明本次出发的主题，序章练习独立，难度五的月蚀庭主是中途挑战', () => {
  const ui = new Panel()
  const prologue = start(12, 'p', 'prologue')
  for (const wave of [1, 2]) {
    const plan = wavePlan(wave, true)
    assert.equal(plan.population, wave === 1 ? 35 : 55)
    assert.equal(plan.duration, wave === 1 ? 12 : 16)
    assert.equal(plan.spawn.archer, 0)
  }
  prologue.done = 2
  assert.match(ui.prep(prologue), /庭主幻影/)
  assert.equal(waveTitle(3), '林间冷箭')
  const campaign = start(13, 'q', 'campaign', 5)
  for (const wave of [1, 9, 10, 11, 12, 18, 19, 20]) {
    campaign.done = wave - 1
    const prep = ui.prep(campaign)
    assert.ok(prep.includes(waveTitle(wave)))
    assert.equal(prep.includes('最终挑战'), wave === 20)
  }
})

test('选关显示真实首领生命，收入中精英金币从怪物拾取里拆出，不重复累计', () => {
  const ui = new Panel()
  for (let difficulty = 0; difficulty <= 5; difficulty++) {
    const html = ui.selection(difficulty, empty())
    for (const wave of difficulty === 5 ? [10, 20] : [10]) {
      const run = start(617, 'boss', 'campaign', difficulty)
      run.done = wave - 1
      const hp = new Battle(run).boss!.max
      assert.ok(html.includes('♥ ' + hp.toLocaleString('zh-CN')))
    }
    assert.equal(html.includes('精英有专属能力'), difficulty > 0)
    assert.equal(html.includes('解锁强化招式'), difficulty >= 2)
  }
  const w = new Battle(start(72)).report
  Object.assign(w, { wave: 4, mobGold: 26, eliteGold: 6, clearGold: 25, income: 51 })
  assert.equal(waveIncome(w).details, '守波奖励 +25 金　怪物 +20　精英奖励 +6')
  delete w.eliteGold
  assert.equal(waveIncome(w).details, '守波奖励 +25 金　怪物 +26')
})
