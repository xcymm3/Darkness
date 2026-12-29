import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, dist } from '../../src/game/battle.ts'
import { gem, symbols } from '../../src/game/icons.ts'
import { make, start, skill } from '../../src/game/state.ts'
function arena(type: number, route: number, l = 1) {
  const s = start(39)
  s.slots[0] = { ...make(s, type, { route }), l, aff: [] }
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  function mob(x: number, y = 0, hp = 2000) {
    const e = b.spawn(2, { x: b.player.x + x, y: b.player.y + y })
    e.hp = e.max = hp
    e.wait = 6
    return e
  }
  function run(n: number, dx = 0) {
    for (let i = 0; i < n; i++) b.advance(dx, 0)
  }
  return { b, mob, run }
}
test('全部六系基础、金色与四级进阶共 54 个独立图标，普通升级保留图案', () => {
  const s = start(7),
    shapes = new Set<string>()
  for (let t = 0; t < 6; t++) {
    for (const route of [-1, 0, 1, 2, 3]) {
      const base = make(s, t, { route })
      for (const l of [1, 2, 3, 4]) {
        const g = { ...base, l }
        if (route < 0) assert.equal(gem(g), gem(t))
        if (l < 4) assert.equal(gem(g), gem(base))
        const id = gem(g).match(/href="#([^"]+)"/)![1]!
        const art = symbols.split('id="' + id + '"')[1]?.split('</symbol>')[0]
        assert.ok(art, skill(g))
        shapes.add(art)
      }
    }
  }
  assert.equal(shapes.size, 54)
})
test('毒瓶数量、落点与毒池扩张沿用伤害判定', () => {
  for (const [r, l, n] of [
    [-1, 1, 1],
    [0, 1, 3],
    [0, 4, 7],
  ] as const) {
    const { b, mob, run } = arena(3, r, l)
    const e = mob(243)
    run(28)
    assert.equal(b.shots.length, n)
    assert.ok(b.shots.every((a) => a.poison && a.landing?.point.x === e.x))
  }
  const { b, mob, run } = arena(3, 1, 4)
  mob(120)
  const edge = mob(202)
  run(26)
  const pool = b.visuals.find((v) => v.poison === 'blight')!
  assert.equal(pool.r, 52)
  assert.equal(edge.hp, edge.max)
  run(76)
  assert.equal(pool.r, 87)
  assert.ok(edge.hp < edge.max)
})
test('黑死病从死亡点感染四名近邻并留下次级毒池，毒性爆发在第五次触发', () => {
  const { b, mob, run } = arena(3, 2, 4)
  b.builds[0]!.statusChance = 1
  mob(100, 0, 1)
  for (let i = 0; i < 5; i++) mob(147, i * 4)
  run(20)
  assert.equal(b.visuals.filter((v) => v.style === 'infect').length, 4)
  assert.ok(b.visuals.some((v) => v.poison === 'pestilence' && v.r === 32))
  const exp = arena(3, 3, 4)
  const e = exp.mob(120)
  exp.b.builds[0]!.statusChance = 1
  exp.run(250)
  assert.equal(e.poison?.layers.length, 4)
  exp.run(20)
  assert.equal(e.poison?.layers.length, 5)
  assert.ok(exp.b.visuals.some((v) => v.poison === 'rupture' && v.r === 65))
})
test('风刃数量、追踪与风暴轨迹移动蓄力', () => {
  for (const [r, l, n] of [
    [-1, 1, 1],
    [0, 1, 3],
    [0, 4, 7],
    [3, 4, 6],
  ] as const) {
    const { b, mob, run } = arena(4, r, l)
    if (r === 3) run(34, 1)
    const target = mob(220)
    run(13)
    assert.equal(b.shots.length, n)
    assert.ok(b.shots.every((s) => s.wind && s.target === target))
    if (r === 3) assert.ok(b.travel < 3)
  }
})
test('龙卷风随命中位置移动，护盾随玩家拦截弹道且不改变击退判定', () => {
  for (const l of [1, 4]) {
    const { b, mob, run } = arena(4, 1, l)
    mob(155)
    run(2)
    const funnels = b.visuals.filter((v) => v.style === 'zone')
    assert.equal(funnels.length, l === 1 ? 1 : 3)
    const first = funnels[0]!.x
    run(8)
    assert.ok(funnels.every((v) => v.x > first && v.r === 43))
    const scene = arena(4, 2, l)
    scene.mob(99)
    scene.run(1)
    assert.equal(scene.b.shield > 0, l === 4)
    const shot = {
      x: scene.b.player.x + 103,
      y: scene.b.player.y,
      speed: 100,
      theta: Math.PI,
      until: 1,
      t: 6,
      target: null,
      apply: () => {},
    }
    assert.equal(scene.b.advanceShot(shot), l === 1)
    assert.equal(
      scene.b.visuals.some((v) => v.style === 'block'),
      l === 4,
    )
    assert.ok(scene.b.visuals.some((v) => v.r === 115))
  }
})
test('猫群数量与暗弹匹配，狼、鸦、骑士按各自范围发动技能', () => {
  for (const l of [1, 4]) {
    for (const r of [-1, 0, 1, 2, 3]) {
      const { b, mob, run } = arena(5, r, l)
      mob(140)
      const n = r === 0 ? (l === 4 ? 5 : 3) : 1
      run(1)
      assert.equal(b.companions.length, n)
      if (r <= 0) {
        assert.equal(b.shots.length, n)
        assert.ok(b.shots.every((a) => a.shadow === b.companions[0]!.form))
      } else {
        for (let i = 0; i < 50 && !b.rounds[0]; i++) run(1)
        const action = b.visuals.find((v) => v.style === ['', 'bite', 'feather', 'cleave'][r])!
        assert.equal(action.shadow, b.companions[0]!.form)
        if (r === 1)
          assert.equal(
            b.visuals.some((v) => v.r === 62),
            l === 4,
          )
        if (r === 2) assert.ok(b.visuals.some((v) => v.r === 48))
        if (r === 3) assert.equal(action.r, 76)
      }
    }
  }
})
