import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build, make, start, trait } from '../../src/game/state.ts'
import { imprintExclusions, rolledTrait, traitPool, traitRoll, validImprints, validTrait } from '../../src/game/growth.ts'

const min = (k: number) => rolledTrait(k, () => 0)
const max = (k: number) => rolledTrait(k, (n) => n - 1)
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

test('四档共 23 项。每项可抽到，浮动值覆盖闭区间，正负分别抽取', () => {
  const s = start(581, 'pool', 'campaign', 0, {version:2, paths:[0,1,0]})
  const seen = new Map<number, Set<number | undefined>>()
  const pairs = new Set<string>()
  const weights = [0, 0, 0, 0]
  for (let i = 0; i < 100; i++) weights[traitRoll(i)]!++
  assert.deepEqual(weights, [89, 9, 2, 0])
  assert.deepEqual(traitPool.map((p) => p.length), [7, 6, 6, 4])
  for (let i = 0; i < 50000; i++) {
    const a = trait(s)
    assert.ok(validTrait(a))
    if (!seen.has(a.kind)) seen.set(a.kind, new Set())
    seen.get(a.kind)!.add(a.v)
    if (a.kind === 17) pairs.add(a.v + '/' + a.p)
  }
  assert.equal(seen.size, 23)
  assert.ok(pairs.size > 100)
  for (const [k, values] of seen) {
    assert.ok(validTrait(min(k)) && validTrait(max(k)))
    assert.equal(values.size === 1, [13, 14, 19, 20].includes(k))
  }
  assert.deepEqual([min(18).v, max(18).v], [1, 2.5])
  assert.deepEqual([min(5).v, max(5).v], [0.6, 1.2])
  assert.deepEqual([min(10).v, max(10).p], [140, 50])
  assert.equal(validTrait({ ...min(18), v: 0.101 }), false)
  const broken = min(10)
  delete broken.p
  assert.equal(validTrait(broken), false)
  assert.equal(validTrait({ ...min(20), v: 1 }), false)
})

test('普通属性可直接叠加，两档饲料互斥，候选同屏去重，获得保证效果后排除概率词条', () => {
  for (const a of [13, 14]) for (const b of [13, 14]) {
    assert.equal(validImprints([min(a)], [min(b)]), false)
    assert.equal(validImprints([min(0)], [min(a), min(b)]), false)
  }
  for (const k of [0, 1, 2, 3, 4, 15]) {
    assert.ok(validImprints([min(k)], [max(k)]))
    assert.equal(validImprints([], [min(k), max(k)]), false)
  }
  for (const [guarantee, chance] of [[20, 19], [20, 4], [11, 2]] as const) {
    assert.ok(validImprints([min(chance)], [min(guarantee)]))
    assert.equal(validImprints([min(guarantee)], [min(chance)]), false)
    assert.equal(validImprints([min(guarantee), min(chance)], []), false)
  }
  const s = start(83)
  const known = new Set(traitPool.flat())
  const choices: number[] = []
  for (let i = 0; i < 3; i++) choices.push(trait(s, imprintExclusions(known, choices)).kind)
  assert.equal(new Set(choices).size, 3)
  assert.ok(choices.every((k) => [0, 1, 3, 15].includes(k)))
})

test('必暴和天灾覆盖旧概率且不补偿。重炮和狂风按各自的收益与代价相乘', () => {
  const s = start(147)
  const g = s.slots[0] = make(s, 0, { quality: 0 })
  g.aff = [min(0), max(0), min(2), max(4), min(19)]
  const b = build(s, g)
  close(b.damage, 0.23)
  close(b.crit, 0.16)
  close(b.statusChance, 0.5)
  g.aff.push(min(20), min(11), min(10), min(12))
  const now = build(s, g)
  close(now.statusChance, 1)
  close(now.statusPower, 1)
  close(now.crit, 1)
  close(now.mult, 1.5)
  close(now.base / b.base, 2.4 * 0.6)
  close(b.interval / now.interval, 2.4 * 0.6)
})

test('元素君主同系相加，调和按系别去重，共鸣包含自己，卸下后失去光环', () => {
  const s = start(77)
  const [a, b, c] = [0, 0, 2].map((t, i) => s.slots[i] = make(s, t, { quality: 0 }))
  a!.aff = [min(22), min(8), min(9)]
  b!.aff = [max(22)]
  c!.aff = []
  close(build(s, a!).damage, 0.9)
  close(build(s, b!).damage, 0.7)
  close(build(s, c!).damage, 0)
  close(build(s, a!).interval, 0.9 / 1.2)
  s.slots[1] = null
  close(build(s, a!).damage, 0.35)
})
