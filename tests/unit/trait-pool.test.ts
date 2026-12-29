import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build, empty, make, start, trait, type Trait } from '../../src/game/state.ts'
import { evolve, merge } from '../../src/game/prep.ts'
import { syncForm, traitPool, validImprints, validTrait } from '../../src/game/growth.ts'
import { validate } from '../../src/game/save.ts'

function at(kind: number): Trait {
  return { kind, q: traitPool.findIndex((row) => row.includes(kind)), bind: -1 }
}
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

test('四条路线和饲料各有三档，初始抽取可以得到全部 27 项词条', () => {
  const s = start(581)
  const seen = new Set<number>()
  for (let i = 0; i < 10000; i++) {
    const a = trait(s)
    assert.ok(validTrait(a))
    seen.add(a.kind)
  }
  assert.equal(seen.size, 27)
  for (const row of [[13, 14, 15], [4, 16, 17], [18, 19, 20], [21, 22, 23], [24, 25, 26]]) {
    assert.deepEqual(row.map((k) => at(k).q), [0, 1, 2])
    assert.ok(row.every((k) => seen.has(k)))
  }
})

test('饲料只能出现一档，含进化二选一、铭刻三选一和存档校验', () => {
  const s = start(82)
  const feeds = [13, 14, 15]
  for (const first of feeds) {
    for (let i = 0; i < 500; i++) assert.ok(!feeds.includes(trait(s, [first], 'merge').kind))
    for (const second of feeds) {
      assert.equal(validImprints([at(0)], [at(first), at(second)]), false)
      assert.equal(validImprints([at(first), at(second)], []), false)
      assert.equal(validImprints([at(first), at(0)], [at(1), at(second), at(8)]), false)
    }
  }
})

test('经济加成只看持有金币，只作用于装备词条的元素，溢能转换超出必暴的部分', () => {
  const s = start(147)
  const g = s.slots[0] = make(s, 0, { quality: 0 })
  const other = s.slots[1] = make(s, 0, { quality: 0 })
  other.aff = [at(0)]
  g.aff = [at(4), at(17)]
  for (const [gold, damage, crit, mult] of [
    [24, 0, 0.12, 1.7], [25, 0.02, 0.12, 1.7], [50, 0.04, 0.17, 1.95],
    [200, 0.16, 0.32, 2.7], [250, 0.16, 0.37, 2.95], [3000, 0.16, 0.37, 2.95],
  ] as const) {
    s.gold = gold
    const b = build(s, g)
    close(b.damage, damage)
    close(b.crit, crit)
    close(b.mult, mult)
    const peer = build(s, other)
    close(peer.damage, 0.08)
    close(peer.crit, 0.12)
    close(peer.mult, 1.7)
  }
  g.aff.push(at(11), at(23))
  close(build(s, g).mult, 2.95 + (0.25 + 0.2) * 4)
})

test('旧版全体词条在仓库、出战、掉落和待选项里原位改为聚财，保留已叠加的旧词条层数', () => {
  const old = start(172)
  old.elementVersion = 4
  const legacy = () => ({ kind: 4, q: 0, bind: -2 })
  const g = old.slots[0] = make(old, 1, { quality: 1 })
  const bag = old.bag[0] = make(old, 0)
  const drop = make(old, 2)
  old.tray.push(drop)
  bag.aff = [legacy()]
  drop.aff = [legacy()]
  g.l = 15
  g.evolution = 0
  syncForm(g)
  g.aff = Array.from({ length: 13 }, (_, kind) => kind === 4 ? legacy() : at(kind))
  g.aff.push(legacy())
  old.evolution = { id: g.id, level: 15, choices: [legacy(), at(0), at(8)] }
  const load = () => validate(structuredClone({ ...empty(), active: old })).active!
  const run = load()
  assert.deepEqual(run.rng, old.rng)
  assert.equal(run.elementVersion, 5)
  for (const x of [run.slots[0]!.aff[4], run.bag[0]!.aff[0], run.tray[0]!.aff[0], run.evolution!.choices[0]])
    assert.deepEqual(x, at(4))
  evolve(run, 0)
  assert.equal(run.slots[0]!.aff.filter((a) => a.kind === 4).length, 3)
  run.tray[0]!.l = 4
  run.tray[0]!.xp = 3
  merge(run, g.id, [drop.id])
  assert.ok(run.evolution!.choices.every((a) => a.kind >= 13))
  assert.deepEqual(validate(structuredClone({ ...empty(), active: run })).active, run)
  old.elementVersion = 5
  assert.throws(load, /进化|成长/)
})
