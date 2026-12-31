import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { SAVE } from '../../src/game/save.ts'
import { legacyReports } from '../../src/game/legacy-reports.ts'
import { VERSION } from '../../src/game/version.ts'

const owner = SAVE + '.craft.account'
const old = {
  version: 2,
  receipt: 'private-receipt',
  active: { invalid: 'private-active' },
  grants: { 'private-run': 15 },
  study: { history: ['private-study'] },
  rankings: { name: 'private-name' },
  reports: [
    {
      id: 'private-run',
      mode: 'campaign',
      difficulty: 2,
      limit: 20,
      end: '阵亡',
      done: 1,
      at: 1234567,
      reward: 5,
      gear: [{ id: 'G1', paid: 25, wave: 1, player: 'private-identity' }],
      cards: ['W1'],
      cardNames: ['万能降临'],
      playerId: 'private-id',
      waves: [
        {
          wave: 1,
          kills: 24,
          time: 18.5,
          damage: [121, 0, 11],
          slots: ['火弹 #1', '空槽', '冰球 #3'],
          boss: [0, 0, 0],
          cause: '月蚀之雨',
          income: 30,
          prepMs: 5120,
          items: { B8: 5, private: 1 },
          study: 'private-study',
        },
      ],
    },
  ],
}
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})
function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function seed(profile: unknown, name = SAVE, marker?: string, version = 2) {
  const open = indexedDB.open(name, version)
  open.onupgradeneeded = () => open.result.createObjectStore('save')
  const db = await request(open)
  const tx = db.transaction('save', 'readwrite')
  const store = tx.objectStore('save')
  store.put(profile, 'profile')
  if (marker) store.put(marker, 'migratedTo')
  store.put(['private-archive'], 'studyArchive')
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
  db.close()
}
async function snapshot(name: string) {
  const db = await request(indexedDB.open(name))
  try {
    const store = db.transaction('save', 'readonly').objectStore('save')
    return await Promise.all([request(store.getAllKeys()), request(store.getAll())])
  } finally {
    db.close()
  }
}

test('没有旧档时不创建数据库，也不拿当前账号的战报代替', async () => {
  await seed(old, owner)
  assert.equal(await legacyReports(owner), null)
  assert.deepEqual(await indexedDB.databases(), [{ name: owner, version: 2 }])
})

test('只读旧库，不升级、不认领、不访问云端，不影响两份进度和独立归档', async (t) => {
  await seed(old, SAVE, undefined, 1)
  await seed({ ...old, receipt: 'new-account', reports: [] }, owner)
  const before = [await snapshot(SAVE), await snapshot(owner)]
  const network = t.mock.method(globalThis, 'fetch', () => {
    throw Error('unexpected network request')
  })
  const result = await legacyReports(owner)
  assert.ok(result)
  assert.equal(result.format, 'darkness.legacy-reports.1')
  assert.equal(result.exportedBy, VERSION)
  assert.equal(result.reports.length, 1)
  assert.doesNotMatch(JSON.stringify(result), /private|receipt|active|grants|rankings|study|playerId/)
  const r = result.reports[0]!
  assert.deepEqual(r.gear, [{ id: 'G1', paid: 25, wave: 1 }])
  assert.deepEqual(r.cardNames, ['万能降临'])
  assert.deepEqual(r.waves[0]?.damage, [121, 0, 11])
  assert.deepEqual(r.waves[0]?.items, { B8: 5 })
  assert.equal(r.waves[0]?.cause, '月蚀之雨')
  assert.equal(network.mock.callCount(), 0)
  assert.deepEqual([await snapshot(SAVE), await snapshot(owner)], before)
  assert.equal((await indexedDB.databases()).find((db) => db.name === SAVE)?.version, 1)
})

test('已认领的旧档仅可由原账号导出，不能被其他账号或离线入口读取', async () => {
  await seed(old, SAVE, owner)
  const before = await snapshot(SAVE)
  await assert.rejects(legacyReports(owner + '2'), /其他账号/)
  await assert.rejects(legacyReports(SAVE), /其他账号/)
  assert.equal((await legacyReports(owner))?.reports.length, 1)
  assert.deepEqual(await snapshot(SAVE), before)
})

test('旧局无法续玩也可导出最近十份战报，不补造缺失的历史数据', async () => {
  const reports = Array.from({ length: 12 }, (_, i) => ({ end: '放弃', done: 0, at: 20 - i, waves: [] }))
  await seed({ version: 1, reports, active: { invalid: true } })
  const result = await legacyReports(SAVE)
  assert.equal(result?.reports.length, 10)
  assert.equal(JSON.parse(JSON.stringify(result)).reports[9].at, 11)
  assert.ok(!('limit' in result!.reports[0]!))
})

test('报告空白和格式异常分开提示，局部损坏时仍可取出其余战报', async () => {
  await seed({ reports: [] })
  assert.equal(await legacyReports(owner), null)
  await seed({ reports: 'invalid' })
  await assert.rejects(legacyReports(owner), /格式无法识别/)
  await seed({ reports: [null, { end: '放弃', done: 0, waves: [] }, {}] })
  const result = await legacyReports(owner)
  assert.equal(result?.skipped, 2)
  assert.equal(result?.reports.length, 1)
  await request(indexedDB.deleteDatabase(SAVE))
})
