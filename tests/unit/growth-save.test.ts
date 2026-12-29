import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build, crystals, empty, end, make, skill, start, seq, type Gem, type Run, type Trait } from '../../src/game/state.ts'
import { costFor, feedBonus, growth, lossXP, rolledTrait, syncForm, traitPool, validTrait, yieldXP } from '../../src/game/growth.ts'
import { depart, evolve, merge, spin } from '../../src/game/prep.ts'
import { openStore, validate, verifyWrite } from '../../src/game/save.ts'

// These fixtures express exact XP budgets. A random feed trait would change them.
function material(s: Run, t: number) {
  return { ...make(s, t), aff: [rolledTrait(0, () => 0)] }
}
function pendingRun() {
  const run = start(19)
  run.slots[0] = make(run, 0, { quality: 0 })
  run.slots[0].aff = [rolledTrait(8, () => 0)] // Rare effects remain unique.
  run.tray.push(material(run, 0), material(run, 1))
  merge(run, 1, [2, 3])
  return run
}

test('同一枚主体的词条和分支随存档保留，拒绝残缺、错位或重复的选择', () => {
  const active = pendingRun()
  const p = validate(structuredClone({ ...empty(), active }))
  assert.deepEqual(p.active, active)
  for (const change of [
    (s: Run) => {
      s.evolution!.id = 2
    },
    (s: Run) => {
      s.evolution!.choices[0] = s.slots[0]!.aff[0]!
    },
    (s: Run) => {
      s.evolution!.choices[0] = s.evolution!.choices[1]
    },
    (s: Run) => {
      s.evolution!.choices[0].q = 4
    },
    (s: Run) => {
      s.evolution!.choices.pop()
    },
    (s: Run) => {
      delete s.evolution
    },
    (s: Run) => {
      s.phase = 'fight'
    },
  ]) {
    const copy = structuredClone(p)
    change(copy.active!)
    assert.throws(() => validate(copy), /进化|成长/)
  }
  evolve(p.active!, 1)
  const restored = validate(structuredClone(p)).active!
  assert.equal(skill(restored.slots[0]!), '追踪火弹')
  assert.deepEqual(restored.slots[0]!.aff[1], active.evolution!.choices[1])
  assert.equal(make(restored, 4).id, 4)
})

function feed(run: Run, amount: number) {
  run.tray = seq(amount).map(() => material(run, 4))
  merge(run, run.slots[0]!.id, run.tray.map((g) => g.id))
}

test('三级三选一排除已有的稀有词条和重复选项，读档不能重抽、越过选择或改变技能方向', () => {
  const active = pendingRun()
  evolve(active, 1)
  feed(active, 6)
  const owner = active.slots[0]!
  const choices = active.evolution!.choices
  assert.equal(choices.length, 3)
  assert.equal(new Set(choices.map((a) => a.kind)).size, 3)
  assert.ok(!choices.some((a) => a.kind === owner.aff[0]!.kind))
  assert.throws(() => depart(active))
  assert.throws(() => spin(active))
  for (const index of [-1, 0.5, NaN, 3]) assert.throws(() => evolve(active, index))
  for (const index of [0, 1, 2]) {
    const restored = validate(structuredClone({ ...empty(), active })).active!
    assert.deepEqual(restored, active)
    evolve(restored, index)
    assert.deepEqual(restored.slots[0], { ...owner, aff: [...owner.aff, choices[index]] })
    assert.equal(restored.evolution, undefined)
    assert.deepEqual(restored.rng, active.rng)
    depart(restored)
    validate({ ...empty(), active: restored })
  }
  for (const corrupt of [
    (s: Run) => { delete s.evolution },
    (s: Run) => { s.evolution!.choices.pop() },
    (s: Run) => { s.evolution!.choices[2] = owner.aff[0]! },
    (s: Run) => { s.evolution!.choices[2] = choices[0] },
    (s: Run) => { s.slots[0]!.l = 2 },
    (s: Run) => { s.slots[0]!.aff.push(choices[0]) },
  ]) {
    const bad = structuredClone(active)
    corrupt(bad)
    assert.throws(() => validate({ ...empty(), active: bad }), /进化|成长/)
  }
})

