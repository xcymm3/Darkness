import assert from 'node:assert/strict'
import { test } from 'node:test'
import { empty, find, make, start, type Run } from '../../src/game/state.ts'
import { confirmFeed, feedBench, feedOne, feedPreview, fillDraft, withdraw } from '../../src/game/feeding.ts'
import { feedPanel, fillPanel } from '../../src/game/feed-panel.ts'
import { lossXP, rolledTrait, syncForm, yieldXP } from '../../src/game/growth.ts'
import { facts, gemShortcuts } from '../../src/game/inspect.ts'
import { depart, evolve, fill, needsReview } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { Panel } from '../../src/game/pages.ts'
import { arrange, dismantle, moveGem } from '../../src/game/inventory.ts'

const normal = (s: Run, t = 0, q = 0) => {
  const g = make(s, t, { quality: q })
  g.aff = [rolledTrait(0, () => 0)]
  return g
}
const reload = (s: Run) => validate(JSON.parse(JSON.stringify({ ...empty(), active: s }))).active!
function setup(count = 4) {
  const s = start(321, 'feed', 'campaign', 1)
  s.slots[0] = normal(s)
  for (let i = 0; i < count; i++) s.bag[i] = normal(s, (i + 1) % 6)
  return s
}

test('只需放入主体，普通异系材料直接吞噬，未锁定和锁定主体均在原位进化', () => {
  for (const lock of [false, true]) {
    let s = setup()
    const base = s.slots[0]!
    base.lock = lock
    const id = base.id
    assert.equal(feedOne(s, id).kind, 'owner')
    assert.deepEqual(feedOne(s, s.bag[0]!.id), { kind: 'absorbed', gain: 1 })
    assert.equal(s.bag[0], null)
    assert.equal(base.xp, 1)
    assert.equal(s.evolution, undefined)
    s = reload(s)
    assert.deepEqual(feedBench(s), [0, id, 0])
    feedOne(s, s.bag[1]!.id)
    const choices = structuredClone(s.evolution!.choices)
    assert.match(new Panel().home({ ...empty(), active: s }), /选择进化/)
    assert.throws(() => feedOne(s, s.bag[2]!.id))
    s = reload(s)
    assert.deepEqual(s.evolution!.choices, choices)
    evolve(s, 1)
    assert.deepEqual(s.slots[0]!.aff, [base.aff[0], choices[1]])
    assert.equal(s.slots[0]!.lock, lock)
    assert.equal(feedOne(s, s.bag[2]!.id).kind, 'absorbed')
    assert.equal(s.slots[0]!.xp, 1)
    depart(s)
    assert.equal(s.feeding, undefined)
  }
})

test('满仓也可直接消耗地面材料，主体保留原位置，销毁时清除选择', () => {
  const s = setup(36)
  const owner = normal(s, 4, 2),
    part = normal(s, 2)
  s.tray.push(owner, part)
  s.fresh = [owner.id, part.id]
  feedOne(s, owner.id)
  feedOne(s, part.id)
  assert.equal(s.bag.filter(Boolean).length, 36)
  assert.deepEqual(s.tray, [owner])
  assert.deepEqual(s.fresh, [owner.id])
  assert.equal(owner.xp, 1)
  const saved = reload(s)
  assert.deepEqual(saved.feeding, { base: owner.id, parts: [] })
  dismantle(saved, owner.id)
  assert.equal(reload(saved).feeding, undefined)
})

