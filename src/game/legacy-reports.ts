import { SAVE } from './save.ts'
import { VERSION } from './version.ts'

// Old runs may no longer pass today's validation. Read only the original, unscoped
// database, without upgrading its schema, claiming it or opening the account save.
async function readOriginal(owner: string): Promise<unknown> {
  const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
    const req = indexedDB.open(SAVE)
    let missing = false
    let blocked = false
    req.onupgradeneeded = () => {
      // An unversioned open upgrades only when the database would be created.
      missing = true
      req.transaction!.abort()
    }
    req.onblocked = () => {
      blocked = true
      reject(Error('本机存档正被其他页面使用，请关闭其他游戏页面后再试。'))
    }
    req.onerror = (event) => {
      event.preventDefault()
      if (missing) resolve(null)
      else reject(req.error)
    }
    req.onsuccess = () => {
      if (blocked) req.result.close()
      else resolve(req.result)
    }
  })
  if (!db) return
  try {
    if (!db.objectStoreNames.contains('save')) return
    return await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction('save', 'readonly')
      const table = tx.objectStore('save')
      const marker = table.get('migratedTo')
      let record: IDBRequest | undefined
      marker.onsuccess = () => {
        if (!marker.result || marker.result === owner) record = table.get('profile')
      }
      tx.oncomplete = () => {
        if (record) resolve(record.result)
        else reject(Error('旧版进度已归属其他账号，请切回原 Craft 账号导出。'))
      }
      tx.onabort = () => reject(tx.error ?? Error('读取旧版战报中断，请重试。'))
    })
  } finally {
    db.close()
  }
}

type Row = Record<string, unknown>
function row(value: unknown): value is Row {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const strings = (value: unknown) => list(value).filter((v) => typeof v === 'string')
const numbers = (data: Row, keys: string[]) =>
  Object.fromEntries(keys.filter((k) => finite(data[k])).map((k) => [k, data[k]]))

// Project each level explicitly. A future profile, wave or equipment extension
// must not accidentally include account data or the voluntary playtest archive.
function wave(w: Row) {
  return {
    ...numbers(w, [
      'wave',
      'time',
      'kills',
      'children',
      'boxes',
      'boxDamage',
      'best',
      'bonusGold',
      'missed',
      'income',
      'mobGold',
      'eliteGold',
      'boxGold',
      'interest',
      'clearGold',
      'departureGold',
      'spins',
      'fusions',
      'prepMs',
    ]),
    cause: typeof w.cause === 'string' ? w.cause : undefined,
    slots: strings(w.slots),
    damage: list(w.damage).filter(finite),
    boss: list(w.boss).filter(finite),
    boxKinds: list(w.boxKinds).filter(finite),
    items: row(w.items)
      ? numbers(
          w.items,
          Object.keys(w.items).filter((id) => /^[A-Z]\d+$/.test(id)),
        )
      : undefined,
  }
}
function report(r: Row) {
  return {
    ...numbers(r, ['at', 'limit', 'difficulty', 'done', 'reward', 'lost']),
    mode: typeof r.mode === 'string' ? r.mode : undefined,
    end: r.end,
    first: typeof r.first === 'boolean' ? r.first : undefined,
    withdrawn: r.withdrawn === true || undefined,
    cards: strings(r.cards),
    cardNames: strings(r.cardNames),
    unlocked: strings(r.unlocked),
    gear: list(r.gear)
      .filter(row)
      .flatMap((g) => (typeof g.id === 'string' ? [{ id: g.id, ...numbers(g, ['paid', 'wave']) }] : [])),
    waves: list(r.waves).filter(row).map(wave),
  }
}

export async function legacyReports(owner: string) {
  const original = await readOriginal(owner)
  if (original === undefined) return null
  if (!row(original) || !Array.isArray(original.reports)) throw Error('旧版战报格式无法识别，已保留原始存档。')
  const entries: unknown[] = original.reports.slice(0, 10)
  if (!entries.length) return null
  const reports = entries
    .filter(row)
    .filter(
      (r) =>
        (r.end === '胜利' || r.end === '阵亡' || r.end === '放弃') && finite(r.done) && Array.isArray(r.waves),
    )
    .map(report)
  if (!reports.length) throw Error('没有可读取的完整战报，已保留原始存档。')
  return {
    format: 'darkness.legacy-reports.1',
    exportedBy: VERSION,
    exportedAt: new Date().toISOString(),
    skipped: entries.length - reports.length,
    reports,
  }
}
