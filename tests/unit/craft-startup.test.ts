import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test, { beforeEach } from 'node:test'
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import type { Client } from '../../src/game/client.ts'
import { CloudChannel, decodeProgress, encodeProgress } from '../../src/game/cloud-sync.ts'
import { openStore, SAVE } from '../../src/game/save.ts'
import { empty, type Profile } from '../../src/game/state.ts'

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
async function boot(remote?: Profile) {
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
      put: async (bytes) => {
        writes.push(decodeProgress(bytes))
        return { result: 'OK', source: 'cloud', updated_at: 11 }
      },
      acknowledge() {},
      changed() {},
    },
    '',
  )
  const client: Client = Object.assign(Object.create(CloudClient.prototype), {
    storageName: account,
    channel,
    ready: () => true,
    show() {},
    toast() {},
    box(caption: string) {
      dialogs.push(caption)
    },
  })
  try {
    await client.load()
    await channel.flush()
    return { reads, writes, dialogs, local: await client.store.read() }
  } finally {
    client.store.close()
    channel.dispose()
  }
}

test('Craft 首次进入自动建档，不弹授权框，不开启详细分享，重进不重复写入', async () => {
  const first = await boot()
  assert.deepEqual(first.dialogs, ['核对进度'])
  assert.equal(first.local.sync, true)
  assert.equal(first.writes.length, 1)
  assert.ok(first.local.receipt)
  assert.equal(first.writes[0]?.receipt, first.local.receipt)
  assert.equal(first.writes[0]?.study, undefined)
  const next = await boot(first.writes[0])
  assert.equal(next.writes.length, 0)
  assert.deepEqual(next.dialogs, ['核对进度'])
})
test('已有云端进度时自动恢复，已明确暂停的账号不再自动联网', async () => {
  const restored = await boot(original)
  assert.equal(restored.local.crystal, 41)
  assert.equal(restored.local.sync, true)
  assert.equal(restored.writes.length, 0)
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
