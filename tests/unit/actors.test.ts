import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'
import { bossPose, mobPose, drawFoe, danger, impact, arrow } from '../../src/game/actors.ts'

function fight(wave = 1) {
  const s = start(765)
  s.done = wave - 1
  s.slots[0] = make(s, 0, { route: -1 })
  const b = new Battle(s)
  b.schedule = []
  b.cool[0] = 100
  return b
}
const cast = (b: Battle) => ({ slot: 0, b: b.builds[0]!, n: 1, round: 1 })
// Exercise the browser frame cache with real raster surfaces, including elite masks.
Object.assign(globalThis, { Path2D, document: { createElement: () => createCanvas(1, 1) } })
const canvas = createCanvas(256, 256)
const g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D
function render(b: Battle) {
  g.setTransform(1, 0, 0, 1, 128 - b.player.x, 128 - b.player.y)
  for (const e of b.mobs) {
    if (e.warn) danger(g, e, b.time)
    drawFoe(g, e, b, false)
  }
  for (const v of b.visuals) if (v.type === 6) impact(g, v, b.time, false)
  for (const a of b.shots) if (a.t === 6) arrow(g, b.time + 3 - a.until)
}
test('九种小怪朝向、待机、移动和攻击使用同一战斗时钟', () => {
  const skills = ['bite', 'dive', 'ram', 'charge', 'shoot', 'detonate', 'snap', 'haste', '', 'pounce']
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
    const b = fight(),
      e = b.spawn(k, { x: b.player.x + (k === 4 ? 260 : 220), y: b.player.y })
    e.elite = true
    if (k === 9) assert.equal(mobPose(e, b).name, 'emerge')
    b.time = 1
    b.enemy(e)
    assert.equal(mobPose(e, b).flip, -1)
    assert.equal(mobPose(e, b).name, k === 0 ? 'run' : 'move')
    render(b)
    e.freeze = 2
    assert.equal(mobPose(e, b).name, 'idle')
    b.time = 3
    e.x = b.player.x - (k === 3 ? 120 : 30)
    if (k === 7) b.spawn(0, { x: b.player.x - 20, y: b.player.y })
    b.enemy(e)
    assert.equal(mobPose(e, b).name, skills[k])
    assert.equal(mobPose(e, b).flip, 1)
    b.time += 0.24
    render(b)
    b.damage(e, e.hp, cast(b))
    if (k === 6) assert.equal(b.mobs.filter((m) => m.k === 9).length, 4)
    b.mobs = b.mobs.filter((m) => m.hp > 0)
    for (let i = 0; i < 14; i++) {
      render(b)
      b.time += 0.04
    }
  }
})
test('灯弓偶蓄力时方向锁定，箭矢命中碎裂，烬灯菇自爆不重复播放普通死亡', () => {
  const b = fight()
  const bow = b.spawn(4, { x: b.player.x + 80, y: b.player.y })
  b.enemy(bow)
  b.player.x += 120
  assert.equal(mobPose(bow, b).flip, -1)
  b.player.x -= 120
  for (let i = 0; i < 48; i++) b.advance(0, 0, true)
  assert.equal(b.shots.length, 1)
  render(b)
  for (let i = 0; i < 35; i++) b.advance(0, 0, true)
  assert.ok(b.visuals.some((v) => v.style === 'shards'))
  const m = b.spawn(5, b.player)
  b.enemy(m)
  b.time += 1.1
  b.enemy(m)
  assert.ok(b.visuals.some((v) => v.style === 'bloom'))
  assert.ok(!b.visuals.some((v) => v.style === 'death'))
  render(b)
})
test('两场首领战覆盖降临、转阶段、召唤、连续施法与死亡', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave),
      e = b.boss!,
      seen = new Set<string>()
    for (let i = 0; i < 2100; i++) {
      if (i === 750) b.damage(e, 0.51 * e.max, cast(b))
      b.advance(Math.cos(i / 90), Math.sin(i / 90), true)
      const p = bossPose(e, b)
      const id = p.phase + p.name
      if (!seen.has(id) || i % 60 === 0) render(b)
      seen.add(id)
    }
    const actions =
      wave === 10
        ? ['1charge', '1moon', '0bloom', '2return', '2cut']
        : ['1star', '1ring', '1diagonal', '0ascend', '2star', '2ring', '2diagonal']
    for (const id of ['1enter', '1move', '2summon', ...actions]) assert.ok(seen.has(id), id)
    b.damage(e, e.hp, cast(b))
    b.advance(0, 0, true)
    assert.ok(b.win)
    assert.equal(bossPose(e, b, 0.45).name, 'death')
    drawFoe(g, e, b, false, 0.45)
  }
})
