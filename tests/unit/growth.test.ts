import { facts } from '../../src/game/inspect.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, empty, make, skill, seq, build } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import {
  autoFill,
  benchWith,
  materials,
  visibleBench,
  stageGem,
  type Bench,
} from '../../src/game/inventory.ts'
import { depart, spin, evolve, merge, nudge, refill, refreshFee, beginPrep } from '../../src/game/prep.ts'
import {
  qualityRoll,
  rolledTrait,
  traitRoll,
  feedBonus,
  lossXP,
  yieldXP,
  progress,
  syncForm,
  traitPool,
} from '../../src/game/growth.ts'
import { evolutionPage, Panel } from '../../src/game/pages.ts'
import { Battle } from '../../src/game/battle.ts'

const plain = () => [rolledTrait(0, () => 0)]

test('未点亮微光时只出前三档，元素与初始词条独立判定', () => {
  const samples = seq(100)
  assert.deepEqual(
    seq(4).map((i) => samples.filter((n) => qualityRoll(n) === i).length),
    [89, 9, 2, 0],
  )
  assert.deepEqual(
    seq(4).map((i) => samples.filter((n) => traitRoll(n) === i).length),
    [89, 9, 2, 0],
  )
  const s = start(90123),
    other = start(90123)
  const table = seq(4).map(() => [0, 0, 0, 0])
  for (let i = 0; i < 100000; i++) {
    const g = make(s, i % 6)
    assert.equal(g.aff.length, 1)
    table[g.quality]![g.aff[0]!.q]!++
    assert.deepEqual(make(other, i % 6, { quality: 3 }).aff, g.aff)
  }
  table.forEach((row, i) => {
    const n = row.reduce((a, b) => a + b)
    assert.ok(Math.abs(n / 100000 - [0.89, 0.09, 0.02, 0][i]!) < 0.006)
    assert.equal(row[3],0)
    if(i===3) return assert.equal(n,0)
    row.forEach((count, k) => assert.ok(Math.abs(count / n - [0.89, 0.09, 0.02, 0][k]!) < 0.055))
  })
})
test('所有 24 种初始形态和 48 个进化分支可在战斗造成伤害，三四级不再换形态', () => {
  const names = new Set<string>()
  for (const t of seq(6))
    for (const quality of seq(4))
      for (const evolution of [-1, 0, 1]) {
        const s = start(472)
        const g = (s.slots[0] = make(s, t, { quality }))
        if (evolution >= 0) {
          s.bag[0] = make(s, 0)
          s.bag[1] = make(s, 1)
          merge(s, g.id, [2, 3])
          const a = s.evolution!.choices[evolution]!
          evolve(s, evolution)
          assert.equal(g.aff[1], a)
          const name = skill(g)
          for (const n of [6, 18]) {
            s.tray = seq(n).map(() => make(s, t))
            merge(s, g.id, s.tray.map((part) => part.id))
            assert.equal(s.evolution!.choices.length, 3)
            assert.equal(s.evolution!.level, g.l)
            evolve(s, (t + quality + evolution) % 3)
            assert.equal(g.l, n === 6 ? 3 : 4)
            assert.equal(g.evolution, evolution)
            assert.equal(g.aff.length, g.l)
            assert.equal(s.evolution, undefined)
            assert.equal(skill(g), name)
          }
        }
        names.add(skill(g))
        validate({ ...empty(), active: s })
        const battle = new Battle(s)
        battle.mobs = []
        battle.schedule = []
        for (const i of seq(12)) {
          const a = (i * Math.PI) / 6
          const r = i % 2 ? 76 : 40
          const e = battle.spawn(0, { x: battle.player.x + r * Math.cos(a), y: battle.player.y + r * Math.sin(a) })
          e.hp = e.max = 10000
          e.speed = 0
        }
        for (let i = 0; i < 150; i++) battle.advance(0, 0, true)
        assert.ok(battle.report.damage[0]! > 0, skill(g))
      }
  assert.equal(names.size, 72)
})
test('跨级吞噬允许部分投入、批量混用，超额经验和进化选项随存档保留', () => {
  const s = start(7)
  const base = (s.slots[0] = make(s, 0, { quality: 0 }))
  base.lock = true
  const original = base.aff[0]!
  const other = (s.bag[0] = make(s, 1, { quality: 3 }))
  other.aff = plain()
  merge(s, base.id, [other.id])
  assert.equal(base.xp, 1)
  assert.equal(s.evolution, undefined)
  let bench: Bench = [0, base.id, 0]
  for (const [i, l] of [2, 1, 1, 1, 1, 1].entries()) {
    const g = (s.bag[i] = { ...make(s, i % 6, { quality: 3 }), aff: plain(), l })
    bench = stageGem(s, bench, g.id)
  }
  assert.equal(materials(bench).length, 6)
  assert.equal(merge(s, base.id, materials(bench)), base.id)
  assert.equal(base.l, 3)
  assert.equal(base.xp, 0)
  assert.ok(base.lock)
  assert.deepEqual(base.aff, [original])
  assert.equal(base.quality, 0)
  const stored = validate(JSON.parse(JSON.stringify({ ...empty(), active: s }))).active!
  assert.deepEqual(stored.evolution, s.evolution)
  const html = evolutionPage(stored)
  assert.match(html, /三重火弹/)
  assert.match(html, /追踪火弹/)
  assert.equal(html.match(/data-do="evolve /g)?.length, 2)
  assert.throws(() => depart(stored))
  assert.throws(() => spin(stored))
  assert.throws(() => evolve(stored, 2))
  const choice = stored.evolution!.choices[1]
  evolve(stored, 1)
  const g = stored.slots[0]!
  assert.deepEqual(g.aff, [original, choice])
  assert.equal(stored.evolution!.choices.length, 3)
  const third = stored.evolution!.choices[2]
  assert.throws(() => depart(stored))
  assert.throws(() => evolve(stored, 3))
  evolve(stored, 2)
  assert.deepEqual(g.aff, [original, choice, third])
  assert.throws(() => evolve(stored, 0))
  assert.equal(skill(g), '追踪火弹')
  assert.ok(g.lock)
  assert.equal(validate({ ...empty(), active: stored }).active!.evolution, undefined)
  const bad = structuredClone(stored)
  bad.slots[0]!.aff[0]!.q = 99
  assert.throws(() => validate({ ...empty(), active: bad }))
})
test('自动填充和吞噬损耗维持早期曲线，四级后继续升级且保留进化方向', () => {
  const s = start(15)
  const base = (s.slots[0] = make(s, 2, { quality: 2 }))
  base.aff = plain()
  for (const [i, l] of [1, 2, 3, 4].entries()) {
    const g = { ...base, l }
    assert.equal(yieldXP(g), [1, 2, 6, 16][i])
    assert.equal(lossXP(g), [0, 1, 3, 8][i])
  }
  assert.equal(yieldXP({ ...base, l: 2, xp: 5 }), 5)
  s.bag = s.bag.map(() => ({ ...make(s, 5, { quality: 0 }), aff: plain() }))
  s.bag[0]!.lock = true
  s.bag[1]!.aff = [rolledTrait(11, () => 0)]
  s.bag[2]!.quality = 3
  for (const n of [2, 6, 15]) {
    const selected = materials(autoFill(s, [0, base.id, 0]))
    assert.equal(selected.length, n)
    assert.ok(selected.every((id) => id > 4))
    merge(s, base.id, selected)
    evolve(s, 0)
  }
  const before = build(s, base)
  s.tray = seq(21).map(() => ({ ...make(s, 0), aff: plain() }))
  merge(
    s,
    base.id,
    s.tray.map((g) => g.id),
  )
  assert.equal(base.l, 5)
  assert.match(progress(base), /经验 1\/25/)
  assert.equal(s.evolution!.choices.length, 3)
  assert.ok(Math.abs(build(s, base).base / before.base - 5.5/4.75) < 1e-6)
  evolve(s, 1)
  assert.equal(s.evolution, undefined)
  assert.equal(base.evolution, 0)
  assert.equal(base.aff.length, 5)
  assert.equal(yieldXP(base) + lossXP(base), 45 + feedBonus(base))
})
test('追踪火弹改变弹道，普通火弹保持直线。词条覆盖每个品质', () => {
  for (const evolution of [-1, 1]) {
    const s = start(1)
    const g = (s.slots[0] = make(s, 0, { quality: 0 }))
    g.evolution = evolution
    syncForm(g)
    const b = new Battle(s)
    b.mobs = []
    const e = b.spawn(0, { x: b.player.x + 100, y: b.player.y })
    b.attack()
    const a = b.shots[0]!
    e.y -= 30
    b.advanceShot(a)
    assert.equal(!!a.target, evolution === 1)
    assert.equal(a.theta !== 0, evolution === 1)
  }
  for (const [q, kinds] of traitPool.entries())
    for (const kind of kinds) {
      const s = start(42)
      const g = (s.slots[0] = make(s, 0, { quality: 0 }))
      g.aff = [rolledTrait(kind, () => 0)]
      assert.equal(g.aff[0]!.q, q)
      const b = build(s, g)
      assert.ok(b.base > 0 && b.interval > 0)
      if (kind === 10) assert.deepEqual([b.base, b.interval], [g.stats[0] * 2.4, g.stats[1] / 0.6])
      if (kind === 11) assert.equal(b.crit, 1)
      if ([5, 6, 7, 16].includes(kind)) {
        const battle = new Battle(s)
        battle.hp = kind === 5 ? 150 : 300
        const e = battle.spawn(0, { x: battle.player.x + 40, y: battle.player.y })
        e.hp = 100
        e.max = kind === 7 ? 500 : 100
        battle.damage(e, 10, { b, n: 10, slot: 0, round: 3 })
        assert.equal(e.hp, kind === 7 ? 80 : kind === 16 ? 82 : 87)
      }
    }
})
test('塔罗眼纹牌背、铜环与三列依次翻牌，新增强化只改变约定的结算', () => {
  const s = start(987)
  s.gold = 5000
  s.cards = ['W7', 'W8', 'W6', 'E6']
  s.done = 1
  beginPrep(s)
  assert.equal(refreshFee(s), 0)
  refill(s)
  assert.equal(refreshFee(s), 15)
  const panel = new Panel()
  const board = panel.prep(s)
  assert.equal(board.match(/class="card-back"/g)?.length, 9)
  assert.equal(board.match(/class="card-face"/g)?.length, 9)
  assert.match(board, /魔女塔罗/)
  assert.match(board, /ribbon-tail/)
  let corners = 0,
    nudges = 0,
    redraws = 0
  for (let i = 0; i < 50; i++) {
    spin(s, Array(9).fill(1))
    if ([0, 2, 6, 8].some((j) => s.board[j] === 6)) corners++
    nudge(s, 0, 2)
    if (s.board[0] === 6) nudges++
    spin(s, [0, 1, 2, 2, 3, 4, 5, 4, 1])
    if (s.board[1] !== 1) redraws++
    s.gold = 5000
  }
  assert.ok(corners && nudges && redraws)
})

test('拖入已占用的材料位继续追加，主体固定，批量可审核，不消耗出战或锁定材料', () => {
  const s = start(174)
  const base = (s.slots[0] = make(s, 0))
  const bench = new Panel()
  bench.bench = benchWith(s, bench.bench, 1, base.id)
  for (let i = 0; i < 7; i++) {
    const g = (s.bag[i] = make(s, 1))
    bench.bench = benchWith(s, bench.bench, 0, g.id)
    const [left, mid, right] = visibleBench(bench.bench)
    assert.equal(bench.bench[mid], base.id)
    assert.ok([bench.bench[left], bench.bench[right]].includes(g.id))
    assert.equal(materials(bench.bench).length, i + 1)
  }
  const screen = bench.prep(s)
  assert.equal(screen.match(/data-zone="bench"/g)?.length, 1)
  assert.match(screen, /材料 ×7/)
  bench.bench[0] = 0
  const latest = (s.bag[7] = make(s, 0))
  bench.bench = stageGem(s, bench.bench, latest.id)
  assert.equal(bench.bench[visibleBench(bench.bench)[2]], latest.id)
  assert.equal(materials(bench.bench).length, 7)
  const protectedGem = (s.slots[1] = make(s, 5))
  assert.throws(() => benchWith(s, bench.bench, 0, protectedGem.id))
  s.bag[3]!.lock = true
  const before = structuredClone(s)
  assert.throws(() => merge(s, base.id, materials(bench.bench)))
  assert.deepEqual(s, before)
})

test('牌面预告真实中奖形态与概率，满月回馈先报全价，再显示返利与净价', () => {
  const s = start(491)
  const html = facts(s, { type: '0' })
  for (const entry of ['火弹', '爆裂火球', '火雨', '陨日', '89%', '9%', '2%', '0%'])
    assert.ok(html.includes(entry))
  s.cards = ['E10']
  assert.match(facts(s, { gear: 'G1' }), /首购需 20 金.*返 4 金.*实付 16 金/)
  s.firstPurchase = true
  assert.doesNotMatch(facts(s, { gear: 'G1' }), /首购需/)
  const panel = new Panel()
  spin(s)
  panel.spinIndex = 0
  const spinHtml = panel.prep(s)
  assert.equal(spinHtml.match(/symbol passing/g)?.length, 66)
  assert.equal(spinHtml.match(/symbol reveal/g)?.length, 9)
  assert.equal(spinHtml.match(/symbol conceal/g)?.length, 9)
  assert.equal(spinHtml.match(/class="card-face"/g)?.length, 18)
})

function exercise(t: number, quality: number, choice: number, distance: number) {
  const s = start(6109)
  const g = (s.slots[0] = make(s, t, { quality }))
  g.aff = []
  g.l = choice < 0 ? 1 : 2
  g.evolution = choice
  syncForm(g)
  const b = new Battle(s)
  b.schedule = []
  b.mobs = []
  const e = b.spawn(0, { x: b.player.x + distance, y: b.player.y })
  e.hp = e.max = 1000000
  e.speed = 0
  for (let i = 0; i < 300; i++) {
    e.x = b.player.x + distance
    e.y = b.player.y
    b.advance(0, 0, true)
  }
  return { name: skill(g), amount: b.report.damage[0]!, rounds: b.rounds[0]! }
}
test('单靶距离 76 时，24 种基础技能的两条进化路线均能提高伤害', () => {
  for (const type of seq(6))
    for (const quality of seq(4)) {
      const base = exercise(type, quality, -1, 76)
      for (const i of [0, 1]) {
        const branch = exercise(type, quality, i, 76)
        assert.ok(branch.amount > base.amount, base.name + ' → ' + branch.name)
      }
    }
})
test('全屏落雷、贯穿激光和冰域按实际半径起手，风暴轨迹静止时保留远程能力', () => {
  assert.equal(exercise(2, 0, -1, 200).rounds, 0)
  assert.ok(exercise(2, 0, 1, 200).amount > 0)
  assert.ok(exercise(2, 2, -1, 260).amount > 0)
  assert.ok(exercise(2, 3, -1, 260).amount > 0)
  assert.equal(exercise(1, 3, -1, 100).rounds, 0)
  assert.ok(exercise(4, 0, 1, 190).amount > 0)
})