test('史诗池耗尽后重抽可用档位，三选一不推进其他升级和掉落随机序列', () => {
  const active = pendingRun()
  evolve(active, 0)
  const g = active.slots[0]!
  g.aff = traitPool[2]!.filter((k) => k !== 12).map((kind) => rolledTrait(kind, () => 0))
  g.l = g.aff.length
  active.tray = seq(costFor(g.l)).map(() => material(active, 5))
  // With this state the first two cards roll epic, but only one epic remains.
  active.rng.thirdTrait = 222
  const before = { ...active.rng }
  merge(active, 1, active.tray.map((g) => g.id))
  assert.deepEqual(active.rng, { ...before, thirdTrait: active.rng.thirdTrait })
  assert.notEqual(active.rng.thirdTrait, before.thirdTrait)
  assert.equal(active.evolution!.choices[0].kind, 12)
  assert.ok(active.evolution!.choices.slice(1).every((a) => a.q !== 2))
  validate({ ...empty(), active })
})

function legacyTrait(kind: number): Trait {
  const q = [[0, 1, 2, 3, 4, 13, 18, 21, 24], [5, 6, 7, 8, 9, 14, 16, 19, 22, 25],
    [10, 11, 12, 15, 17, 20, 23, 26]].findIndex((row) => row.includes(kind))
  return { kind, q, bind: -1 }
}
const retained = (kind: number) => ({ ...legacyTrait(kind), v: [8, 8, 5, 25][kind]! })

test('旧档已成型的三级元素保留双词条，仍在选择路线的跨级元素补选第三条', () => {
  const old = pendingRun()
  old.elementVersion = 2
  old.slots[0]!.aff = [legacyTrait(0)]
  old.evolution!.choices = [legacyTrait(1), legacyTrait(2)]
  old.slots[0]!.l = 3
  const interrupted = validate(structuredClone({ ...empty(), active: old })).active!
  evolve(interrupted, 1)
  assert.equal(interrupted.evolution!.choices.length, 3)
  evolve(interrupted, 0)
  assert.equal(interrupted.slots[0]!.aff.length, 3)
  const completed = pendingRun()
  evolve(completed, 1)
  completed.elementVersion = 2
  completed.slots[0]!.aff = [legacyTrait(0), legacyTrait(2)]
  completed.slots[0]!.l = 3
  const restored = validate(structuredClone({ ...empty(), active: completed })).active!
  assert.equal(restored.elementVersion, 6)
  assert.deepEqual(restored.slots[0]!.aff, [0, 2].map(retained))
  assert.deepEqual(restored.rng, completed.rng)
  feed(restored, 18)
  assert.equal(restored.slots[0]!.l, 4)
  assert.equal(restored.evolution!.level, 4)
  evolve(restored, 1)
  assert.equal(restored.evolution, undefined)
  assert.equal(restored.slots[0]!.aff.length, 3)
  assert.deepEqual(validate(structuredClone({ ...empty(), active: restored })).active, restored)
})

test('新档拒绝元素编号回退、跨容器重号、未声明形态或与品质分支冲突的形态', () => {
  const active = pendingRun()
  evolve(active, 1)
  feed(active, 24)
  evolve(active, 2)
  evolve(active, 1)
  const snapshot = validate(structuredClone({ ...empty(), active }))
  // The surviving ID is 1, but IDs 2 and 3 were already consumed.
  const rewound = structuredClone(snapshot)
  rewound.active!.serial = 1
  rewound.rev++
  assert.throws(() => verifyWrite(snapshot, rewound), /编号不能回退/)
  for (const change of [
    (s: Run) => {
      s.serial = 0
    },
    (s: Run) => {
      s.serial = 1.5
    },
    (s: Run) => {
      s.serial = Number.MAX_SAFE_INTEGER
    },
    (s: Run) => {
      s.bag[0] = structuredClone(s.slots[0]!)
    },
    (s: Run) => {
      s.slots[0]!.route = 2
    },
    (s: Run) => {
      s.slots[0]!.advanced = true
    },
    (s: Run) => {
      Reflect.deleteProperty(s.slots[0]!, 'advanced')
    },
    (s: Run) => {
      s.slots[0]!.xp = -1
    },
    (s: Run) => {
      s.slots[0]!.stats[1] = 0
    },
    (s: Run) => {
      s.slots[0]!.aff.pop()
    },
  ]) {
    const copy = structuredClone(snapshot)
    change(copy.active!)
    assert.throws(() => validate(copy), /元素/)
  }
  assert.deepEqual(validate(snapshot).active, active)
})

