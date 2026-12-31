import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, MAX_HP } from '../../src/game/battle.ts'
import { start, make, empty, statsFor, gears, seq } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import { Panel } from '../../src/game/pages.ts'
import { facts } from '../../src/game/inspect.ts'
import { Lesson } from '../../src/game/tutorial.ts'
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
  assert.match(html, /魔女塔罗/)
  assert.match(html, /class="grip"/)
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
    spinning.map((col) => Array.from(col.matchAll(/data-type="(\d+)"/g), (m) => Number(m[1])).slice(0, 3)),
    [
      [0, 3, 5],
      [1, 1, 1],
      [2, 4, 0],
    ],
  )
})
test('只有铜环可以抽奖，教程指向同一个入口，余额不足或转动中禁用', () => {
  const s = start(42),
    panel = new Panel(),
    lesson = new Lesson(start(42, 'preview', 'prologue'))
  const html = panel.prep(s)
  assert.equal(lesson.selector, '[data-do="pay"]')
  assert.equal(html.match(/data-do="pay"/g)?.length, 1)
  assert.match(html, /data-do="pay" class="lever" +aria-label="点击铜环抽奖，花费10金币"/)
  assert.doesNotMatch(html, /data-do="skip"/)
  s.gold = 9
  assert.match(panel.prep(s), /data-do="pay" class="lever" disabled/)
  s.gold = 100
  panel.spinIndex = 0
  assert.match(panel.prep(s), /data-do="pay" class="lever" disabled/)
})
test('三列微调仅显示箭头图标，保留列号、方向和费用的无障碍说明', () => {
  const s = start(42),
    panel = new Panel()
  const buttons = [...panel.prep(s).matchAll(/data-do="nudge (\d)"([^>]*)>(.*?)<\/button>/g)]
  assert.equal(buttons.length, 3)
  buttons.forEach(([, col, attrs, body], i) => {
    assert.equal(col, String(i))
    assert.ok(attrs!.includes('微调第' + (i + 1) + '列，向下移动一格，10 金币'))
    assert.match(attrs!, /disabled/)
    assert.match(body!, /^<svg .*<\/svg>$/)
    assert.equal(body!.replace(/<[^>]+>/g, ''), '')
  })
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
  for (const [id, o] of Object.entries(gears)) {
    const text = facts(s, { gear: id }).replace(/<[^>]+>/g, '')
    assert.ok(text.includes(o.desc))
  }
})
test('悬停提示显示新售价与已购黄金王冠的实际收益和卖价', () => {
  const s = start(24)
  assert.match(facts(s, { gear: 'G1' }), /售价 25 金/)
  assert.match(facts(s, { gear: 'B7' }), /售价 200 金/)
  s.owned = [{ id: 'B7', paid: 100, wave: 1 }]
  s.gold = 14
  assert.match(facts(s, { gear: 'B7' }), /当前伤害 \+0%　暴击率 \+0%/)
  s.gold++
  const crown = facts(s, { gear: 'B7' })
  assert.match(crown, /当前伤害 \+2%　暴击率 \+2%/)
  assert.match(crown, /实付 100 金 · 售出返 20 金/)
})
test('直线火球不随转向或死亡改道，风刃可重新锁定', () => {
  const b = new Battle(start(34))
  b.mobs = []
  const one = b.spawn(0, { x: b.player.x + 120, y: b.player.y }),
    two = b.spawn(0, { x: b.player.x, y: b.player.y + 101 })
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
  const far = b.spawn(0, { x: b.player.x + 90, y: b.player.y }),
    near = b.spawn(0, { x: b.player.x + 50, y: b.player.y })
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
test('300 血上限对回复和装备生效，原有风系存档保留词条和进度', () => {
  const p = empty(),
    s = (p.active = start(67)),
    g = make(s, 4, { quality: 0 })
  s.elementVersion = 5
  g.stats = statsFor(4)
  g.aff = [{ kind: 0, q: 0, bind: -1 }]
  g.xp = 1
  s.slots[0] = g
  s.owned = [{ id: 'G4', paid: 4, wave: 1 }]
  const data = validate(structuredClone(p)).active!
  assert.deepEqual(data.slots[0]!.stats, statsFor(4))
  assert.ok(data.slots[0]!.stats[0] < 4)
  assert.equal(data.elementVersion, 7)
  assert.equal(data.slots[0]!.xp, 1)
  assert.deepEqual(data.slots[0]!.aff, [{ kind: 0, q: 0, bind: -1, v: 8 }])
  const b = new Battle(data)
  assert.equal(b.hp, 300)
  b.hp = 299.5
  b.tick = 59
  b.mobs = []
  b.schedule = []
  b.advance(0, 0)
  assert.equal(b.hp, MAX_HP)
  b.report.kills = 14
  b.hp = 299
  b.hit(b.spawn(0, { x: 700, y: 340 }), { b: b.builds[0]!, slot: 0, n: 200, round: 1 })
  assert.equal(b.hp, 299)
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

test('重置教程保留正式局，旧存档等待确认前不改变元素', () => {
  const p = empty(),
    s = (p.active = start(40))
  const wind = make(s, 4, { route: -1 })
  Reflect.deleteProperty(s, 'elementVersion')
  wind.stats[0] = 3.5
  s.slots[0] = wind
  s.bag[0] = make(s, 4, { route: 0 })
  s.tray.push({ ...make(s, 4, { route: -1 }), l: 2, stats: statsFor(4, -1, 2) })
  p.tutorialSeen = false
  const saved = validate(structuredClone(p))
  assert.equal(saved.tutorialSeen, false)
  assert.deepEqual(saved, p)
  assert.deepEqual(validate(structuredClone(saved)), saved)
})
