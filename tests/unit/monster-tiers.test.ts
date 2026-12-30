import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle, threats } from '../../src/game/battle.ts'
import {
  antler,
  antlerHit,
  families,
  monsterName,
  mushroomRadius,
  tierCounts,
  tierHealth,
  type Tier,
} from '../../src/game/monster-tiers.ts'
import { bellRadius } from '../../src/game/elites.ts'
import { CAMPAIGN_HEALTH, cfg, isBossWave, make, start } from '../../src/game/state.ts'
import { wavePlan } from '../../src/game/waves.ts'

const ranks = [0, 1, 2] as const
function stage(wave: number) {
  const run = start(317, 'tier-qa', 'campaign', 0)
  run.slots[0] = make(run, 0, { quality: 0 })
  run.done = wave - 1
  run.phase = 'fight'
  return new Battle(run)
}

function arena(wave = 1) {
  const b = stage(wave)
  b.schedule = []
  b.mobs = b.boss ? [b.boss] : []
  b.cool[0] = Infinity
  return {
    b,
    spawn: (k: number, tier: Tier, x: number) =>
      b.spawn(k, { x: b.player.x + x, y: b.player.y }, undefined, tier),
    hit: (enemy: ReturnType<Battle['spawn']>) =>
      b.damage(enemy, 1e7, { slot: 0, b: b.builds[0]!, n: 1e7, round: 1 }),
    ticks: (n: number) => {
      for (let i = 0; i < n; i++) b.advance(0, 0, true)
    },
  }
}

test('首波裸装六系允许走走停停，保留血量并能击杀近半怪群', () => {
  for (let t = 0; t < 6; t++) {
    const run = start(317, 'intro', 'campaign', 0)
    const gem = run.slots[0] = make(run, t, { quality: 0 })
    gem.aff = []
    const b = new Battle(run)
    while (!b.over) {
      const theta = Math.floor(b.tick / 60) * Math.PI / 2
      const moving = b.tick % 60 < 48 ? 1 : 0
      b.advance(moving * Math.cos(theta), moving * Math.sin(theta))
    }
    assert.ok(b.win && b.hp >= 20, `首波元素 ${t} 剩余生命 ${b.hp}`)
    assert.ok(b.report.kills >= 10, `首波元素 ${t} 击杀 ${b.report.kills}`)
  }
})

test('两幕分批换代按种类配额洗牌，首只、候场和重试均保留阶级', () => {
  assert.deepEqual(tierCounts(5, 10), [10, 0, 0])
  assert.deepEqual(tierCounts(6, 10), [8, 2, 0])
  assert.deepEqual(tierCounts(9, 10), [2, 8, 0])
  assert.deepEqual(tierCounts(10, 10), [0, 10, 0])
  const high = [5, 8, 12, 18, 28, 50, 68, 84, 100]
  assert.deepEqual(tierCounts(20, 10), [0, 0, 10])
  for (let wave = 1; wave <= 19; wave++) {
    if (isBossWave(wave)) continue
    const b = stage(wave)
    assert.deepEqual(b.schedule, stage(wave).schedule)
    const roster = [...b.mobs, ...b.schedule]
    const plan = wavePlan(wave)
    assert.equal(roster.filter((e) => e.k < 8).length, plan.population)
    cfg.enemies.forEach(({ id }, k) => {
      const group = roster.filter((e) => e.k === k)
      const n = plan.spawn[id]!
      const newer = wave < 11
        ? Math.round(n * Math.max(0, wave - 5) / 5)
        : Math.round(n * high[wave - 11]! / 100)
      assert.deepEqual(
        ranks.map((tier) => group.filter((e) => e.tier === tier).length),
        wave < 11 ? [n - newer, newer, 0] : [0, n - newer, newer],
      )
    })
  }
  const { b } = arena(6)
  b.schedule.push({ time: 0, k: 1, tier: 1, phase: 0, expires: 2 })
  for (let n = 0; n < 150; n++) b.spawn(0, b.player)
  b.populate()
  assert.equal(b.schedule[0]!.tier, 1)
  b.mobs = []
  b.time = 0.26
  b.populate()
  assert.equal(b.mobs[0]!.tier, 1)
})

test('27 个形态跨波保持固定生命与速度，阶级名称互不重复', () => {
  assert.deepEqual(tierHealth, [1, 9, 130])
  const names = new Set<string>()
  const stages = [1, 6, 9, 11, 14, 19].map((w) => arena(w))
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
    let last = 0
    for (const rank of ranks) {
      const def = families[k]![rank]
      assert.equal(def.hp, families[k]![0].hp * tierHealth[rank])
      assert.ok(def.hp > last)
      last = def.hp
      names.add(def.name)
      for (const { spawn } of stages) {
        const e = spawn(k, rank, 120)
        assert.equal(e.max, def.hp * CAMPAIGN_HEALTH)
        assert.equal(e.speed, def.speed)
        assert.equal(monsterName(e), def.name)
      }
    }
  }
  assert.equal(names.size, 27)
})