test('开启吞噬保护后，蓝紫橙元素、稀有及以上词条和已有经验的材料单独确认，取消后保留原物', () => {
  for (const kind of ['blue', 'purple', 'orange', 'rare', 'epic', 'legendary', 'xp']) {
    const s = setup()
    const base = s.slots[0]!,
      g = s.bag[0]!
    if (kind === 'rare' || kind === 'epic' || kind === 'legendary')
      g.aff = [rolledTrait({ rare: 5, epic: 10, legendary: 21 }[kind], () => 0)]
    else if (kind === 'xp') g.xp = 1
    else s.bag[0] = normal(s, 1, ['blue', 'purple', 'orange'].indexOf(kind) + 1)
    const part = s.bag[0]!
    feedOne(s, base.id)
    assert.ok(needsReview(part))
    assert.equal(feedOne(s, part.id, true).kind, 'review')
    assert.match(feedPanel(s).title, /高价值材料/)
    assert.equal(base.xp, 0)
    const next = reload(s)
    assert.deepEqual(next.bag[0], part)
    assert.deepEqual(next.feeding?.parts, [part.id])
    assert.throws(() => confirmFeed(next, base.id, [s.bag[1]!.id]))
    assert.equal(next.slots[0]!.xp, 0)
    withdraw(next)
    assert.deepEqual(next.bag[0], part)
    assert.equal(next.slots[0]!.xp, 0)
    assert.equal(confirmFeed(s, base.id, [part.id]), 1)
    assert.equal(s.bag[0], null)
    assert.throws(() => confirmFeed(s, base.id, [part.id]))
  }
})

test('出战和锁定材料无法手动或自动喂入，安全填充不碰地面和高价值材料', () => {
  const s = setup(10)
  s.bag[0]!.lock = true
  s.bag[1]!.xp = 1
  s.bag[2] = normal(s, 1, 2)
  s.bag[3]!.aff = [rolledTrait(10, () => 0)]
  s.slots[1] = normal(s, 1)
  s.tray.push(normal(s, 5))
  feedOne(s, s.slots[0]!.id)
  assert.throws(() => feedOne(s, s.slots[1]!.id))
  assert.throws(() => feedOne(s, s.bag[0]!.id))
  fillDraft(s, 'all')
  assert.deepEqual(
    s.feeding!.parts,
    s.bag.slice(4, 10).map((g) => g!.id),
  )
  assert.equal(s.slots[0]!.xp, 0)
  assert.equal(s.tray.length, 1)
})

test('三种目标均仅预选，跨级后逐级选择，四级后继续按下一级填充', () => {
  const s = setup(36),
    base = s.slots[0]!
  feedOne(s, base.id)
  assert.match(fillPanel(s), /全部安全材料/)
  for (const [goal, n] of [
    ['next', 2],
    ['max', 26],
    ['all', 36],
  ] as const) {
    fillDraft(s, goal)
    assert.equal(s.feeding!.parts.length, n)
    assert.equal(s.bag.filter(Boolean).length, 36)
    const { gain, result } = feedPreview(s, s.feeding!.parts)
    assert.equal(gain, n)
    assert.equal(result.l, n === 2 ? 2 : 4)
    withdraw(s)
  }
  fillDraft(s, 'max')
  const resumed = reload(s)
  assert.match(new Panel().home({ ...empty(), active: resumed }), /核对吞噬/)
  assert.match(feedPanel(resumed).body, /Lv\.2.*进化.*2 次词条三选一/)
  assert.equal(confirmFeed(resumed, base.id, resumed.feeding!.parts), 26)
  assert.equal(resumed.slots[0]!.l, 4)
  evolve(resumed, 0)
  assert.equal(resumed.evolution!.choices.length, 3)
  assert.throws(() => feedOne(resumed, resumed.bag[26]!.id))
  assert.deepEqual(reload(resumed).feeding, { base: base.id, parts: [] })
  evolve(resumed, 2)
  assert.equal(reload(resumed).evolution!.level, 4)
  evolve(resumed, 1)
  const fourth = resumed.slots[0]!
  assert.equal(fourth.aff.length, 4)
  assert.doesNotMatch(fillPanel(resumed), /升至 Lv.4/)
  assert.equal(fill(resumed, fourth, [], 'max').length, 0)
  feedOne(resumed, resumed.bag[26]!.id)
  fillDraft(resumed, 'next')
  assert.equal(resumed.feeding!.parts.length, 9)
  assert.match(feedPanel(resumed).body, /经验 10\/20/)
  confirmFeed(resumed, fourth.id, resumed.feeding!.parts)
  assert.equal(reload(resumed).slots[0]!.xp, 10)
})

