import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'
import { openStore } from '../../src/game/save.ts'
import { empty, start, end, type Profile } from '../../src/game/state.ts'
import {
  CloudChannel,
  compareProgress,
  encodeProgress,
  decodeProgress,
  packCloud,
  unpackCloud,
  type CloudPort,
} from '../../src/game/cloud-sync.ts'
import { newStudy, observePlay } from '../../src/game/playtest.ts'

const profile = (id = 'first'): Profile => ({ ...empty(), rev: 1, receipt: id, sync: true, crystal: 32 })
const response = { result: 'OK', source: 'cloud', updated_at: 8 }
test('无法识别的分享选择和已关闭却含详细数据的快照都不会被当成默认开启', () => {
  const good = JSON.parse(new TextDecoder().decode(encodeProgress(profile()).bytes))
  const read = () => decodeProgress(new TextEncoder().encode(JSON.stringify(good)))
  for (const choice of [null, {}, { enabled: false, revision: 0 }, { enabled: 'false', revision: 1 }]) {
    good.profile.sharingChoice = choice
    assert.throws(read, /存档格式异常/)
  }
  good.profile.sharingChoice = { enabled: false, revision: 1 }
  assert.equal(read().sharingChoice?.enabled, false)
  good.study = newStudy()
  assert.throws(read, /战报结构异常/)
})

function server(overrides: Partial<CloudPort> = {}) {
  const writes: string[] = [],
    tokens: (number | undefined)[] = []
  const port: CloudPort = {
    online: () => true,
    get: async () => ({ result: 'NOT_FOUND', source: 'cloud' }),
    put: async (bytes, fields, token) => {
      const p = decodeProgress(bytes)
      assert.equal(p.crystal, fields.crystals)
      writes.push(p.receipt)
      tokens.push(token)
      return { ...response, updated_at: 8 + writes.length }
    },
    acknowledge() {},
    changed() {},
    ...overrides,
  }
  return { port, writes, tokens, link: new CloudChannel(port, '') }
}

test('云端首次建档、设备换机、离线修改与双端分歧根据共同回执判定', () => {
  const old = profile('old'),
    local = profile('a'),
    remote = profile('b')
  assert.equal(compareProgress(empty(), null, ''), 'new')
  assert.equal(compareProgress(empty(), remote, ''), 'restore')
  assert.equal(compareProgress(local, local, ''), 'same')
  assert.equal(compareProgress(old, remote, 'old'), 'restore')
  assert.equal(compareProgress(local, old, 'old'), 'upload')
  assert.equal(compareProgress(local, remote, 'old'), 'conflict')
  assert.equal(compareProgress(local, null, 'old'), 'conflict')
  assert.equal(compareProgress(local, remote, ''), 'conflict')
})
test('本机跨页写保护，旧档经确认仅可复制到一个账号，云端替换不触发结算', async () => {
  const store = await openStore('legacy')
  const old = profile()
  await store.write(old)
  assert.equal((await store.legacy('a'))?.crystal, 32)
  assert.ok(await store.legacy('b', true))
  assert.equal(await store.legacy('a', true), null)
  const second = await openStore('legacy')
  const next = await store.replace(old, { ...profile('new'), crystal: 44 })
  assert.equal(next.rev, 2)
  await assert.rejects(second.replace(old, profile('stale')), /另一页/)
  await assert.rejects(second.write({ ...profile('stale'), rev: 2 }), /另一页面/)
  assert.equal((await second.read()).crystal, 44)
  second.close()
  store.close()
})
test('云端无存档才可首次写入，合并频繁点击，后续串行使用云端时间戳', async () => {
  const { link, writes, tokens } = server()
  assert.throws(() => link.enable(profile()), /先核对/)
  assert.equal(await link.read(), null)
  link.enable(profile())
  await link.flush()
  link.save(profile('second'))
  link.save(profile('third'))
  await link.flush()
  assert.deepEqual(writes, ['first', 'third'])
  assert.deepEqual(tokens, [undefined, 9])
  assert.equal(link.status, '已同步')
  link.dispose()
})
test('云端进度冲突后停止写入，重新核对前拒绝强行覆盖', async () => {
  const p = profile()
  let calls = 0
  const { link } = server({
    get: async () => ({ ...response, blob: encodeProgress(p).bytes }),
    put: async (_, __, token) => {
      calls++
      assert.equal(token, 8)
      return { result: 'CONFLICT', source: 'cloud' }
    },
  })
  link.accept((await link.read())!)
  link.save(profile('n'), true)
  await link.flush()
  assert.equal(link.base, p.receipt)
  assert.match(link.status, /冲突/)
  link.save(profile('other'), true)
  assert.throws(() => link.enable(profile()))
  assert.equal(calls, 1)
  link.dispose()
})
test('本机降级、读档失败、身份切换和不完整响应不能标记云成功', async () => {
  for (const reply of [
    { ...response, source: 'local' },
    { ...response, blob: new Uint8Array([1]) },
    { result: 'ERROR', source: 'cloud' },
  ]) {
    const { link } = server({ get: async () => reply })
    await assert.rejects(link.read())
    assert.throws(() => link.enable(profile()))
  }
  for (const reply of [
    { ...response, source: 'local' },
    { result: 'OK', source: 'cloud' },
  ]) {
    const { link } = server({ put: async () => reply })
    await link.read()
    link.enable(profile())
    await link.flush()
    assert.match(link.status, /重试/)
    assert.equal(link.base, '')
  }
  let ready = true
  const { link, writes } = server({ online: () => ready })
  await link.read()
  ready = false
  assert.throws(() => link.enable(profile()))
  assert.equal(writes.length, 0)
})
test('首次自动同步期间另一设备已建档时不覆盖', async () => {
  let calls = 0
  const { link, writes } = server({
    get: async () => (++calls === 1 ? { result: 'NOT_FOUND', source: 'cloud' } : response),
  })
  await link.read()
  link.enable(profile())
  await link.flush()
  assert.match(link.status, /冲突/)
  assert.equal(writes.length, 0)
})

