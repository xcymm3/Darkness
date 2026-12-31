// Run with Node only. Both the gameplay canvas and the reusable sprite tiles use Skia.
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cpus } from 'node:os'
import { performance } from 'node:perf_hooks'

const mobile = process.argv.includes('--mobile')
const [base, samples = '24'] = process.argv.slice(2).filter((arg) => arg !== '--mobile')
const frames = Number(samples)
assert.ok(Number.isInteger(frames) && frames > 0)

globalThis.Path2D = Path2D
// Activate the game's atlas cache, which otherwise uses uncached vector paths in Node.
let tiles = 0
globalThis.document = {
  createElement(name) {
    assert.equal(name, 'canvas')
    tiles++
    return createCanvas(1, 1)
  },
}
async function game(source) {
  const module = (file) => import(pathToFileURL(resolve(source, 'src/game', file + '.ts')).href)
  const { start, make } = await module('state')
  const { syncForm } = await module('growth')
  const { Battle } = await module('battle')
  const { artNames, paint } = await module('paint')
  const { VERSION } = await module('version')
  const art = {}
  for (const key of artNames) art[key] = await loadImage(resolve(source, 'public/moon', key + '.webp'))
  if (mobile) art.glasshouse = await loadImage(resolve(source, 'src/game/ink-greenhouse.webp'))
  const rgba = Object.values(art).reduce((n, image) => n + image.width * image.height * 4, 0)
  return { start, make, syncForm, Battle, paint, art, VERSION, rgba }
}
const seed = 63173
const live = await game('.')
const candidates = base
  ? [
      [await game(base), 0],
      [live, 0],
      [live, 4],
      [live, 5],
    ]
  : [
      [live, 0],
      [live, 4],
      [live, 5],
    ]
// 844 × 390 CSS viewport, fitted to the 640:344 combat field.
globalThis.window = { devicePixelRatio: mobile ? 3 : 2 }
const modes = candidates.map(([source, tier]) => {
  const c = createCanvas(1920, 1032)
  Object.assign(c, mobile ? { clientWidth: 726, clientHeight: 390 } : { clientWidth: 960, clientHeight: 516 })
  return {
    source,
    ctx: c.getContext('2d', { alpha: false }),
    options: { tier, mobile, skillOpacity: 100, damageNumbers: true },
    rows: [],
  }
})
function move(b) {
  const angle = b.tick / 53
  b.advance(Math.cos(angle), Math.sin(angle), true)
}
function scene(wave, stress, { start, make, syncForm, Battle }) {
  const s = start(seed, 'profile', 'campaign', 5)
  s.done = wave - 1
  const team = wave === 1 ? [0] : [0, 3, 2]
  team.forEach((t, i) => {
    const gem = make(s, t, { quality: wave === 1 ? 0 : 2 })
    if (wave > 1) {
      gem.evolution = 0
      gem.l = 3
      gem.aff = [
        { kind: 0, q: 0, bind: -1, v: 8 },
        { kind: 1, q: 0, bind: -1, v: 8 },
      ]
      syncForm(gem)
    }
    s.slots[i] = gem
  })
  const b = new Battle(s)
  if (stress) {
    b.mobs = []
    b.schedule = []
    b.events = []
    for (let i = 0; i < 48; i++) {
      const x = 402 + (i % 12) * 43
      const y = 224 + Math.floor(i / 12) * 71
      const k = i < 2 ? 5 : i % 8
      const mob = b.spawn(k, { x, y })
      mob.elite = false
      if (i < 2) mob.warn = { x, y, kind: '自爆', length: 0, theta: 0, start: 0, end: 1.5 }
      if (i < 6) b.shots.push({ x: 470 + 60 * i, y: 294, t: 6, theta: 0, until: 3, hostile: 'arrow' })
    }
    // Synthetic stress layers are render-only. Keep exactly 48 bodies, 2 warnings, 6 shots.
    for (let i = 0; i < 12; i++) {
      const p = { x: 406 + i * 42, y: 278 + ((i * 51) % 140) }
      b.fx(p, 0, 'blast', 42, 1.4, { form: 'ember' })
      b.fx(p, 0, 'spark', 19, 1.4, { form: 'ember' })
      b.fx(p, 3, 'zone', 39, 1.4, { poison: 'vial' })
      b.fx(p, 0, 'number', 0, 1.4, { text: String(i + 24) })
    }
    return b
  }
  if (b.boss) b.boss.hp = b.boss.max * 0.49
  const target = b.boss ? 154 : Math.floor(60 * b.duration * 0.82)
  while (b.tick < target && !b.over) move(b)
  assert(!b.over && (!b.boss || b.second))
  return b
}
const percentile = (xs, f) => +xs[Math.ceil(f * xs.length) - 1].toFixed(2)
// Rotate the order after each full sample. Alternating tiers every frame
// flushes the sprite cache on density changes that never happen in play.
for (const [wave, stress] of [[1], [9], [19], [10], [20], [19, true]]) {
  const pairs = modes.map((m) => ({ ...m, elapsed: [], step: [], maxMobs: 0, maxFx: 0 }))
  for (let run = 0; run < 3; run++) {
    for (const pair of pairs) pair.b = scene(wave, stress, pair.source)
    for (let j = 0; j < pairs.length; j++) {
      const pair = pairs[(j + run) % pairs.length]
      for (let i = -10; i < frames; i++) {
        const { ctx, source, b, options } = pair
        const time = performance.now()
        if (stress) b.time = ((i + 10) % 60) / 60
        else move(b)
        const start = performance.now()
        source.paint(ctx, b, source.art, false, 0, options)
        const pixel = ctx.getImageData(ctx.canvas.width / 2, ctx.canvas.height / 2, 1, 1).data
        const end = performance.now()
        assert.equal(pixel[3], 255)
        if (i < 0) continue
        pair.elapsed.push(end - start)
        pair.step.push(start - time)
        pair.maxMobs = Math.max(pair.maxMobs, b.mobs.length)
        pair.maxFx = Math.max(pair.maxFx, b.visuals.length)
      }
    }
    for (const pair of pairs) {
      const b = pair.b
      const after = [b.tick, b.player.x, b.player.y, b.hp, b.report.kills, b.run.gold, b.report.damage]
      if (run) assert.deepEqual(after, pair.check)
      pair.check = after
    }
    const current = mobile ? pairs : pairs.filter((x) => x.source === live)
    for (const mode of current) assert.deepEqual(mode.check, current[0].check)
  }
  for (const { elapsed, step, rows, maxMobs, maxFx, check } of pairs) {
    for (const xs of [elapsed, step]) xs.sort((a, b) => a - b)
    rows.push({
      scene: stress ? '48+2+6' : wave,
      maxMobs,
      maxFx,
      drawMs: [0.5, 0.95, 0.99].map((f) => percentile(elapsed, f)),
      stepP95: stress ? null : percentile(step, 0.95),
      over33: elapsed.filter((x) => x > 1000 / 30).length,
      check,
    })
  }
  console.error(
    wave,
    stress ? 'pressure' : 'live',
    pairs.map((pair) => pair.rows.at(-1).drawMs[0]),
  )
}
console.log(
  JSON.stringify(
    {
      seed,
      mobile,
      node: process.version,
      cpu: cpus()[0].model,
      frames: frames * 3,
      tiles,
      modes: modes.map(({ source, ctx, options, rows }) => ({
        version: source.VERSION,
        tier: options.tier,
        output: [ctx.canvas.width, ctx.canvas.height],
        atlasMiB: +(source.rgba / 2 ** 20).toFixed(2),
        rows,
      })),
    },
    null,
    2,
  ),
)
