import { evolve } from '../../src/game/prep.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, make, seq, find } from '../../src/game/state.ts'
import { spin, spinCost, depart, buy, refill, merge, offer, choose } from '../../src/game/prep.ts'
import { collect, stagePrize, ready, moveGem, benchWith } from '../../src/game/inventory.ts'
import { validate } from '../../src/game/save.ts'
import { Panel } from '../../src/game/pages.ts'
import { unclaimed } from '../../src/game/station.ts'

const hit = [0, 0, 0, 1, 2, 3, 4, 5, 1]
const miss = [0, 1, 2, 3, 4, 5, 1, 5, 4]
test('初始只够首抽，无初始火，商店锁到首波结束，开局和领奖均可续玩', () => {
  const p = empty()
  const s = (p.active = start(727))
  const view = new Panel()
  assert.equal(s.phase, 'prep')
  assert.equal(s.gold, 10)
  assert.equal(spinCost(s), s.gold)
  assert.deepEqual(s.slots, [null, null, null])
  assert.ok(!s.bag.some(Boolean) && !s.tray.length && !s.stock.some(Boolean))
  assert.match(view.prep(s), /守住第 1 波后解锁/)
  assert.doesNotMatch(view.prep(s), /data-do="(refresh|buy|hold)/)
  assert.throws(() => depart(s))
  assert.throws(() => buy(s, 0))
  assert.throws(() => refill(s))
  assert.deepEqual(validate(structuredClone(p)), p)
  spin(s, miss)
  assert.ok(s.tray.length > 0 && !s.bag.some(Boolean))
  assert.throws(() => spin(s))
  assert.throws(() => depart(s))
  const r = validate(structuredClone(p)).active!
  const g = r.tray[0]!
  assert.match(view.prep(r), /data-prize=/)
  collect(r, g.id)
  assert.throws(() => collect(r, g.id))
  assert.equal(r.bag[0], g)
  assert.throws(() => depart(r))
  moveGem(r, g.id, 'slots', 0)
  depart(r)
  assert.equal(r.phase, 'fight')
  r.done = 1
  offer(r)
  choose(r, r.options[0]!)
  assert.ok(r.stock.every(Boolean))
  assert.equal(r.spins, 0)
  assert.match(view.prep(r), /data-do="refresh"/)
})
test('连续开局可抽到六系，首抽不中时后台重抽只扣一次', () => {
  const seen = new Set()
  for (let seed = 1; seed <= 300; seed++) {
    const s = start(seed)
    spin(s)
    assert.ok(s.tray.length && s.gold < spinCost(s))
    assert.equal(s.total, 1)
    for (const g of s.tray) seen.add(g.t)
  }
  assert.equal(seen.size, 6)
})
test('爆奖叠放，满仓不丢，直接送到中左右三格，可以继续放入和跨级吞噬', () => {
  const s = start(57)
  s.done = 2
  s.gold = 90
  s.cards = ['W5']
  s.bag = seq(36).map(() => make(s, 1))
  spin(s, Array(9).fill(5))
  const u = new Panel()
  const [a, b, c, d] = s.tray
  assert.equal(s.tray.length, 16)
  assert.doesNotMatch(u.prep(s), /data-do="prizes /)
  assert.equal(u.prep(s).match(/data-prize=/g)?.length, 16)
  assert.throws(() => collect(s, a!.id), /仓库已满/)
  u.bench = stagePrize(s, u.bench, a!.id)
  assert.throws(() => stagePrize(s, u.bench, a!.id))
  u.bench = stagePrize(s, u.bench, b!.id)
  u.bench = stagePrize(s, u.bench, c!.id)
  assert.deepEqual(u.bench, [b!.id, a!.id, c!.id])
  assert.equal(stagePrize(s, u.bench, d!.id)[3], d!.id)
  assert.equal(unclaimed(s, u).length, 13)
  assert.ok(ready(s, u.bench))
  const id = merge(s, a!.id, [b!.id, c!.id])
  assert.equal(s.bag.filter(Boolean).length, 36)
  assert.equal(s.tray.length, 14)
  assert.equal(find(s, id)?.l, 2)
  assert.equal(find(s, b!.id), null)
  evolve(s, 0)
  assert.equal(stagePrize(s, [0, id, 0], d!.id)[0], d!.id)
  assert.throws(() => moveGem(s, id, 'bag', 0))
  moveGem(s, id, 'slots', 0)
  assert.equal(s.slots[0]?.id, id)
  assert.equal(s.tray.length, 13)
})
test('跨波保留未领取奖励，撤下返回原处，出战主体可消耗领奖槽与仓库材料', () => {
  const s = start(221),
    u = new Panel()
  spin(s, hit)
  const id = s.tray[0]!.id
  u.bench = stagePrize(s, u.bench, id)
  assert.equal(unclaimed(s, u).length, 0)
  u.reset()
  assert.equal(unclaimed(s, u)[0]!.id, id)
  s.tray[0]!.route = -1
  s.slots[0] = make(s, 0, { route: -1 })
  s.bag[0] = make(s, 1, { route: -1 })
  depart(s)
  s.done = 1
  offer(s)
  choose(s, s.options[0]!)
  u.bench = benchWith(s, u.bench, 1, s.slots[0].id)
  u.bench = stagePrize(s, u.bench, id)
  u.bench = benchWith(s, u.bench, 2, s.bag[0].id)
  assert.ok(ready(s, u.bench))
  merge(s, u.bench[1], [u.bench[0], u.bench[2]])
  assert.equal(s.slots[0].l, 2)
  assert.ok(!s.tray.length && !s.bag[0])
})
test('落地主体直升三级可恢复，旧存档补空槽，跨容器重复编号拒绝写入', () => {
  const s = start(222)
  s.tray = seq(9).map((i) => make(s, i % 6, { quality: 0 }))
  const id = merge(
    s,
    s.tray[0]!.id,
    s.tray.slice(1).map((g) => g.id),
  )
  evolve(s, 1)
  assert.equal(s.tray[0]?.l, 3)
  const restored = validate({ ...empty(), active: structuredClone(s) }).active!
  assert.equal(restored.phase, 'prep')
  assert.throws(() => collect(restored, id))
  evolve(restored, 2)
  collect(restored, id)
  assert.equal(restored.bag[0]!.aff.length, 3)
  assert.equal(restored.bag[0]!.route, -1)
  restored.tray.push(restored.bag[0]!)
  assert.throws(() => validate({ ...empty(), active: restored }))
  Reflect.deleteProperty(restored, 'tray')
  assert.deepEqual(validate({ ...empty(), active: restored }).active!.tray, [])
})
test('演出中隐藏结果，停下显示弹出奖励，空盘不干扰领奖', () => {
  const s = start(574),
    u = new Panel()
  spin(s, hit)
  u.spinIndex = 0
  const html = u.prep(s)
  assert.doesNotMatch(html, /data-prize=/)
  assert.doesNotMatch(html, /跳过演出|data-do="skip"/)
  assert.equal(html.match(/data-do="pay"/g)?.length, 1)
  assert.match(html, /data-do="pay"[^>]*disabled/)
  assert.deepEqual(html.match(/--turns:\d+/g), ['--turns:8', '--turns:11', '--turns:14'])
  u.spinIndex = -1
  assert.match(u.prep(s, true), /prize q\d fall/)
  s.done = 1
  s.gold = 100
  spin(s, [0, 1, 0, 2, 3, 1, 1, 2, 3])
  assert.equal(s.phase, 'prep')
  assert.equal(s.total, 2)
  assert.equal(s.tray.length, 1)
})

test('只有新开奖绘制连线，入库、上阵、恢复后保留静态连线', () => {
  const s = start(731),
    panel = new Panel()
  spin(s, hit)
  const id = s.tray[0]!.id
  const result = panel.prep(s, true)
  assert.match(result, /class="win-lines reveal"/)
  const checkLine = () => {
    const html = panel.prep(s)
    assert.match(html, /class="win-lines"[^>]+><line /)
    assert.doesNotMatch(html, /reveal|prize q\d fall/)
  }
  collect(s, id)
  checkLine()
  moveGem(s, id, 'slots', 0)
  checkLine()
  panel.reset()
  checkLine()
})
