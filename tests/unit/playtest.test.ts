import test from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { zipSync } from 'fflate'
import { Battle } from '../../src/game/battle.ts'
import { CombatLog } from '../../src/game/combat-log.ts'
import { empty, start, end, type Profile } from '../../src/game/state.ts'
import { Lesson } from '../../src/game/tutorial.ts'
import { equip, spin, depart, choose, nudge, buy, sell } from '../../src/game/prep.ts'
import { collect } from '../../src/game/inventory.ts'
import { decodeProgress, encodeProgress } from '../../src/game/cloud-sync.ts'
import { observePlay, newStudy } from '../../src/game/playtest.ts'
import { parseDownloads } from '../../scripts/playtest-import.ts'
import { analyze, markdown } from '../../scripts/playtest-report.ts'

function fixture(share = true) {
  let p: Profile = { ...empty(), rev: 1, receipt: 'new', sync: true, ...(share ? { study: newStudy() } : {}) }
  return {
    get current() {
      return p
    },
    commit(fn: (p: Profile) => void, b: Battle | null = null) {
      const copy = structuredClone(p)
      fn(copy)
      observePlay(p, copy, b, 300)
      copy.receipt = 'r' + ++copy.rev
      p = decodeProgress(encodeProgress(copy).bytes)
      return p
    },
  }
}
function opening() {
  const x = fixture()
  x.commit((p) => {
    p.active = start(618, 'abc', 'campaign')
  })
  x.commit((p) => spin(p.active!))
  x.commit((p) => {
    const s = p.active!,
      id = s.tray[0]!.id
    collect(s, id)
    equip(s, id, 0)
    depart(s)
  })
  return x
}
test('默认不记录，局中开启不追溯既有对局或普通战报', () => {
  const x = fixture(false)
  x.commit((p) => {
    p.active = start(32)
  })
  x.commit((p) => spin(p.active!))
  assert.equal(x.current.study, undefined)
  x.commit((p) => {
    p.study = newStudy()
  })
  x.commit((p) => end(p, '放弃', 20))
  assert.equal(x.current.study!.history.length, 0)
  assert.equal(x.current.reports.length, 1)
})
test('三波教学所有操作及每波存档均可往返，计入开局抽取、微调、吞噬与买卖', () => {
  const x = fixture()
  x.commit((p) => {
    p.active = start(23, 'tutorial', 'prologue')
  })
  for (let i = 0; i < 3; i++) {
    let steps = 0
    while (x.current.active!.phase !== 'fight') {
      x.commit((p) => {
        const l = new Lesson(p.active!)
        assert.ok(l.act(l.command))
      })
      assert.ok(++steps < 50)
    }
    const b = new Battle(x.current.active!)
    b.log = new CombatLog(b.maxHP, b.run.slots.length)
    b.over = b.win = true
    x.commit((p) => b.finish(p), b)
  }
  const live = x.current.study!.live!
  assert.equal(live.waves.length, 4)
  assert.deepEqual(
    live.waves[0]!.draws.map((d) => d.action),
    ['spin'],
  )
  const second = live.waves[1]!
  assert.deepEqual(
    second.draws.map((d) => d.action),
    ['spin', 'nudge'],
  )
  assert.ok(second.feeds >= 1)
  assert.equal(second.upgrades[0]!.choice, 0)
  assert.equal(live.waves[2]!.trades.filter((t) => t.action === 'sell').length, 1)
  assert.equal(live.waves[1]!.choices.length, 1)
  assert.equal(live.waves[3]!.stats, undefined)
  assert.equal(x.current.study!.totals.cleared, 3)
})
test('记录战斗不改变随机流，主动结束与阵亡分开，阵亡窗口只留末十秒', () => {
  const x = opening()
  const b = new Battle(x.current.active!),
    control = new Battle(x.current.active!)
  b.log = new CombatLog(b.maxHP, b.run.slots.length)
  for (let i = 0; i < 680; i++) {
    b.advance(1, 0, true)
    control.advance(1, 0, true)
  }
  assert.deepEqual(b.report, control.report)
  assert.deepEqual(b.run, control.run)
  b.hp = 1
  b.spawn(0, b.player)
  for (let i = 0; i < 12 && !b.over; i++) b.advance(0, 0)
  assert.ok(b.over && !b.win)
  x.commit((p) => b.finish(p), b)
  const c = x.current.study!.history[0]!.waves[0]!.combat!
  assert.equal(c.minimum, 0)
  assert.ok(c.lastTen!.length >= 49 && c.lastTen!.length <= 51)
  assert.equal(c.lastTen!.at(-1)!.hp, 0)
  assert.equal(x.current.study!.totals.deaths, 1)
  const y = opening()
  const s = new Battle(y.current.active!)
  y.commit((p) => s.surrender(p), s)
  assert.equal(y.current.study!.history[0]!.result, '主动结束')
  assert.equal(y.current.study!.totals.exits, 1)
})
test('同时受击与护盾按实际生命损失分摊，过量回复独立记录', () => {
  const b = new CombatLog(300, 3)
  b.incomingHit('接触', 10)
  b.incomingHit('子弹', 30)
  b.hurt(40, 20, 12, 280)
  b.heal('自然恢复', 22, 20)
  const c = b.summary(300, false)
  assert.deepEqual(c.lost, { 接触: 5, 子弹: 15 })
  assert.equal(c.absorbed, 12)
  assert.equal(c.excess['自然恢复'], 2)
  assert.equal(c.lastTen, undefined)
})
test('实际货架与金币差额、微调按下一波记录，ZIP 和嵌套下载重复导入只算一局', () => {
  const x = opening()
  const old = encodeProgress(x.current).bytes
  const b = new Battle(x.current.active!)
  b.over = b.win = true
  x.commit((p) => b.finish(p), b)
  x.commit((p) => {
    const s = p.active!
    choose(s, s.options[0]!)
    s.gold = 600
  })
  x.commit((p) => buy(p.active!, 0))
  x.commit((p) => sell(p.active!, 0))
  x.commit((p) => spin(p.active!))
  x.commit((p) => nudge(p.active!, 1))
  const snapshot = x.commit((p) => end(p, '放弃', 1))
  const bytes = encodeProgress(snapshot).bytes
  const wrapped = Buffer.from(
    JSON.stringify({ player_id: 'sensitive', data: { blob: Buffer.from(bytes).toString('base64') } }),
  )
  const normal = encodeProgress({ ...empty(), rev: 1, receipt: 'no-share' }).bytes
  const parsed = parseDownloads([
    zipSync({ 'a.bin': bytes, 'b.json': wrapped, c: normal }),
    old,
    Buffer.from('unreadable'),
  ])
  assert.equal(parsed.studies.length, 3)
  assert.equal(parsed.ordinary, 1)
  assert.equal(parsed.rejected, 1)
  const report = analyze(parsed.studies)
  assert.equal(report.runs, 1)
  assert.equal(report.duplicate, 2)
  assert.equal(report.cohorts[0]!.exits, 1)
  assert.equal(report.cohorts[0]!.waves[1]!.nudge, 1)
  assert.equal(report.cohorts[0]!.shop.filter((o) => o.sales).length, 1)
  assert.ok(!JSON.stringify(report).includes('sensitive'))
  assert.ok(!JSON.stringify(report).includes(x.current.study!.key))
  assert.match(markdown(report), /整盘/)
})
test('混合批次忽略损坏的单条记录，支持压缩字节数组和按槽包装的正文', () => {
  const x = opening()
  const raw = encodeProgress(x.current).bytes
  const data = JSON.parse(new TextDecoder().decode(raw))
  data.study.live.waves[0].offers = null
  const batch = [
    data,
    { blob: { type: 'Buffer', data: [...gzipSync(raw)] } },
    { garden_progress_v1: Buffer.from(raw).toString('base64') },
  ]
  const result = parseDownloads([Buffer.from(JSON.stringify(batch))])
  assert.equal(result.studies.length, 2)
  assert.equal(result.rejected, 1)
  assert.equal(analyze(result.studies).runs, 1)
})

test('战报页保留十局、分享二十局，达到字节上限时只裁最早的分享明细', () => {
  const x = fixture()
  for (let i = 0; i < 24; i++) {
    x.commit((p) => {
      p.active = start(i + 1, 'run' + i, 'campaign')
    })
    x.commit((p) => end(p, '放弃', i))
  }
  assert.equal(x.current.reports.length, 10)
  assert.equal(x.current.study!.history.length, 20)
  const full = encodeProgress(x.current)
  const copy = decodeProgress(encodeProgress(x.current, full.bytes.length - 1).bytes)
  assert.equal(copy.study!.history.length, 19)
  assert.equal(copy.study!.history[0]!.id, 'run23')
  assert.equal(copy.study!.totals.started, 24)
  assert.deepEqual(copy.reports, x.current.reports)
})