test('一次跨到 40 级，每级都能存档续选，仅普通属性允许重复且不更换技能', () => {
  let run: Run = start(710)
  run.slots[0] = make(run, 0, { quality: 0 })
  const xp = 26 + 36 * 20 + 13
  feed(run, xp)
  assert.equal(run.slots[0]!.l, 40)
  assert.equal(run.slots[0]!.xp, 13)
  assert.equal(run.evolution!.choices.length, 2)
  evolve(run, 1)
  for (let level = 3; level <= 40; level++) {
    const g: Gem = run.slots[0]!
    const options: Trait[] = run.evolution!.choices
    assert.equal(options.length, 3)
    assert.equal(run.evolution!.level, level)
    assert.equal(g.aff.length, level - 1)
    assert.equal(skill(g), '追踪火弹')
    assert.equal(new Set(options.map((a) => a.kind)).size, 3)
    const known = new Set(g.aff.map((a) => a.kind))
    for (const a of options) {
      if (known.has(a.kind)) {
        assert.ok(a.q === 0 && a.kind !== 13)
      }
    }
    const restored: Run = validate(structuredClone({ ...empty(), active: run })).active!
    assert.deepEqual(restored, run)
    assert.throws(() => depart(restored))
    assert.throws(() => merge(restored, g.id, [g.id]))
    evolve(restored, 0)
    run = restored
  }
  const top = run.slots[0]!
  assert.equal(top.aff.length, 40)
  assert.ok(new Set(top.aff.map((a) => a.kind)).size <= 22)
  assert.ok(top.aff.every(validTrait))
  assert.equal(run.evolution, undefined)
  assert.equal(costFor(top.l), 20)
  assert.equal(yieldXP(top) + lossXP(top), xp + 1 + feedBonus(top))
  assert.ok(Number.isFinite(build(run, top).base))
  assert.ok(build(run, top).interval > 0)
  assert.deepEqual(growth(top, 20_000_007), { l: 1_000_041, xp: 0 })
  depart(run)
  validate({ ...empty(), active: run })
})

test('已有四级增幅按原攻击力迁移，含不足一级的半档，不重抽旧技能或词条', () => {
  const old = pendingRun()
  evolve(old, 1)
  feed(old, 6)
  evolve(old, 0)
  old.elementVersion = 3
  old.slots[0]!.aff = [0, 1, 2].map(legacyTrait)
  old.slots[0]!.l = 4
  const before = build(old, old.slots[0]!).base
  for (const xp of [0, 9, 10, 19, 20, 37, 128]) {
    old.slots[0]!.xp = xp
    old.phase = 'fight'
    const saved = validate(structuredClone({ ...empty(), active: old })).active!
    const gem = saved.slots[0]!
    assert.equal(gem.l, 4 + Math.floor(xp / 20))
    assert.equal(gem.xp, xp % 20)
    assert.deepEqual(gem.aff, [0, 1, 2].map(retained))
    assert.equal(saved.evolution, undefined)
    assert.deepEqual(saved.rng, old.rng)
    assert.ok(Math.abs(build(saved, gem).base / before - (1 + 0.05 * Math.floor(xp / 10))) < 1e-10)
    assert.deepEqual(validate(structuredClone({ ...empty(), active: saved })).active, saved)
    saved.phase = 'prep'
    feed(saved, 20 - gem.xp)
    assert.equal(gem.legacyHalf, undefined)
    assert.equal(saved.evolution!.level, gem.l)
    validate(structuredClone({ ...empty(), active: saved }))
    evolve(saved, 2)
    assert.equal(saved.evolution, undefined)
    assert.equal(gem.aff.length, 4)
    validate({ ...empty(), active: saved })
  }
})

test('旧版已投入四级、停在三级铭刻时保留候选，接续四级选择，拒绝篡改选择进度', () => {
  const old = pendingRun()
  evolve(old, 0)
  feed(old, 24)
  old.elementVersion = 3
  old.slots[0]!.aff = [0, 1].map(legacyTrait)
  old.evolution!.choices = [legacyTrait(2), legacyTrait(3), legacyTrait(5)]
  delete old.evolution!.level
  const saved = validate(structuredClone({ ...empty(), active: old })).active!
  assert.equal(saved.evolution!.level, 3)
  assert.deepEqual(saved.evolution!.choices, [retained(2), retained(3), { ...legacyTrait(5), v: 1 }])
  assert.deepEqual(saved.rng, old.rng)
  evolve(saved, 2)
  assert.equal(saved.evolution!.level, 4)
  for (const level of [2, 3, 5, 3.5, NaN, Infinity]) {
    const invalid = structuredClone(saved)
    invalid.evolution!.level = level
    assert.throws(() => validate({ ...empty(), active: invalid }), /进化|成长/)
  }
  evolve(saved, 1)
  assert.equal(saved.evolution, undefined)
  assert.equal(saved.slots[0]!.aff.length, 4)
})

