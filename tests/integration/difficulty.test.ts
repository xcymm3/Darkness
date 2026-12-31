import assert from 'node:assert/strict'
import test from 'node:test'
import { play } from '../../scripts/play.ts'
import { prepare } from '../../scripts/shopping.ts'
import { Battle, starHit, threats } from '../../src/game/battle.ts'
import { collect } from '../../src/game/inventory.ts'
import { Client } from '../../src/game/client.ts'
import { Panel } from '../../src/game/pages.ts'
import { starMap } from '../../src/game/star-map.ts'
import { historyPage } from '../../src/game/chronicle.ts'
import { depart, equip, spin } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { CAMPAIGN_HEALTH, cfg, crystals, empty, start, waveLimit, canLaunch, unlockedDifficulty, end } from '../../src/game/state.ts'

function battle(level: number, wave = 1) {
  const s = start(18, 'campaign', 'campaign', level)
  s.done = wave - 1
  return new Battle(s)
}

test('每次新局先询问教程，正式局不能从选关或重开绕过锁定', () => {
  const profile = empty()
  const client: Client = Object.assign(Object.create(Client.prototype), {
    profile, page: 'home', branch: 0, sound: { play() {} }, spinIndex: -1, options: { prologue: 'off' }, dialog: { open: false },
    show(page: string) { client.page = page },
    commit(change: Parameters<Client['commit']>[0]) { change(profile.active!, profile) },
  })
  client.action('start')
  assert.equal(client.page, 'invitation')
  assert.equal(!!profile.active, false)
  client.action('tutorial')
  assert.equal(profile.active?.mode, 'prologue')
  assert.equal(profile.active?.guide?.cursor, 0)
  end(profile, '放弃', 1)
  client.page = 'report'
  client.action('back')
  client.page = 'home'
  client.action('start')
  assert.equal(client.page, 'invitation')
  client.action('campaign')
  assert.equal(client.page, 'selection')
  assert.equal(client.selectedDifficulty, 0)
  client.action('difficulty -1')
  assert.equal(client.selectedDifficulty, 0)
  client.action('difficulty 1')
  assert.equal(client.selectedDifficulty, 1)
  client.action('launch')
  client.action('new')
  client.action('beginCampaign')
  assert.equal(client.page, 'selection')
  assert.equal(profile.active, null)
  client.action('difficulty -1')
  client.action('launch')
  assert.equal(client.page, 'talents')
  assert.equal(profile.active, null)
  client.action('beginCampaign')
  assert.equal(client.run.mode, 'campaign')
  assert.equal(client.run.difficulty, 0)
  client.page = 'home'
  const active = profile.active
  client.action('start')
  assert.equal(client.page, 'home')
  client.page = 'invitation'
  client.action('tutorial')
  client.dialog.open = true
  client.action('new prologue')
  client.action('campaign')
  assert.equal(client.page, 'invitation')
  client.page = 'selection'
  client.action('launch')
  client.action('new campaign')
  assert.equal(client.page, 'selection')
  assert.equal(profile.active, active)
  assert.equal(client.run.mode, 'campaign')
})

test('继续对局后从本局菜单结算，战报返回主菜单才可开新局', () => {
  const profile = empty()
  profile.active = start(37, 'keep', 'campaign', 0)
  const before = structuredClone(profile)
  const client: Client = Object.assign(Object.create(Client.prototype), {
    profile, page: 'home', branch: 0, sound: { play() {} },
    app: { querySelector() { return null } }, dialog: { open: false, classList: { add() {} } },
    show(page: string) { client.page = page; client.dialog.open = false },
    box(_title: string, html: string) {
      assert.match(html, /data-do="settle"/)
      client.dialog.open = true
    },
    commit(change: Parameters<Client['commit']>[0], after: () => void) {
      change(profile.active!, profile)
      after()
    },
  })
  client.action('resume')
  assert.equal(client.page, 'prep')
  client.action('menu')
  assert.equal(client.dialog.open, true)
  assert.deepEqual(profile, before)
  client.action('settle')
  assert.equal(client.page, 'report')
  assert.equal(profile.active, null)
  assert.equal(profile.ending, true)
  assert.equal(profile.reports[0]?.id, 'keep')
  assert.equal(profile.reports[0]?.withdrawn, true)
  client.action('start')
  assert.equal(client.page, 'report')
  client.action('back')
  assert.equal(client.page, 'home')
  assert.equal(profile.ending, false)
  assert.match(client.home(profile), /data-do="start"/)
  client.action('start')
  assert.equal(client.page, 'invitation')
  client.action('campaign')
  client.action('difficulty 1')
  client.action('history')
  assert.equal(client.page, 'history')
  assert.match(historyPage(profile.reports), /data-do="selection"/)
  client.action('selection')
  assert.equal(client.page, 'selection')
  assert.equal(client.selectedDifficulty, 1)
  client.action('difficulty -1')
  client.action('launch')
  assert.equal(client.page, 'talents')
  assert.equal(profile.active, null)
  assert.equal(profile.reports.length, 1)
  client.action('selection')
  assert.equal(client.page, 'selection')
  assert.equal(profile.active, null)
})

