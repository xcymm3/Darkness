import { prepare } from '../../scripts/shopping.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { guidance, Lesson } from '../../src/game/tutorial.ts'
import { Battle } from '../../src/game/battle.ts'
import { buy, choose, price, spin, depart, spinCost, nudgeCost } from '../../src/game/prep.ts'
import { placeGuide } from '../../src/game/guide.ts'
import { evolutionPage, Panel, terms } from '../../src/game/pages.ts'
import { type Run, empty, skill, start, end } from '../../src/game/state.ts'
import { validate } from '../../src/game/save.ts'
import { play, spendFreeNudges } from '../../scripts/play.ts'
import { VERSION } from '../../src/game/version.ts'

test('主菜单只提供一个新局入口，教程询问与续玩入口独立', () => {
  const p = empty(),
    panel = new Panel()
  for (const s of [null, start(37)]) {
    p.active = s
    const html = panel.home(p)
    assert.ok(html.includes(VERSION))
    assert.match(VERSION, /^v\d+\.\d+\.\d+\+[a-f0-9]{8}$/)
    assert.match(html, /<nav aria-label="主菜单">/)
    for (const cmd of ['history', 'help', 'settings', 'start'])
      assert.ok(html.includes(`data-do="${cmd}"`))
    assert.equal(html.includes('data-do="resume"'), !!s)
    assert.equal(html.match(/data-do="start"/g)?.length, 1)
    assert.match(html, />开始游戏<\/button>/)
    assert.doesNotMatch(html, />开发者选项<\/button>/)
    assert.doesNotMatch(html, /data-do="(prologue|campaign)"|重置新手教程|新手演练/)
  }
})
test('首次游玩与再次开局都有教程和选关两种去向，询问不改变教学存档', () => {
  const p = empty(), panel = new Panel()
  for (const seen of [false, true]) {
    p.tutorialSeen = seen
    p.active = start(73, 'first' + seen, 'prologue')
    assert.ok(new Lesson(p.active).act('pay'))
    const saved = validate(structuredClone(p))
    const html = panel.invitation()
    assert.match(html, /data-do="tutorial"/)
    assert.match(html, /data-do="campaign"/)
    assert.doesNotMatch(html, /data-do="launch"/)
    assert.equal(saved.active!.mode, 'prologue')
    assert.equal(new Lesson(saved.active!).step, 'collect')
    assert.deepEqual(p, saved)
    end(p, '放弃', 1)
    assert.equal(p.tutorialSeen, seen)
  }
})
test('旧引导中断或曾经选中已消耗的材料，恢复时去掉强制任务并原样保留正式局', () => {
  const p = empty()
  p.active = start(88)
  const copy = structuredClone(p)
  Object.assign(p.active, { tutorial: { step: 'fusion', materials: [31, 32, 33] } })
  assert.deepEqual(validate(p), copy)
})

