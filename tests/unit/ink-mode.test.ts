import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Panel } from '../../src/game/pages.ts'
import { symbols } from '../../src/game/icons.ts'
import { start } from '../../src/game/state.ts'
import { facts } from '../../src/game/inspect.ts'

const source = (file: string) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8')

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
  for (const [, id, color] of html.matchAll(/<linearGradient id="([^"]+)"[^>]*><stop stop-color="(#[0-9a-f]+)"/gi)) {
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