test('庭主和女皇召唤各自阶段的随从，不掉金、不让首领参与换代', () => {
  for (const wave of [10, 20]) {
    const { b } = arena(wave)
    // The first ritual must actually resolve before reinforcements appear.
    for (let i = 0; i < 60 * 3.2; i++) b.advance(0, 0, true)
    const adds = b.mobs.filter((e) => e !== b.boss)
    assert.equal(adds.length, wave === 10 ? 3 : 4)
    assert.ok(adds.every((e) => e.tier === (wave === 10 ? 1 : 2) && !e.drop))
    assert.equal(b.boss!.tier, 0)
  }
})

test('破荚数、出生保护、子代阶级和死亡外观取决于母体，贴墙不重叠', () => {
  for (const rank of ranks)
    for (const elite of [false, true]) {
      const { b, spawn, hit } = arena(13)
      const pod = spawn(6, rank, 0)
      pod.elite = elite
      pod.x = 10
      hit(pod)
      const buds = b.mobs.filter((e) => e.k === 9)
      assert.equal(buds.length, 2 + rank + (elite ? 2 : 0))
      assert.equal(new Set(buds.map((e) => e.x)).size, buds.length)
      assert.ok(buds.every((e) => e.tier === rank && !e.drop && e.wait === 0.5))
      assert.equal(b.visuals.find((f) => f.style === 'death')?.tier, rank)
    }
})

test('弓手进阶同向补射，可冻结或击杀打断，高等与精英均扇射三箭', () => {
  for (const cancel of [false, true]) {
    const { b, spawn, ticks, hit } = arena()
    const e = spawn(4, 1, 210)
    b.enemy(e)
    ticks(48)
    assert.equal(b.shots.length, 1)
    const theta = b.shots[0]!.theta
    assert.equal(e.follow?.kind, '连射')
    b.player.y += 42
    e.freeze = b.time + 0.5
    ticks(30)
    assert.equal(b.shots.length, 1)
    if (cancel) hit(e)
    ticks(22)
    assert.equal(b.shots.length, cancel ? 1 : 2)
    assert.ok(b.shots.every((a) => a.theta === theta && a.source === '双弦弩偶'))
  }
  for (const tier of ranks) {
    const { b, spawn, ticks } = arena()
    const e = spawn(4, tier, 200)
    e.elite = tier !== 2
    b.enemy(e)
    ticks(48)
    assert.equal(new Set(b.shots.map((s) => s.theta)).size, 3)
    assert.ok(b.shots.every((s) => s.harm === threats.fanDamage))
    assert.equal(e.follow, undefined)
  }
})

test('挑击沿冲锋方向预警，只有灾角兽会命中侧方，可击杀打断', () => {
  const start = { x: 0, y: 0, theta: Math.PI / 2 }
  assert.equal(antlerHit({ ...start, theta: -Math.PI }, 1, start), true)
  assert.equal(antlerHit(start, 1, { x: 0, y: antler.reach }), true)
  assert.equal(antlerHit(start, 1, { x: 0, y: -20 }), false)
  assert.equal(antlerHit(start, 1, { x: 51, y: 0 }), false)
  assert.equal(antlerHit(start, 2, { x: 51, y: 0 }), true)
  for (const rank of ranks)
    for (const cancel of [false, true]) {
      const { b, spawn, ticks, hit } = arena()
      const e = spawn(3, rank, 130)
      ticks(94)
      assert.equal(Boolean(e.follow), rank > 0)
      b.player.x = e.x
      b.player.y = e.y + 52
      if (cancel) hit(e)
      ticks(19)
      assert.equal(b.incoming, 0)
      let harm = 0
      for (let i = 0; i < 5; i++) {
        ticks(1)
        harm += b.incoming
      }
      assert.equal(harm, !cancel && rank === 2 ? 50 : 0)
      assert.equal(
        b.visuals.some((f) => f.style === 'antler'),
        !cancel && rank > 0,
      )
    }
})

test('烬灯菇预警与爆炸同半径，铃兰光环按阶级扩大，夜翼蝠在近处加速俯冲', () => {
  for (const tier of ranks) {
    const { b, spawn, ticks } = arena()
    const mushroom = spawn(5, tier, 40)
    b.enemy(mushroom)
    b.player.x = mushroom.x - 88
    ticks(66)
    assert.equal(b.incoming, tier === 2 ? 90 : 0)
    assert.equal(b.visuals.find((f) => f.style === 'bloom')?.r, mushroomRadius(tier))
    const bat = spawn(1, tier, 90)
    b.enemy(bat)
    assert.equal(Boolean(bat.surgeUntil), tier > 0)
    const bell = spawn(7, tier, 180)
    assert.equal(bellRadius(bell), 92 + 20 * tier)
    const sprout = spawn(0, tier, 60)
    const x = sprout.x
    b.enemy(sprout)
    assert.ok(Math.abs((x - sprout.x) * 60 - sprout.speed * (tier === 2 ? 1.2 : 1)) < 1e-6)
  }
})

test('接触致死记录实际阶级名，零生命且无攻击者时保留已知来源', () => {
  const { b, spawn } = arena()
  spawn(0, 2, 0).touchingTicks = 5
  b.hp = 2
  b.advance(0, 0)
  assert.equal(b.report.cause, '噬月花兽')
  const other = arena().b
  other.hp = 0
  other.report.cause = '双弦弩偶'
  other.advance(0, 0)
  assert.equal(other.report.cause, '双弦弩偶')
})
