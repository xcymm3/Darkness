import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, threats } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'
import { sampleRate, score, synth, SoundBank, type Cue } from '../../src/game/sound.ts'
import { createHash } from 'node:crypto'

test('每段音效的信号都不同，无削波、无静音、首尾平滑', () => {
  const hashes = new Set<string>()
  for (const id of Object.keys(score) as Cue[]) {
    const pcm = synth(id)
    const peak = pcm.reduce((a, v) => Math.max(a, Math.abs(v)), 0)
    assert.ok(peak > 0.01 && peak < 1, id)
    assert.equal(pcm[0], 0)
    assert.ok(Math.abs(pcm.at(-1)!) < 0.001, id)
    hashes.add(createHash('sha256').update(pcm).digest('hex'))
  }
  assert.equal(hashes.size, Object.keys(score).length)
})

test('拾取声在下次可播放前已淡出大部分能量', () => {
  const samples = synth('coin')
  const tail = samples.subarray(Math.round(0.12 * sampleRate))
  assert.ok(samples.length <= 0.19 * sampleRate)
  assert.ok(tail.every(v => Math.abs(v) < 0.005))
})

test('连续命中和拾取限流、连拾轻微变调、转轮只循环一份，静音和退出清理声音', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')
  const playing = new Set<object>()
  const rates: number[] = []
  let muted = false,
    closed = false,
    time = 0
  class AudioStub {
    state = 'running'
    get currentTime() {
      return time
    }
    createDynamicsCompressor() {
      return { threshold: { value: 0 }, ratio: { value: 0 }, connect() {} }
    }
    createGain() {
      return {
        gain: { value: 0, setValueAtTime() {}, cancelScheduledValues() {} },
        context: this,
        connect() {},
        disconnect() {},
      }
    }
    createBuffer(_: number, n: number) {
      return { getChannelData: () => new Float32Array(n) }
    }
    createBufferSource() {
      return {
        playbackRate: { value: 0 },
        connect() {},
        disconnect() {},
        start() {
          rates.push(this.playbackRate.value)
          playing.add(this)
        },
        stop() {
          playing.delete(this)
        },
      }
    }
    async close() {
      closed = true
    }
  }
  try {
    Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: AudioStub })
    const bank = new SoundBank(() => muted)
    bank.mix(100, 0)
    bank.play('hit')
    assert.equal(playing.size, 0)
    bank.unlock()
    for (let i = 0; i < 30; i++) {
      bank.play('spool')
      bank.play('hit')
    }
    assert.equal(playing.size, 2)
    bank.stopRoll()
    assert.equal(playing.size, 1)
    time += 0.09
    bank.play('hit')
    assert.equal(playing.size, 2)
    muted = true
    bank.hush()
    bank.play('win')
    assert.equal(playing.size, 0)
    muted = false
    bank.play('spool')
    assert.equal(playing.size, 1)
    rates.length = 0
    for (time of [1, 1.05, 1.11, 1.13, 1.26, 2]) bank.play('coin')
    assert.equal(rates.length, 4)
    assert.equal(rates[0], 1)
    assert.equal(rates[3], 1)
    assert.notEqual(rates[1], rates[2])
    assert.ok(rates.every(rate => rate >= 0.96 && rate <= 1.04))
    bank.dispose()
    assert.equal(playing.size, 0)
    assert.ok(closed)
  } finally {
    if (before) Object.defineProperty(globalThis, 'AudioContext', before)
    else Reflect.deleteProperty(globalThis, 'AudioContext')
  }
})

function fight(done = 0) {
  const s = start(765)
  s.done = done
  s.slots[0] = make(s, 0, { route: -1 })
  const b = new Battle(s)
  b.cues = new Set()
  b.schedule = []
  b.cool[0] = 100
  return b
}
const cast = (b: Battle) => ({ slot: 0, b: b.builds[0]!, n: 1, round: 1 })

test('击杀只产生一次碎片、音效和战利品，宝箱使用独立提示', () => {
  const b = fight(),
    e = b.spawn(1, { x: 720, y: 344 })
  b.damage(e, 1, cast(b))
  assert.deepEqual(b.cues, new Set(['cinder']))
  for (let i = 0; i < 3; i++) b.damage(e, e.max, cast(b))
  assert.ok(b.cues?.has('kill'))
  assert.equal(b.visuals.filter((v) => v.style === 'death').length, 1)
  assert.equal(b.coins.length, 1)
  b.cues?.clear()
  b.damage(b.spawn(10, e), 100, cast(b))
  assert.ok(b.cues?.has('chest') && !b.cues.has('kill'))
})

test('蓄力后衔接冲锋、箭矢和自爆，全身移出预警圈不会受到自爆伤害', () => {
  for (const [k, kind, cue] of [
    [3, '冲锋', 'lunge'],
    [4, '瞄准', 'bow'],
    [5, '自爆', 'quake'],
  ] as const) {
    const b = fight()
    const e = b.spawn(k, { x: b.player.x + threats.mushroom + 11, y: b.player.y })
    b.warn(e, kind, 1, k === 3 ? 200 : 0)
    assert.ok(b.cues?.has('warn'))
    b.time = 1
    b.enemy(e)
    assert.ok(b.cues?.has(cue))
    assert.equal(b.incoming, 0)
    if (k === 3) assert.ok(e.dash)
    if (k === 4) assert.equal(b.shots.length, 1)
    if (k === 5) assert.ok(b.visuals.some((v) => v.style === 'bloom' && v.r === threats.mushroom))
  }
})

test('庭主转阶段只触发一次，缺月内圈、缺口与外侧安全，危险区正确结算', () => {
  for (const [x, damage] of [
    [0, 0],
    [-threats.inner + 1, 120],
    [70, 0],
    [-70, 120],
    [-threats.outer - 1, 120],
    [-threats.outer - 11, 0],
  ] as const) {
    const b = fight(9),
      e = b.boss!
    b.damage(e, e.max / 2, cast(b))
    assert.ok(b.second && b.cues?.has('eclipse'))
    b.cues?.clear()
    b.damage(e, 1, cast(b))
    assert.ok(!b.cues?.has('eclipse'))
    b.warn(e, '缺月', 1.4)
    b.player.x += x
    b.time = 1.4
    b.enemy(e)
    assert.equal(b.incoming, damage)
    assert.ok(b.cues?.has('quake') && b.visuals.some((v) => v.style === 'crescent'))
    b.damage(e, e.max, cast(b))
    b.advance(0, 0)
    assert.ok(b.over && b.win && !b.cues?.has('kill'))
  }
})
