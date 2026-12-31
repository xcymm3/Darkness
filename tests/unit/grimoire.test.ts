import assert from 'node:assert/strict'
import test from 'node:test'
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { boosts, gears } from '../../src/game/state.ts'
import { families } from '../../src/game/monster-tiers.ts'
import { schools, traitPool } from '../../src/game/growth.ts'
import { chapters, leaf, leafCount, library, selected, visibleEntries, turn } from '../../src/game/codex-data.ts'
import { controls, typeset, plates } from '../../src/game/codex-pages.ts'
import { woodcut, portrait, type Prints } from '../../src/game/codex-art.ts'
import { width, height, binding } from '../../src/game/bookbinding.ts'
import { curl } from '../../src/game/page-turn.ts'

Object.assign(globalThis, { Path2D })

test('图鉴直接列出全部形态、阶段、星核与在用条目，不依赖存档', () => {
  assert.deepEqual(chapters, ['怪物', '元素', '强化', '装备', '词条'])
  assert.deepEqual(
    library.map((items) => items.length),
    [
      Object.keys(families).length * 3 + 2 + 3 + 4,
      schools.flat().length * 3,
      Object.keys(boosts).length,
      Object.keys(gears).length,
      traitPool.flat().length,
    ],
  )
  for (const [chapter, group] of library.entries()) {
    assert.equal(new Set(group.map((f) => JSON.stringify(f.art))).size, group.length)
    for (const [index, f] of group.entries()) {
      assert.ok(f.name && f.caption && f.text && !JSON.stringify(f).includes('undefined'))
      if (f.related) {
        assert.ok(f.related.includes(index))
        for (const n of f.related) assert.deepEqual(group[n]!.related, f.related)
      }
      if (chapter === 1)
        assert.equal(
          f.name,
          [schools.flat()[Math.floor(index / 3)]!.base, ...schools.flat()[Math.floor(index / 3)]!.paths][index % 3]!
            .name,
        )
    }
  }
  assert.equal(library[4]![0]!.text, '伤害 +8～15%')
  assert.match(library[4]!.find((f) => f.name === '禁术')!.text, /50～90%.*15～30%/)
})
test('各分类独立翻页，每页最多九格，尾页不留多余按钮，首尾不越界', () => {
  library.forEach((group, chapter) => {
    const seen = []
    let r = { chapter, index: 0 }
    assert.equal(turn(r, -1), r)
    for (let i = 0; i < leafCount(r); i++) {
      assert.equal(leaf(r), i)
      const hits = controls(r)
      const shown = visibleEntries(r)
      assert.equal(shown.length, Math.min(9, group.length - i * 9))
      assert.equal(hits.filter((b) => b.action.startsWith('i')).length, shown.length)
      assert.equal(hits.find((b) => b.action === 'prev')!.disabled, i === 0)
      assert.equal(hits.find((b) => b.action === 'next')!.disabled, i === leafCount(r) - 1)
      for (const b of hits) {
        assert.ok(b.x >= 0 && b.x + b.w <= width && b.y >= 0 && b.y + b.h <= height, b.label)
      }
      seen.push(...shown)
      r = turn(r, 1)
    }
    assert.equal(turn(r, 1), r)
    assert.deepEqual(seen, group)
    assert.equal(selected(turn(r, -1)), group[(leafCount(r) - 2) * 9])
  })
})
test('所有图版均可绘制，怪物及元素的连续画面会变化，书页可正反翻动', async () => {
  const prints: Prints = new Map()
  const cell = createCanvas(160, 148)
  const brush = cell.getContext('2d') as unknown as CanvasRenderingContext2D
  for (const [chapter, entries] of library.entries()) {
    for (const f of entries) {
      const xml = woodcut(f)
      if (xml) {
        assert.doesNotMatch(xml, /undefined|currentColor|var\(|url\(#/)
        prints.set(f, (await loadImage(Buffer.from(xml))) as unknown as CanvasImageSource)
      }
      const snapshot = (time: number) => {
        brush.clearRect(0, 0, 160, 148)
        portrait(brush, f, prints, 80, 74, false, time)
        return cell.data()
      }
      const first = Buffer.from(snapshot(0.1))
      assert.ok(
        first.some((channel) => channel > 0),
        f.name,
      )
      if (chapter < 2) {
        assert.ok(!first.equals(snapshot(0.62)) || !first.equals(snapshot(1.16)), f.name)
        portrait(brush, f, prints, 80, 74, true, 4.2)
      }
    }
  }
  const old = createCanvas(720, 400),
    canvas = createCanvas(720, 400)
  for (const [chapter, c] of [old, canvas].entries()) {
    const g = c.getContext('2d') as unknown as CanvasRenderingContext2D
    g.scale(0.5, 0.5)
    binding(g)
    const r = { chapter, index: 0 }
    typeset(g, r)
    plates(g, r, prints, 1.3)
  }
  const g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D
  const before = Buffer.from(canvas.data())
  let impressions = 0
  const stamp = () => {
    impressions++
  }
  curl(g, old as unknown as HTMLCanvasElement, 1, 1, stamp)
  assert.ok(before.equals(canvas.data()))
  for (const d of [-1, 1])
    for (const t of [0.25, 0.5, 0.8]) curl(g, old as unknown as HTMLCanvasElement, t, d, stamp)
  assert.equal(impressions, 2)
  assert.ok(!before.equals(canvas.data()))
})
