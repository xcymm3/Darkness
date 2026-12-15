import { empty } from './state.ts'
import type { Profile } from './state.ts'

export const SAVE = 'darkness.garden.v1'
export function validate(p: Profile) {
  if (
    !p ||
    p.version !== 1 ||
    !Number.isSafeInteger(p.rev) ||
    p.rev < 0 ||
    !Array.isArray(p.reports) ||
    !p.grants ||
    !Number.isSafeInteger(p.crystal)
  )
    throw Error('存档格式异常，已停止写入并保留原数据。')
  const s = p.active
  if (s !== null) {
    if (
      !s ||
      s.bag.length !== 36 ||
      s.slots.length !== 3 ||
      s.done > 9 ||
      s.done < 0 ||
      !s.seed ||
      !['fight', 'choose', 'prep', 'evolve', 'rescue'].includes(s.phase) ||
      (s.phase === 'rescue' && !s.pending) ||
      (s.phase === 'choose' && s.options.length !== 3)
    )
      throw Error('活动对局无法读取，原数据已保留。')
    const all = [...s.bag, ...s.slots].filter((g) => g !== null)
    if (
      !all.length ||
      new Set(all.map((g) => g.id)).size !== all.length ||
      all.some((g) => g.t < 0 || g.t > 3 || !g.aff.length) ||
      (s.phase === 'evolve' && !all.some((g) => g.id === s.product && g.l === 3))
    )
      throw Error('元素记录异常，原数据已保留。')
  }
  return p
}
export function verifyWrite(current: Profile, next: Profile) {
  validate(current)
  validate(next)
  if (next.receipt && next.receipt === current.receipt) return false
  if (current.rev + 1 !== next.rev) throw Error('进度已由另一页面更新，请重新读取。')
  return true
}
export async function openStore(name = SAVE) {
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('save')
    req.onerror = () => fail(req.error)
    req.onblocked = () => fail(Error('请关闭其他游戏页面后重试'))
    req.onsuccess = () => ok(req.result)
  })
  db.onversionchange = () => db.close()
  function transact(next?: Profile) {
    return new Promise<Profile>((ok, fail) => {
      const tx = db.transaction('save', next ? 'readwrite' : 'readonly'),
        table = tx.objectStore('save')
      let result: Profile, reason: unknown
      const req = table.get('profile')
      req.onsuccess = () => {
        try {
          const current = validate(req.result === undefined ? empty() : req.result)
          result = current
          if (next && verifyWrite(current, next)) {
            table.put(next, 'profile')
            result = next
          }
        } catch (e) {
          reason = e
          tx.abort()
        }
      }
      tx.oncomplete = () => ok(result)
      tx.onabort = () => fail(reason ?? tx.error ?? Error('写入被中断'))
    })
  }
  return {
    read: () => transact(),
    write: async (next: Profile) => {
      try {
        return await transact(next)
      } catch (error) {
        const latest = await transact()
        if (latest.receipt === next.receipt) return latest
        throw error
      }
    },
    close: () => db.close(),
  }
}
