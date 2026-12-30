import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '../../src/game/client.ts'
import { facts } from '../../src/game/inspect.ts'
import { inkGear } from '../../src/game/ink-gear.ts'
import { Panel } from '../../src/game/pages.ts'
import { refund } from '../../src/game/prep.ts'
import { gears, start, type Run } from '../../src/game/state.ts'

function fixture() {
  const s = start(542)
  s.done = 3
  s.owned = [{id: 'G2', paid: 20, wave: 1}, { id: 'B7', paid: 100, wave: 2 }]
  const classes = new Set<string>()
  const app = {
    querySelector(selector: string) {
      if (selector !== '.pity') return null
      return { classList: { add: (v: string) => classes.add(v), remove: (v: string) => classes.delete(v) } }
    },
  }
  // Only game commands run here, with no browser input or persistent store.
  const game = Object.assign(Object.create(Client.prototype), {
    page: 'prep', selling: null, app,
    sound: { play() {} }, dialog: { open: false },
    profile: { active: s },
    show(page = 'prep', reveal = false, selling: string | null = null) {
      game.page = page
      game.selling = selling
    },
    commit(change: (r: Run) => void, after: () => void) {
      change(s)
      after()
    },
  })
  return { game, s, classes }
}

test('所有装备保留悬浮详情，选中显示返价，不打开确认框或修改存档', () => {
  const { s } = fixture()
  const view = new Panel()
  for (const [id, gear] of Object.entries(gears)) {
    s.owned = [{ id, paid: gear.price, wave: 2 }]
    const before = structuredClone(s)
    view.selling = id
    const html = view.prep(s)
    assert.ok(html.includes(inkGear(id)))
    assert.ok(html.includes('再点出售 · ' + gear.name))
    assert.ok(html.includes('+' + refund(gear.price, s) + '</b>'))
    assert.match(facts(s, { gear: id }), /已装备[\s\S]*售出返/)
    assert.doesNotMatch(html, /exchangePick|exchangeConfirm|data-do="sold /)
    assert.deepEqual(s, before)
  }
})

test('出售模式先选后卖，改选、取消、过时指令和成交后的连点不会误卖', () => {
  const { game, s } = fixture()
  const before = structuredClone(s)
  for (const cmd of ['sell B7', 'sell B7', 'toggleSale', 'sell B7', 'sell G2', 'toggleSale', 'sell G2'])
    game.action(cmd)
  assert.equal(game.selling, null)
  assert.deepEqual(s, before)
  game.action('toggleSale')
  game.action('sell G2')
  assert.equal(game.selling, 'G2')
  assert.deepEqual(s, before)
  game.action('sell G2')
  assert.equal(game.selling, null)
  for (const cmd of ['sell B7', 'sell G2', 'sold 0']) game.action(cmd)
  assert.deepEqual(s.owned.map(o => o.id), ['B7'])
  assert.equal(s.gold, before.gold + 4)
})

test('出售按净实付价返还，原物奉还和旧价装备与预告金额相同', () => {
  for (const [paid, lucky, credit] of [[100, false, 20], [56, true, 56], [150, true, 150]] as const) {
    const { game, s } = fixture()
    s.owned[1]!.paid = paid
    s.cards = lucky ? ['E4'] : []
    s.gold = 268
    game.action('toggleSale')
    game.action('sell B7')
    assert.ok(facts(s, { gear: 'B7' }).includes('售出返 ' + credit + ' 金'))
    game.action('sell B7')
    assert.equal(s.gold, 268 + credit)
    assert.equal(s.owned.length, 1)
  }
})

test('装备栏已满时触发红色晃动，货架、锁与金币均不变', () => {
  const { game, s, classes } = fixture()
  s.owned.push(...['G1', 'F1', 'C1', 'F3'].map(id => ({ id, wave: 1, paid: gears[id]!.price })))
  s.stock = ['B1', 'G3', 'B3']
  s.gold = 200
  const before = structuredClone(s)
  game.action('buy 0')
  assert.ok(classes.has('rack-full'))
  assert.deepEqual(s, before)
})
