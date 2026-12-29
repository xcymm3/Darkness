import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gearStatus } from '../../src/game/gear-status.ts'
import { exchangeBody } from '../../src/game/exchange.ts'
import { facts } from '../../src/game/inspect.ts'
import { compareEvolution } from '../../src/game/evolution.ts'
import { evolutionPage } from '../../src/game/pages.ts'
import { branch, rolledTrait, traitText } from '../../src/game/growth.ts'
import { buy, evolve, exchange, exchangeOffer, merge } from '../../src/game/prep.ts'
import { build, crownStacks, gears, make, start } from '../../src/game/state.ts'

test('全部 48 条进化路线预览按实际技能和两条词条计算，查看不重掷', () => {
  for (let t = 0; t < 6; t++)
    for (let quality = 0; quality < 4; quality++) {
      const s = start(172 + t + quality * 10)
      const base = (s.slots[0] = make(s, t, { quality }))
      const first = build(s, base)
      const parts = [make(s, 1), make(s, 2)]
      s.bag.splice(0, 2, ...parts)
      merge(
        s,
        base.id,
        parts.map((g) => g.id),
      )
      const snapshot = structuredClone(s)
      const html = evolutionPage(s)
      assert.ok(html.includes(branch(base).base.name + ' Lv.1 → Lv.2'))
      assert.equal(html.match(/data-do="evolve /g)?.length, 2)
      for (const i of [0, 1]) {
        const { rows, name, choice, after } = compareEvolution(s, base, i)
        assert.ok(html.includes(name))
        assert.ok(html.includes(traitText(choice)))
        assert.ok(rows[0]!.every(Boolean))
        const copy = structuredClone(s)
        evolve(copy, i)
        assert.deepEqual(after, copy.slots[0])
        const final = build(copy, copy.slots[0]!)
        assert.equal(Number(rows[1]![1]), Number((first.base * (1 + first.damage)).toFixed(2)))
        assert.equal(Number(rows[1]![2]), Number((final.base * (1 + final.damage)).toFixed(2)))
        assert.equal(parseFloat(rows[2]![2]!), Number(final.interval.toFixed(2)))
      }
      assert.deepEqual(s, snapshot)
    }
})

test('预览计入跨级、附魔和新使魔数量，未上阵时按出战位和装备试算', () => {
  const s = start(832)
  s.gold = 50
  const base = (s.slots[0] = make(s, 5, { quality: 0 }))
  base.aff = [rolledTrait(0, () => 0)]
  s.owned = [{ id: 'F6', paid: 65, wave: 1 }]
  const material = (s.bag[0] = make(s, 0))
  material.l = 4
  merge(s, base.id, [material.id])
  s.evolution!.choices = [
    rolledTrait(4, () => 0),
    rolledTrait(11, () => 0),
  ]
  const html = evolutionPage(s)
  assert.match(html, /黑猫使魔 Lv.1 → Lv.3/)
  assert.match(html, /100%/)
  assert.deepEqual(compareEvolution(s, base, 0).rows[3], ['异常概率', '15%', '20%'])
  assert.equal(Number(compareEvolution(s, base, 0).rows[1]![2]), Number((base.stats[0] * 3.5 * 1.08 * 1.24).toFixed(2)))
  s.slots[0] = null
  s.bag[0] = base
  assert.equal(Number(compareEvolution(s, base, 0).rows[1]![2]), Number((base.stats[0] * 3.5 * 1.08 * 1.24).toFixed(2)))
  assert.match(evolutionPage(s), /首个空位、满阵试放第 3 位/)
})

test('18 件装备均提供条件提示，缺系、空主位与满编时不显示虚假加成', () => {
  const s = start(940)
  s.gold = 170
  for (const id of Object.keys(gears)) {
    const status = gearStatus(s, id)
    assert.notEqual(status.detail, '按装备说明触发')
    assert.ok(facts(s, { gear: id }).includes(status.detail))
    if (id.startsWith('F')) {
      assert.equal(status.state, 'inactive')
      s.slots[0] = make(s, Number(id.slice(1)) - 1)
      assert.notEqual(gearStatus(s, id).state, 'inactive')
      s.slots[0] = null
    }
  }
  s.slots = [null, make(s, 0), make(s, 1)]
  assert.equal(gearStatus(s, 'T2').state, 'inactive')
  assert.match(gearStatus(s, 'G6').detail, /伤害 \+75%/)
  s.slots[0] = make(s, 0)
  assert.match(gearStatus(s, 'T2').detail, /主系火.+副系冰/)
  assert.equal(gearStatus(s, 'T1').state, 'inactive')
  assert.equal(gearStatus(s, 'G6').state, 'inactive')
  s.slots[0] = make(s, 2)
  assert.equal(gearStatus(s, 'T1').state, 'active')
  assert.equal(gearStatus(s, 'T2').state, 'inactive')
  assert.equal(gearStatus(s, 'T3').state, 'conditional')
  assert.match(gearStatus(s, 'T3').detail, /易伤 \+60%/)
})

test('商店按折扣与首购返还后的余额预估圣杯与王冠，首领战不发利息和宝箱', () => {
  const s = start(282)
  s.done = 3
  s.cards = ['E4', 'E10']
  s.gold = 101
  s.stock = ['B7', 'B3', 'B1']
  const copy = structuredClone(s)
  buy(copy, 0)
  assert.equal(copy.gold, 45)
  assert.equal(crownStacks(copy), 3)
  assert.match(facts(s, { gear: 'B7' }), /购入后伤害 \+6%/)
  buy(s, 1)
  assert.ok(facts(s, { gear: 'B3' }).includes('守住可得 ' + Math.floor(s.gold / 5) + ' 金利息'))
  s.done = 9
  assert.equal(gearStatus(s, 'B3').state, 'inactive')
  assert.equal(gearStatus(s, 'B1').state, 'inactive')
})

test('满栏换装显示失去与获得的效果，王冠按售款抵扣、首购返还后的实际层数显示', () => {
  const s = start(313)
  s.done = 4
  s.gold = 100
  s.cards = ['E10', 'E4']
  s.slots[0] = make(s, 0)
  s.stock = ['B7', 'T1', 'G6']
  s.owned = ['G1', 'G2', 'B3', 'F1', 'T2', 'B1'].map((id) => ({ id, paid: gears[id]!.price, wave: 1 }))
  const offer = exchangeOffer(s, 0)
  const before = structuredClone(s)
  const html = exchangeBody(offer, 0, s)
  assert.deepEqual(s, before)
  assert.match(html, /将失去 · 已激活/)
  assert.match(html, /将获得 · 已激活/)
  exchange(s, offer, 0)
  assert.equal(s.gold, 60)
  assert.match(html, /data-quote-gold="60"/)
  assert.match(html, /购入后伤害 \+8%/)
  assert.match(html, /黄金圣杯 · 按 60 金出战，守住可得 12 金利息/)
  assert.match(facts(s, { gear: 'B7' }), /当前伤害 \+8%/)
})

test('选传奇前就提示会失效的概率词条，二选一与三选一一致', () => {
  const s = start(841)
  const g = s.slots[0] = make(s, 0, { quality: 0 })
  g.aff = [rolledTrait(2, () => 0)]
  const part = s.bag[0] = make(s, 2, { quality: 0 })
  part.l = 4
  merge(s, g.id, [part.id])
  const roll = (kind: number) => rolledTrait(kind, () => 0)
  s.evolution!.choices = [roll(11), roll(4)]
  assert.match(evolutionPage(s), /精准失效/)
  evolve(s, 1)
  s.evolution!.choices = [roll(11), roll(20), roll(21)]
  const html = evolutionPage(s)
  assert.match(html, /精准失效/)
  assert.match(html, /附魔失效/)
  assert.match(html, /传奇词条 · 施法/)
})
