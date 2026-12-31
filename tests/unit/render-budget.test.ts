import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { Client } from '../../src/game/client.ts'
import { canvasSize, drawMap } from '../../src/game/ground.ts'
import { paint, type Atlas } from '../../src/game/paint.ts'
import { DrawSample, FrameBudget, omitTrace, renderBudget } from '../../src/game/render-budget.ts'
import { make, start } from '../../src/game/state.ts'

test('战斗采样只统计实际绘制，跨暂停重计，短样本不推断帧率', () => {
  const sample = new DrawSample()
  for (let i = 0; i <= 50; i++) sample.record(1 + i * 40, .5, 3, 4, 47, 1600, 1)
  assert.match(sample.report, /第 4 波.*25 FPS · 50 帧 · 最大间隔 40 ms.*0.5 ms.*3.0 ms/)
  sample.reset()
  for (let i = 0; i <= 10; i++) sample.record(50000 + i * 200, .5, 5, 5, 30, 1280, 4)
  assert.match(sample.report, /第 5 波.*10 帧 · 最大间隔 200 ms/)
  assert.doesNotMatch(sample.report, /FPS|提交绘制/)
})
test('持续慢帧逐级收敛，短暂停顿和零散卡顿不误降，稳定窗口逐档恢复', () => {
  const b = new FrameBudget()
  const sample = (dt: number, count: number) => {
    for (let i = 0; i < count; i++) b.observe(dt)
  }
  for (let i = 0; i < 6; i++) {
    sample(16, 40)
    b.observe(160)
  }
  assert.equal(b.tier, 0)
  sample(32, 25)
  b.observe(0)
  sample(32, 25)
  b.observe(730)
  for (let tier = 1; tier <= 5; tier++) {
    sample(32, 25)
    assert.equal(b.tier, tier - 1)
    sample(32, 25)
    assert.equal(b.tier, tier)
  }
  sample(32, 250)
  assert.equal(b.tier, 5)
  b.observe(0)
  for (let tier = 5; tier > 0; tier--) {
    sample(16, 150)
    assert.equal(b.tier, tier)
    sample(16, 50)
    assert.equal(b.tier, tier - 1)
  }
})
test('手机持续慢帧优先减少战场像素，流畅时保留原分辨率，不改变威胁和伤害判定', () => {
  const b = new Battle(start(211))
  const widths = [0, 1, 2, 3, 4, 5].map(tier => {
    const cfg = renderBudget(b, { tier, mobile: true })
    return canvasSize(726, 390, 3, cfg.scale, cfg.maxWidth)[0]
  })
  assert.deepEqual(widths, [2178, 1600, 1600, 1280, 1280, 1280])
})
test('桌面战斗画布只在最后一档缩小，最窄仍为 1280，进阶先减残影再减飘字', () => {
  const b = new Battle(start(211))
  const sizes = [0, 1, 2, 3, 4, 5].map((tier) => renderBudget(b, { tier }))
  assert.deepEqual(
    sizes.map((x) => x.numberLimit),
    [18, 18, 18, 4, 4, 4],
  )
  for (const cfg of sizes) {
    const [w, h] = canvasSize(960, 516, 2, cfg.scale)
    assert.equal(w, cfg.tier === 5 ? 1440 : 1920)
    assert.equal(h! * 640, w! * 344)
    assert.deepEqual(canvasSize(568, 305.3, 2, cfg.scale), [1280, 688])
  }
  const p = b.player
  const impact = b.fx(p, 1, 'chip', 18, 1)!
  const spell = b.fx(p, 3, 'zone', 100, 1)!
  const hostile = b.fx(p, 6, 'burst', 50, 1)!
  assert.equal(omitTrace(impact, 1, 0.8, p), false)
  assert.equal(omitTrace(impact, 2, 0.8, p), true)
  assert.equal(omitTrace(impact, 3, 0.2, { x: p.x + 230, y: p.y }), false)
  assert.equal(omitTrace(impact, 4, 0.2, { x: p.x + 230, y: p.y }), true)
  assert.equal(omitTrace(spell, 5, 0.8, p), false)
  assert.equal(omitTrace(hostile, 5, 0.8, p), false)
})
test('己方透明度受用户上限与同屏负载共同限制，预警与敌弹不参与衰减', () => {
  const b = new Battle(start(618))
  assert.equal(renderBudget(b).opacity, 1)
  assert.equal(renderBudget(b, { skillOpacity: 35 }).opacity, 0.35)
  assert.equal(renderBudget(b, { skillOpacity: NaN }).opacity, 1)
  assert.equal(renderBudget(b, { damageNumbers: false }).damageNumbers, false)
  b.shots.push({ t: 6, x: 30, y: 30, until: 1, speed: 40, target: null, theta: 0, apply: () => {} })
  const alerted = renderBudget(b)
  assert.ok(alerted.opacity < 1)
  for (let i = 0; i < 120; i++) b.fx(b.player, 1, 'chip', 10, 1)
  const crowded = renderBudget(b)
  assert.ok(crowded.quiet && crowded.opacity < alerted.opacity && crowded.opacity > 0)
  assert.equal(crowded.numberLimit, 6)
  assert.equal(renderBudget(b, { skillOpacity: 50 }).opacity, crowded.opacity / 2)
  const hidden = renderBudget(b, { skillOpacity: 0, tier: 5 })
  assert.equal(hidden.opacity, 0)
  assert.deepEqual(hidden.enemyShots, b.shots)
})
test('离屏绘制实际改变己方风刃与护盾透明度，保留敌弹和主角原色，腰间不叠加判定标记', () => {
  Object.assign(globalThis, { Path2D })
  const b = new Battle(start(836))
  b.face = 0
  b.shield = 2
  const layer = createCanvas(640, 344)
  const ctx = layer.getContext('2d')
  const down = createCanvas(1184, 1920)
  const art = { map: createCanvas(640, 344), down } as unknown as Atlas
  const ink = down.getContext('2d')
  ink.fillStyle = '#87abcd'
  ink.fillRect(0, 0, 148, 240)
  const shot = { until: 2, speed: 100, target: null, theta: 0, apply: () => {} }
  b.shots.push({ ...shot, x: b.cam.x + 140, y: b.cam.y + 188, t: 4 }, { ...shot, x: b.cam.x + 435, y: b.cam.y + 121, t: 6, hostile: 'star' })
  const draw = (skillOpacity: number) => {
    ctx.resetTransform()
    ctx.clearRect(0, 0, 640, 344)
    paint(ctx as unknown as CanvasRenderingContext2D, b, art, false, 0, { skillOpacity, tier: 5 })
    const read = (x: number, y: number, w = 1, h = 1) => ctx.getImageData(x, y, w, h).data
    return {
      shot: read(109, 172, 48, 32),
      shield: read(417, 154, 24, 36),
      enemy: read(435, 121),
      hero: read(320, 172),
    }
  }
  const normal = draw(100),
    muted = draw(0)
  assert.notDeepEqual(normal.shot, muted.shot)
  assert.notDeepEqual(normal.shield, muted.shield)
  assert.deepEqual(normal.enemy, muted.enemy)
  assert.deepEqual(normal.hero, muted.hero)
  assert.deepEqual([...normal.hero], [135, 171, 205, 255])
  assert.equal(normal.enemy[3], 255)
  assert.equal(b.shots.length, 2)
})
test('特殊攻击保护期间不在魔女身上额外绘制光圈', () => {
  Object.assign(globalThis, { Path2D })
  const b = new Battle(start(837))
  b.face = 0
  const ctx = createCanvas(640, 344).getContext('2d')
  const art = { map: createCanvas(640, 344), down: createCanvas(1184, 1920) } as unknown as Atlas
  const frame = () => {
    ctx.resetTransform()
    ctx.clearRect(0, 0, 640, 344)
    paint(ctx as unknown as CanvasRenderingContext2D, b, art)
    const x = b.player.x - b.cam.x, y = b.player.y - b.cam.y
    return Buffer.from(ctx.getImageData(x - 36, y - 60, 72, 72).data)
  }
  const normal = frame()
  b.hurt = b.time - 0.4
  assert.ok(normal.equals(frame()))
})

