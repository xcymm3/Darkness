import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test, { beforeEach } from 'node:test'
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import type { Client } from '../../src/game/client.ts'
import { CloudChannel, decodeProgress, encodeProgress } from '../../src/game/cloud-sync.ts'
import { openStore, SAVE } from '../../src/game/save.ts'
import { empty, end, start, type Profile } from '../../src/game/state.ts'
import { newStudy, observePlay } from '../../src/game/playtest.ts'

// In a fresh clone the generated Phaser copy and SDK have not been installed yet.
// Run the actual Craft adapter against the canonical game and an isolated cloud port.
const adapter = new URL('../../craft/darkness/src/CloudClient.ts', import.meta.url).href
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL === adapter) {
      if (name.startsWith('./game/'))
        return { shortCircuit: true, url: new URL('../../src/' + name.slice(2) + '.ts', import.meta.url).href }
      if (name === './skill-modules/platform-services/save.mjs')
        return {
          shortCircuit: true,
          url: 'data:text/javascript,export function createSaveManager(){throw Error()}',
        }
    }
    return next(name, context)
  },
})
const { CloudClient } = await import(adapter)
hooks.deregister()
const account = SAVE + '.craft.test'
const original = { ...empty(), rev: 1, receipt: 'original', crystal: 41 }
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})
async function seed(p: Profile, name = account) {
  const store = await openStore(name)
  await store.write(p)
  store.close()
}
type Command = 'cloudStop' | 'cloudCheck' | 'cloudShare' | 'cloudDisable' | 'cloudImport' | 'cloudKeep' | 'cloudRestore' | 'cloudLater'
async function boot(remote?: Profile, ...commands: Command[]) {
  return connect(remote, '', ...commands)
}
async function connect(remote: Profile | undefined, base: string, ...commands: Command[]) {
  let reads = 0
  const writes: Profile[] = []
  const dialogs: string[] = []
  const channel = new CloudChannel(
    {
      online: () => true,
      get: async () => {
        reads++
        return remote
          ? { result: 'OK', source: 'cloud', updated_at: 10, blob: encodeProgress(remote).bytes }
          : { result: 'NOT_FOUND', source: 'cloud' }
      },
      put: async (bytes, fields) => {
        remote = decodeProgress(bytes)
        assert.equal(fields.sharing, remote.study ? 1 : 0)
        writes.push(remote)
        return { result: 'OK', source: 'cloud', updated_at: 11 }
      },
      acknowledge() {},
      changed() {},
    },
    base,
  )
  const client: Client & { runCloud(input: string): Promise<void> } = Object.assign(
    Object.create(CloudClient.prototype),
    {
      storageName: account,
      channel,
      ready: () => true,
      show() {},
      toast() {},
      box(caption: string) {
        dialogs.push(caption)
      },
    },
  )
  try {
    await client.load()
    await channel.flush()
    for (const command of commands) {
      client.page = 'invitation'
      await client.runCloud(command)
      await channel.flush()
    }
    return { reads, writes, dialogs, local: await client.store.read(), invitation: client.invitation() }
  } finally {
    client.store.close()
    channel.dispose()
  }
}

