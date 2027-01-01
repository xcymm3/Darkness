import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { bookPanel, preloadBookCover } from '../../src/game/grimoire.ts'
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

test('图鉴只提前解码首屏三张图，接口缺失或解码失败时仍能立即显示内容', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Image')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Image', original)
    else Reflect.deleteProperty(globalThis, 'Image')
  })
  const decoded: string[] = []
  class TestImage {
    src = ''
    decode() {
      decoded.push(this.src)
      return Promise.reject(new Error('图片暂不可用'))
    }
  }
  Object.defineProperty(globalThis, 'Image', { configurable: true, value: TestImage })
  const first = preloadBookCover()
  assert.deepEqual(decoded, first.map(image => image.src))
  assert.deepEqual(first.map(image => image.src.split('/').at(-1)), [
    'codex-paper.webp', 'codex-cuts.webp', 'codex-life-0.webp',
  ])
  assert.ok(first.every(image => image.fetchPriority === 'low' && image.decoding === 'async'))
  Reflect.deleteProperty(TestImage.prototype, 'decode')
  assert.equal(preloadBookCover().length, 3)
  assert.match(bookPanel({ chapter: 0, index: 0 }), /暮芽灵/)
})

test('Craft 图鉴全部条目用 DOM 展示，首页不再要求画布或字体测量', () => {
  const renderer = readFileSync(new URL('../../src/game/grimoire.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(renderer, /getContext\(|\.measureText\(|document\.fonts|requestAnimationFrame|new Path2D/)
  assert.match(renderer, /typeof ResizeObserver/)
  for (const [chapter, entries] of library.entries()) {
    for (const [index, entry] of entries.entries()) {
      const html = bookPanel({ chapter, index })
      assert.ok(html.includes(entry.text) && html.includes(entry.name))
      assert.doesNotMatch(html, /NaN|undefined|<canvas|<svg/)
      assert.match(html, /data-do="home"/)
      assert.equal(html.match(/data-book="i\d+"/g)?.length, visibleEntries({ chapter, index }).length)
      if (chapter === 0) assert.ok(html.includes('life-' + Math.floor(index / 9)))
      if (chapter === 1) assert.ok(html.includes('book-living'))
    }
  }
})

test('翻页时页码与九宫格同面，形态按钮与说明同面，导航留在书外', () => {
  for (const [chapter, entries] of library.entries()) {
    for (const index of entries.keys()) {
      const read = { chapter, index }
      const [tabs, grid, detail] = bookPanel(read).split(/<div class="book-(?:index|detail)-page">/)
      assert.ok(tabs && grid && detail)
      assert.equal(tabs.match(/data-book="c\d+"/g)?.length, chapters.length)
      assert.doesNotMatch(tabs, /book-number|book-description|data-book="(?:i|r|next|prev)/)
      assert.ok(grid.includes(`class="book-number">${leaf(read) + 1}　/　${leafCount(read)}`))
      assert.match(grid, /data-book="prev"/)
      assert.match(grid, /data-book="next"/)
      assert.equal(grid.match(/data-book="i\d+"/g)?.length, visibleEntries(read).length)
      assert.doesNotMatch(grid, /book-description|data-book="r/)
      assert.ok(detail.includes(selected(read).text))
      assert.equal(detail.match(/data-book="r\d+"/g)?.length ?? 0, selected(read).related?.length ?? 0)
      assert.doesNotMatch(detail, /book-title|book-number|book-end|data-book="i/)
    }
  }
})

test('月牙书签在独立图集里，翻动的纸面上不再印第二枚书签', async () => {
  const pixel = async (name: string, x: number, y: number) => {
    const img = await loadImage(readFileSync(new URL('../../src/game/' + name + '.webp', import.meta.url)))
    const g = createCanvas(1, 1).getContext('2d')
    g.drawImage(img, -x, -y)
    return g.getImageData(0, 0, 1, 1).data
  }
  const [red, green, , alpha] = await pixel('codex-cuts', 832, 600)
  assert.ok(alpha === 255 && red! > green! * 2)
  const [r, g] = await pixel('codex-paper', 1290, 70)
  assert.ok(g! > r! / 2)
})

test('四张怪物图集每行都有动画，符号图集覆盖全部元素、装备、强化和词条', async () => {
  const atlas = async (name: string, w: number, h: number) => {
    const image = await loadImage(readFileSync(new URL('../../src/game/' + name + '.webp', import.meta.url)))
    assert.equal(image.width, w)
    assert.equal(image.height, h)
    const g = createCanvas(w, h).getContext('2d')
    g.drawImage(image, 0, 0)
    return g
  }
  for (let i = 0; i < 4; i++) {
    const g = await atlas('codex-life-' + i, 2000, 1350)
    for (let row = 0; row < 9; row++) {
      const frame = (col: number) => g.getImageData(col * 200, row * 150, 200, 150).data
      const start = frame(0)
      assert.ok(start.some((v, j) => j % 4 === 3 && v > 0))
      const mid = frame(4)
      assert.ok(
        start.some((v, j) => j % 4 === 3 && v !== mid[j]),
        '动画没有变化 ' + i + '-' + row,
      )
    }
  }
  const icons = await atlas('codex-symbols', 1536, 1664)
  for (const [slot, item] of library.slice(1).flat().entries()) {
    const { data } = icons.getImageData((slot % 12) * 128, Math.floor(slot / 12) * 128, 128, 128)
    assert.ok(
      data.some((v, j) => j % 4 === 3 && v > 0),
      item.name,
    )
  }
})