test('前三波仅接受指定操作，固定抽奖与货架，逐步读档后延续原构筑', () => {
  for (const auto of [false, true]) {
    const p = empty()
    let s = (p.active = start(auto ? 1729 : 2, 'intro', 'prologue')),
      l = new Lesson(s)
    function restore() {
      s = p.active = validate(structuredClone(p)).active!
      l = new Lesson(s)
    }
    const step = (cmd: string, next: Lesson['step']) => {
      const before = structuredClone(s)
      for (const wrong of [
        'skip',
        'go',
        'refresh',
        'pay',
        'buy 2',
        'buy 0',
        'inspectGear',
        'evolve 1',
        'merge',
        'sell G1',
        'sell C1',
        'toggleSale',
        'lessonNext',
        'choose W1',
        'nudge 0',
        'stagePrize 3',
      ]) {
        if (wrong !== cmd) assert.equal(l.act(wrong), false, wrong)
      }
      assert.deepEqual(s, before)
      assert.ok(l.act(cmd), cmd)
      restore()
      assert.equal(l.step, next)
    }
    function battle() {
      const before = s.gold
      const b = new Battle(s)
      b.finish(p)
      assert.equal(l.step, 'move')
      assert.equal(l.act('go'), false)
      while (!b.over && b.tick < 6000)
        b.advance(auto ? Math.cos(b.tick / 65) : 0, auto ? Math.sin(b.tick / 65) : 0)
      assert.ok(b.win)
      assert.ok(b.hp >= 1)
      b.finish(p)
      restore()
      const { income, mobGold, boxGold, bonusGold, interest, clearGold } = b.report
      assert.equal(s.gold, before + income)
      assert.equal(income, mobGold + boxGold + bonusGold + interest + (clearGold ?? 0))
      return b
    }
    step('pay', 'collect')
    assert.equal(skill(s.tray[0]!), '火弹')
    step('collect 1', 'inspect')
    step('inspect 1', 'read')
    step('lessonNext', 'equip')
    step('gem 1', 'go')
    step('go', 'move')
    assert.equal(battle().time, 12)
    assert.equal(s.waves[0]!.clearGold, 35)
    assert.match(guidance(l)[1], /35 金教学补助/)
    assert.deepEqual(s.options, ['E3', 'E2', 'W2'])
    step('choose E3', 'spin')
    assert.deepEqual(s.stock, ['C1', 'G2', 'B1'])
    assert.equal(s.owned.length, 0)
    step('pay', 'collect')
    step('collect 2', 'nudge')
    const gold = s.gold
    assert.equal(spinCost(s), 15)
    assert.equal(nudgeCost(s), 0)
    step('nudge 1', 'collect')
    assert.equal(spinCost(s), 20)
    assert.equal(s.gold, gold)
    assert.deepEqual(s.rounds.at(-1)?.lines, [[3, 4, 5]])
    step('collect 3', 'main')
    assert.equal(l.acceptsDrop(1, 0), false)
    assert.equal(l.acceptsDrop(2, 1), false)
    assert.ok(l.acceptsDrop(1, 1))
    step('stagePrize 1', 'fire')
    assert.ok(l.acceptsDrop(2, 1))
    assert.equal(l.acceptsDrop(2, 0), false)
    assert.ok(s.bag.slice(0, 2).every((g) => g?.quality === 0 && g.aff[0]!.q === 0 && !g.xp && g.l === 1))
    step('stagePrize 2', 'ice')
    assert.equal(s.slots[0]?.xp, 1)
    assert.equal(s.bag[0], null)
    assert.deepEqual(l.bench, [0, 1, 0])
    assert.ok(l.acceptsDrop(3, 1))
    assert.equal(l.acceptsDrop(3, 2), false)
    step('stagePrize 3', 'evolve')
    assert.deepEqual(l.bench, [0, 0, 0])
    assert.equal(s.bag[1], null)
    assert.equal(s.slots[0]?.xp, 0)
    assert.equal(s.waves[0]?.fusions, 2)
    step('evolve 0', 'result')
    assert.equal(s.slots[0]?.l, 2)
    assert.equal(skill(s.slots[0]!), '三重火弹')
    assert.match(terms(s.slots[0]!), /伤害.*8%/)
    assert.match(terms(s.slots[0]!), /攻速.*8%/)
    assert.doesNotMatch(terms(s.slots[0]!), /冰系/)
    step('lessonNext', 'buyArrow')
    step('buy 0', 'go')
    assert.equal(s.owned[0]?.id, 'C1')
    assert.equal(s.owned[0]?.paid, 25)
    step('go', 'move')
    assert.equal(battle().time, 16)
    assert.equal(s.waves[1]!.clearGold, 45)
    assert.match(guidance(l)[1], /45 金教学补助/)
    assert.deepEqual(s.stock, ['G2', 'B1', 'T1'])
    step('pay', 'collect')
    assert.equal(skill(s.tray[0]!), '连锁闪电')
    assert.equal(s.tray[0]!.quality, 1)
    assert.equal(s.tray[0]!.aff[0]!.q, 0)
    assert.match(guidance(l)[1], /独立随机/)
    step('collect 4', 'equip')
    step('gem 4', 'refresh')
    step('refresh', 'inspectEye')
    assert.equal(l.selector, '[data-do="buy 0"]')
    assert.deepEqual(s.stock, ['G3', 'G1', 'F1'])
    const beforeInspect = s.gold
    step('inspectGear', 'startSale')
    assert.match(guidance(l)[1], beforeInspect < 40 ? /还差/ : /多留/)
    step('toggleSale', 'selectArrow')
    assert.equal(l.selling, '')
    step('sell C1', 'sellArrow')
    assert.equal(l.selling, 'C1')
    assert.equal(s.gold, beforeInspect)
    assert.equal(s.owned[0]?.id, 'C1')
    assert.match(guidance(l)[1], /收回 5 金/)
    step('sell C1', 'buyEye')
    assert.equal(s.gold, beforeInspect + 5)
    assert.equal(s.owned.length, 0)
    step('buy 0', 'go')
    assert.equal(s.owned[0]?.id, 'G3')
    assert.equal(s.gold, beforeInspect - 35)
    step('go', 'move')
    const beforeBoss = structuredClone(s)
    const phantom = battle()
    assert.equal(phantom.duration, Infinity)
    assert.equal(phantom.report.clearGold ?? 0, 0)
    assert.equal(phantom.boss?.max, 600)
    assert.equal(s.gold, beforeBoss.gold + phantom.report.income)
    for (const key of ['id', 'seed', 'slots', 'owned', 'cards', 'bag', 'tray', 'total', 'serial'] as const)
      assert.deepEqual(s[key], beforeBoss[key], key)
    assert.equal(s.guide, undefined)
    assert.equal(p.tutorialSeen, true)
    assert.equal(s.phase, 'choose')
    assert.equal(s.options.length, 3)
    assert.deepEqual(s.cards, ['E3'])
    assert.equal(s.owned[0]?.id, 'G3')
    assert.equal(s.waves.length, 3)
    assert.equal(s.slots[0]?.l, 2)
    assert.equal(skill(s.slots[1]!), '连锁闪电')
    assert.equal(p.reports.length, 0)
    assert.equal(s.done, 3)
    choose(s, s.options[0]!)
    assert.equal(s.cards.length, 2)
    assert.equal(s.spins, 0)
    assert.ok(s.stock.every(Boolean))
    depart(s)
    const fourth = new Battle(validate(p).active!)
    assert.equal(fourth.duration, 25)
    assert.equal(fourth.wave, 4)
    assert.equal(fourth.boss, null)
    fourth.hp = 1
    fourth.cool.fill(999)
    fourth.spawn(0, fourth.player).touchingTicks = 5
    fourth.advance(0, 0)
    assert.ok(fourth.over && !fourth.win)
    fourth.finish(p)
    assert.equal(p.reports[0]?.done, 3)
    assert.equal(p.reports[0]?.end, '阵亡')
    const real = start(2, 'campaign', 'campaign')
    assert.deepEqual([real.gold, real.waves.length, real.owned.length, real.cards.length], [10, 0, 0, 0])
  }
})

