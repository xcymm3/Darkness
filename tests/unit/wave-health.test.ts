import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { CombatLog } from '../../src/game/combat-log.ts'
import { Panel } from '../../src/game/pages.ts'
import { buy, choose, depart, sell } from '../../src/game/prep.ts'
import { departureHealth, empty, make, maxHealth, start } from '../../src/game/state.ts'
import { decodeProgress, encodeProgress } from '../../src/game/cloud-sync.ts'
import { validate } from '../../src/game/save.ts'

function firstClear(remaining: number) {
  const s = start(712, 'health', 'campaign')
  s.slots[0] = make(s, 0, { quality: 0 })
  depart(s)
  const b = new Battle(s)
  assert.equal(b.hp, 300)
  b.over = b.win = true
  b.hp = remaining
  const p = { ...empty(), active: s, rev: 1, receipt: 'checkpoint' }
  b.finish(p)
  return p
}

test('每十二帧恢复一点，最大生命和装备不会放大自然恢复', () => {
  for (const armor of [false, true]) {
    const s = start(712)
    if (armor) s.owned.push({ id: 'H3', paid: 200, wave: 1 })
    const b = new Battle(s)
    b.schedule = []
    b.mobs = []
    b.hp = 75
    assert.equal(b.maxHP, armor ? 450 : 300)
    b.log = new CombatLog(b.maxHP, b.run.slots.length, b.hp)
    for (let i = 1; i <= 60; i++) {
      b.advance(0, 0)
      assert.equal(b.hp, 75 + Math.floor(i / 12))
    }
    assert.equal(b.log.minimum, 75)
    assert.equal(b.log.recovered['自然恢复'], 5)
  }
})

test('波末生命经过强化、战备、本机及云存档续玩仍相同，战败不带到新局', () => {
  const p = firstClear(73.25)
  const s = validate(structuredClone(p)).active!
  assert.equal(s.phase, 'choose')
  assert.equal(s.remainingHP, 73.25)
  choose(s, s.options[0]!)
  assert.match(new Panel().prep(s), /departure-hp low.*74 \/ 300/)
  depart(s)
  const saved = decodeProgress(encodeProgress({ ...p, active: s }).bytes)
  const b = new Battle(saved.active!)
  assert.equal(b.hp, 73.25)
  b.hp = 12
  assert.equal(new Battle(saved.active!).hp, 73.25)
  b.hp = 0
  b.over = true
  b.finish(saved)
  assert.equal(saved.active, null)
  assert.equal(new Battle(start(713)).hp, 300)
})

test('重铠只加上限，古木之心每波开战回满，出战前出售不触发', () => {
  const s = firstClear(49).active
  choose(s, s.options[0]!)
  s.stock = ['H3', 'H1', null]
  s.gold = 500
  buy(s, 0)
  assert.equal(maxHealth(s), 450)
  assert.equal(departureHealth(s), 49)
  buy(s, 1)
  assert.equal(s.remainingHP, 49)
  assert.equal(departureHealth(s), 540)
  assert.equal(new Battle(s).hp, 540)
  assert.match(new Panel().prep(s), /540 \/ 540/)
  sell(s, 1)
  assert.equal(new Battle(s).hp, 49)
  s.remainingHP = 400
  sell(s, 0)
  assert.equal(s.remainingHP, 300)
  assert.equal(new Battle(s).hp, 300)
})

test('目标达成同刻致命保留一点生命，旧存档缺字段兼容，损坏生命不入档', () => {
  const p = firstClear(-12)
  assert.equal(new Battle(p.active).hp, 1)
  delete p.active.remainingHP
  assert.equal(new Battle(validate(structuredClone(p)).active!).hp, 300)
  for (const hp of [0, -1, 301, NaN, Infinity]) {
    p.active.remainingHP = hp
    assert.throws(() => validate(structuredClone(p)), /剩余生命/)
  }
})
