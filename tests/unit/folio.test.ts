import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { boosts, make, start } from '../../src/game/state.ts'
import { choose, merge } from '../../src/game/prep.ts'
import { branch, traitText } from '../../src/game/growth.ts'
import { evolutionPage, Panel } from '../../src/game/pages.ts'
import { tarotInk } from '../../src/game/ink-tarot.ts'
import { routeInk } from '../../src/game/ink-routes.ts'

test('20 种强化按实际候选顺序绘制，浅底金卡保留流派、完整效果和选择指令', () => {
  const ui = new Panel()
  const s = start(36, 'folios', 'campaign', 0)
  s.waves.push(new Battle(s).report)
  s.phase = 'choose'
  s.done = 1
  const ids = Object.keys(boosts)
  assert.equal(new Set(ids.map(tarotInk)).size, 20)
  for (const id of ids) {
    const entry = boosts[id]!
    s.options = [id, ...ids.filter(other => other !== id).slice(0, 2)]
    const old = structuredClone(s)
    const html = ui.choose(s)
    assert.deepEqual([...html.matchAll(/data-do="choose (\w+)"/g)].map(m => m[1]), s.options)
    assert.equal(html.match(/class="tarot-ink"/g)?.length, 3)
    const card = html.slice(html.indexOf('<article'), html.indexOf('</article>'))
    assert.ok(card.includes(tarotInk(id)))
    assert.ok(card.includes(entry.name) && card.includes(entry.family) && card.includes(entry.desc))
    assert.equal(card.includes('class="flare"'), entry.gold)
    assert.deepEqual(s, old)
    choose(old, id)
    assert.deepEqual(old.cards, [id])
  }
})

test('48 条路线各有独立符印，数值对比、进化方向与新增词条仍一一对应', () => {
  const scenes = new Set<string>()
  for (let type = 0; type < 6; type++) {
    for (let quality = 0; quality < 4; quality++) {
      const s = start(43)
      const base = make(s, type, { quality })
      s.slots[0] = base
      const parts = [make(s, 1), make(s, 4)]
      s.bag.splice(0, 2, ...parts)
      merge(s, base.id, parts.map(g => g.id))
      const html = evolutionPage(s)
      assert.match(html, /对比数值/)
      assert.match(html, /查看符印/)
      assert.equal(html.match(/class="route-ink"/g)?.length, 2)
      assert.ok(html.includes(`class="ancestor q${quality}"`))
      const articles = html.split('<article>').slice(1)
      assert.equal(articles.length, 2)
      for (const i of [0, 1] as const) {
        const ink = routeInk(base, i)
        assert.doesNotMatch(ink, /undefined|NaN/)
        const seal = ink.split('class="sig-face">')[1]
        assert.ok(seal?.includes('<path'))
        scenes.add(seal!)
        const article = articles[i]!
        assert.ok(article.includes(ink) && article.includes('攻击间隔'))
        assert.ok(article.includes(branch(base).paths[i]!.name))
        assert.ok(article.includes(traitText(s.evolution!.choices[i]!)))
        assert.ok(article.includes(`data-do="evolve ${i}"`))
      }
    }
  }
  assert.equal(scenes.size, 48)
})