test('普通饲料和稀有养料分别加 1、2 经验，保护只拦截高价值材料，词条不转移', () => {
  for (const protect of [false, true]) {
    for (const [q, bonus] of [1, 2].entries()) {
      const s = setup(1)
      const base = s.slots[0]!
      const g = s.bag[0]!
      const original = structuredClone(base.aff)
      g.aff = [{ q, kind: 13 + q, bind: -1 }]
      assert.equal(yieldXP(g), 1 + bonus)
      assert.equal(lossXP(g), 0)
      assert.ok(facts(s, { zone: 'bag', id: String(g.id) }).includes('作材料 +' + (1 + bonus) + ' 经验'))
      feedOne(s, base.id)
      const action = feedOne(s, g.id, protect)
      if (protect && q > 0) {
        assert.equal(action.kind, 'review')
        assert.equal(base.xp, 0)
        assert.equal(s.bag[0], g)
        assert.equal(confirmFeed(s, base.id, [g.id]), 1 + bonus)
      } else assert.deepEqual(action, { kind: 'absorbed', gain: 1 + bonus })
      assert.equal(s.bag[0], null)
      assert.deepEqual([base.l, base.xp], [2, bonus - 1])
      assert.deepEqual(base.aff, original)
    }
  }
})

test('安全填充按实际经验停止，普通饲料一枚可升二级，十三枚可升四级', () => {
  const s = setup(18)
  const base = s.slots[0]!
  for (const [i, g] of s.bag.slice(0, 15).entries()) {
    const q = i < 2 ? 1 : 0
    g!.aff = [{ q, kind: 13 + q, bind: -1 }]
  }
  feedOne(s, base.id)
  const first = s.bag[2]!.id
  assert.deepEqual(fill(s, base, []), [first])
  assert.deepEqual(fill(s, base, [first]), [first])
  assert.deepEqual(fill(s, base, [], 'all'), s.bag.slice(2, 18).map((g) => g!.id))
  const goals = fillPanel(s)
  assert.match(goals, /下一级.*1 枚.*\+2 经验.*Lv\.2 · 经验 0\/6/)
  assert.match(goals, /升至 Lv\.4.*13 枚.*\+26 经验.*Lv\.4 · 经验 0\/20/)
  fillDraft(s, 'max')
  const saved = reload(s)
  const ids = saved.feeding!.parts
  assert.deepEqual(ids, saved.bag.slice(2, 15).map((g) => g!.id))
  assert.equal(feedPreview(saved, ids).bonus, 13)
  assert.match(feedPanel(saved).body, /获得 <b>26<\/b> 经验.*含饲料 \+13/)
  assert.equal(confirmFeed(saved, base.id, ids), 26)
  assert.equal(saved.bag.filter(Boolean).length, 5)
  assert.equal(saved.slots[0]!.l, 4)
  assert.equal(saved.slots[0]!.xp, 0)
})

test('已培养饲料先算折损再加固定经验，吞噬台、撤回后的预览和实际进度一致', () => {
  const s = setup(2)
  const base = s.slots[0]!
  const first = s.bag[0]!
  const other = s.bag[1]!
  first.l = 2
  first.evolution = 0
  first.aff.push(rolledTrait(14, () => 0))
  syncForm(first)
  other.aff = [{ kind: 14, q: 1, bind: -1 }]
  s.feeding = { base: base.id, parts: [first.id, other.id] }
  const panel = new Panel()
  panel.bench = feedBench(s)
  assert.match(panel.prep(s), /待确认 · \+7 经验（含饲料 \+4） · 损失 1/)
  assert.match(feedPanel(s).body, /Lv\.2 · 经验 5\/6/)
  withdraw(s, other.id)
  const { gain, loss, bonus, result } = feedPreview(s, s.feeding.parts)
  assert.deepEqual([gain, loss, bonus], [4, 1, 2])
  assert.match(feedPanel(s).body, /获得 <b>4<\/b> 经验.*含饲料 \+2.*损耗 1 经验/)
  assert.equal(confirmFeed(s, base.id, s.feeding.parts), gain)
  assert.deepEqual([base.l, base.xp], [result.l, result.xp])
  assert.deepEqual([base.l, base.xp], [2, 2])
  assert.equal(s.bag[1], other)
})

