import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareScores, type OnlineLeaderboard } from '../../src/game/leaderboard.ts'
import { BOARD_KEY } from '../../craft/darkness/src/waveCounter.ts'
import {
  createSurvivalBoard, decodeScore, encodeScore, SURVIVAL_KEY,
} from '../../craft/darkness/src/survivalBoard.ts'

const score = { done: 18, kills: 1102, elapsedMs: 982534 }
const row = { player_id: 'p1', player_name: '月', rank: 1, score: encodeScore(score)! }
const options = { boardKey: SURVIVAL_KEY, period: 'all_time' }
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

function fixture(ready = true) {
  let session = 1
  const listeners = new Set<() => void>()
  const api = {
    result: 'OK',
    items: [row],
    self: row,
    async send() { return { result: 'OK' } },
    reports: [] as unknown[][],
    queries: [] as unknown[][],
  }
  const board = createSurvivalBoard({
    async whenReady() {},
    isReady: () => ready,
    getSessionId: () => session,
    getPlayerName: () => row.player_name,
    getPlayerId: () => row.player_id,
    on(event, listener) {
      assert.equal(event, 'state-change')
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }, {
    configure(order, policy, range, key, spec) {
      assert.deepEqual([order, policy, key, spec], ['desc', 'BEST', SURVIVAL_KEY,
        { type: 'comprehensive', period: 'all_time' }])
      assert.notEqual(key, BOARD_KEY)
      assert.equal(range[0], 0)
      assert.equal(range[1], encodeScore({ done: 20, kills: 999999, elapsedMs: 0 }))
      assert.ok(Number.isSafeInteger(range[1]))
    },
    async report(...args) {
      api.reports.push(args)
      return api.send()
    },
    async query(...args) {
      api.queries.push(args)
      return { result: api.result, items: api.items, self: api.self }
    },
  }) satisfies OnlineLeaderboard
  return {
    board, api, listeners,
    activate(id = 1) {
      session = id
      ready = true
      listeners.forEach(listener => listener())
    },
  }
}

test('Craft 单分值还原全部排序字段，极限值和毫秒差与本地排名一致', () => {
  const scores = [0, 1, 10, 19, 20].flatMap(done => [0, 1, 5555, 999999].flatMap(kills =>
    [0, 1, 60000, 60001, 99999999].map(elapsedMs => ({ done, kills, elapsedMs }))))
  const online = scores.map(s => encodeScore(s)!).sort((a, b) => b - a).map(decodeScore)
  assert.deepEqual(online, scores.sort(compareScores))
  for (const invalid of [{ done: 21 }, { kills: 1000000 }, { elapsedMs: 100000000 }, { kills: NaN }])
    assert.equal(encodeScore({ ...score, ...invalid }), undefined)
  for (const invalid of [-1, 0.01, Infinity, Number.MAX_SAFE_INTEGER]) assert.equal(decodeScore(invalid), undefined)
})

test('在线查榜等候结算上报，使用独立榜键，按平台 ID 标记自己，补上前五十名之外的本人', async () => {
  const { board, api } = fixture()
  let finish!: () => void
  api.send = () => new Promise(resolve => { finish = () => resolve({ result: 'OK' }) })
  api.items = [{ ...row, player_id: 'another' }, { ...row, score: -1 }]
  api.self = { ...row, rank: 79 }
  board.enter('attempt')
  board.submit(score)
  const query = board.query()
  await tick()
  assert.deepEqual(api.queries, [])
  finish()
  const result = await query
  assert.deepEqual(api.reports, [[row.score, undefined, undefined, options]])
  assert.deepEqual(api.queries, [[undefined, { ...options, limit: 50, includeSelf: true }]])
  assert.deepEqual(result, { status: 'ready', name: '月', unsent: false, rows: [
    { ...score, name: '月', rank: 1, self: false },
    { ...score, name: '月', rank: 79, self: true },
  ] })
})

test('Craft 区分缺少身份、正常空榜与请求失败，关闭面板或销毁后不重复监听', async () => {
  const { board, api, activate, listeners } = fixture(false)
  let refreshed = 0
  const unsubscribe = board.onReady(() => refreshed++)
  assert.equal((await board.query()).status, 'reload')
  assert.deepEqual(api.queries, [])
  activate()
  assert.equal(refreshed, 1)
  unsubscribe()
  activate()
  assert.equal(refreshed, 1)
  for (const result of ['BOARD_NOT_FOUND', 'ARCHIVED']) {
    api.result = result
    assert.deepEqual(await board.query(), { status: 'ready', name: '月', unsent: false, rows: [] })
  }
  for (const result of ['PLATFORM_UNAVAILABLE', 'REJECTED']) {
    api.result = result
    assert.equal((await board.query()).status, 'retry')
  }
  api.result = 'OK'
  const result = await board.query()
  assert.ok(result.status === 'ready')
  assert.equal(result.rows.length, 1)
  board.dispose()
  assert.equal(listeners.size, 0)
})

test('跨账号、销毁、网络失败均不误报，查榜不重放成绩', async () => {
  const { board, api, activate } = fixture()
  board.enter('previous')
  activate(2)
  board.enter('previous')
  board.submit(score)
  await tick()
  assert.deepEqual(api.reports, [])
  board.enter('new')
  api.send = async () => { throw Error('network') }
  board.submit(score)
  const reply = await board.query()
  assert.ok(reply.status === 'ready' && reply.unsent)
  await board.query()
  assert.equal(api.reports.length, 1)
  board.dispose()
  board.submit(score)
  await tick()
  assert.equal(api.reports.length, 1)
})