test('无法继续的老版本仍有独立结算入口，不可直接覆盖', () => {
  const profile = empty()
  profile.active = start(75, 'old')
  Reflect.deleteProperty(profile.active, 'elementVersion')
  const client: Client = Object.assign(Object.create(Client.prototype), {
    profile, page: 'home', dialog: { open: false },
    box(_title: string, html: string) {
      assert.match(html, /data-do="quit"/)
      client.dialog.open = true
    },
    commit(change: Parameters<Client['commit']>[0]) { change(profile.active!, profile) },
  })
  const html = client.home(profile)
  assert.match(html, />结算旧局<\/button>/)
  assert.doesNotMatch(html, /data-do="start"/)
  client.action('resume')
  assert.ok(client.dialog.open)
  client.action('quit')
  assert.equal(profile.active, null)
  assert.equal(profile.reports[0]?.id, 'old')
})

test('确认难度后在星图配点，返回不丢失难度，开始游戏才创建应用新天赋的对局', () => {
  const profile = empty()
  profile.clearedDifficulties = [0, 1, 2]
  profile.crystal = 10
  const client: Client = Object.assign(Object.create(Client.prototype), {
    profile, page: 'home', branch: 0, sound: { play() {} },
    app: { querySelector() { return null } },
    show(page: string) { if (page) client.page = page },
    resume() { client.page = 'prep' },
    commit(change: Parameters<Client['commit']>[0], after: () => void) {
      change(profile.active!, profile)
      after()
    },
  })
  client.action('start')
  client.action('campaign')
  client.action('difficulty -1')
  client.action('talents')
  client.action('branch 1')
  client.action('beginCampaign')
  assert.equal(client.page, 'selection')
  client.action('launch')
  assert.equal(client.page, 'talents')
  const html = starMap(profile, 0, 0, client.selectedDifficulty)
  assert.match(html, /data-do="selection"/)
  assert.match(html, /难度 2/)
  assert.match(html, /data-do="beginCampaign"[^>]*>开始游戏<\/button>/)
  assert.doesNotMatch(html, /下一步/)
  client.action('branch 2')
  client.action('invest 2 0')
  assert.equal(profile.crystal, 0)
  client.action('selection')
  assert.equal(client.selectedDifficulty, 2)
  client.action('launch')
  assert.equal(profile.active, null)
  client.action('beginCampaign')
  assert.equal(client.run.difficulty, 2)
  assert.equal(client.run.gold, 25)
  const id = client.run.id
  client.action('beginCampaign')
  assert.equal(client.run.id, id)
})

test('序章、放弃、阵亡都不解锁，正式胜利逐档开放并永久保存', () => {
  const p = empty()
  let id = 0
  function finish(level: number, result: '胜利' | '阵亡' | '放弃', intro = false) {
    const s = p.active = start(++id, String(id), intro ? 'prologue' : 'campaign', level)
    s.done = waveLimit(s) - Number(result !== '胜利')
    end(p, result, id)
  }
  finish(0, '胜利', true)
  finish(0, '阵亡')
  finish(0, '放弃')
  assert.equal(unlockedDifficulty(p), 0)
  assert.ok(!canLaunch(p, -1))
  for (let i = 0; i <= 5; i++) {
    assert.equal(unlockedDifficulty(p), i)
    assert.ok(canLaunch(p, i))
    assert.ok(!canLaunch(p, i + 1))
    finish(i, '胜利')
    finish(i, '胜利')
  }
  for (let i = 0; i < 11; i++) finish(0, '放弃')
  const restored = validate(structuredClone(p))
  assert.equal(restored.reports.length, 10)
  assert.equal(unlockedDifficulty(restored), 5)
  assert.deepEqual(restored.clearedDifficulties, [0,1,2,3,4,5])
})

