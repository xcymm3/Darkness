import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { fieldHitsWitch, type Field } from '../../src/game/encounters.ts'
import { start } from '../../src/game/state.ts'
import { touchesWitch } from '../../src/game/witch-body.ts'

function arena() {
  const b = new Battle(start(275))
  b.schedule = []
  b.mobs = []
  b.cool.fill(Infinity)
  return b
}

test('四向共用稳定轮廓，帽冠、帽檐、身体和鞋子可受击，衣角外的空白和飘带安全', () => {
  const p = { x: 320, y: 172 }
  const hit = (x: number, y: number) => touchesWitch(p, { x: p.x + x, y: p.y + y }, 0)
  for (const [x, y] of [[0, -19], [9, -10], [-9, -10], [0, -5], [5, 2], [-4, 8], [0, 19]] as const)
    assert.ok(hit(x, y), `${x},${y}`)
  for (const [x, y] of [[9, -19], [9, 16], [-21, 2], [0, -20], [0, 20]] as const)
    assert.ok(!hit(x, y), `${x},${y}`)
})

test('怪物首次碰到帽顶或双脚立即扣血，单只不重复命中，进出边界无法绕过间隔', () => {
  const b = arena()
  const head = b.spawn(0, { x: b.player.x, y: b.player.y - 29 })
  const feet = b.spawn(0, { x: b.player.x, y: b.player.y + 29 })
  head.speed = feet.speed = 0
  b.advance(0, 0)
  assert.equal(b.hp, 276)
  head.y -= 4
  b.advance(0, 0)
  head.y += 4
  for (let i = 0; i < 4; i++) b.advance(0, 0)
  assert.equal(b.hp, 276)
  b.advance(0, 0)
  assert.equal(b.hp, 252)
  b.spawn(0, b.player)
  b.advance(0, 0)
  assert.equal(b.hp, 240)
})

test('高速箭矢擦过鞋子或帽顶只命中一次，整条轨迹离开身体才安全', () => {
  for (const offset of [-25, -23, 23, 25]) {
    const b = arena()
    b.shots.push({
      x: b.player.x - 36, y: b.player.y + offset, t: 6, speed: 72 * 60,
      target: null, theta: 0, until: 1, apply: () => {},
    })
    b.advance(0, 0)
    const hit = Math.abs(offset) === 23
    assert.equal(b.hp, hit ? 272 : 300)
    assert.equal(b.shots.length, hit ? 0 : 1)
  }
})

test('魔女可以整身躲进环形安全区，身体压到内圈或外圈则会受击', () => {
  const f: Field = {
    x: 0, y: 0, r: 130, inner: 46, shape: 'ring', palette: 'star',
    name: '空冕', theta: 0, start: 0, end: 1, spokes: [],
  }
  for (const [y, hit] of [[26, false], [28, true], [148, true], [150, false]] as const)
    assert.equal(fieldHitsWitch(f, { x: 0, y }), hit)
})