test('旧对局不能被直接覆盖，确认后按已完成波次发放一次，并保留战役进度', () => {
  const p = empty()
  p.active = start(32, 'old', 'campaign', 5)
  p.active.done = 13
  p.active.cards = ['Q2']
  p.crystal = 30
  p.clearedDifficulties = [0, 1, 2, 3, 4]
  Reflect.deleteProperty(p.active, 'elementVersion')
  assert.deepEqual(validate(structuredClone(p)), p)
  const next = { ...structuredClone(p), rev: 1, receipt: 'settled' }
  assert.throws(() => verifyWrite(p, { ...next, active: start(733) }), /结算旧版/)
  assert.throws(() => verifyWrite(p, { ...next, active: null }), /结算旧版/)
  end(next, '放弃', 100)
  assert.throws(() => verifyWrite(p, { ...next, crystal: p.crystal }), /结算旧版/)
  assert.ok(verifyWrite(p, next))
  assert.equal(verifyWrite(next, next), false)
  assert.equal(next.crystal, 30 + crystals(13))
  assert.equal(next.grants.old, crystals(13))
  assert.deepEqual(next.clearedDifficulties, p.clearedDifficulties)
  assert.deepEqual(next.reports[0]!.cardNames, ['命运馈赠'])
})

test('升级旧数据库只读取原档，保留水晶和已完成波次，直到玩家确认', async () => {
  const legacy = { ...empty(), version: 1, crystal: 22, active: start(80) }
  legacy.active.done = 4
  Reflect.deleteProperty(legacy, 'tutorialSeen')
  Reflect.deleteProperty(legacy, 'clearedDifficulties')
  Reflect.deleteProperty(legacy.active, 'elementVersion')
  const readOnlyDatabase = {
    objectStoreNames: { contains: (name: string) => name === 'save' },
    transaction(name: string, mode: string) {
      assert.equal(name, 'save')
      assert.equal(mode, 'readonly')
      const get = { result: structuredClone(legacy), onsuccess: () => {} }
      const tx = {
        objectStore: () => ({ get: () => get }),
        oncomplete: () => {},
      }
      queueMicrotask(() => {
        get.onsuccess()
        tx.oncomplete()
      })
      return tx
    },
    close() {},
  }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB')
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    value: {
      open() {
        const request = {
          result: readOnlyDatabase,
          transaction: { objectStore: () => ({ delete: () => assert.fail('升级不得清档') }) },
          onupgradeneeded: () => {},
          onsuccess: () => {},
        }
        queueMicrotask(() => {
          request.onupgradeneeded()
          request.onsuccess()
        })
        return request
      },
    },
  })
  try {
    const store = await openStore()
    const result = await store.read()
    store.close()
    assert.equal(result.version, 2)
    assert.equal(result.crystal, 22)
    assert.deepEqual(result.active, legacy.active)
    assert.equal(legacy.version, 1)
  } finally {
    if (before) Object.defineProperty(globalThis, 'indexedDB', before)
    else Reflect.deleteProperty(globalThis, 'indexedDB')
  }
})

test('四版仓库、出战、掉落和候选的全体词条转为伤害，保留已叠加的层数并处理选项冲突', () => {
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
  g.aff = Array.from({ length: 13 }, (_, kind) => kind === 4 ? legacy() : legacyTrait(kind))
  g.aff.push(legacy())
  old.evolution = { id: g.id, level: 15, choices: [legacy(), legacyTrait(0), legacyTrait(8)] }
  const load = () => validate(structuredClone({ ...empty(), active: old })).active!
  const run = load()
  assert.deepEqual(run.rng, old.rng)
  assert.equal(run.elementVersion, 6)
  for (const x of [run.slots[0]!.aff[4], run.bag[0]!.aff[0], run.tray[0]!.aff[0], run.evolution!.choices[0]])
    assert.ok(x && x.kind === 0 && validTrait(x))
  assert.equal(new Set(run.evolution!.choices.map((a) => a.kind)).size, 3)
  evolve(run, 0)
  assert.equal(run.slots[0]!.aff.filter((a) => a.kind === 0).length, 4)
  run.tray[0]!.l = 4
  run.tray[0]!.xp = 3
  merge(run, g.id, [drop.id])
  assert.ok(run.evolution!.choices.every(validTrait))
  assert.deepEqual(validate(structuredClone({ ...empty(), active: run })).active, run)
  old.elementVersion = 5
  assert.throws(load, /进化|成长/)
})

