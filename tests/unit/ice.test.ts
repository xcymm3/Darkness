import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, dist } from '../../src/game/battle.ts'
import { gem, symbols } from '../../src/game/icons.ts'
import { iceForm, make, skill, start } from '../../src/game/state.ts'
import { Panel } from '../../src/game/pages.ts'

function fight(route: number, l: number) {
  const s = start(834)
  const g = { ...make(s, 1, { route }), l, aff: [] }
  s.slots[0] = g
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  function enemy(x: number, y = 0) {
    const e = b.spawn(2, { x: b.player.x + x, y: b.player.y + y })
    e.hp = e.max = 5000
    e.wait = 5
    return e
  }
  return { b, g, enemy }
}

test('冰系图标跟随形态，升级到四级才替换金色图案', () => {
  const s = start(7),
    ids = new Set<string>()
  for (const route of [-1, 0, 1, 2, 3]) {
    const base = make(s, 1, { route })
    for (const l of [1, 2, 3, 4]) {
      const g = { ...base, l }
      const href = gem(g).match(/href="#([^"]+)"/)![1]!
      assert.ok(symbols.includes('id="' + href + '"'), skill(g))
      if (route < 0 || l < 4) assert.equal(gem(g), gem(base))
      else assert.notEqual(gem(g), gem(base))
      ids.add(href)
    }
  }
  assert.equal(ids.size, 9)
  assert.equal(gem(make(s, 1, { route: -1 })), gem(1))
  s.slots[0] = { ...make(s, 1, { route: 3 }), l: 4 }
  s.bag[0] = make(s, 1, { route: 1 })
  const html = new Panel().prep(s)
  assert.match(html, /href="#ice-storm"/)
  assert.match(html, /href="#ice-ring"/)
})

test('环绕冰晶落在真实碰撞位置，极寒星环两圈反向旋转', () => {
  for (const [route, l, n] of [
    [-1, 1, 2],
    [0, 1, 6],
    [0, 4, 12],
  ] as const) {
    const { b, g, enemy } = fight(route, l)
    const inner = enemy(76),
      outer = enemy(105)
    b.advance(0, 0)
    const orbs = () => b.visuals.filter((v) => v.style === 'orb')
    const first = orbs()
    assert.equal(first.length, n)
    assert.ok(inner.hp < inner.max)
    assert.equal(outer.hp < outer.max, n === 12)
    for (const [i, v] of first.entries()) {
      assert.equal(v.ice, iceForm(g))
      assert.ok(Math.abs(dist(v, b.player) - (i < 6 ? 76 : 105)) < 1e-6)
    }
    b.advance(0, 0)
    assert.equal(orbs().length, n)
    for (const [i, v] of orbs().entries()) assert.equal(v.theta! > first[i]!.theta!, i < 6)
  }
})

test('冰环保留内圈空隙，永冻领域覆盖中心，新星半径正确，绝对零度粉碎寒冷敌人', () => {
  for (const route of [1, 2])
    for (const l of [1, 4]) {
      const { b, g, enemy } = fight(route, l)
      const inner = enemy(35),
        ring = enemy(75),
        far = enemy(114),
        outside = enemy(133)
      far.marks[1] = 1
      b.advance(0, 0)
      assert.equal(inner.hp < inner.max, route === 2 || l === 4)
      assert.ok(ring.hp < ring.max)
      assert.equal(far.hp < far.max, route === 2)
      assert.equal(outside.hp, outside.max)
      assert.equal(b.visuals.find((v) => v.ice === iceForm(g))!.r, route === 1 ? 96 : 132)
      assert.equal(
        b.visuals.some((v) => v.style === 'shatter'),
        route === 2 && l === 4,
      )
    }
})

test('弹射保留往返两次命中，风暴单独发射五枚冰刺', () => {
  for (const l of [1, 4]) {
    const { b, g, enemy } = fight(3, l)
    b.builds[0]!.statusChance = 1
    const e = enemy(140)
    b.advance(0, 0)
    const out = b.visuals.find((v) => v.style === 'returning')!
    assert.equal(out.ice, iceForm(g))
    assert.equal(dist(out, out.to!), 200)
    assert.equal(b.shots.length, l === 4 ? 5 : 0)
    for (let i = 0; i < 14; i++) b.advance(0, 0)
    const back = b.visuals.find((v) => v.style === 'returning')!
    assert.equal(dist(back, back.to!), 215)
    assert.equal(back.x, out.to!.x)
    assert.equal(b.visuals.filter((v) => v.style === 'chip').length, 2)
    assert.ok(e.marks[1]! > b.time)
    assert.equal(e.freeze, 0)
  }
})