test('教程每一步都有唯一可用的高亮目标，三次拖放都对准同一枚吞噬主体', () => {
  const ui = new Panel()
  const p = { ...empty(), active: start(170, 'guide-targets', 'prologue') }
  const counts = [0, 0, 0]
  while (p.active.guide) {
    const s = p.active
    const l = (ui.lesson = new Lesson(s))
    if (l.step === 'move') {
      const b = new Battle(s)
      b.win = b.over = true
      b.finish(p)
      continue
    }
    ui.bench = l.bench
    const screen = s.phase === 'choose' ? ui.choose(s) : s.evolution ? evolutionPage(s) : ui.prep(s)
    const buttons = screen.match(/<button\b[^>]*>/g) ?? []
    const attrs = [...l.selector.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]!)
    assert.ok(attrs.length)
    const targets = buttons.filter(tag => attrs.every(a => tag.includes(a)))
    assert.equal(targets.length, 1, l.step)
    assert.doesNotMatch(targets[0]!, /\bdisabled\b/, l.step)
    if (l.staging) {
      const destination = buttons.filter(tag => tag.includes('data-zone="bench"'))
      assert.equal(destination.length, 1)
      assert.ok(destination[0]!.includes('data-index="' + l.benchIndex + '"'))
    }
    counts[s.done]!++
    assert.ok(l.act(l.command))
  }
  assert.deepEqual(counts, [6, 12, 10])
})

