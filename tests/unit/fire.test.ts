import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { gem, symbols } from '../../src/game/icons.ts'
import { fireForm, make, skill, start } from '../../src/game/state.ts'
import { Panel } from '../../src/game/pages.ts'

function encounter(route: number, l = 1) {
  const s = start(834)
  const g = { ...make(s, 0, { route }), l }
  s.slots[0] = g
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const e = b.spawn(0, { x: b.player.x + 126, y: b.player.y })
  e.wait = 3
  b.advance(0, 0)
  return { b, g, e }
}
test('九个火系形态都有独立图案，普通四级不进阶，电系图标保持原样', () => {
  const s = start(11),
    seen = new Set<string>()
  for (const route of [-1, 0, 1, 2, 3]) {
    const base = make(s, 0, { route })
    for (const l of [1, 2, 3, 4]) {
      const g = { ...base, l }
      const href = gem(g).match(/href="#([^"]+)"/)![1]!
      assert.ok(symbols.includes('id="' + href + '"'), skill(g))
      if (route < 0 || l < 4) assert.equal(gem(g), gem(base))
      else assert.notEqual(gem(g), gem(base))
      seen.add(href)
    }
  }
  assert.equal(seen.size, 9)
  assert.equal(gem(make(s, 0, { route: -1 })), gem(0))
  const top = { ...make(s, 0, { route: 2 }), l: 4 }
  s.bag[0] = top
  assert.match(new Panel().prep(s), /href="#fire-meteor"/)
})
test('火球、三重、齐射及爆裂弹保持原数量、速度与直线弹道', () => {
  for (const [route, l, count] of [
    [-1, 1, 1],
    [0, 1, 3],
    [0, 4, 7],
    [1, 1, 1],
    [1, 4, 1],
  ] as const) {
    const { b, g } = encounter(route, l)
    assert.equal(b.shots.length, count)
    assert.ok(b.shots.every((a) => a.form === fireForm(g) && a.speed === 320 && a.target === null))
    for (let n = 0; n < 23; n++) b.advance(0, 0)
    assert.ok(
      b.visuals.some((v) => v.style === (route === 1 ? 'blast' : 'spark') && v.form === fireForm(g)),
    )
    assert.equal(
      b.visuals.some((v) => v.style === 'echo'),
      route === 1 && l === 4,
    )
  }
})
test('火雨在原落点结算，陨石留火场，烈焰定向而焚天旋转', () => {
  for (const l of [1, 4]) {
    const { b, g, e } = encounter(2, l)
    const falls = b.visuals.filter((v) => v.style === 'comet')
    assert.equal(falls.length, l === 4 ? 9 : 5)
    assert.ok(falls.every((v) => v.form === fireForm(g)))
    assert.equal(falls[0]!.x, e.x)
    assert.ok(e.hp < e.max)
    assert.equal(
      b.visuals.some((v) => v.style === 'coal'),
      l === 4,
    )
    const breath = encounter(3, l).b
    for (let i = 0; i < 5; i++) breath.advance(0, 0)
    const jets = breath.visuals.filter((v) => v.style === 'jet')
    assert.equal(jets.length, 2)
    assert.equal(jets[0]!.r, 155)
    assert.equal(jets[1]!.theta, l === 4 ? Math.PI / 5 : 0)
  }
})