test('五版所有旧词条原位转换，保留成长、锁定和待选，不推进战斗或掉落随机数', () => {
  const old = start(731)
  old.elementVersion = 5
  for (let kind = 0; kind < 27; kind++) {
    const g = make(old, kind % 6)
    g.aff = [legacyTrait(kind)]
    old.bag[kind] = g
  }
  const peer = old.slots[1] = make(old, 1, { quality: 0 })
  Object.assign(peer, { l: 2, evolution: 0, aff: [16, 6].map(legacyTrait) })
  syncForm(peer)
  const g = old.slots[0] = make(old, 3, { quality: 2 })
  Object.assign(g, { l: 7, xp: 19, evolution: 1, lock: true, aff: [18, 19, 20, 25, 26, 15].map(legacyTrait) })
  syncForm(g)
  old.evolution = { id: g.id, level: 7, choices: [legacyTrait(17), legacyTrait(23), legacyTrait(11)] }
  const load = () => validate(structuredClone({ ...empty(), active: old })).active!
  const run = load()
  assert.deepEqual(run, load())
  assert.equal(run.elementVersion, 6)
  assert.deepEqual(run.rng, old.rng)
  assert.ok(run.bag.every((el) => !el || el.aff.every(validTrait)))
  assert.deepEqual(run.slots[1]!.aff[1], { kind: 6, q: 1, bind: -1, v: 40 })
  assert.deepEqual(run.bag[10]!.aff, [{ kind: 10, q: 2, bind: -1, v: 180, p: 50 }])
  assert.deepEqual(run.bag[11]!.aff, [{ kind: 11, q: 3, bind: -1, v: 25 }])
  assert.equal(feedBonus(run.bag[15]!), 2)
  assert.equal(run.bag[15]!.aff[0]!.q, 1)
  const fresh = run.slots[0]!
  assert.deepEqual({ ...fresh, aff: [] }, { ...g, aff: [] })
  assert.equal(fresh.aff.length, g.aff.length)
  assert.equal(fresh.aff.filter((a) => a.kind === 18).length, 1)
  assert.equal(new Set(run.evolution!.choices.map((a) => a.kind)).size, 3)
  assert.deepEqual(validate(structuredClone({ ...empty(), active: run })).active, run)
  evolve(run, 1)
  assert.equal(fresh.aff.length, 7)
  assert.deepEqual(validate(structuredClone({ ...empty(), active: run })).active, run)
  old.bag[15]!.aff[0]!.q = 0
  assert.throws(load, /成长/)
  old.bag[15]!.aff[0]!.q = 2
  old.evolution.choices[0] = legacyTrait(20)
  assert.throws(load, /进化/)
})

test('六版只接受合法浮动值，普通可重复，已持有必定效果不能再选概率', () => {
  const active = pendingRun()
  const owner = active.slots[0]!
  owner.aff = [retained(0)]
  active.evolution!.choices = [rolledTrait(0, (n) => n - 1), rolledTrait(10, () => 0)]
  const load = () => validate(structuredClone({ ...empty(), active })).active!
  assert.deepEqual(load(), active)
  for (const broken of [
    { ...retained(0), v: 7 }, { ...retained(0), v: 8.5 }, legacyTrait(0),
    { ...rolledTrait(18, () => 0), v: 0.155 }, { ...rolledTrait(10, () => 0), p: 51 },
    { ...rolledTrait(19, () => 0), v: 100 }, { ...retained(0), p: 40 },
  ]) {
    owner.aff = [broken]
    assert.throws(load, /成长/)
  }
  owner.aff = [rolledTrait(20, () => 0)]
  active.evolution!.choices[0] = rolledTrait(4, () => 0)
  assert.throws(load, /进化/)
  owner.aff = [rolledTrait(11, () => 0)]
  active.evolution!.choices[0] = rolledTrait(2, () => 0)
  assert.throws(load, /进化/)
  owner.aff = [retained(2)]
  active.evolution!.choices[0] = rolledTrait(11, () => 0)
  assert.deepEqual(load(), active)
  active.evolution!.choices[0].v = 100
  assert.throws(load, /进化/)
})