test('第二版序章断点仍指向磨刀石，保留原补助且不会进入换装教学', () => {
  const p = { ...empty(), active: start(26, 'v2', 'prologue') }
  p.active.guide!.version = 2
  while (p.active.guide) {
    p.active = validate(structuredClone(p)).active!
    const lesson = new Lesson(p.active)
    if (lesson.step === 'move') {
      const b = new Battle(p.active)
      b.win = b.over = true
      b.finish(p)
    } else {
      assert.equal(lesson.selling, null)
      if (lesson.step === 'sale') assert.equal(lesson.selector, '[data-do="sell G1"]')
      assert.ok(lesson.act(lesson.command))
    }
  }
  assert.deepEqual(p.active.owned.map(item => item.id), ['G1'])
  assert.deepEqual(p.active.waves.map(w => w.clearGold), [15, 40, 0])
})

test('旧序章保留已经购买的磨刀石、教学补助和待吞材料，不会重复扣款或吞噬', () => {
  for (const staged of [0, 1, 2]) {
    const p = { ...empty(), active: start(26, 'v018', 'prologue') }
    delete p.active.guide!.version
    const restore = () => {
      p.active = validate(structuredClone(p)).active!
      return new Lesson(p.active)
    }
    let l = restore()
    function advance(until: Lesson['step']) {
      for (let i = 0; i < 30 && l.step !== until; i++) {
        assert.ok(l.act(l.command), l.step)
        l = restore()
      }
      assert.equal(l.step, until)
    }
    const clearWave = () => {
      advance('move')
      const battle = new Battle(p.active)
      battle.win = battle.over = true
      battle.finish(p)
      if (p.active.guide) l = restore()
    }
    clearWave()
    assert.equal(l.step, 'choose')
    assert.equal(p.active.gold, 45)
    advance('fire')
    assert.equal(p.active.gold, 10)
    assert.equal(p.active.owned[0]?.paid, 25)
    const guide = p.active.guide!
    if (staged) {
      // v0.18 stored both material IDs without spending them until confirmation.
      guide.cursor = staged === 1 ? 17 : 18
      guide.bench = [2, 1, staged === 2 ? 3 : 0]
      l = restore()
      assert.equal(l.step, staged === 1 ? 'ice' : 'legacyConfirm')
      assert.equal(p.active.slots[0]?.xp, 0)
      assert.equal(p.active.bag.filter(Boolean).length, 2)
    }
    advance('result')
    assert.equal(skill(p.active.slots[0]!), '三重火弹')
    assert.equal(p.active.bag.filter(Boolean).length, 0)
    assert.equal(p.active.slots[0]?.l, 2)
    assert.equal(p.active.slots[0]?.xp, 0)
    assert.equal(p.active.waves[0]?.fusions, staged ? 1 : 2)
    clearWave()
    assert.equal(l.step, 'spin')
    assert.equal(p.active.gold, 20)
    clearWave()
    assert.equal(p.active.phase, 'choose')
    assert.equal(p.active.gold, 10)
    assert.equal(p.active.guide, undefined)
    assert.deepEqual(
      p.active.owned.map((o) => o.id),
      ['G1'],
    )
    assert.deepEqual(
      p.active.waves.map((w) => w.clearGold),
      [45, 10, 0],
    )
  }
})

