import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, gears, make, start, find } from '../../src/game/state.ts'
import { buy, sell, merge, refill } from '../../src/game/prep.ts'
import {
  arrange,
  autoFill,
  benchWith,
  dismantle,
  moveGem,
  qualityOf,
  ready,
} from '../../src/game/inventory.ts'
import { Panel } from '../../src/game/pages.ts'
import { gearArt, waveIncome, traitGems } from '../../src/game/station.ts'
import { feedBench, feedOne } from '../../src/game/feeding.ts'
import { Battle } from '../../src/game/battle.ts'

function fixture() {
  const s = start(1729)
  s.phase = 'prep'
  s.done = 1
  s.slots[0] = make(s, 0, { route: -1 })
  s.gold = 500
  refill(s, false)
  for (const [i, t] of [0, 2, 1, 3, 0].entries()) {
    const g = make(s, t, { route: i === 3 ? 0 : -1 })
    g.aff = [{ kind: 0, bind: -1, q: 0, v: 8 }]
    s.bag[i] = g
  }
  return s
}
test('Three shelf slots, nine reels symbols, 36 movable cells, three equipped slots, one feeding target, individual item artwork', () => {
  const s = fixture(),
    html = new Panel().prep(s)
  assert.equal(s.stock.length, 3)
  assert.equal(s.locks.length, 3)
  assert.equal(html.match(/data-do="buy /g)?.length, 3)
  assert.equal(html.match(/class="symbol /g)?.length, 9)
  assert.equal(html.match(/data-zone="bag"/g)?.length, 36)
  assert.equal(html.match(/data-zone="slots"/g)?.length, 3)
  assert.equal(html.match(/data-zone="bench"/g)?.length, 1)
  assert.ok(!html.includes('data-do="work"') && !html.includes('data-do="shop"'))
  assert.equal(new Set(Object.keys(gears).map((id) => gearArt(id))).size, 30)
  assert.ok(Object.keys(gears).every((k) => !gearArt(k).includes('-20%')))
})
test('用金币买六件唯一装备，卖出才可换装，免费刷新用尽后禁用', () => {
  const s = fixture()
  s.gold = 1500
  for (const [i, id] of Object.keys(gears).slice(0, 6).entries()) {
    s.stock[0] = id
    buy(s, 0)
    assert.equal(s.owned.length, i + 1)
    s.stock[0] = id
    assert.throws(() => buy(s, 0))
  }
  s.stock[0] = 'G6'
  assert.throws(() => buy(s, 0))
  sell(s, 0)
  buy(s, 0)
  sell(s, 5)
  assert.equal(s.gold, 180)
  refill(s)
  assert.throws(()=>refill(s))
  assert.equal(s.gold, 180)
  assert.match(new Panel().prep(s), /data-do="refresh"[^>]+disabled[^>]*>[^]*?刷新已用完/)
  assert.ok(s.stock.every((id) => !s.owned.some((o) => o.id === id)))
})
test('第十波击败庭主的金币显示在下一次战备，首抽后让位给抽奖结果', () => {
  const s = start(21, 'mid-boss', 'campaign', 5)
  const panel = new Panel()
  assert.match(panel.selection(5, { ...empty(), clearedDifficulties: [0, 1, 2, 3, 4] }), /奖励 80 金/)
  assert.match(panel.selection(0, empty()), /奖励 80 金/)
  s.done = 9
  const w = new Battle(s).report
  w.clearGold = w.income = 80
  s.done = 10
  s.waves.push(w)
  assert.match(panel.prep(s), /击败庭主 \+80 金/)
  s.spins = 1
  s.note = '中奖 1 线'
  const result = panel.prep(s)
  assert.match(result, /中奖 1 线/)
  assert.doesNotMatch(result, /击败庭主 \+80 金/)
  assert.equal(waveIncome(w, s.mode).details, '击败庭主 +80 金')
})
test('本波收入分列守波奖励、拾取与利息，旧序章按差额补显教学补助', () => {
  const w = new Battle(start(71)).report
  Object.assign(w, { clearGold: 25, mobGold: 9, boxGold: 10, bonusGold: 2, interest: 4, income: 50 })
  assert.equal(waveIncome(w, 'campaign').details, '守波奖励 +25 金　怪物 +9　宝箱 +10　遗落加倍 +2　利息 +4')
  delete w.clearGold
  Object.assign(w, { handGold: 3, income: 73 })
  assert.equal(waveIncome(w, 'prologue').reward, '教学补助 +45 金')
  assert.match(waveIncome(w, 'prologue').details, /旧装备 \+3/)
  assert.equal(waveIncome(w, 'campaign').reward, '')
  assert.equal(w.clearGold, undefined)
})
test('Drag to free space, exchange locked items, move on and off the team, including full bag', () => {
  const s = fixture(),
    a = s.bag[0]!,
    b = s.bag[1]!,
    startGem = s.slots[0]!
  a.lock = true
  moveGem(s, a.id, 'bag', 35)
  assert.equal(s.bag[0], null)
  moveGem(s, a.id, 'bag', 1)
  assert.equal(s.bag[35], b)
  moveGem(s, a.id, 'slots', 1)
  assert.equal(s.slots[1], a)
  moveGem(s, a.id, 'slots', 0)
  assert.equal(s.slots[1], startGem)
  moveGem(s, a.id, 'slots', 2)
  assert.equal(s.slots[0], null)
  s.bag = s.bag.map((g) => g ?? make(s, 1))
  moveGem(s, a.id, 'bag', 35)
  assert.equal(s.slots[2], b)
  assert.ok(s.bag[35]?.lock)
  assert.throws(() => moveGem(s, a.id, 'bag', 36))
  assert.equal(new Set([...s.bag, ...s.slots].filter(Boolean)).size, 38)
})
test('Both sorts preserve workbench IDs, quality follows route, result replaces locked active base', () => {
  const s = fixture(),
    base = s.slots[0]!
  base.lock = true
  let bench = benchWith(s, [0, 0, 0], 2, s.bag[1]!.id)
  bench = benchWith(s, bench, 0, s.bag[2]!.id)
  bench = benchWith(s, bench, 1, base.id)
  arrange(s, 'quality')
  assert.deepEqual(
    s.bag.slice(0, 5).map((g) => qualityOf(g!)),
    [1, 0, 0, 0, 0],
  )
  arrange(s, 'type')
  assert.deepEqual(
    s.bag.slice(0, 5).map((g) => g!.t),
    [0, 0, 1, 2, 3],
  )
  assert.ok(ready(s, bench))
  const product = merge(s, bench[1], [bench[0], bench[2]])
  assert.equal(s.slots[0]!.id, product)
  assert.ok(s.slots[0]!.lock)
  assert.equal(s.slots[0]!.l, 2)
  assert.equal(qualityOf(s.slots[0]!), 0)
  assert.equal(s.bag.filter(Boolean).length, 3)
})
test('Workbench rejects protected or incompatible ingredients and supports constrained autofill', () => {
  const s = fixture(),
    e = s.bag[0]!
  e.lock = true
  s.bag[1]!.l = 2
  const base = benchWith(s, [0, 0, 0], 1, e.id)
  assert.throws(() => benchWith(s, base, 0, s.slots[0]!.id))
  s.slots[0]!.lock = true
  assert.throws(() => benchWith(s, base, 0, s.slots[0]!.id))
  assert.equal(benchWith(s, base, 2, s.bag[1]!.id)[2], s.bag[1]!.id)
  assert.throws(() => benchWith(s, base, 0, e.id))
  const filled = autoFill(s, base)
  assert.ok(ready(s, filled))
  assert.notEqual(filled[0], filled[2])
  assert.equal(ready(s, [filled[0], filled[1], 0]), true)
})
test('Dragging gems to trash never sells, never deletes a protected or final gem', () => {
  const s = fixture(),
    e = s.bag[0]!
  e.lock = true
  assert.throws(() => dismantle(s, e.id))
  assert.throws(() => dismantle(s, s.slots[0]!.id))
  moveGem(s, s.slots[0]!.id, 'bag', 30)
  for (const g of s.bag) if (g && !g.lock) dismantle(s, g.id)
  e.lock = false
  assert.throws(() => dismantle(s, e.id))
  assert.equal(find(s, e.id), e)
  assert.equal(s.gold, 500)
})

test('堆叠领奖按品质从低到高绘制，保留原始奖励顺序、落点和逐枚操作', () => {
  const s = fixture()
  s.tray = [3, 0, 2, 3, 1].map((quality) => make(s, 0, { quality }))
  s.tray[0]!.lock = true
  const snapshot = structuredClone(s)
  const html = new Panel().prep(s)
  const ids = [...html.matchAll(/data-prize="(\d+)"/g)].map((v) => Number(v[1]))
  const ordered = [1, 4, 2, 3, 0].map((i) => s.tray[i]!.id)
  assert.deepEqual(ids, ordered)
  assert.match(html, /已锁定，点击入库/)
  for (const id of ids) assert.ok(html.includes(`data-do="collect ${id}"`))
  assert.deepEqual(s, snapshot)
})

test('普通外框仍能看见独立的蓝紫双词条，地面、仓库、出战和吞噬主体都显示对应图标', () => {
  const s = start(97)
  const g = make(s, 0, { quality: 0 })
  g.l = 2
  g.evolution = 0
  g.aff = [
    { q: 1, kind: 6, bind: -1, v: 40 },
    { q: 2, kind: 10, bind: -1, v: 180, p: 48 },
  ]
  s.bag[0] = g
  s.slots[0] = { ...g, id: ++s.serial }
  s.tray.push({ ...g, id: ++s.serial })
  const panel = new Panel()
  panel.bench = [0, g.id, 0]
  const screen = panel.prep(s)
  const facets = traitGems(g)
  assert.match(facets, /class="trait-mark q1" data-trait="6".*class="trait-mark q2" data-trait="10"/)
  assert.equal(screen.split(facets).length - 1, 4)
  assert.equal(screen.match(/词条 稀有完美 满血时伤害 \+40%、史诗重炮 攻击 \+180%，攻速 −48%/g)?.length, 4)
  assert.match(screen, /class="socket q0[^>]+data-zone="bench" data-index="1"/)
})

test('地面主体只展示一个目标，区分已获经验、待确认损失与四级后的进度', () => {
  const s = start(281)
  const g = make(s, 1, { quality: 2 })
  const feed = make(s, 0, { quality: 0 })
  feed.aff = [{ kind: 0, bind: -1, q: 0, v: 8 }]
  const valuable = make(s, 2, { quality: 3 })
  valuable.l = 2
  valuable.evolution = 1
  valuable.aff = [
    { kind: 0, bind: -1, q: 0, v: 8 },
    { kind: 2, bind: -1, q: 0, v: 5 },
  ]
  s.tray.push(g, feed, valuable)
  const panel = new Panel()
  function screen() {
    panel.bench = feedBench(s)
    return panel.prep(s)
  }
  assert.match(screen(), /先放主体/)
  feedOne(s, g.id)
  assert.match(screen(), /拖入即吞噬 · 点主体放回地面/)
  feedOne(s, feed.id)
  assert.match(screen(), /经验 1\/2/)
  assert.match(screen(), /data-do="fill"/)
  assert.doesNotMatch(screen(), /data-do="merge"/)
  feedOne(s, valuable.id, true)
  const pending = screen()
  assert.match(pending, /材料 ×1/)
  assert.match(pending, /Ⅰ → Ⅱ/)
  assert.match(pending, /--held:50%;--projected:100%/)
  assert.match(pending, /待确认 · \+2 经验 · 损失 1/)
  assert.doesNotMatch(pending, /data-do="fill"/)
  g.l = 5
  g.evolution = 0
  g.xp = 8
  s.feeding!.parts = []
  assert.match(screen(), /经验 8\/25/)
  assert.match(screen(), /--held:32%;--projected:32%/)
})

test('已购装备按阵容显示失效标识，保留可售状态与选中报价', () => {
  const s = fixture()
  s.owned = [{ id: 'T1', wave: 1, paid: 100 }]
  const view = new Panel()
  assert.match(view.prep(s), /data-do="sell T1" class="gear-cell dormant".*未激活/)
  s.slots[1] = make(s, 1)
  s.slots[2] = make(s, 2)
  assert.match(view.prep(s), /data-do="sell T1" class="gear-cell"/)
  view.selling = 'T1'
  assert.match(view.prep(s), /再点出售 · 三相棱镜 .*\+20/)
})
