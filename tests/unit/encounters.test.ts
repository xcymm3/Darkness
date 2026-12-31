import assert from 'node:assert/strict'
import { test } from 'node:test'
import { worldW, worldH } from '../../src/game/arena.ts'
import { Battle, dist, threats } from '../../src/game/battle.ts'
import { Encounter, fieldHit, resolveFields } from '../../src/game/encounters.ts'
import { eliteChance, make, start } from '../../src/game/state.ts'

function stage(wave: number, difficulty = 5) {
  const s = start(125, 'special', 'campaign', difficulty)
  s.phase = 'fight'
  s.done = wave - 1
  s.slots[0] = make(s, 0, { quality: 0 })
  const b = new Battle(s)
  b.schedule = []
  b.mobs = b.boss ? [b.boss] : []
  b.cool[0] = Infinity
  const hit = (n: number, e = b.boss!) => b.damage(e, n, { slot: 0, b: b.builds[0]!, n, round: 1 })
  return { b, hit }
}

test('金色军团只提高当波精英率，额外金币须拾取，每波最多五份，首领召唤物不发钱', () => {
  const { b, hit } = stage(12)
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(difficulty => eliteChance({ mode: 'campaign', difficulty }, 12)), [0, 5, 5, 5, 10, 10])
  assert.equal(eliteChance({ mode: 'prologue' }, 12), 0)
  assert.deepEqual(
    [11, 12, 13].map((n) => eliteChance(b.run, n)),
    [5, 10, 5],
  )
  const mint = { x: b.player.x + 130, y: b.player.y }
  for (let i = 1; i <= 7; i++) {
    const e = b.spawn(0, mint)
    e.elite = true
    hit(10000, e)
    assert.equal(b.coins.filter((c) => c.elite).length, Math.min(i * 3, 15))
  }
  b.pickup()
  assert.equal(b.income(), 0)
  Object.assign(b.player, mint)
  for (let i = 0; i < 4; i++) b.pickup()
  assert.equal(b.report.eliteGold, 15)
  assert.equal(b.report.mobGold, 15 + Math.ceil((7 * 60) / 300))
  for (const wave of [10, 20]) {
    const boss = stage(wave)
    const add = boss.b.spawn(0, mint)
    add.elite = true
    boss.hit(10000, add)
    assert.equal(boss.b.coins.length, 0)
  }
})

test('地图四角都能从合法屏外随机投放，不把怪物挤到玩家身边', () => {
  for (const x of [10, worldW - 10])
    for (const y of [10, worldH - 10]) {
      const { b } = stage(15)
      Object.assign(b.player, { x, y })
      b.advance(0, 0)
      const edges = new Set()
      for (let i = 0; i < 30; i++) {
        assert.ok(b.place(0))
        const e = b.mobs.pop()!
        assert.ok(!b.visible(e) && dist(e, b.player) >= 150)
        assert.ok(e.x >= 10 && e.x <= worldW - 10 && e.y >= 10 && e.y <= worldH - 10)
        edges.add(e.x < b.cam.x || e.x >= b.cam.x + 640 ? 'x' : 'y')
      }
      assert.equal(edges.size, 2)
    }
})

test('风击退三阶自爆怪后，爆炸和余火仍以各自的预警中心判定', () => {
  for (const tier of [0, 1, 2] as const) {
    const { b } = stage(9)
    const e = b.spawn(5, b.player, true, tier)
    e.elite = true
    const x = b.player.x
    const radius = threats.mushroom + tier * 10
    b.warn(e, '自爆', 1.1)
    e.x += 14
    b.player.x += radius + 11
    b.time = 1.1
    b.enemy(e)
    assert.equal(b.incoming, 0)
    assert.equal(b.fields[0]?.x, x)
    const blast = b.visuals.find((v) => v.style === 'bloom')
    assert.equal(blast?.x, x)
    assert.equal(blast?.r, radius)
  }
})

test('普通难度与高难度弓手均先瞄准，难度 4 起缩短冷却，单箭伤害不涨', () => {
  for (const d of [0, 1, 2, 3, 4, 5]) {
    const { b } = stage(5, d)
    const bow = b.spawn(4, { x: b.player.x + 120, y: b.player.y })
    bow.elite = false
    b.warn(bow, '瞄准', 0.8)
    b.time = 0.79
    b.enemy(bow)
    assert.equal(b.shots.length, 0)
    b.time = 0.8
    b.enemy(bow)
    assert.equal(b.shots[0]?.harm, 28)
    assert.ok(Math.abs(bow.ready - b.time - (d >= 4 ? 2.6 : 2.8)) < 1e-6)
  }
})

test('星落前兆只在第 18 波预演三次，预告期间可从角落斜向走出', () => {
  const { b } = stage(18)
  Object.assign(b.player, { x: 10, y: 10 })
  const fields = new Set<(typeof b.fields)[number]>()
  for (let i = 0; i < 60 * 30; i++) {
    b.advance(0, 0, true)
    for (const f of b.fields) fields.add(f)
  }
  assert.deepEqual(
    [...fields].map((f) => f.start),
    [7, 17, 27],
  )
  for (const f of fields) {
    assert.equal(f.name, '星落前兆')
    assert.ok(fieldHit(f, b.player))
    assert.ok(
      [
        { x: 95, y: 95 },
        { x: 130, y: 10 },
      ].some((p) => !fieldHit(f, p)),
    )
  }
})