test('序章教学保留 1 点生命，正式战役第一波即可阵亡', () => {
  const l = new Lesson(start(2, 'intro', 'prologue'))
  while (l.step !== 'move') assert.ok(l.act(l.command))
  for (const practice of [true, false]) {
    const b = new Battle(practice ? l.run : start(2, 'main', 'campaign'))
    b.hp = 1
    b.schedule = []
    b.cool = [999, 999, 999]
    b.spawn(0, { ...b.player }).touchingTicks = 5
    b.advance(0, 0)
    assert.equal(b.over, !practice)
    if (practice) assert.equal(b.hp, 1)
  }
})
test('战役小怪生命提高四分之一，首领单独定生命，宝箱、出怪节奏与速度不变', () => {
  for (let done = 0; done < 10; done++) {
    const setup = (mode: 'campaign' | 'classic') => {
      const s = start(77, 'same', mode)
      s.done = done
      return new Battle(s)
    }
    const original = setup('classic'),
      campaign = setup('campaign')
    assert.equal(campaign.duration, original.duration)
    assert.deepEqual(campaign.schedule, original.schedule)
    if (done < 9) assert.equal(campaign.boss, null)
    else assert.equal(campaign.boss!.max, 42000)
    for (let k = 0; k <= 10; k++) {
      const base = original.spawn(k, original.player)
      const foe = campaign.spawn(k, campaign.player)
      assert.equal(foe.speed, base.speed)
      assert.equal(foe.max, k === 8 ? 42000 : base.max * (k === 10 ? 1 : 1.25))
      assert.equal(foe.hp, foe.max)
    }
  }
})
// Deterministic completion fixtures using ordinary shop and battle actions.
// Bank coins for the crown and prioritize the early healing and critical items.
function prepareStory(s:Run){
 if(s.phase==='choose')choose(s,['E3','W2','W3','E7','W1','E8','W6','W4'].find(i=>s.options.includes(i))??s.options[0]!)
 for(const id of ['C3','B7','H2','H3','T1','B3','G2','G5','C2','G1','H1','T3','F1','G4']){
  const i=s.stock.indexOf(id)
  if(i>=0 && s.owned.length<6 && s.gold>=price(s,id)){ buy(s,i);break }
 }
 const n=s.done>=9 && s.owned.some(o=>o.id==='B7')?2:5
 for(let i=0;i<n && s.gold>=spinCost(s);i++)spin(s)
 spendFreeNudges(s)
}
test('完整二十波流程生成一份战报和十项强化，序章第三波与战役第三波不同', () => {
  for (const mode of ['prologue', 'campaign'] as const) {
    const combat = [0,1,3,4,6,7].reduce((mask,i)=>mask|(1<<i),0)
    const report = mode === 'prologue'
      ? play(33,false,mode,0,{reactionFrames:8, prepare:prepareStory})
      : play(68,false,mode,0,{reactionFrames:8, prepare:s=>prepare(s,true,45)}, {version:2,paths:[combat,0,0]})
    assert.equal(report.mode, mode)
    assert.equal(report.end, '胜利')
    assert.equal(report.done, 20)
    assert.equal(report.waves.length, 20)
    assert.equal(report.cards.length, 10)
    assert.equal(report.waves[0]!.time, mode === 'prologue' ? 12 : 15)
    const bossDamage = (wave: number) => report.waves[wave - 1]!.boss.reduce((x, y) => x + y, 0)
    assert.equal(Math.round(bossDamage(3)), mode === 'prologue' ? 600 : 0)
    assert.equal(report.waves[9]!.clearGold, 80)
    assert.equal(Math.round(bossDamage(20)), 320000)
    assert.equal(Math.round(bossDamage(10)), mode === 'prologue' ? 14500 : 42000)
  }
})
test('旧版未完成存档维持原难度，失效的教学进度不能误入普通战斗', () => {
  const p = empty()
  p.active = start(87)
  Reflect.deleteProperty(p.active, 'mode')
  assert.equal(validate(p).active?.mode, 'classic')
  p.active = start(87, 'intro', 'prologue')
  Object.assign(p.active.guide!, { version: 99 })
  assert.throws(() => validate(p), /序章/)
  p.active.guide!.version = 2
  p.active.guide!.cursor = 999
  assert.throws(() => validate(p), /序章/)
  delete p.active.guide
  assert.throws(() => validate(p), /序章/)
})

test('横屏边角和中间的提示均在安全区内，不遮挡操作目标', () => {
  for (const width of [540, 844, 1280]) {
    const frame = { left: 20, top: 10, width, height: 300 }
    for (const left of [20, width / 2, width - 40])
      for (const top of [10, 120, 250]) {
        const { tx, ty } = placeGuide(
          { left, top, width: 60, height: 50 },
          { width: 211, height: 156 },
          frame,
        )
        assert.ok(tx >= 20 && tx + 211 <= width + 20 && ty >= 10 && ty + 156 <= 310)
        assert.ok(tx + 211 <= left || tx >= left + 60 || ty + 156 <= top || ty >= top + 50)
      }
  }
})
