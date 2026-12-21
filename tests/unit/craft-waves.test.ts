import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWaveCounter, BOARD_KEY } from '../../craft/darkness/src/waveCounter.ts'

const tick = () => new Promise<void>((resolve) => setImmediate(resolve))
function fixture(ready = true, report = async () => ({ result: 'OK' })) {
  let listener: (() => void) | undefined
  let session = 1
  const deltas: number[] = []
  const counter = createWaveCounter({
    isReady: () => ready,
    getSessionId: () => session,
    on(event, fn) {
      assert.equal(event, 'state-change')
      listener = fn
      return () => { listener = undefined }
    },
  }, {
    configure(...args) {
      assert.deepEqual(args, ['desc', 'ACCUMULATE', [0, 2147483647], BOARD_KEY,
        { type: 'comprehensive', period: 'all_time' }])
    },
    async report(score, name, callback, opts) {
      deltas.push(score)
      assert.deepEqual([name, callback, opts], [undefined, undefined,
        { boardKey: BOARD_KEY, period: 'all_time' }])
      return report()
    },
  })
  return { counter, deltas, activate(id = 1) { session = id; ready = true; listener?.() } }
}
function battle(wave = 1, win = true) {
  return { wave, win, run: { done: win ? wave : wave - 1 } }
}

test('Craft records participation once, never on menu or by replaying a report', async () => {
  const { counter, deltas } = fixture()
  counter.committed(battle())
  assert.deepEqual(deltas, [])
  const loss = battle(1, false)
  counter.enter(loss)
  counter.committed(loss)
  const stale = battle(3)
  counter.enter(stale)
  stale.run.done--
  counter.committed(stale)
  await tick()
  assert.deepEqual(deltas, [0])
})

test('Craft adds only committed wins across runs, including tutorial and final bosses', async () => {
  const { counter, deltas } = fixture()
  for (const wave of [1, 2, 3, 10, 1]) {
    const b = battle(wave)
    counter.enter(b)
    counter.committed(b)
    counter.committed(b)
    await tick()
  }
  assert.deepEqual(deltas, [0, 1, 1, 1, 1, 1])
})

test('Late Craft identity receives buffered wins or a first loss, never after disposal', async () => {
  for (const wins of [0, 2]) {
    const { counter, deltas, activate } = fixture(false)
    for (let i = 0; i <= wins; i++) {
      const b = battle(i + 1, i < wins)
      counter.enter(b)
      counter.committed(b)
    }
    assert.deepEqual(deltas, [])
    activate()
    activate()
    await tick()
    assert.deepEqual(deltas, [wins])
    counter.dispose()
    activate(2)
    counter.enter(battle())
    assert.deepEqual(deltas, [wins])
  }
})

test('A changed Craft account cannot inherit the current wave', async () => {
  const { counter, deltas, activate } = fixture()
  const b = battle()
  counter.enter(b)
  activate(2)
  counter.committed(b)
  counter.enter(battle(2))
  await tick()
  assert.deepEqual(deltas, [0, 0])
})

test('Unconfirmed additive reports are never resent and later waves can still score', async () => {
  let count = 0
  const { counter, deltas, activate } = fixture(true, async () => {
    if (++count === 2) throw new Error('timeout')
    return { result: count === 3 ? 'REJECTED' : 'OK' }
  })
  for (let i = 1; i <= 3; i++) {
    const b = battle(i)
    counter.enter(b)
    counter.committed(b)
    await tick()
    activate()
  }
  assert.deepEqual(deltas, [0, 1, 1, 1])
})