test('Craft 首次建档默认开启详细分享，开局前可查看和关闭，重进不重复写入', async () => {
  const first = await boot()
  assert.deepEqual(first.dialogs, ['核对进度'])
  assert.equal(first.local.sync, true)
  assert.equal(first.writes.length, 1)
  assert.ok(first.local.receipt)
  assert.equal(first.writes[0]?.receipt, first.local.receipt)
  assert.match(first.invitation, /详细试玩分享已开启/)
  assert.match(first.invitation, /data-do="cloudInfo"/)
  assert.ok(first.local.study)
  assert.equal(first.local.study.totals.started, 0)
  assert.deepEqual(first.writes[0]?.study, first.local.study)
  const next = await boot(first.writes[0])
  assert.equal(next.writes.length, 0)
  assert.deepEqual(next.dialogs, ['核对进度'])
  assert.equal(next.local.study?.key, first.local.study.key)
})
test('关闭分享只删除详细记录，换机不自动重开，手动开启后使用新的参与标识', async () => {
  const first = await boot()
  const stopped = await boot(first.writes[0], 'cloudStop')
  assert.equal(stopped.writes.length, 1)
  assert.equal(stopped.writes[0]?.study, undefined)
  assert.equal(stopped.local.study, undefined)
  assert.deepEqual(stopped.writes[0]?.sharingChoice, { revision: 1, enabled: false })
  assert.equal(stopped.local.sync, true)
  assert.doesNotMatch(stopped.invitation, /playtest-notice/)
  globalThis.indexedDB = new IDBFactory()
  const next = await boot(stopped.writes[0])
  assert.equal(next.local.study, undefined)
  assert.equal(next.writes.length, 0)
  const again = await boot(stopped.writes[0], 'cloudShare')
  assert.ok(again.local.study)
  assert.deepEqual(again.writes[0]?.sharingChoice, { revision: 2, enabled: true })
  assert.notEqual(again.local.study.key, first.local.study?.key)
})
test('首次接入只从下一局统计，未完成对局和旧战报不会补录', async () => {
  const old = { ...original, active: start(1, 'past') }
  end(old, '放弃', 10)
  old.active = start(2, 'ongoing')
  old.ending = false
  await seed(old)
  const { local } = await boot()
  assert.equal(local.reports.length, 1)
  assert.ok(local.study)
  assert.equal(local.study.live, undefined)
  const finished = structuredClone(local)
  end(finished, '放弃', 20)
  observePlay(local, finished, null, 1)
  assert.deepEqual(finished.study?.history, [])
  const next = structuredClone(finished)
  next.active = start(3, 'new')
  observePlay(finished, next, null, 1)
  assert.equal(next.study?.live?.id, 'new')
  assert.equal(next.study?.totals.started, 1)
})
test('从仅本机切回云存档时，没有主动关闭过分享则默认开启', async () => {
  await seed({ ...original, sync: false })
  const resumed = await boot(undefined, 'cloudCheck')
  assert.equal(resumed.local.sync, true)
  assert.ok(resumed.local.study)
  assert.equal(resumed.writes.length, 1)
})
test('无偏好的旧云档自动补齐分享且只写一次，明确暂停的设备不自动联网', async () => {
  const restored = await boot(original)
  assert.equal(restored.local.crystal, 41)
  assert.equal(restored.local.sync, true)
  assert.ok(restored.local.study)
  assert.equal(restored.writes.length, 1)
  assert.notEqual(restored.local.receipt, original.receipt)
  assert.match(restored.invitation, /详细试玩分享已开启/)
  const reentry = await boot(restored.writes[0])
  assert.equal(reentry.writes.length, 0)
  assert.equal(reentry.local.study?.key, restored.local.study.key)
  const store = await openStore(account)
  await store.replace(restored.local, { ...restored.local, sync: false, receipt: 'paused' })
  store.close()
  const paused = await boot(original)
  assert.equal(paused.reads, 0)
  assert.equal(paused.writes.length, 0)
  assert.equal(paused.local.sync, false)
  assert.deepEqual(paused.dialogs, [])
})
test('自动同步仍需确认旧档归属和双端冲突，不静默覆盖', async () => {
  await seed(original, SAVE)
  const legacy = await boot(original)
  assert.deepEqual(legacy.dialogs, ['发现旧版本机进度'])
  assert.equal(legacy.writes.length, 0)
  await seed({ ...original, sync: true, receipt: 'local', crystal: 21 })
  const conflict = await boot(original)
  assert.deepEqual(conflict.dialogs, ['核对进度', '选择要保留的进度'])
  assert.equal(conflict.writes.length, 0)
  assert.equal(conflict.local.crystal, 21)
})

test('复制旧档后与已开启分享的云档冲突，保留本机也能记录下一局', async () => {
  const legacy = { ...original, active: start(72, 'old-run') }
  end(legacy, '放弃', 10)
  await seed(legacy, SAVE)
  const cloud = { ...original, receipt: 'remote', crystal: 12, study: newStudy() }
  const kept = await boot(cloud, 'cloudImport', 'cloudKeep')
  assert.deepEqual(kept.dialogs, ['发现旧版本机进度', '核对进度', '选择要保留的进度'])
  assert.equal(kept.writes.length, 1)
  const saved = kept.writes[0]!
  assert.equal(saved.crystal, legacy.crystal)
  assert.equal(saved.reports[0]?.id, 'old-run')
  assert.deepEqual(saved.study?.history, [])
  const next = structuredClone(saved)
  next.active = start(73, 'new-run')
  observePlay(saved, next, null, 1)
  assert.equal(next.study?.live?.id, 'new-run')
  const ended = structuredClone(next)
  end(ended, '放弃', 11)
  observePlay(next, ended, null, 1)
  assert.deepEqual(decodeProgress(encodeProgress(ended).bytes).study?.history.map(r => r.id), ['new-run'])
})

