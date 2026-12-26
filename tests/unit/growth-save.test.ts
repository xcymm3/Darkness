import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crystals, empty, end, make, skill, start, type Run } from '../../src/game/state.ts'
import { evolve, merge } from '../../src/game/prep.ts'
import { openStore, validate, verifyWrite } from '../../src/game/save.ts'

function pendingRun() {
  const run = start(19)
  run.slots[0] = make(run, 0, { quality: 0 })
  run.tray.push(make(run, 0), make(run, 1))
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
      s.evolution!.choices[0].q = 3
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

test('新档拒绝元素编号回退、跨容器重号、未声明形态或与品质分支冲突的形态', () => {
  const active = pendingRun()
  evolve(active, 1)
  active.slots[0]!.l = 4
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
