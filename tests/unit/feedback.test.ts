import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, MAX_HP } from '../../src/game/battle.ts'
import { start, make, empty, statsFor, gears, seq } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import { Panel } from '../../src/game/pages.ts'
import { facts } from '../../src/game/inspect.ts'
import { pullDistance, thread } from '../../src/game/loom.ts'
import { landingSpot } from '../../src/game/station.ts'
import { canvasSize } from '../../src/game/ground.ts'

test('按列显示行优先盘面，横竖斜线保持原始索引', () => {
  const s = start(42),
    panel = new Panel()
  s.board = [0, 1, 2, 3, 1, 4, 5, 1, 0]
  s.rounds = [{ board: s.board, lines: [[1, 4, 7]], amount: 1, factor: 1, coins: 0 }]
  const html = panel.prep(s)
  const columns = html.split('<div class="reel">').slice(1)
  assert.deepEqual(
    columns.map((col) => Array.from(col.matchAll(/data-type="(\d+)"/g), (m) => Number(m[1]))),
    [
      [0, 3, 5],
      [1, 1, 1],
      [2, 4, 0],
    ],
  )
  assert.equal(columns[1]!.match(/symbol won/g)?.length, 3)
  assert.match(html, /x1="150" y1="50" x2="150" y2="250"/)
  assert.match(html, /命运织机/)
  assert.match(html, /loom-ring/)
  assert.doesNotMatch(html, /class="shuttle"/)
  panel.landing = true
  assert.match(panel.prep(s), /class="shuttle"/)
  panel.landing = false
  panel.previousBoard = [1, 2, 3, 4, 5, 0, 2, 3, 4]
  panel.spinIndex = 0
  const spinning = panel.prep(s).split('<div class="reel">').slice(1)
  assert.deepEqual(
    spinning.map((col) => Array.from(col.matchAll(/data-type="(\d+)"/g), (m) => Number(m[1])).slice(-3)),
    [
      [1, 4, 2],
      [2, 5, 3],
      [3, 0, 4],
    ],
  )
  assert.deepEqual(
    spinning.map((col) =>
      Array.from(col.matchAll(/data-type="(\d+)"/g), (m) => Number(m[1])).slice(0, 3),
    ),
    [
      [0, 3, 5],
      [1, 1, 1],
      [2, 4, 0],
    ],
  )
})
test('金环行程随织机高度缩放，回拉与超程限制在两端', () => {
  assert.equal(pullDistance(-15, 320), 0)
  assert.equal(pullDistance(56, 320), 0.5)
  assert.equal(pullDistance(56, 160), 1)
  assert.equal(pullDistance(200, 320), 1)
  assert.equal(pullDistance(0, 0), 0)
})
test('织梭沿中奖线穿行，静态盘面只留红线', () => {
  assert.ok(thread(2, 6, true).includes('translate(250 50) rotate(135)'))
  assert.ok(thread(0, 6, true).includes('rotate(90)'))
  assert.match(thread(3, 5, true), /--across:200px/)
  assert.doesNotMatch(thread(3, 5, false), /shuttle/)
})
test('地面可重叠且与顺序无关，元素和装备都提供悬浮信息', () => {
  const s = start(24)
  s.tray = seq(60).map((i) => make(s, i % 6))
  const panel = new Panel(),
    html = panel.prep(s)
  assert.equal(html.match(/data-prize=/g)?.length, 60)
  const spot = landingSpot(s.tray[42]!.id)
  s.tray.shift()
  assert.deepEqual(landingSpot(s.tray[41]!.id), spot)
  assert.doesNotMatch(html, /详情|领奖槽|data-do="prizes/)
  for (const g of s.tray) assert.match(facts(s, { prize: String(g.id) }), /暴击/)
  for (const [id, o] of Object.entries(gears)) assert.ok(facts(s, { gear: id }).includes(o.desc))
})
test('直线火球不随转向或死亡改道，风刃可重新锁定', () => {
  const b = new Battle(start(34))
  b.mobs = []
  const one = b.spawn(0, { x: 760, y: 344 }),
    two = b.spawn(0, { x: 640, y: 445 })
  const hit: number[] = []
  for (const type of [0, 4]) b.shoot(b.player, one, type, (e) => hit.push(e.id))
  const [fire, wind] = b.shots
  one.y += 75
  b.advanceShot(fire!)
  assert.equal(fire!.theta, 0)
  one.hp = 0
  b.advanceShot(wind!)
  assert.equal(wind!.target, two)
  assert.ok(wind!.theta > 1.5)
  for (let i = 0; i < 80 && b.advanceShot(fire!); i++) {}
  assert.deepEqual(hit, [])
  for (let i = 0; i < 30 && b.advanceShot(wind!); i++) {}
  assert.deepEqual(hit, [two.id])
})
test('火球只能击中沿途第一只怪，毒瓶的落点在抛出后固定', () => {
  const b = new Battle(start(123))
  b.mobs = []
  const far = b.spawn(0, { x: 730, y: 344 }),
    near = b.spawn(0, { x: 690, y: 344 })
  let id = 0
  b.shoot(b.player, far, 0, (e) => (id = e.id))
  for (let i = 0; i < 50 && b.advanceShot(b.shots[0]!); i++) {}
  assert.equal(id, near.id)
  let pos = 0
  b.throwBottle(b.player, far, (p) => (pos = p.x))
  const bottle = b.shots[1]!,
    x = bottle.landing!.point.x
  far.x += 150
  for (let i = 0; i < 65 && b.advanceShot(bottle); i++) {}
  assert.equal(pos, x)
})
test('30 血上限对回复和装备生效，原有风系存档保留词条和进度', () => {
  const p = empty(),
    s = (p.active = start(67)),
    g = make(s, 4)
  g.stats[0] = 4
  s.slots[0] = g
  s.owned = [{ id: 'G4', paid: 4, wave: 1 }]
  const data = validate(structuredClone(p)).active!
  assert.deepEqual(data.slots[0]!.stats, statsFor(4))
  assert.ok(data.slots[0]!.stats[0] < 4)
  assert.deepEqual(data.slots[0]!.aff, g.aff)
  const b = new Battle(data)
  assert.equal(b.hp, 30)
  b.hp = 29.5
  b.tick = 59
  b.mobs = []
  b.schedule = []
  b.advance(0, 0)
  assert.equal(b.hp, MAX_HP)
  b.report.kills = 14
  b.hp = 29
  b.hit(b.spawn(0, { x: 700, y: 340 }), { b: b.builds[0]!, slot: 0, n: 200, round: 1 })
  assert.equal(b.hp, 30)
})
test('高分屏采用物理分辨率，同时限制超宽屏开销', () => {
  assert.deepEqual(canvasSize(1280, 688, 1.5), [1920, 1032])
  assert.deepEqual(canvasSize(3840, 2064, 2), [2560, 1376])
})

test('风刃仅削弱普通一级伤害，金色和二级仍用原值', () => {
  assert.deepEqual(statsFor(4), [3, 0.28, 12, 170])
  assert.equal(statsFor(4, 0)[0], 3.5)
  assert.equal(statsFor(4, -1, 2)[0], 3.5)
})

test('重置教程保留正式局，旧存档只调整普通一级风刃', () => {
  const p = empty(),
    s = (p.active = start(40))
  const wind = make(s, 4, { route: -1 })
  wind.stats[0] = 3.5
  s.slots[0] = wind
  s.bag[0] = make(s, 4, { route: 0 })
  s.tray.push({ ...make(s, 4, { route: -1 }), l: 2, stats: statsFor(4, -1, 2) })
  p.tutorialSeen = false
  const saved = validate(structuredClone(p))
  assert.equal(saved.tutorialSeen, false)
  wind.stats[0] = 3
  assert.deepEqual(saved, p)
  assert.deepEqual(validate(structuredClone(saved)), saved)
})
