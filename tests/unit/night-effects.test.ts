import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { start } from '../../src/game/state.ts'
import { danger, drawFoe, bossPose } from '../../src/game/actors.ts'
import { arrowAngles, bellRadius } from '../../src/game/elites.ts'
import { fieldHit, type Field } from '../../src/game/encounters.ts'
import { drawField, eliteSigns, hostileShot } from '../../src/game/night-effects.ts'
import { paint, type Atlas } from '../../src/game/paint.ts'

Object.assign(globalThis, { Path2D })
function stage() {
  const canvas = createCanvas(320, 320)
  const ctx = canvas.getContext('2d')
  const g = ctx as unknown as CanvasRenderingContext2D
  g.translate(160, 160)
  return {
    g,
    at: (x: number, y: number) => [...ctx.getImageData(160 + x, 160 + y, 1, 1).data],
    clear: () => g.clearRect(-160, -160, 320, 320),
  }
}

function seal(shape: Field['shape']): Field {
  return {
    x: 0,
    y: 0,
    shape,
    r: 100,
    inner: 42,
    theta: Math.PI / 4,
    spokes: [0, Math.PI / 2, -Math.PI / 2],
    name: '测试',
    start: 1,
    end: 2,
    palette: 'star',
  }
}

test('星裁按判定角度转动，双层圆环、落月和余烬的安全区不着色', () => {
  const { g, at, clear } = stage()
  for (const reduced of [false, true]) {
    clear()
    drawField(g, seal('cross'), 1.5, reduced)
    assert.ok(at(55, 55)[3])
    assert.ok(at(-55, -55)[3])
    assert.equal(at(60, 0)[3], 0)
    clear()
    drawField(g, seal('ring'), 1.5, reduced)
    assert.equal(at(29, 0)[3], 0)
    assert.ok(at(48, 0)[3])
    assert.ok(at(95, 0)[3])
    assert.equal(at(106, 0)[3], 0)
    for (const shape of ['disk', 'embers'] as const) {
      clear()
      drawField(g, seal(shape), 1.5, reduced)
      assert.ok(at(0, 0)[3])
      assert.ok(at(-92, 0)[3])
      assert.equal(at(105, 0)[3], 0)
    }
  }
})

test('弹幕预警保留真实缺口，爆发只在结算后显示，特殊施法不会重画原招式预警', () => {
  const { g, at, clear } = stage()
  const f = seal('fan')
  drawField(g, f, 0.5, false)
  assert.equal(at(30, 0)[3], 0)
  drawField(g, f, 1.5, false)
  assert.ok(at(30, 0)[3])
  assert.equal(at(-30, 0)[3], 0)
  clear()
  drawField(g, seal('disk'), 1.8, false, true)
  drawField(g, seal('disk'), 2, false)
  assert.equal(at(30, 0)[3], 0)
  drawField(g, seal('disk'), 2.14, false, true)
  assert.ok(at(30, 0)[3])
  clear()
  const b = new Battle(start(702))
  const e = b.spawn(8, { x: 0, y: 0 })
  e.warn = { x: 0, y: 0, start: 0, end: 1, kind: '落月', theta: 0, length: 0, cast: '连环落月' }
  danger(g, e, 0.5)
  assert.equal(at(0, 0)[3], 0)
})

test('精英三发箭的角度和渲染一致，苔甲卫护盾破裂后撤销金色护甲提示', () => {
  const { g, at, clear } = stage()
  const b = new Battle(start(703))
  const e = b.spawn(4, { x: 600, y: 320 })
  e.x = e.y = 0
  e.elite = true
  e.warn = { x: 0, y: 0, kind: '瞄准', length: 0, theta: 0, start: 0, end: 1 }
  e.x = -21 // Firing origin remains the position locked in at draw time.
  eliteSigns(g, e, 0.5)
  e.x = 0
  for (const angle of arrowAngles(0, true))
    assert.ok(at(Math.floor(45 * Math.cos(angle)), Math.floor(45 * Math.sin(angle)))[3])
  assert.equal(at(45, 22)[3], 0)
  clear()
  e.k = 2
  e.ward = e.max * 0.25
  eliteSigns(g, e, 0)
  assert.ok(at(22, 0)[3])
  clear()
  e.ward = 0
  eliteSigns(g, e, 0)
  assert.equal(at(22, 0)[3], 0)
  assert.equal(bellRadius(e), 140)
})

test('永夜改变场地色调，密集技能不遮挡敌方弹心，绘制不推进战斗状态', () => {
  const canvas = createCanvas(640, 344)
  const ctx = canvas.getContext('2d')
  const brush = ctx as unknown as CanvasRenderingContext2D
  const art = { map: createCanvas(640, 344), down: createCanvas(1184, 1920) } as unknown as Atlas
  const sample = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
  const s = start(704, '704', 'campaign', 5)
  const early = new Battle(s)
  early.face = 0
  paint(brush, early, art)
  const before = sample(80, 90)
  ctx.clearRect(early.cam.x, early.cam.y, 640, 344)
  s.done = 10
  const b = new Battle(s)
  b.face = 0
  const origin = { x: b.cam.x + 185, y: b.cam.y + 189 }
  for (let i = 0; i < 80; i++) b.fx(origin, 0, 'blast', 34, 1, { form: 'ember' })
  b.shots.push({
    ...origin,
    t: 6,
    theta: 0,
    hostile: 'star',
    until: 3,
    speed: 100,
    target: null,
    apply: () => {},
  })
  const state = structuredClone(b.run)
  for (const reduced of [false, true]) {
    paint(brush, b, art, reduced)
    assert.notDeepEqual(sample(80, 90), before)
    const { g, at } = stage()
    hostileShot(g, 'star', b.time, reduced)
    assert.deepEqual(sample(185, 189), at(0, 0))
  }
  assert.deepEqual(b.run, state)
  assert.equal(b.shots.length, 1)
  assert.equal(b.visuals.length, 80)
})

test('月刃扩散、连环落月可跨阶段借用预警形状，前摇和释放仍用当前阶段的庭主动作', () => {
  const { g } = stage()
  for (const second of [false, true]) {
    const s = start(45, '45', 'campaign', 3)
    s.done = 9
    const b = new Battle(s)
    const boss = b.boss!
    b.second = second
    b.time = 14.5
    const kind = second ? '落月' : '缺月'
    const phase = second ? 2 : 1
    boss.warn = {
      x: 0,
      y: 0,
      kind,
      phase,
      start: 14,
      end: 15,
      theta: 0,
      length: 0,
      cast: second ? '连环落月' : '月刃扩散',
    }
    assert.equal(bossPose(boss, b).name, second ? 'cut' : 'moon')
    drawFoe(g, boss, b, false)
    boss.warn = null
    boss.release = { kind, phase, time: 15, theta: 0 }
    b.time = 15.15
    assert.equal(bossPose(boss, b).name, second ? 'cut' : 'moon')
    drawFoe(g, boss, b, false)
  }
})

test('残月领域沿用缺月开口，实际角度和内外圈范围与判伤相符', () => {
  const { g, at } = stage()
  const f = seal('crescent')
  drawField(g, f, 1.5, false)
  for (const [x, y, hit] of [
    [50, 50, false],
    [0, 0, false],
    [-50, -50, true],
    [0, -108, false],
  ] as const) {
    assert.equal(fieldHit(f, { x, y }), hit)
    assert.equal(at(x, y)[3]! > 0, hit)
  }
})