test('相同十秒输入经客户端 30、60、120 Hz 循环保持相同的 600 步及实战结果', () => {
  function replay(hz: number) {
    const s = start(604, 'budget', 'campaign', 5)
    s.done = 18
    s.slots[0] = make(s, 0, { quality: 3 })
    const b = new Battle(s)
    let paints = 0
    // Plain data only. Exercise the production fixed-step loop without a browser.
    const game = Object.assign(Object.create(Client.prototype), {
      page: 'battle',
      world: b,
      canvas: {},
      last: 0,
      debt: 0,
      safe: true,
      speedFactor: 1,
      frames: 0,
      since: 0,
      keys: new Set(),
      frameBudget: new FrameBudget(),
      drawSample: new DrawSample(),
      pointer: { dx: 0.2, dy: 0.1 },
      drawBattle() {
        paints++
      },
      renderHUD() {},
    })
    for (let i = 0; i <= hz * 10; i++) game.frame(100 + (i * 10001) / (hz * 10))
    assert.equal(b.tick, 600)
    assert.ok(paints <= Math.min(b.tick, hz * 10))
    return { p: b.player, state: b.run, report: b.report, hp: b.hp, t: b.time }
  }
  const reference = replay(60)
  assert.deepEqual(replay(30), reference)
  assert.deepEqual(replay(120), reference)
})

test('同一原画和世界坐标复用单张等尺寸底图，跨昼夜换色不叠加', () => {
  const base = createCanvas(1280, 688)
  const ctx = base.getContext('2d')
  ctx.fillStyle = '#4e7596'
  ctx.fillRect(0, 0, 1280, 688)
  ctx.fillStyle = '#912f58'
  ctx.fillRect(320, 172, 960, 516)
  const output = createCanvas(640, 344).getContext('2d')
  const read = (night: boolean, x = 0, y = 0) => {
    output.setTransform(1, 0, 0, 1, -x, -y)
    drawMap(output as unknown as CanvasRenderingContext2D, base as unknown as HTMLImageElement, x, y, night)
    return output.getImageData(32, 32, 1, 1).data
  }
  const day = read(false)
  const night = read(true)
  assert.notDeepEqual(day, night)
  const sheets: { width: number; height: number }[] = []
  // Only supply the offscreen canvas factory used by the Web and Craft render path.
  Object.assign(globalThis, {
    document: {
      createElement(name: string) {
        assert.equal(name, 'canvas')
        const sheet = createCanvas(1, 1)
        sheets.push(sheet)
        return sheet
      },
    },
  })
  try {
    assert.deepEqual(read(false), day)
    assert.notDeepEqual(read(false, 213, 115), day)
    assert.deepEqual(read(true), night)
    assert.deepEqual(read(false), day)
    assert.equal(sheets.length, 1)
    assert.equal(sheets[0]!.width, 1280)
    assert.equal(sheets[0]!.height, 688)
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
  }
})
