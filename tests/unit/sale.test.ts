import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '../../src/game/client.ts'
import { starCoin } from '../../src/game/coins.ts'
import { inkGear } from '../../src/game/ink-gear.ts'
import { sell } from '../../src/game/prep.ts'
import { saleBody } from '../../src/game/sale.ts'
import { gears, start } from '../../src/game/state.ts'

test('每件装备的确认窗显示对应手绘图、说明与出售槽位，预览不改存档', () => {
  const s = start(542)
  s.done = 3
  for (const [id, gear] of Object.entries(gears)) {
    s.owned = [
      { id: id === 'G1' ? 'B3' : 'G1', paid: id === 'G1' ? 65 : 20, wave: 1 },
      { id, paid: gear.price, wave: 2 },
    ]
    const before = structuredClone(s)
    const body = saleBody(s, 1)
    assert.ok(inkGear(id) && body.includes(inkGear(id)))
    assert.ok(body.includes(gear.name) && body.includes(gear.desc))
    assert.match(body, /data-do="sold 1"/)
    assert.deepEqual(s, before)
  }
})

test('出售预览按实付价计算，普通、幸运商人和旧价装备的余额均与成交一致', () => {
  for (const [paid, lucky, credit] of [
    [100, false, 20],
    [56, true, 45],
    [150, true, 120],
  ] as const) {
    const s = start(543)
    s.done = 3
    s.owned = [{ id: 'B7', paid, wave: 1 }]
    s.gold = 268
    s.cards = lucky ? ['E4'] : []
    let body = ''
    const game = Object.assign(Object.create(Client.prototype), {
      profile: { active: s },
      box(title: string, content: string) {
        assert.equal(title, '出售装备')
        body = content
      },
    })
    game.action('sell 0')
    assert.ok(body.includes('实付 ' + paid + ' 金'))
    assert.ok(body.includes(starCoin + s.gold))
    assert.ok(body.includes('+' + credit + '</dd>'))
    sell(s, 0)
    assert.equal(s.gold, 268 + credit)
    assert.ok(body.includes(starCoin + s.gold))
  }
})
