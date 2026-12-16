import { boosts, elements, empty, rules } from './state.ts'
import { beginPrep, offer } from './prep.ts'
import type { Profile, Run } from './state.ts'

export const SAVE = 'darkness.garden.v1'
// Old E/Q identifiers have different meanings now. Never reinterpret old choices.
const oldNames: Record<string, string[]> = {
  L: ['横财', '扶摇直上', '剑走偏锋', '中心舞台', '十字交汇', '双喜临门', '大满贯'],
  C: ['连锁反应', '越战越勇', '连锁财富', '精益求精', '超级连锁'],
  E: ['开门红', '精打细算', '失手返还', '横财不断', '常客礼券'],
  Q: ['幸运星', '蓝色保底', '天生优越', '黄金传说', '幸运双生'],
  M: ['高效熔炉', '高级熔炉', '纯粹力量', '物尽其用', '精华提取'],
  R: ['压轴演出', '幸运暴击', '双倍赌注', '厄运积累', '超级大奖'],
}
function migrateRun(s: Run & { paid?: number }) {
  s.boostVersion = 2
  s.cards = []
  s.options = []
  // Old totals counted paid spins only. Wave records include spent tickets.
  s.spins = s.phase === 'fight' ? 0 : (s.waves.at(-1)?.spins ?? s.paid ?? 0)
  s.total = Math.max(
    s.total,
    s.waves.reduce((n, wave) => n + wave.spins, 0),
  )
  s.wins = s.bonusSpins = 0
  s.freeNext = false
  if (s.phase === 'choose') beginPrep(s)
  if (s.done > 0) {
    s.reselect = s.phase as NonNullable<Run['reselect']>
    offer(s)
  }
}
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
  for (const r of p.reports)
    r.cardNames ??= r.cards.map((id) => oldNames[id[0]!]?.[Number(id.slice(1)) - 1] ?? '旧版强化')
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
    if (s.tray === undefined) s.tray = []
    if (!Array.isArray(s.tray) || s.tray.some((g) => !g)) throw Error('领奖记录异常，原数据已保留。')
    const opening = s.phase === 'prep' && s.done === 0 && s.total === 0 && s.gold === rules.firstCost
    const all = [...s.bag, ...s.slots, ...s.tray].filter((g) => g !== null)
    if (
      (!all.length && !opening) ||
      (s.phase === 'fight' && !s.slots.some(Boolean)) ||
      new Set(all.map((g) => g.id)).size !== all.length ||
      all.some((g) => g.t < 0 || g.t >= elements.length || !g.aff.length) ||
      (s.phase === 'evolve' && !all.some((g) => g.id === s.product && g.l === 3))
    )
      throw Error('元素记录异常，原数据已保留。')
    if (s.boostVersion === undefined) migrateRun(s)
    if (
      s.boostVersion !== 2 ||
      [...s.options, ...s.cards].some((id) => !boosts[id]) ||
      new Set([...s.options, ...s.cards]).size !== s.options.length + s.cards.length ||
      !Number.isInteger(s.bonusSpins) ||
      s.bonusSpins < 0 ||
      s.bonusSpins > 9 ||
      !Number.isInteger(s.wins) ||
      s.wins < 0 ||
      s.wins > 3
    )
      throw Error('强化记录异常，原数据已保留。')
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