function rotation(wave: number, hp: number, difficulty = 5) {
  const { b, hit } = stage(wave, difficulty)
  const e = b.boss!
  if (hp < 1) hit(e.max * (1 - hp))
  if (wave === 20 && hp < 0.25) {
    for (let i=0; i<120; i++) b.advance(0,0,true)
    for (const m of b.mobs) if (m.k<8) hit(1e9,m)
    hit(1e9)
  }
  const skills = new Set<string>(),
    harm = new Set<number>(),
    arrows = new Set<number>()
  for (let i = 0; i < 60 * 32; i++) {
    b.advance(Math.cos(i / 37) * 0.7, Math.sin(i / 37) * 0.7, true)
    if (e.warn) skills.add(e.warn.cast ?? e.warn.kind)
    for (const f of b.fields) skills.add(f.name)
    for (const a of b.shots) {
      if (a.hostile === 'arrow') arrows.add(a.harm!)
      else if (a.hostile) harm.add(a.harm!)
    }
  }
  return { skills, harm, arrows }
}

test('庭主难度 2 解锁强化轮换，半血追加折返月刃和残月领域', () => {
  for (const d of [0, 1]) {
    const { skills, harm, arrows } = rotation(10, 1, d)
    assert.deepEqual(arrows, new Set([threats.boltDamage]))
    assert.deepEqual(skills, new Set(['穿庭', '落月']))
    assert.equal(harm.size, 0)
  }
  for (const hp of [1, 0.45]) {
    const { skills, harm } = rotation(10, hp, 2)
    assert.deepEqual(harm, new Set([32]))
    for (const name of ['连环落月', '月刃扩散']) assert.ok(skills.has(name), name)
    for (const name of ['蚀月穿庭', '残月领域']) assert.equal(skills.has(name), hp < 0.5, name)
  }
})

test('女皇三段招式保持星矢伤害，单发爆发仅能跳过庭主的变身', () => {
  for (const [hp, names] of [
    [1, ['星裁', '空冕', '星屑', '陨星']],
    [0.46, ['旋转星裁', '双重空冕', '星葬仪式', '星矢齐射']],
    [0.2, ['永夜轮舞', '群星坠落', '终焉星爆']],
  ] as const) {
    const { skills, harm, arrows } = rotation(20, hp)
    assert.deepEqual(arrows, hp > 0.25 ? new Set([threats.fanDamage]) : new Set())
    assert.deepEqual(harm, new Set([40]))
    assert.deepEqual(skills, new Set(names))
  }
  for (const wave of [10, 20]) {
    const { b, hit } = stage(wave)
    assert.equal(b.duration, Infinity)
    if (wave === 20) assert.equal(b.boss!.max, 3120000)
    hit(1e7)
    b.advance(0, 0)
    if (wave === 10) assert.ok(b.over && b.win && !b.second)
    else assert.ok(!b.over && !b.win && b.queen?.phase === 2)
  }
})

test('庭主第二次落月重新锁定当前位置，预警出现后不再追踪', () => {
  const { b } = stage(10, 0)
  const boss = b.boss!
  for (let i = 0; i < 900 && boss.warn?.kind !== '落月'; i++) b.advance(0, 0, true)
  const first = boss.warn!
  assert.equal(first.kind, '落月')
  for (let i = 0; i < 90 && !b.fields.length; i++) b.advance(0, 1, true)
  const next = b.fields[0]!
  assert.equal(next.name, '落月')
  assert.ok(next.start >= first.end && next.end - next.start >= 0.95)
  assert.ok(dist(first, next) > 80)
  assert.equal(dist(b.player, next), 0)
  const origin = { x: next.x, y: next.y }
  for (let i = 0; i < 35; i++) b.advance(-1, 0, true)
  assert.ok(dist(b.player, next) > next.r)
  assert.equal(dist(next, origin), 0)
})

test('星屑和二阶段月刃各发两轮，有独立的预警和不同的安全缺口', () => {
  for (const wave of [10, 20]) {
    const { b, hit } = stage(wave, 2)
    if (wave === 10) hit(b.boss!.max * 0.51)
    const name = wave === 10 ? '月刃扩散' : '星屑'
    const rings = new Set<(typeof b.fields)[number]>()
    for (let i = 0; i < 1800 && rings.size < 2; i++) {
      b.advance(0, 0, true)
      for (const f of b.fields) if (f.name === name) rings.add(f)
    }
    assert.equal(rings.size, 2)
    const [first, second] = [...rings]
    assert.ok(second!.start - first!.start >= 0.89 && second!.start < first!.end)
    assert.ok(second!.end - second!.start >= 0.87)
    assert.notEqual(first!.theta, second!.theta)
    assert.deepEqual([first!.spokes.length, second!.spokes.length], [wave === 10 ? 13 : 9, 11])
  }
})

test('离屏后停止发起后续齐射，领域只按倒计时结束时的位置判伤一次', () => {
  const { b, hit } = stage(20)
  hit(0.8 * b.boss!.max)
  for (let i=0;i<120;i++) b.advance(0,0,true)
  const encounter = new Encounter()
  const e = b.boss!
  encounter.open(b, e)
  const field = b.fields[0]!
  assert.equal(field.name, '旋转星裁')
  b.time = field.end - 0.01
  resolveFields(b)
  assert.equal(b.incoming, 0)
  b.time = field.end
  resolveFields(b)
  assert.equal(b.incoming, 120)
  b.incoming = 0
  resolveFields(b)
  assert.equal(b.incoming, 0)
  b.events = []
  encounter.open(b,e)
  b.events = []
  b.fields = []
  encounter.open(b, e)
  assert.equal(b.fields.length, 1)
  e.x = worldW - 10
  for (const a of b.events) a.fn()
  assert.equal(b.fields.length, 1)
})
