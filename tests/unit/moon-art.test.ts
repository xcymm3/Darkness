import test from 'node:test'
import assert from 'node:assert/strict'
import { loadImage } from '@napi-rs/canvas'
import { artNames, witchFrame } from '../../src/game/paint.ts'
import { boostArt } from '../../src/game/icons.ts'
import { gearArt } from '../../src/game/station.ts'
import { boosts, gears } from '../../src/game/state.ts'

test('四向待机与行走分别循环，切换方向不改变帧位置', () => {
  for (const [face, key] of ['down', 'left', 'right', 'up'].entries()) {
    for (const moving of [false, true]) {
      const count = moving ? 16 : 48
      for (let i = 0; i <= count; i++) {
        const cell = (moving ? 48 : 0) + (i % count)
        const time = (i + 0.5) * 0.04
        assert.deepEqual(witchFrame(face, moving, time * 137, time), {
          key,
          x: (cell % 8) * 148,
          y: Math.floor(cell / 8) * 240,
        })
      }
    }
  }
})

test('强化和装备逐项对应独立图标，坐标不超出图集', () => {
  function check(ids: string[], markup: (id: string) => string, count: number) {
    assert.equal(ids.length, count)
    const entries = ids.map((id) => {
      const pos = markup(id).match(/background-position:([\d.]+)% ([\d.]+)%/)
      assert.ok(pos, id)
      assert.ok(Number(pos[1]) <= 100 && Number(pos[2]) <= 100, id)
      return pos[0]
    })
    assert.equal(new Set(entries).size, count)
  }
  const arts = Object.keys(boosts).map(boostArt)
  assert.equal(new Set(arts).size, 23)
  assert.ok(arts.every(art => art.includes('class="tarot-ink"') && !art.includes('NaN')))
  check(Object.keys(gears), gearArt, 30)
})

test('发布图集可解码，格子尺寸与渲染一致，纹理合计不超过 64 MiB', async () => {
  let bytes = 0
  for (const name of artNames) {
    const image = await loadImage('public/moon/' + name + '.webp')
    const size = [image.width, image.height]
    assert.ok(
      size.every((n) => n > 0 && n <= 2048),
      name,
    )
    if (['up', 'down', 'left', 'right'].includes(name)) assert.deepEqual(size, [148 * 8, 240 * 8])
    if (name === 'hero') assert.deepEqual(size, [1672, 941])
    if (name === 'boosts') assert.deepEqual(size, [192 * 8, 192 * 4])
    if (name === 'gear') assert.deepEqual(size, [152 * 6, 152 * 6])
    if (name === 'foes') assert.deepEqual(size, [176 * 4, 176 * 3])
    if (name === 'boss') assert.deepEqual(size, [384 * 2, 384])
    bytes += image.width * image.height * 4
  }
  assert.ok(bytes <= 64 * 1024 * 1024)
})
