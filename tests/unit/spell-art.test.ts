import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { gem, symbols } from '../../src/game/icons.ts'
import { spellArt, spellIndex } from '../../src/game/spell-art.ts'
import { drawSpellEffect, drawSpellShot } from '../../src/game/spell-effects.ts'
import { Battle } from '../../src/game/battle.ts'
import { make, skill, start } from '../../src/game/state.ts'
import { syncForm } from '../../src/game/growth.ts'

Object.assign(globalThis, { Path2D })
function fixture(i: number) {
  const s = start(53)
  const g = make(s, Math.floor(i / 12), { quality: Math.floor(i / 3) % 4 })
  g.evolution = (i % 3) - 1
  g.l = g.evolution < 0 ? 1 : 2
  g.aff = []
  syncForm(g)
  s.slots[0] = g
  return { s, g }
}

test('六系每档的起手和两种进化有独立图标，缩小到 32 像素后仍有 72 种不同轮廓', async () => {
  const ids = new Set<string>()
  const masks = new Set<string>()
  const canvas = createCanvas(32, 32),
    ctx = canvas.getContext('2d')
  for (let i = 0; i < 72; i++) {
    const { g } = fixture(i)
    assert.equal(spellIndex(g), i)
    const id = gem(g).match(/href="#([^"]+)"/)![1]!
    assert.ok(!ids.has(id), skill(g))
    ids.add(id)
    const body = spellArt(i)
    assert.ok(symbols.includes(`<symbol id="${id}" viewBox="0 0 64 64">${body}</symbol>`))
    const img = await loadImage(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${body}</svg>`,
      ),
    )
    ctx.clearRect(0, 0, 32, 32)
    ctx.drawImage(img, 0, 0, 32, 32)
    const pixels = ctx.getImageData(0, 0, 32, 32).data
    const mask = pixels.filter((_, index) => index % 4 === 3).map((alpha) => Number(alpha > 115))
    assert.ok(mask.reduce((a, b) => a + b, 0) > 90, skill(g))
    masks.add(Buffer.from(mask).toString('base64'))
  }
  assert.equal(masks.size, 72)
})

test('72 条技能轨迹从实际战斗进入画布，所有形态保留调用方透明度，减效不改变战斗数据', () => {
  const canvas = createCanvas(160, 128)
  const ctx = canvas.getContext('2d')
  const g = ctx as unknown as CanvasRenderingContext2D
  const sequences = new Set<string>()
  for (let i = 0; i < 72; i++) {
    const { s, g: element } = fixture(i)
    const b = new Battle(s)
    b.schedule = []
    b.mobs = []
    for (const [x, y] of [
      [62, 0],
      [58, 36],
      [36, -56],
      [86, -38],
    ] as const) {
      const e = b.spawn(2, { x: b.player.x + x, y: b.player.y + y })
      e.hp = e.max = 1e6
      e.wait = 9
    }
    const frames: string[] = []
    let seen = false
    for (let frame = 0; frame < 55; frame++) {
      b.advance(0, 0)
      if (frame % 5 !== 0 && frame !== 14) continue
      const before = JSON.stringify(b.run)
      for (const quiet of [false, true]) {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, 160, 128)
        g.setTransform(0.48, 0, 0, 0.48, 65 - 0.48 * b.player.x, 76 - 0.48 * b.player.y)
        g.globalAlpha = 0.53
        const alpha = g.globalAlpha
        for (const v of b.visuals)
          if (v.spell !== undefined) {
            assert.equal(v.spell, i)
            drawSpellEffect(g, v, b.time, quiet)
          }
        for (const shot of b.shots)
          if (shot.spell !== undefined) {
            assert.equal(shot.spell, i)
            drawSpellShot(g, shot, b.time, quiet)
          }
        assert.equal(g.globalAlpha, alpha)
        if (!quiet) {
          const rgba = ctx.getImageData(0, 0, 160, 128).data
          seen ||= rgba.some((v) => v !== 0)
          frames.push(canvas.toBuffer('image/png').toString('base64'))
        }
      }
      assert.equal(JSON.stringify(b.run), before)
    }
    assert.ok(seen, skill(element))
    const key = frames.join('|')
    assert.ok(!sequences.has(key), skill(element))
    sequences.add(key)
  }
  assert.equal(sequences.size, 72)
})
