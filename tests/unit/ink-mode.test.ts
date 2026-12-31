import assert from 'node:assert/strict'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Panel } from '../../src/game/pages.ts'
import { symbols } from '../../src/game/icons.ts'
import { start } from '../../src/game/state.ts'
import { facts } from '../../src/game/inspect.ts'

const source = (file: string) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8')

test('元素和装备悬浮窗共用不透明深色内页，位图加载前也有独立墨底', async () => {
  const css = source('src/game/inspection.css')
  assert.doesNotMatch(css, /ink-notice\.svg/)
  assert.match(css, /ink-notice\.webp[\s\S]*?linear-gradient\(#15141f/)
  assert.match(css, /forced-color-adjust: none/)
  const img = await loadImage(readFileSync(new URL('../../src/game/ink-notice.webp', import.meta.url)))
  const ctx = createCanvas(420, 360).getContext('2d')
  ctx.drawImage(img, 0, 0, 420, 360)
  for (let x = 34; x < 390; x += 22)
    for (let y = 36; y < 330; y += 22) {
      const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data
      assert.equal(a, 255)
      assert.ok(Math.max(r!, g!, b!) < 55)
    }
})

test('网页和 Craft 在首帧声明深色，独立加载的 SVG 也声明自身配色', () => {
  for (const file of ['index.html', 'craft/darkness/index.html']) {
    const head = source(file).split('</head>')[0]!
    assert.match(head, /<meta name="color-scheme" content="dark"/, file)
  }
  for (const art of ['grove', 'forest', 'greenhouse', 'notice', 'brush']) {
    assert.match(source('src/game/ink-' + art + '.svg'), /<svg [^>]*color-scheme:\s*dark/, art)
  }
})

test('战备页的墨色背景、拉环和三枚微调键能解析到唯一的原色画笔', () => {
  const s = start(345, 'ink', 'campaign', 0)
  const panel = new Panel()
  const html = symbols + panel.prep(s) + facts(s, { gear: 'B1' })
  const paints = new Map<string, string>()
  for (const [, id, color] of html.matchAll(
    /<linearGradient id="([^"]+)"[^>]*><stop stop-color="(#[0-9a-f]+)"/gi,
  )) {
    assert.ok(!paints.has(id!), '重复定义 ' + id)
    paints.set(id!, color!)
  }
  const refs = [...html.matchAll(/url\(#([^)]+)\) (#[0-9a-f]{6})/gi)]
  for (const [, id, fallback] of refs) assert.equal(paints.get(id!), fallback, id)
  assert.equal(refs.filter(([, , color]) => color === '#111821').length, 3)
  assert.ok(refs.some(([, , color]) => color === '#08080f'))
  assert.ok(refs.some(([, , color]) => color === '#170b15'))
  assert.ok(refs.some(([, id]) => id === 'paper-gear'))
  assert.ok(refs.some(([, id]) => id === 'ribbon-moon'))
})

test('战备林地使用不透明的深色位图，背景不再经由宿主的 SVG 填色', async () => {
  const css = source('src/game/ink-prep.css')
  assert.match(css, /ink-grove\.webp/)
  assert.doesNotMatch(css, /ink-grove\.svg/)
  for (const file of ['astral', 'chronicle', 'folio', 'intermission']) {
    assert.match(source('src/game/' + file + '.css'), /ink-forest\.webp/)
  }
  assert.match(source('src/game/client.ts'), /ink-greenhouse\.webp/)
  const art = await loadImage(readFileSync(new URL('../../src/game/ink-grove.webp', import.meta.url)))
  const surface = createCanvas(art.width, art.height).getContext('2d')
  surface.drawImage(art, 0, 0)
  for (const x of [0.1, 0.8, 0.93])
    for (const y of [0.3, 0.5, 0.7]) {
      const [r, g, b, a] = surface.getImageData(Math.floor(art.width * x), Math.floor(art.height * y), 1, 1).data
      assert.equal(a, 255)
      assert.ok(Math.max(r!, g!, b!) < 35, '商店或仓库背板发白')
    }
})