test('旧战报按通关档位补录，跳过的难度仍需补打', () => {
  const p = empty()
  for (const level of [0,2]) {
    p.active = start(23, String(level), 'campaign', level)
    p.active.done = 10
    end(p,'胜利',level)
    delete p.reports[0]!.limit
  }
  Reflect.deleteProperty(p, 'clearedDifficulties')
  assert.equal(unlockedDifficulty(validate(p)), 1)
  p.active = start(24, '1', 'campaign', 1)
  p.active.done = 20
  end(p, '胜利', 3)
  assert.equal(unlockedDifficulty(p), 3)
})

test('选关仅用左右箭头，显示当前难度和锁定条件', () => {
  const ui = new Panel()
  for (let i = 0; i <= 5; i++) {
    const html = ui.selection(i, empty())
    assert.match(html, /炼金温室/)
    assert.match(html, /data-do="history"/)
    assert.doesNotMatch(html, /data-do="history"[^>]*disabled|data-do="talents"|天赋星图|beginCampaign/)
    assert.equal(html.match(/data-do="difficulty /g)?.length, 2)
    assert.equal(/data-do="difficulty -1"[^>]*disabled/.test(html), i === 0)
    assert.equal(/data-do="difficulty 1"[^>]*disabled/.test(html), i === 5)
    assert.equal(/data-do="launch"[^>]*disabled/.test(html), i > 0)
    if (i) assert.ok(html.includes('通关难度 ' + (i - 1) + ' 后解锁'))
    assert.ok(html.includes('难度 ' + i + '</strong>'))
    assert.ok(html.includes('星葬女皇'))
    assert.ok(html.includes('20 波'))
    assert.ok(html.includes('奖励 80 金'))
    assert.equal(html.includes('+100%'), i === 5)
    assert.equal(html.includes('×2.6'), i === 5)
    assert.equal(html.includes('首领生命 ×2'), i >= 2)
    assert.equal(html.includes('全体生命 +30%'), i >= 3)
    assert.equal(html.includes('5% · 双倍生命') && !html.includes('2.5%'), i >= 4)
    assert.doesNotMatch(html, /进入序章/)
  }
})

test('精英独立抽取，双倍生命只影响小怪。首领、宝箱与各难度倍率分离', () => {
  const point = { x: 100, y: 100 }
  for (let level = 0; level <= 5; level++) {
    const b = battle(level)
    const multiplier = level === 5 ? 2.6 : level >= 3 ? 1.3 : 1
    const health = CAMPAIGN_HEALTH * multiplier
    const boss = battle(level, 10).boss!
    assert.equal(boss.elite, false)
    assert.equal(boss.max, [42000, 42000, 84000, 109200, 109200, 218400][level])
    const queen = battle(level, 20)
    assert.equal(queen.boss!.max, [600000, 600000, 1200000, 1560000, 1560000, 3120000][level])
    assert.equal(queen.bossName, '星葬女皇')
    assert.equal(waveLimit(queen.run), 20)
    const chest = b.spawn(10, point)
    assert.equal(chest.elite, false)
    assert.equal(chest.max, 16)
    const rng = b.run.rng.mob
    let count = 0
    for (let i = 0; i < 10000; i++) {
      const e = b.spawn(i % 8, point)
      if (e.elite) count++
      assert.equal(e.hp, cfg.enemies[e.k]!.hp * health * (e.elite ? 2 : 1))
      b.mobs.pop()
    }
    assert.equal(b.run.rng.mob, rng)
    if (!level) assert.equal(count, 0)
    else assert.ok(Math.abs(count - (level < 4 ? 250 : 500)) < 65, String(count))
  }
})

test('永夜中难度 5 只在难度 4 的生命上翻倍，精英、分裂怪与首领召唤物一并生效', () => {
  for (const wave of [1, 10, 12, 19, 20]) {
    const a = battle(4, wave), b = battle(5, wave)
    for (let k = 0; k <= 10; k++) {
      const x = a.spawn(k, a.player), y = b.spawn(k, b.player)
      assert.equal(x.elite, y.elite)
      assert.equal(y.max, x.max * (k === 10 ? 1 : 2))
      assert.equal(y.speed, x.speed)
    }
  }
})

test('第二幕正常刷新、掉落和限时，星裁与空冕按预警形状判伤', () => {
  for (let wave = 11; wave < 20; wave++) {
    const b = battle(5, wave)
    assert.equal(b.duration, 35)
    const pool = [...b.schedule, ...b.mobs].filter(e => e.k < 8)
    assert.ok(pool.every(e => e.tier >= 1))
    assert.ok(pool.some(e => e.tier === 2))
    assert.equal(pool.some(e => e.tier === 1), wave < 19)
    assert.equal(b.boss, null)
    assert.equal(b.mobs.filter(e => e.drop).length + b.schedule.filter(e => e.k < 8).length, [300,310,320,350,380,430,460,510,560][wave-11])
    assert.ok(b.spawn(0, b.player).drop)
  }
  const queen = battle(5, 20)
  assert.equal(queen.duration, Infinity)
  assert.equal(queen.bossName, '星葬女皇')
  assert.ok(queen.boss!.max > battle(5, 10).boss!.max)
  const w = { x: 0, y: 0, theta: 0, kind: '星裁', start: 0, end: 1, length: 0 }
  assert.ok(starHit(w, { x: 80, y: 0 }))
  assert.ok(!starHit(w, { x: 80, y: 80 }))
  assert.ok(starHit({ ...w, theta: Math.PI / 4 }, { x: 80, y: 80 }))
  assert.ok(!starHit(w, { x: threats.starReach + 1, y: 0 }))
  w.kind = '空冕'
  assert.ok(!starHit(w, w))
  assert.ok(starHit(w, { x: 0, y: 65 }))
  assert.ok(!starHit(w, { x: 0, y: threats.crownOuter + 1 }))
})

test('旧战役沿用难度 0，高难度中途击杀庭主会存入战备，序列化后可继续', () => {
  const p = empty()
  p.active = start(18, 'old', 'campaign')
  Reflect.deleteProperty(p.active, 'difficulty')
  assert.equal(validate(p).active!.difficulty, 0)
  assert.throws(() => start(18, 'bad', 'campaign', 6))
  const s = p.active = start(18, 'night', 'campaign', 5)
  spin(s)
  const id = s.tray[0]!.id
  collect(s, id)
  equip(s, id, 0)
  s.done = 9
  depart(s)
  const b = new Battle(s)
  b.boss!.hp = 0
  b.advance(0, 0)
  b.finish(p)
  const saved = validate(structuredClone(p)).active!
  assert.equal(saved.phase, 'prep')
  assert.equal(saved.done, 10)
  assert.equal(saved.waves.at(-1)!.clearGold, 80)
  assert.equal(saved.gold, s.gold + 80)
  assert.equal(saved.difficulty, 5)
  assert.equal(p.reports.length, 0)
  assert.deepEqual(p.clearedDifficulties, [])
  assert.equal(waveLimit(saved), 20)
  assert.match(new Panel().home(p), /第 11 \/ 20 波 · 战备中/)
  assert.match(new Panel().prep(saved), /11 \/ 20 波/)
  saved.done = 19
  assert.ok(validate({ ...p, active: saved }))
  for (let difficulty = 0; difficulty <= 5; difficulty++)
    assert.equal(validate({ ...p, active: { ...saved, difficulty } }).active!.done, 19)
  assert.throws(() => validate({ ...p, active: { ...saved, done: 20 } }))
})

test('难度 5 从初始抽奖连续打完二十波，双首领、十次强化与水晶正确结算', () => {
  // A rare winning run under the normal shop and draw rules. This is a
  // completion fixture, not a random sample for estimating the clear rate.
  const path = (...nodes: number[]) => nodes.reduce((mask, node) => mask | (1 << node), 0)
  const r = play(7171, false, 'campaign', 5, {
    reactionFrames: 7,
    prepare: (s) => prepare(s, false, 45),
  }, [
    path(0,1,2,3,4,6,7,10,11,12,14,17,18,19),
    path(0,1,2,3,5,8,9,10,11,12,13,15,16),
    path(0,1,2,3,4,6,7,10,11,12,13,15,16),
  ])
  assert.equal(r.end, '胜利')
  assert.equal(r.difficulty, 5)
  assert.equal(r.done, 20)
  assert.equal(r.cards.length, 10)
  assert.equal(r.waves.length, 20)
  assert.deepEqual(r.waves.filter(w => w.boss.some(Boolean)).map(w => w.wave), [10, 20])
  assert.equal(r.reward, crystals(20) + 50)
  assert.equal(crystals(20), 80)
  assert.match(new Panel().results(r), /守住 20 \/ 20 波/)
})
