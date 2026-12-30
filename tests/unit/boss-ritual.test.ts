import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onMap, worldH, worldW } from '../../src/game/arena.ts'
import { Battle, dist, type Mob, type Point } from '../../src/game/battle.ts'
import { battleReadout } from '../../src/game/battle-hud.ts'
import { sealRadius, type Ritual } from '../../src/game/boss-ritual.ts'
import { make, start } from '../../src/game/state.ts'

function fight(wave: number, difficulty = 0) {
  const s = start(731, 'ritual', wave === 3 ? 'prologue' : 'campaign', difficulty)
  s.done = wave - 1
  s.phase = 'fight'
  const gem = s.slots[0] = make(s, 0, { quality: 0 })
  gem.aff = [{ kind: 0, q: 0, bind: -1 }]
  const b = new Battle(s)
  // Simulate the full spawn and AI loop without accidentally killing the witnesses.
  b.cool[0] = Infinity
  return b
}

function strike(b: Battle, mob: Mob, n: number) {
  b.damage(mob, n, { b: b.builds[0]!, slot: 0, n, round: 1 })
}
const adds = (b: Battle) => b.mobs.filter((m) => m !== b.boss && m.hp > 0)
function tick(b: Battle, count: number) {
  for (let i = 0; i < count; i++) b.advance(0, 0, true)
}
function opening(b: Battle) {
  for (let i = 0; i < 60 * 6 && !b.ritual; i++) b.advance(0, 0, true)
  assert.ok(b.ritual, '首领未开始召唤')
  return b.ritual
}
function release(b: Battle, ritual: Ritual) {
  while (b.time + 1 / 60 < ritual.end - 1e-6 && !b.over) {
    b.advance(0, 0, true)
    assert.equal(adds(b).length, 0, '读条结束前不能刷出随从')
  }
  b.advance(0, 0, true)
  assert.equal(b.ritual, undefined)
  assert.equal(b.lastRitual?.start, ritual.start)
  const signature = (m: Point & { k: number; tier: number }) => [m.x, m.y, m.k, m.tier]
  assert.deepEqual(adds(b).map(signature), ritual.gates.filter((g) => g.sealedAt === undefined).map(signature))
}

test('两位首领先施法后开门，同种子、同走位可复现，两阶段随从与法阵逐一对应且不掉金', () => {
  for (const wave of [10, 20]) for (const phase of [1, 2]) {
    const scene = () => {
      const b = fight(wave, 5)
      if (phase === 2) strike(b, b.boss!, b.boss!.max * 0.55)
      return b
    }
    const b = scene()
    assert.equal(b.schedule.length, 0)
    const r = opening(b)
    assert.deepEqual(r, opening(scene()))
    assert.equal(r.phase, phase)
    assert.ok(r.end - r.start >= 1.5)
    assert.equal(r.gates.length, (wave === 10 ? 2 : 3) + phase)
    assert.ok(r.gates.every((g) => g.tier === (wave === 10 ? 1 : 2)))
    assert.equal(adds(b).length, 0)
    release(b, r)
    for (const m of adds(b)) {
      assert.equal(m.drop, false)
      assert.ok(m.wait > b.time)
      assert.ok(!m.warn && !m.dash)
      strike(b, m, 1e7)
    }
    assert.equal(b.coins.length, 0)
    assert.equal(b.income(), 0)
  }
})

test('沿实际移动路径踩阵后离开，封印保持到召唤结束，其他门正常开启', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave)
    const r = opening(b)
    assert.ok(battleReadout(b, false).detail.includes('踏入法阵封印 0/' + r.gates.length))
    const home = { ...b.player }
    const nearest = [...r.gates].sort((a, c) => dist(a, home) - dist(c, home))[0]!
    b.cues = new Set()
    while (b.time < r.end && nearest.sealedAt === undefined) {
      assert.ok(dist(nearest, b.player) > sealRadius)
      b.advance(nearest.x - home.x, nearest.y - home.y, true)
    }
    assert.ok(dist(nearest, b.player) <= sealRadius)
    const time = nearest.sealedAt
    assert.equal(time, b.time)
    assert.ok(b.cues.has('shatter'))
    assert.ok(battleReadout(b, false).detail.includes('1/' + r.gates.length))
    for (let i = 0; i < 12; i++) b.advance(home.x - nearest.x, home.y - nearest.y, true)
    assert.ok(dist(nearest, b.player) > sealRadius)
    release(b, r)
    assert.equal(nearest.sealedAt, time)
    assert.equal(adds(b).length, r.gates.length - 1)
  }
})