test('归档与进度同事务写入，普通战备不重复追加，停止分享清空附加历史', async () => {
  const db = await openStore('archive')
  let p = await db.write({ ...profile(), study: newStudy() })
  async function change(fn: (p: Profile) => void) {
    const next = structuredClone(p)
    fn(next)
    observePlay(p, next, null, 5)
    next.receipt = 'r' + ++next.rev
    p = await db.write(next)
  }
  await change((n) => {
    n.active = start(1, 'a')
  })
  await change((n) => end(n, '放弃', 2))
  await change((n) => {
    n.active = start(2, 'b')
  })
  assert.equal((await db.read()).study!.history.length, 1)
  assert.equal((await db.write(p)).study!.history[0]!.id, 'a')
  const remote = decodeProgress(encodeProgress(p).bytes)
  delete remote.study
  await db.replace(p, { ...remote, receipt: 'stop' })
  assert.equal((await db.read()).study, undefined)
  db.close()
})

test('明文快照排除本地榜单和设备偏好，校验版本、结构和容量', () => {
  const p = profile()
  p.rankings = { playerId: 'private', best: [] }
  assert.ok(!new TextDecoder().decode(encodeProgress(p).bytes).includes('private'))
  assert.throws(() => encodeProgress(p, 10))
  assert.throws(() => decodeProgress(new TextEncoder().encode('{}')))
  const s = newStudy()
  p.study = s
  assert.deepEqual(decodeProgress(encodeProgress(p).bytes).study, s)
  assert.throws(() => decodeProgress(encodeProgress({ ...p, crystal: NaN }).bytes))
})

test('较长的进度会压缩传输，截断的压缩包无法覆盖本机', async () => {
  const p = profile()
  for (let i = 0; i < 4000; i++) p.grants['campaign' + i] = i
  const { bytes } = await packCloud(p)
  assert.ok(bytes.length < encodeProgress(p).bytes.length)
  assert.deepEqual(await unpackCloud(bytes), p)
  await assert.rejects(unpackCloud(bytes.slice(0, bytes.length / 2)))
})

test('两台设备接力，离线积压后另一台先推进，旧写入不能覆盖新进度', async () => {
  let stamp = 0
  let data: Uint8Array | undefined
  const port: Partial<CloudPort> = {
    get: async () =>
      data ? { ...response, updated_at: stamp, blob: data } : { result: 'NOT_FOUND', source: 'cloud' },
    put: async (bytes, _, token) => {
      if (data && stamp !== token) return { result: 'CONFLICT', source: 'cloud' }
      data = bytes
      return { ...response, updated_at: ++stamp }
    },
  }
  const a = server(port).link,
    b = server(port).link
  await a.read()
  a.enable(profile())
  await a.flush()
  const remote = (await b.read())!
  b.accept(remote)
  a.save({ ...profile('a2'), crystal: 75 })
  b.save({ ...profile('b2'), crystal: 126 })
  await b.flush()
  await a.flush()
  assert.match(a.status, /冲突/)
  const fresh = (await a.read())!
  assert.equal(fresh.crystal, 126)
  assert.equal(compareProgress(profile('a2'), fresh, a.base), 'conflict')
  a.dispose()
  b.dispose()
})
