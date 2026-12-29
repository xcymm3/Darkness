import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { Client } from '../../src/game/client.ts'
import { empty, end, start, type Profile } from '../../src/game/state.ts'
import { validate, verifyWrite } from '../../src/game/save.ts'
import { localRankings, playerId, rankSettlement, type SurvivalScore } from '../../src/game/leaderboard.ts'

function battle() {
  const profile = empty()
  const run = profile.active = start(27, 'current', 'campaign')
  run.done = 1
  run.phase = 'fight'
  run.waves.push({ ...new Battle(run).report, wave: 1, time: 20.612, prepMs: 789000, kills: 10, children: 2 })
  const world = new Battle(run)
  world.time = 3.444
  world.report.kills = 3
  world.report.children = 1
  world.report.boxes = 6
  return { profile, world }
}

test('本地榜按通关、守住波数、全程击杀、战斗用时排序，每个 ID 只保留最佳', () => {
  const best = [
    { id: '东', done: 19, kills: 999, elapsedMs: 54000 },
    { id: '西', done: 19, kills: 1000, elapsedMs: 60000 },
    { id: '南', done: 19, kills: 999, elapsedMs: 53999 },
    { id: '北', done: 20, kills: 10, elapsedMs: 120000 },
    { id: '东', done: 18, kills: 2000, elapsedMs: 35000 },
  ]
  const ranked = localRankings({ playerId: '东', best })
  assert.deepEqual(ranked.best.map(r => r.id), ['北', '西', '南', '东'])
  assert.deepEqual(localRankings(ranked, best[4]!), ranked)
  const improved = localRankings(ranked, { done: 20, kills: 1100, elapsedMs: 120000 })
  assert.deepEqual(improved.best.map(r => r.id), ['东', '北', '西', '南'])
})

test('玩家 ID 可持久化，旧档按需启用，异常榜单不影响读档', () => {
  const old = validate(empty())
  assert.equal(old.rankings, undefined)
  assert.equal(playerId('　明月１２_A-1 '), '明月12_A-1')
  for (const id of ['', 'A A', undefined, '<script>', 'x" onclick=', 'a'.repeat(13), 'x\u202Ey']) assert.equal(playerId(id), '')
  const next = structuredClone(old)
  next.rev++
  next.rankings = { ...localRankings(old.rankings), playerId: '守园者' }
  assert.equal(verifyWrite(old, next), true)
  assert.equal(validate(structuredClone(next)).rankings?.playerId, '守园者')
  const corrupt = { playerId: '<a>', best: [{ id: 'X', done: 21, kills: 7, elapsedMs: 0 }] }
  assert.deepEqual(localRankings(corrupt), { playerId: '玩家01', best: [] })
})

test('主动结束计入未过波击杀与分裂怪，排除战备时间和宝箱，旧战报及放弃不重报', () => {
  const { profile, world } = battle()
  const draft = structuredClone(profile)
  world.surrender(draft)
  rankSettlement(profile, draft)
  assert.equal(profile.rankings, undefined)
  assert.deepEqual(draft.rankings?.best, [{ id: '玩家01', done: 1, kills: 16, elapsedMs: 24056 }])
  assert.equal(draft.reports[0]?.end, '阵亡')
  const archived = structuredClone(draft)
  delete archived.rankings
  rankSettlement(draft, archived)
  assert.equal(archived.rankings, undefined)
  const abandon = structuredClone(profile)
  end(abandon, '放弃', 0)
  rankSettlement(profile, abandon)
  assert.equal(abandon.rankings, undefined)
})

test('榜单独立于十条战报，淘汰最早战报不会丢失个人最佳', () => {
  let profile = empty()
  for (let i = 0; i < 13; i++) {
    profile.active = start(i + 1, 'attempt-' + i, 'campaign')
    profile.active.done = i === 0 ? 20 : i
    const draft = structuredClone(profile)
    end(draft, i === 0 ? '胜利' : '阵亡', i)
    rankSettlement(profile, draft)
    profile = draft
  }
  assert.equal(profile.reports.length, 10)
  assert.equal(profile.reports.some(r => r.id === 'attempt-0'), false)
  assert.equal(profile.rankings?.best[0]?.done, 20)
})

test('客户端写入失败时不上报，重试成功仅上报一次，开发局不上榜', async () => {
  for (const testing of [false, true]) {
    const { profile, world } = battle()
    const calls: SurvivalScore[] = []
    let fail = true
    const client = Object.assign(Object.create(Client.prototype) as Client, {
      profile, testing, root: { setAttribute() {}, removeAttribute() {} },
      store: {
        async write(next: Profile) {
          if (next.ending) assert.deepEqual(calls, [])
          if (fail) throw Error('write interrupted')
          return next
        },
      },
      failure(_: unknown, retry: () => void) { client.retry = retry },
      leaderboard: { submit(score: SurvivalScore) { calls.push(score) } },
    })
    await client.commit((_, draft) => world.surrender(draft), () => {})
    assert.deepEqual(calls, [])
    assert.equal(client.profile, profile)
    fail = false
    assert.ok(client.retry)
    client.retry()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(calls, testing ? [] : [{ done: 1, kills: 16, elapsedMs: 24056 }])
    assert.equal(client.profile.rankings, undefined)
    await client.commit((_, p) => { p.ending = false }, () => {})
    assert.equal(client.profile.ending, false)
    assert.equal(calls.length, testing ? 0 : 1)
  }
})