test('最后一帧仍可封印，错过的门从阵心现身并留出接触缓冲', () => {
  const b = fight(10)
  const r = opening(b)
  const gate = r.gates[0]!
  tick(b, Math.round((r.end - b.time) * 60) - 1)
  b.player = { x: gate.x + sealRadius + 1, y: gate.y }
  assert.equal(gate.sealedAt, undefined)
  b.advance(-1, 0)
  assert.equal(gate.sealedAt, b.time)
  const mob = adds(b)[0]!
  b.player = { x: mob.x, y: mob.y }
  const hp = b.hp
  for (let i = 0; i < 20; i++) b.advance(0, 0)
  assert.equal(b.hp, hp)
  assert.ok(b.mobs.every(e => e.lastContactTick === undefined))
  for (let i = 0; i < 18; i++) b.advance(0, 0)
  assert.ok(b.hp < hp)
})

test('召唤中跨过半血保留已预告阵型，变身后先出招，不连开两轮门', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave)
    const r = opening(b)
    const plan = structuredClone(r)
    strike(b, b.boss!, 0.55 * b.boss!.max)
    assert.ok(b.second)
    assert.deepEqual(b.ritual, plan)
    release(b, r)
    for (let i = 0; i < 180 && !b.boss!.warn; i++) {
      b.advance(0, 0, true)
      assert.equal(b.ritual, undefined)
    }
    assert.ok(b.boss!.warn)
  }
})

test('地图四角法阵均可见、可抵达且互不重叠', () => {
  for (const x of [10, worldW - 10]) for (const y of [10, worldH - 10]) {
    const b = fight(20)
    Object.assign(b.player, { x, y })
    Object.assign(b.boss!, { x: x < worldW / 2 ? x + 225 : x - 225, y: y < worldH / 2 ? y + 100 : y - 100 })
    const r = opening(b)
    assert.ok(r.gates.length > 0)
    for (const gate of r.gates) {
      assert.ok(b.visible(gate) && onMap(gate, sealRadius))
      assert.ok(dist(gate, b.player) > sealRadius)
      assert.ok(dist(gate, b.player) - sealRadius < 137 * (r.end - r.start))
      for (const other of r.gates) if (gate !== other) assert.ok(dist(gate, other) > sealRadius * 2)
    }
  }
})

test('等待出招时不会自然刷怪，反复召唤只补空缺，不超过在场上限', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave)
    const boss = b.boss!
    strike(b, boss, boss.max * 0.55)
    boss.ready = Infinity
    tick(b, 60 * 30)
    assert.equal(adds(b).length, 0)
    assert.equal(b.lastRitual?.start ?? -1, -1)
    boss.ready = b.time
    const cap = wave === 10 ? 6 : 8
    for (let i = 0; i < 60 * 40; i++) {
      const before = adds(b).length
      const announced = b.ritual
      b.advance(0, 0, true)
      const count = adds(b).length
      assert.ok(count <= cap)
      if (count > before) {
        assert.ok(announced)
        assert.equal(count - before, announced.gates.length)
        assert.equal(b.lastRitual?.start, announced.start)
      }
    }
    assert.equal(adds(b).length, cap)
  }
})

test('召唤中击败首领直接胜利，未开启的门不会留下随从', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave)
    opening(b)
    tick(b, 45)
    strike(b, b.boss!, 1e7)
    tick(b, 180)
    assert.ok(b.over && b.win)
    assert.equal(b.ritual, undefined)
    assert.equal(adds(b).length, 0)
  }
})

test('女皇终曲与教学幻影不召唤，普通波边缘刷新保持正常', () => {
  for (const wave of [3, 20]) {
    const b = fight(wave)
    strike(b, b.boss!, b.boss!.max * 0.81)
    tick(b, 60 * 36)
    assert.equal(b.ritual, undefined)
    assert.equal(b.lastRitual, undefined)
    assert.equal(adds(b).length, 0)
  }
  const b = fight(11)
  tick(b, 60)
  assert.ok(b.schedule.length && b.mobs.some((m) => m.drop))
  assert.equal(b.ritual, undefined)
})