test('按稳定编号恢复选材，换位、重新锁定、无效编号不影响其余元素', () => {
  const s = setup(12)
  const owner = s.bag[1]!
  feedOne(s, owner.id)
  fillDraft(s, 'all')
  const [a, b, c] = s.feeding!.parts
  find(s, a!)!.lock = true
  moveGem(s, b!, 'slots', 1)
  arrange(s, 'type')
  s.feeding!.parts.push(c!, owner.id, 111111)
  const saved = reload(s)
  assert.equal(saved.feeding!.base, owner.id)
  assert.equal(saved.feeding!.parts.length, 9)
  assert.deepEqual(saved.feeding!.parts, s.feeding!.parts.slice(2, 11))
  assert.equal(saved.slots[1]!.id, b)
  assert.equal(find(saved, a!)!.lock, true)
  assert.equal(saved.bag.filter(Boolean).length, 11)
  withdraw(saved, c!)
  assert.equal(saved.feeding!.parts.length, 8)
})

test('移动端长按只展示合法快捷操作，不隐式修改或消耗，放入前后文案区分风险', () => {
  const s = setup(4)
  const base = s.slots[0]!,
    g = s.bag[0]!,
    prize = normal(s, 3, 2)
  s.tray.push(prize)
  const slot = { zone: 'slots', id: String(base.id) },
    bag = { zone: 'bag', id: String(g.id) },
    floor = { prize: String(prize.id) }
  for (const d of [slot, bag, floor]) {
    assert.match(gemShortcuts(s, d), /放为主体/)
    assert.match(facts(s, d), /右键放为主体/)
  }
  feedOne(s, base.id)
  const snapshot = structuredClone(s)
  assert.match(facts(s, slot), /右键撤下主体/)
  assert.match(facts(s, floor), /右键立即吞噬/)
  assert.match(facts(s, floor, true), /右键预览吞噬/)
  assert.match(facts(s, bag), /右键立即吞噬/)
  assert.match(gemShortcuts(s, slot), /撤下主体/)
  assert.match(gemShortcuts(s, floor), /立即吞噬/)
  assert.match(gemShortcuts(s, floor, false, true), /预览吞噬/)
  assert.match(gemShortcuts(s, bag), /立即吞噬/)
  assert.match(gemShortcuts(s, bag), /锁定/)
  assert.deepEqual(s, snapshot)
  g.lock = true
  assert.match(gemShortcuts(s, bag), /disabled.*仅可作主体/)
  assert.match(gemShortcuts(s, bag), /解锁/)
  assert.doesNotMatch(facts(s, bag), /右键/)
})

test('关闭保护是默认行为，高品质、高稀有词条和已培养材料均可单枚直接吞噬', () => {
  for (const source of ['bag', 'tray'] as const) {
    for (const quality of [0, 1, 2, 3]) {
      const s = setup()
      const g = normal(s, 2, quality)
      g.aff = [rolledTrait(11, () => 0)]
      if (!quality) g.xp = 1
      s[source][0] = g
      feedOne(s, s.slots[0]!.id)
      assert.equal(feedOne(s, g.id).kind, 'absorbed')
      assert.ok(!find(s, g.id))
      assert.deepEqual(s.feeding?.parts, [])
    }
  }
})
