import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, dist } from '../../src/game/battle.ts'
import { gem, symbols } from '../../src/game/icons.ts'
import { voltForm, make, start } from '../../src/game/state.ts'
import { Panel } from '../../src/game/pages.ts'

function fight(route: number, l: number) {
  const s = start(834)
  const g = { ...make(s, 2, { route }), l, aff: [] }
  s.slots[0] = g
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  function enemy(x: number, y = 0, hp = 5000) {
    const e = b.spawn(2, { x: b.player.x + x, y: b.player.y + y })
    e.hp = e.max = hp
    e.wait = 5
    return e
  }
  const rays = () => b.visuals.filter((v) => v.style === 'ray' && v.volt === voltForm(g))
  return { b, enemy, rays }
}

test('电系九个图标随路线升级，战备同时显示不同形态', () => {
  const s = start(7)
  const ids = new Set<string>()
  for (const route of [-1, 0, 1, 2, 3]) {
    const base = make(s, 2, { route })
    for (const l of [1, 2, 3, 4]) {
      const g = { ...base, l }
      const key = route < 0 ? 'gem2' : 'volt-' + voltForm(g)
      assert.ok(gem(g).includes('href="#' + key + '"'))
      assert.ok(symbols.includes('id="' + key + '"'))
      if (l < 4 || route < 0) assert.equal(gem(g), gem(base))
      ids.add(key)
    }
  }
  assert.equal(ids.size, 9)
  s.slots[0] = { ...make(s, 2, { route: 3 }), l: 4 }
  s.bag[0] = make(s, 2, { route: 1 })
  const html = new Panel().prep(s)
  assert.match(html, /href="#volt-judgment"/)
  assert.match(html, /href="#volt-pierce"/)
})

test('激光分别显示一、三、七道光束，目标不足时重复伤害共用光束', () => {
  for (const [r, l, n] of [
    [-1, 1, 1],
    [0, 1, 3],
    [0, 4, 7],
  ] as const) {
    const { b, enemy, rays } = fight(r, l)
    const mobs = Array.from({ length: 7 }, (_, i) => enemy(87, i * 15))
    const outside = enemy(156)
    b.advance(0, 0)
    assert.equal(rays().length, n)
    assert.equal(mobs.filter((e) => e.hp < e.max).length, n)
    assert.equal(outside.hp, outside.max)
    assert.equal(b.shots.length, 0)
    const single = fight(r, l)
    single.b.builds[0]!.statusChance = 0 // 单测每道激光的直击次数，麻痹会单独跳伤
    single.enemy(122)
    single.b.advance(0, 0)
    assert.equal(single.rays().length, 1)
    assert.equal(single.b.visuals.filter((v) => v.style === 'number').length, n)
  }
})

test('贯穿光束与实际判定等长，歼灭射线五次独立转向', () => {
  for (const l of [1, 4]) {
    const { b, enemy, rays } = fight(1, l)
    enemy(94, 0, 1)
    const far = enemy(230),
      next = enemy(0, 135)
    b.advance(0, 0)
    const v = rays()[0]!
    assert.equal(dist(v, v.to!), 250)
    assert.equal(v.r, 13)
    assert.ok(far.hp < far.max)
    assert.equal(next.hp, next.max)
    const pulses = new Set<number>()
    for (let j = 0; j < 28; j++) {
      for (const a of rays()) {
        pulses.add(a.pulse!)
        if (a.pulse) assert.ok(a.to!.y > b.player.y + 249)
      }
      b.advance(0, 0)
    }
    assert.equal(pulses.size, l === 4 ? 5 : 1)
  }
})

test('雷链首帧命中，击杀续跳只发生在无限雷链', () => {
  for (const l of [1, 4]) {
    const { b, enemy, rays } = fight(2, l)
    for (let i = 0; i < 7; i++) enemy(54 + i * 15, 0, i === 0 ? 1 : 1000)
    b.advance(0, 0)
    const links = rays()
    assert.equal(links.length, l === 4 ? 7 : 6)
    for (const [i, v] of links.entries()) {
      assert.equal(v.pulse, i)
      if (i) assert.equal(dist(v, links[i - 1]!.to!), 0)
    }
  }
})

test('落雷与审判的每个落点对应半径 34 的命中区，审判追击最高生命目标', () => {
  for (const l of [1, 4]) {
    const { b, enemy, rays } = fight(3, l)
    enemy(75)
    const heavy = enemy(-175, 0, 20000)
    const strikes = new Set<number>()
    for (let j = 0; j < 48; j++) {
      b.advance(0, 0)
      for (const v of rays()) {
        if (strikes.has(v.pulse!)) continue
        strikes.add(v.pulse!)
        if (l === 4) assert.equal(dist(v.to!, heavy), 0)
        assert.ok(
          b.visuals.some(
            (a) =>
              a.style === 'blast' &&
              a.volt === v.volt &&
              a.start === v.start &&
              a.r === 34 &&
              dist(a, v.to!) === 0,
          ),
        )
      }
    }
    assert.equal(strikes.size, l === 4 ? 9 : 5)
  }
})
