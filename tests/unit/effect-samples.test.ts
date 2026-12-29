import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { samples, effectsEnd } from '../../src/game/effect-samples.ts'
import { REWARD_MS } from '../../src/game/reading.ts'
import { score, SoundBank, type Cue } from '../../src/game/sound.ts'

test('音效片段覆盖全部事件，预留编码间隔，转轮奖励和首领登场遵守演出时长', () => {
  const slots = JSON.parse(readFileSync('craft/darkness/configs/assets.json', 'utf8'))
  assert.equal(slots['dusk-effects'], 'assets/moon/dusk-effects.mp3')
  const mp3 = readFileSync('public/moon/dusk-effects.mp3')
  assert.ok(mp3.length < 700_000 && mp3.length > (effectsEnd * 96) / 8)
  assert.ok(mp3[0] === 255 || mp3.toString('ascii', 0, 3) === 'ID3')
  assert.deepEqual(Object.keys(samples).sort(), Object.keys(score).sort())
  let end = 0
  for (const [name, [start, duration]] of Object.entries(samples)) {
    assert.ok(start - end >= 48 && duration > 0, name)
    if (name.startsWith('win')) assert.ok(duration <= REWARD_MS, name)
    end = start + duration
  }
  assert.ok(samples.coin[1] <= 120)
  assert.ok(samples.boss[1] <= 2950 && samples.empressIntro[1] <= 3550)
  assert.ok(samples.bossQuick[1] <= 1300 && samples.empressQuick[1] <= 1300)
})

test('音效独立于配乐按需解码，过期请求不重播，登场和转轮使用正确区段', async (t) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'AudioContext', before)
    else Reflect.deleteProperty(globalThis, 'AudioContext')
  })
  const requests: { path: string; signal: AbortSignal; finish: () => void }[] = []
  t.mock.method(globalThis, 'fetch', (path: string, { signal }: RequestInit) =>
    new Promise((resolve) => {
      requests.push({ path, signal: signal!, finish: () => resolve(new Response(new ArrayBuffer(1))) })
    }),
  )
  const starts: number[][] = []
  let decodes = 0
  let stopped = 0
  class Context {
    currentTime = 0
    state = 'running'
    createDynamicsCompressor() {
      return { threshold: {}, ratio: {}, connect() {} }
    }
    createGain() {
      return {
        context: this,
        gain: { setTargetAtTime() {}, setValueAtTime() {}, cancelScheduledValues() {} },
        connect() {},
        disconnect() {},
      }
    }
    async decodeAudioData() {
      decodes++
      return { duration: 48.712 }
    }
    createBuffer(_: number, length: number) {
      return { getChannelData: () => new Float32Array(length) }
    }
    createBufferSource() {
      return {
        playbackRate: {},
        loop: false,
        loopEnd: 0,
        connect() {},
        disconnect() {},
        start(...args: number[]) {
          starts.push(this.loop ? [...args, this.loopEnd] : args)
        },
        stop() {
          stopped++
        },
      }
    }
    async close() {}
  }
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context })
  const bank = new SoundBank(() => false, (k) => 'craft/' + k)
  const next = () => new Promise<void>((resolve) => setImmediate(resolve))
  bank.mix(0, 0)
  bank.unlock()
  bank.play('warn')
  assert.equal(requests.length, 0)
  bank.mix(90, 0)
  bank.unlock()
  assert.equal(requests.length, 1)
  assert.equal(requests[0]!.path, 'craft/dusk-effects')
  bank.play('tap')
  assert.deepEqual(starts, [[]]) // instant fallback
  bank.hush()
  assert.ok(requests[0]!.signal.aborted)
  bank.unlock()
  requests[1]!.finish()
  await next()
  requests[0]!.finish()
  await next()
  assert.equal(decodes, 1)
  assert.equal(starts.length, 1)
  bank.arrival(3, false)
  bank.arrival(10, true)
  bank.arrival(20, false)
  bank.arrival(20, true)
  bank.play('spool')
  bank.play('spool')
  const slice = (cue: Cue) => [0, samples[cue][0] / 1000, samples[cue][1] / 1000]
  assert.deepEqual(starts.slice(1), [
    slice('boss'),
    slice('bossQuick'),
    slice('empressIntro'),
    slice('empressQuick'),
    [0, samples.spool[0] / 1000, (samples.spool[0] + samples.spool[1]) / 1000],
  ])
  bank.mix(0, 0)
  assert.equal(stopped, starts.length)
  bank.mix(90, 0)
  bank.play('skill')
  assert.deepEqual(starts.at(-1), slice('skill'))
  assert.equal(requests.length, 2)
  bank.dispose()
})