test('复制本机旧档并恢复云端时保留已开启的分享，暂不处理冲突不写入', async () => {
  await seed(original, SAVE)
  const cloud = { ...original, receipt: 'remote', crystal: 12, study: newStudy() }
  const wait = await boot(cloud, 'cloudImport', 'cloudLater')
  assert.equal(wait.writes.length, 0)
  assert.equal(wait.local.crystal, original.crystal)
  const restored = await boot(cloud, 'cloudRestore')
  assert.equal(restored.local.crystal, 12)
  assert.equal(restored.local.study?.key, cloud.study.key)
  assert.equal(restored.writes.length, 0)
})

test('不论保留哪份进度，对端的主动关闭都有效，换机和重连不会重开', async () => {
  for (const cmd of ['cloudKeep', 'cloudRestore'] as const) {
    globalThis.indexedDB = new IDBFactory()
    const off = { ...original, sharingChoice: { revision: 1, enabled: false } }
    const on = { ...original, crystal: 23, receipt: 'other', study: newStudy() }
    await seed(cmd === 'cloudKeep' ? on : off)
    const saved = await boot(cmd === 'cloudKeep' ? off : on, cmd)
    assert.equal(saved.local.crystal, 23)
    assert.equal(saved.local.study, undefined)
    assert.deepEqual(saved.writes[0]?.sharingChoice, off.sharingChoice)
    assert.equal(saved.writes[0]?.study, undefined)
    globalThis.indexedDB = new IDBFactory()
    const reconnected = await boot(saved.writes[0], 'cloudDisable', 'cloudCheck')
    assert.equal(reconnected.local.study, undefined)
    assert.equal(reconnected.local.sync, true)
    assert.equal(reconnected.writes.length, 0)
  }
})

test('偏好的变更次数独立于游戏进度，同次冲突优先关闭，主动重开不恢复旧记录', async () => {
  const local = { ...original, study: newStudy(), sharingChoice: { revision: 2, enabled: true } }
  const remote = { ...original, receipt: 'remote', crystal: 7, sharingChoice: { revision: 2, enabled: false } }
  await seed(local)
  const tied = await boot(remote, 'cloudKeep')
  assert.equal(tied.local.sharingChoice?.enabled, false)
  assert.equal(tied.local.study, undefined)
  const on = await boot(tied.writes[0], 'cloudShare')
  assert.equal(on.local.sharingChoice?.revision, 3)
  assert.ok(on.local.study)
  const old = await boot(remote, 'cloudRestore')
  assert.equal(old.local.crystal, 7)
  assert.ok(old.local.study)
  assert.deepEqual(old.local.sharingChoice, on.local.sharingChoice)
  assert.notEqual(old.local.study.key, local.study.key)
})

test('同一旧档和已知基线上的本机新进度都完成迁移，无冲突时保留进度', async () => {
  await seed({ ...original, sync: true })
  const same = await boot(original)
  assert.ok(same.writes[0]?.study)
  globalThis.indexedDB = new IDBFactory()
  await seed({ ...original, sync: true, receipt: 'local', crystal: 56 })
  const ahead = await connect(original, original.receipt)
  assert.equal(ahead.writes[0]?.crystal, 56)
  assert.ok(ahead.writes[0]?.study)
})

test('暂停云同步不改变分享选择，暂停期间不记录对局，恢复后保留原标识', async () => {
  const first = await boot()
  const paused = await boot(first.writes[0], 'cloudDisable')
  assert.equal(paused.local.sync, false)
  assert.equal(paused.local.sharingChoice, undefined)
  assert.equal(paused.writes.length, 0)
  const next = structuredClone(paused.local)
  next.active = start(18, 'paused')
  observePlay(paused.local, next, null, 20)
  assert.equal(next.study?.live, undefined)
  assert.equal(next.study?.totals.started, 0)
  const resumed = await boot(first.writes[0], 'cloudCheck')
  assert.equal(resumed.local.sync, true)
  assert.equal(resumed.local.study?.key, first.local.study?.key)
  assert.equal(resumed.writes.length, 0)
})
