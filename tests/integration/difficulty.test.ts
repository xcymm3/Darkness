import assert from 'node:assert/strict'
import test from 'node:test'
import { play } from '../../scripts/play.ts'
import { Battle, lateHealth, starHit, threats } from '../../src/game/battle.ts'
import { collect } from '../../src/game/inventory.ts'
import { Panel } from '../../src/game/pages.ts'
import { depart, equip, spin } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { CAMPAIGN_HEALTH, cfg, crystals, empty, start, waveLimit } from '../../src/game/state.ts'

function battle(level: number, wave = 1) {
  const s = start(18, 'campaign', 'campaign', level)
  s.done = wave - 1
  return new Battle(s)
}

test('选关展示炼金温室和六档难度，序章可预选，战役后半程明示终局', () => {
  const ui = new Panel()
  assert.match(ui.selection(-1, true), /进入序章/)
  for (let i = 0; i <= 5; i++) {
    const html = ui.selection(i, false)
    assert.match(html, /炼金温室/)
    assert.equal(html.match(/data-do="difficulty /g)?.length, 6)
    assert.ok(html.includes('data-do="difficulty ' + i + '" aria-pressed="true"'))
    assert.equal(html.includes('星葬女皇'), i === 5)
    assert.equal(html.includes('首领生命 ×3'), i >= 2)
    assert.equal(html.includes('全体生命 +30%'), i >= 3)
    assert.equal(html.includes('5% · 双倍生命') && !html.includes('2.5%'), i >= 4)
    assert.doesNotMatch(html, /进入序章/)
  }
})

test('精英独立抽取，双倍生命只影响小怪。首领、宝箱与各难度倍率分离', () => {
  const point = { x: 100, y: 100 }
  for (let level = 0; level <= 5; level++) {
    const b = battle(level)
    const health = CAMPAIGN_HEALTH * (level >= 3 ? 1.3 : 1)
    const boss = battle(level, 10).boss!
    assert.equal(boss.elite, false)
    assert.equal(boss.max, cfg.boss.hp * health * (level >= 2 ? 3 : 1))
    const chest = b.spawn(10, point)
    assert.equal(chest.elite, false)
    assert.equal(chest.max, 16)
    const rng = b.run.rng.mob
    let count = 0
    for (let i = 0; i < 10000; i++) {
      const e = b.spawn(i % 8, point)
      if (e.elite) count++
      assert.equal(e.hp, cfg.enemies[e.k]!.hp * health * (e.elite ? 2 : 1))
      b.mobs.pop()
    }
    assert.equal(b.run.rng.mob, rng)
    if (!level) assert.equal(count, 0)
    else assert.ok(Math.abs(count - (level < 4 ? 250 : 500)) < 65, String(count))
  }
})

test('第二幕正常刷新、掉落和限时，星裁与空冕按预警形状判伤', () => {
  for (let wave = 11; wave < 20; wave++) {
    const b = battle(5, wave)
    assert.equal(b.duration, 60)
    assert.ok(lateHealth(wave) > lateHealth(wave - 1))
    assert.equal(b.boss, null)
    assert.equal(b.mobs.filter(e => e.drop).length + b.schedule.filter(e => e.k < 8).length, 350)
    assert.ok(b.spawn(0, b.player).drop)
  }
  const queen = battle(5, 20)
  assert.equal(queen.duration, Infinity)
  assert.equal(queen.bossName, '星葬女皇')
  assert.ok(queen.boss!.max > battle(5, 10).boss!.max)
  const w = { x: 0, y: 0, theta: 0, kind: '星裁', start: 0, end: 1, length: 0 }
  assert.ok(starHit(w, { x: 80, y: 0 }))
  assert.ok(!starHit(w, { x: 80, y: 80 }))
  assert.ok(starHit({ ...w, theta: Math.PI / 4 }, { x: 80, y: 80 }))
  assert.ok(!starHit(w, { x: threats.starReach + 1, y: 0 }))
  w.kind = '空冕'
  assert.ok(!starHit(w, w))
  assert.ok(starHit(w, { x: 0, y: 65 }))
  assert.ok(!starHit(w, { x: 0, y: threats.crownOuter + 1 }))
})

test('旧战役沿用难度 0，高难度中途击杀庭主会存入战备，序列化后可继续', () => {
  const p = empty()
  p.active = start(18, 'old', 'campaign')
  Reflect.deleteProperty(p.active, 'difficulty')
  assert.equal(validate(p).active!.difficulty, 0)
  assert.throws(() => start(18, 'bad', 'campaign', 6))
  const s = p.active = start(18, 'night', 'campaign', 5)
  spin(s)
  const id = s.tray[0]!.id
  collect(s, id)
  equip(s, id, 0)
  s.done = 9
  depart(s)
  const b = new Battle(s)
  b.boss!.hp = 0
  b.advance(0, 0)
  b.finish(p)
  const saved = validate(structuredClone(p)).active!
  assert.equal(saved.phase, 'prep')
  assert.equal(saved.done, 10)
  assert.equal(saved.difficulty, 5)
  assert.equal(p.reports.length, 0)
  assert.equal(waveLimit(saved), 20)
  assert.match(new Panel().home(p), /10 \/ 20 波/)
  assert.match(new Panel().prep(saved), /11 \/ 20 波/)
  saved.done = 19
  assert.ok(validate({ ...p, active: saved }))
  assert.throws(() => validate({ ...p, active: { ...saved, difficulty: 4 } }))
})

test('难度 5 从初始抽奖连续打完二十波，双首领、十次强化与水晶正确结算', () => {
  const r = play(18, false, 'campaign', 5)
  assert.equal(r.end, '胜利')
  assert.equal(r.difficulty, 5)
  assert.equal(r.done, 20)
  assert.equal(r.cards.length, 10)
  assert.equal(r.waves.length, 20)
  assert.deepEqual(r.waves.filter(w => w.boss.some(Boolean)).map(w => w.wave), [10, 20])
  assert.equal(r.reward, crystals(20) + 50)
  assert.equal(crystals(20), 80)
  assert.match(new Panel().results(r), /守住 20 \/ 20 波/)
})
