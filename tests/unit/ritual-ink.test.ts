import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { bossPose, drawFoe } from '../../src/game/actors.ts'
import { Battle } from '../../src/game/battle.ts'
import { sealRadius } from '../../src/game/boss-ritual.ts'
import { ritualEdge, ritualFloor } from '../../src/game/ritual-ink.ts'
import { make, start } from '../../src/game/state.ts'

Object.assign(globalThis, { Path2D })
function fight(wave: number) {
  const s = start(4321, 'ritual', 'campaign', 3)
  s.done = wave - 1
  const gem = s.slots[0] = make(s, 0, { quality: 0 })
  gem.aff = [{ kind: 0, q: 0, bind: -1 }]
  const b = new Battle(s)
  b.cool[0] = Infinity
  return b
}

test('首领读条中跨过半血时保持原造型，到阵门结算才变身', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave)
    const e = b.boss!
    for (let i = 0; i < 360 && !b.ritual; i++) b.advance(0, 0, true)
    const r = b.ritual!
    assert.equal(r.phase, 1)
    const pose = bossPose(e, b)
    assert.equal(pose.name, wave === 10 ? 'moon' : 'ring')
    b.damage(e, 0.51 * e.max, { b: b.builds[0]!, slot: 0, round: 1, n: 1 })
    assert.equal(b.transformedAt, Infinity)
    assert.deepEqual(bossPose(e, b), pose)
    for (let i = 0; i < 160 && b.ritual; i++) {
      assert.equal(bossPose(e, b).phase, 1)
      b.advance(0, 0, true)
    }
    assert.equal(b.lastRitual, r)
    assert.equal(bossPose(e, b).name, wave === 10 ? 'bloom' : 'ascend')
  }
})

test('法阵的实心标记、封印边界和进度不受低特效开关影响，封印后立刻去除边界', () => {
  const c = createCanvas(100, 100).getContext('2d')
  const g = c as unknown as CanvasRenderingContext2D
  const inked = (x: number, y: number) => !!c.getImageData(x, y, 1, 1).data[3]
  for (const wave of [10, 20]) for (const quiet of [false, true]) {
    const b = fight(wave)
    b.time = 1.2
    b.ritual = { name: '召唤', start: 1, end: 2.7, phase: 1, gates: [{ x: 50, y: 50, k: 3, tier: 1 }] }
    const initial = structuredClone(b.ritual)
    g.clearRect(0, 0, 100, 100)
    ritualFloor(g, b, quiet)
    assert.ok(inked(50, 50))
    g.clearRect(0, 0, 100, 100)
    ritualEdge(g, b, quiet)
    assert.ok(inked(50, 50 + sealRadius))
    assert.ok(inked(50 - sealRadius - 4, 50))
    assert.equal(inked(50, 50), false)
    assert.deepEqual(initial, b.ritual)
    b.ritual.gates[0]!.sealedAt = b.time
    g.clearRect(0, 0, 100, 100)
    ritualEdge(g, b, quiet)
    assert.equal(inked(50, 50 + sealRadius), false)
    ritualFloor(g, b, quiet)
    assert.equal(inked(50, 50), false)
    b.time += 0.6
    g.clearRect(0, 0, 100, 100)
    ritualFloor(g, b, quiet)
    assert.ok(c.getImageData(0, 0, 100, 100).data.every((byte) => !byte))
  }
})

test('第二阶段采用专属召唤动作，开门后显现怪物与收招只作演出', () => {
  const g = createCanvas(320, 320).getContext('2d') as unknown as CanvasRenderingContext2D
  for (const wave of [10, 20]) {
    const b = fight(wave)
    const e = b.boss!
    b.damage(e, 0.51 * e.max, { b: b.builds[0]!, slot: 0, round: 1, n: 1 })
    for (let i = 0; i < 360 && !b.ritual; i++) b.advance(0, 0, true)
    assert.equal(bossPose(e, b).name, 'summon')
    const r = b.ritual!
    for (let i = 0; i < 160 && b.ritual; i++) b.advance(0, 0, true)
    assert.equal(b.lastRitual, r)
    assert.equal(bossPose(e, b).name, 'summon')
    const initial = structuredClone(r)
    for (const reduced of [false, true]) {
      ritualFloor(g, b, reduced)
      for (const m of b.mobs) drawFoe(g, m, b, reduced)
      assert.equal(g.globalAlpha, 1)
      assert.deepEqual(b.lastRitual, initial)
    }
  }
})
