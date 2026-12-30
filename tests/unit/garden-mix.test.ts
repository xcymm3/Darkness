import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { Battle, type Fx } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'
import { casting, impacts, priority, signature } from '../../src/game/sound.ts'
import { Music, sceneTheme, themes } from '../../src/game/music.ts'
import { groupHits } from '../../src/game/impact-feedback.ts'

test('六段配乐由页面和实际首领选择，Craft 与 Web 指向同一文件', () => {
  assert.equal(sceneTheme('home'), 'menu')
  assert.equal(sceneTheme('report'), 'afterglow')
  assert.equal(sceneTheme('history'), 'afterglow')
  for (const page of ['prep', 'party', 'choose']) assert.equal(sceneTheme(page), 'tarot')
  assert.equal(sceneTheme('battle', 19), 'garden')
  assert.equal(sceneTheme('battle', 3, true), 'eclipse')
  assert.equal(sceneTheme('battle', 10, true), 'eclipse')
  assert.equal(sceneTheme('battle', 20, true), 'empress')
  const files = JSON.parse(readFileSync('craft/darkness/configs/assets.json', 'utf8'))
  for (const k of themes) {
    const path = 'moon/dusk-' + k + '.mp3'
    assert.equal(files['dusk-' + k], 'assets/' + path)
    const song = readFileSync('public/' + path)
    assert.ok(song.length > 300000 && song.length < 1000000)
    assert.ok(song[0] === 255 || song.toString('ascii', 0, 3) === 'ID3')
  }
})

test('配乐按需加载，已过期的网络响应不会覆盖当前场景，切后台立即停止', async (t) => {
  const requests: string[] = [],
    starts: string[] = [],
    ends: number[] = []
  const controllers: (() => void)[] = []
  let nextName = ''
  t.mock.method(globalThis, 'fetch', (key: string) => {
    requests.push(key)
    return new Promise((resolve) =>
      controllers.push(() =>
        resolve({
          ok: true,
          arrayBuffer: async () => {
            nextName = key
            return new ArrayBuffer(0)
          },
        }),
      ),
    )
  })
  const gain = {
    value: 0,
    cancelScheduledValues() {},
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    setTargetAtTime() {},
  }
  const fake = {
    currentTime: 0,
    createGain() {
      return { context: this, gain: { ...gain }, connect() {}, disconnect() {} }
    },
    async decodeAudioData() {
      return { duration: 40, name: nextName }
    },
    createBufferSource() {
      return {
        context: this,
        buffer: { name: '' },
        loop: false,
        connect() {},
        disconnect() {},
        start() {
          assert.ok(this.loop)
          starts.push(this.buffer.name)
        },
        stop(at: number) {
          ends.push(at)
        },
      }
    },
  }
  const bank = new Music((k) => k)
  const attach = () => bank.attach(fake as unknown as AudioContext, {} as AudioNode)
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve))
  bank.scene('menu')
  assert.equal(requests.length, 0)
  attach()
  attach()
  bank.scene('garden')
  controllers[1]!()
  await flush()
  controllers[0]!()
  await flush()
  assert.deepEqual(starts, ['dusk-garden'])
  bank.scene('tarot')
  controllers[2]!()
  await flush()
  assert.deepEqual(starts, ['dusk-garden', 'dusk-tarot'])
  fake.currentTime = 3
  bank.scene('garden')
  await flush()
  assert.equal(requests.length, 3)
  bank.hush()
  assert.deepEqual(ends, [0.8, 3.8, 3])
  bank.scene('empress')
  assert.equal(requests.length, 3)
  bank.levelTo(0, false)
  attach()
  assert.equal(requests.length, 3)
  bank.levelTo(0.35, false)
  assert.equal(requests.length, 4)
  bank.dispose()
  controllers[3]!()
  await flush()
  assert.equal(starts.length, 3)
})

test('六系有独立起手、命中和传奇声音，玩家受伤和危险优先', () => {
  assert.equal(new Set([...casting, ...impacts, ...signature]).size, 18)
  assert.ok(priority('harm') > priority('royalWarn'))
  assert.ok(priority('royalWarn') > priority('eliteWarn'))
  for (let i = 0; i < 6; i++) {
    assert.ok(priority('eliteWarn') > priority(signature[i]!))
    assert.ok(priority(signature[i]!) > priority(casting[i]!))
    assert.ok(priority(casting[i]!) > priority(impacts[i]!))
    const s = start(215)
    s.slots[0] = make(s, i, { quality: 3 })
    const b = new Battle(s)
    b.schedule = []
    b.mobs = []
    b.cues = new Set()
    const e = b.spawn(1, { x: b.player.x + 28, y: b.player.y + 4 })
    e.hp = e.max = 5000
    for (let j = 0; j < 140; j++) b.advance(0, 0, true)
    assert.ok(b.cues.has(signature[i]!), signature[i])
    assert.ok(b.cues.has(impacts[i]!), impacts[i])
  }
})

test('按敌人合并短时命中，保留暴击和首领优先级，不改伤害与独立记录', () => {
  const hit = (id: number, start: number, damage: number, crit = false, boss = false): Fx => ({
    x: 92,
    y: 82,
    start,
    end: start + 0.44,
    r: 0,
    type: 0,
    style: 'number',
    popup: { id, damage, crit, boss },
  })
  const hits = [
    hit(1, 0.01, 5),
    hit(2, 0.02, 9),
    hit(1, 0.12, 3, true),
    hit(3, 0.14, 7, false, true),
    hit(1, 0.34, 4),
  ]
  const before = structuredClone(hits)
  assert.deepEqual(
    groupHits(hits).map(({ id, total, crit }) => [id, total, crit]),
    [
      [3, 7, false],
      [1, 3, true],
      [1, 4, false],
      [2, 9, false],
      [1, 5, false],
    ],
  )
  assert.deepEqual(hits, before)
})

test('连续接触合并实际扣血，教学锁血不产生虚假伤害', () => {
  for (const guided of [false, true]) {
    const s = start(78, 'damage', guided ? 'prologue' : 'campaign', 0)
    const b = new Battle(s)
    b.schedule = []
    b.mobs = []
    const e = b.spawn(0, b.player)
    e.speed = 0
    b.hp = 25
    for (let i = 0; i < 12; i++) b.advance(0, 0)
    assert.deepEqual(b.suffered, { time: 0.116666, amount: 24 })
    for (let i = 0; i < 6; i++) b.advance(0, 0)
    assert.equal(b.suffered?.amount, guided ? 26 : 27)
  }
})
