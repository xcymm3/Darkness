import { roman } from '../../src/game/growth.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { boosts, make, start } from '../../src/game/state.ts'
import { choose, evolve, merge } from '../../src/game/prep.ts'
import { branch, rolledTrait, traitText } from '../../src/game/growth.ts'
import { cards, evolutionPage, Panel } from '../../src/game/pages.ts'
import { tarotInk } from '../../src/game/ink-tarot.ts'
import { compareEvolution } from '../../src/game/evolution.ts'
import { cardMark } from '../../src/game/eclipse-art.ts'
import { gem } from '../../src/game/icons.ts'
import { routeInk } from '../../src/game/ink-routes.ts'

test('23 种强化在候选和已选列表只标品质，保留图案和完整效果', () => {
  const ui = new Panel()
  const s = start(36, 'folios', 'campaign', 0, {version:2, paths:[0,1,0]})
  s.waves.push(new Battle(s).report)
  s.phase = 'choose'
  s.done = 1
  const ids = Object.keys(boosts)
  assert.equal(new Set(ids.map(tarotInk)).size, 23)
  for (const id of ids) {
    const entry = boosts[id]!
    s.options = [id, ...ids.filter(other => other !== id).slice(0, 2)]
    const old = structuredClone(s)
    const html = ui.choose(s)
    assert.deepEqual([...html.matchAll(/data-do="choose (\w+)"/g)].map(m => m[1]), s.options)
    assert.equal(html.match(/class="tarot-ink"/g)?.length, 3)
    const card = html.slice(html.indexOf('<article'), html.indexOf('</article>'))
    assert.ok(card.includes(tarotInk(id)))
    assert.ok(card.includes(entry.name) && card.includes(entry.desc))
    assert.ok(card.includes('class="omen-frame"'))
    assert.ok(card.includes(`<small class="boost-tag">${entry.gold ? '金色' : '白色'}</small>`))
    assert.doesNotMatch(card, /中奖流|经济流|class="suit"|\b(?:fate|wealth)\b/)
    assert.equal(card.includes('class="flare"'), entry.gold)
    assert.ok(card.split('<p class=')[1]!.split('</p>')[0]!.replace(/<[^>]*>/g, '').endsWith(entry.desc))
    assert.deepEqual(s, old)
    choose(old, id)
    assert.deepEqual(old.cards, [id])
    const owned = cards(old)
    assert.ok(owned.includes(entry.name + (entry.gold ? ' · 金' : ' · 白')) && owned.includes(entry.desc))
    assert.doesNotMatch(owned, /中奖流|经济流/)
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
        const summary = article.split('<p class="route-effect">')[1]!.split('</p>')[0]!.replace(/<[^>]*>/g, '')
        assert.equal(summary, compareEvolution(s, base, i).effect)
        assert.doesNotMatch(summary, /undefined|NaN/)
        assert.ok(summary.length >= 10)
        assert.ok(article.includes(branch(base).paths[i]!.name))
        assert.ok(article.includes(traitText(s.evolution!.choices[i]!)))
        assert.ok(article.includes(`data-do="evolve ${i}"`))
      }
    }
  }
  assert.equal(scenes.size, 48)
})

test('三级铭刻页只展示共同的数值成长和三条可选词条，读取页面不消耗随机数', () => {
  const s = start(91)
  const g = s.slots[0] = make(s, 0, { quality: 2 })
  const parts = Array.from({ length: 8 }, () => make(s, 1))
  s.bag.splice(0, parts.length, ...parts)
  merge(s, g.id, parts.map(part => part.id))
  assert.match(evolutionPage(s), /再选第三条词条/)
  evolve(s, 0)
  const before = structuredClone(s)
  const html = evolutionPage(s)
  assert.match(html, /流星火雨 Ⅱ → Ⅲ/)
  assert.match(html, /2.25 → 3.5 倍/)
  assert.doesNotMatch(html, /骤雨|undefined|NaN/)
  assert.equal(html.match(/data-do="evolve /g)?.length, 3)
  for (const [index, option] of s.evolution!.choices.entries()) {
    assert.ok(html.includes('data-do="evolve ' + index + '"'))
    assert.ok(html.includes(traitText(option)))
    assert.ok(html.includes('data-trait="' + option.kind + '"'))
  }
  assert.deepEqual(s, before)
  evolve(s, 2)
  const equipped = new Panel().prep(s).split('class="team')[1]!
  for (const a of g.aff) assert.ok(equipped.includes('data-trait="' + a.kind + '"'))
})

test('跨级铭刻只显示当前一级的前后倍率并提示剩余次数，重复词条提示实际叠加层数', () => {
  const s = start(95)
  const g = s.slots[0] = make(s, 0, { quality: 0 })
  s.tray = Array.from({ length: 26 + 22 * 20 }, () => ({
    ...make(s, 3), aff: [rolledTrait(0, () => 0)],
  }))
  merge(s, g.id, s.tray.map((a) => a.id))
  assert.match(evolutionPage(s), /再逐级铭刻 8 条词条/)
  evolve(s, 0)
  let repeated = 0
  for (let l = 3; l <= 10; l++) {
    const html = evolutionPage(s)
    assert.ok(html.includes(`三重火弹 ${roman(l - 1)} → ${roman(l)}`))
    if (l < 10) assert.ok(html.includes(`还有 ${10 - l} 次铭刻`))
    if (l === 5) assert.ok(html.includes('4.75 → 5.5 倍'))
    const seals = html.split('<article class="q').slice(1)
    for (const [i, a] of s.evolution!.choices.entries()) {
      const count = g.aff.filter(b => a.kind === b.kind).length
      if (count) {
        repeated++
        assert.ok(seals[i]!.includes(`叠加至 ${count + 1} 层`))
      } else assert.ok(!seals[i]!.includes('叠加至'))
    }
    assert.doesNotMatch(html, /undefined|NaN/)
    evolve(s, 0)
  }
  assert.equal(s.evolution, undefined)
  assert.ok(repeated > 0)
})

test('六系的牌面与所有技能图标使用同一系的动效层，非元素图标不播放', () => {
  const s = start(240)
  for (let t = 0; t < 6; t++) {
    const motion = 'essence-' + t
    assert.ok(cardMark(t).includes(motion))
    for (let quality = 0; quality < 4; quality++) {
      const g = make(s, t, { quality })
      for (const evolution of [-1, 0, 1]) {
        g.evolution = evolution
        assert.ok(gem(g).includes(motion))
      }
    }
  }
  for (const t of [6, 7, 8, 9, 10]) assert.doesNotMatch(gem(t), /essence-/)
})
