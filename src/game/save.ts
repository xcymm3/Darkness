import { validGuide } from './tutorial.ts'
import { stockOffers } from './prep.ts'
import { recordClear, validDifficulty, waveLimit, GOLD_REWARD_COST, statsFor, boosts, elements, empty, rules, gears } from './state.ts'
import type { Profile, Run } from './state.ts'

export const SAVE = 'darkness.garden.v1'
// Retain display names for old reports without putting retired items back in the shop.
export const retiredGear = new Map([
  ['B2', '贪婪之手'],
  ['B4', '黄金磁石'],
  ['B5', '贪欲诅咒'],
  ['B6', '亡者遗产'],
])
function migrateEquipment(s: Run) {
  s.compassTenths ??= 0
  Reflect.deleteProperty(s, 'handCount')
  s.owned = s.owned.filter((item) => {
    if (!retiredGear.has(item.id)) return true
    if (!Number.isSafeInteger(item.paid) || item.paid < 0 || !Number.isSafeInteger(s.gold + item.paid))
      throw Error('旧装备金额异常')
    s.gold += item.paid
    if (s.cards.includes('E5')) s.netSpent -= item.paid
    return false
  })
  const replace: number[] = []
  s.stock.forEach((id, i) => {
    if (id && retiredGear.has(id)) {
      s.stock[i] = null
      s.locks[i] = false
      replace.push(i)
    }
  })
  if (replace.length && s.phase === 'prep' && s.done) stockOffers(s, replace)
}

export function validate(p: Profile) {
  if (
    !p ||
    p.version !== 2 ||
    !Number.isSafeInteger(p.rev) ||
    p.rev < 0 ||
    !Array.isArray(p.reports) ||
    !p.grants ||
    !Number.isSafeInteger(p.crystal)
  )
    throw Error('存档格式异常，已停止写入并保留原数据。')
  if (p.clearedDifficulties === undefined) {
    p.clearedDifficulties = []
    for (const report of p.reports) recordClear(p, report)
  } else if (!Array.isArray(p.clearedDifficulties) || !p.clearedDifficulties.every(validDifficulty)) {
    throw Error('战役通关记录异常，原数据已保留。')
  }
  const tutorialSeen = (p as unknown as { tutorialSeen?: unknown }).tutorialSeen
  if (tutorialSeen === undefined) p.tutorialSeen = !!(p.active || p.reports.length)
  else if (typeof tutorialSeen !== 'boolean') throw Error('新手引导记录异常，原数据已保留。')
  const s = p.active
  if (s !== null) {
    if (
      !s ||
      s.bag.length !== 36 ||
      s.slots.length !== 3 ||
      !Number.isInteger(s.done) ||
      s.done >= waveLimit(s) ||
      s.done < 0 ||
      !s.seed ||
      !['fight', 'choose', 'prep', 'evolve'].includes(s.phase) ||
      s.owned.length > 6 ||
      s.owned.some((o) => !gears[o.id] && !retiredGear.has(o.id)) ||
      new Set(s.owned.map((o) => o.id)).size !== s.owned.length ||
      !Number.isSafeInteger(s.gold) ||
      s.gold < 0 ||
      (s.phase === 'choose' && s.options.length !== 3)
    )
      throw Error('活动对局无法读取，原数据已保留。')
    // Existing runs keep their original balance, including unfinished opening preparations.
    s.mode ??= 'classic'
    if (s.difficulty === undefined) s.difficulty = 0
    if (!validDifficulty(s.difficulty) || (s.difficulty !== 0 && s.mode !== 'campaign'))
      throw Error('难度记录异常，原数据已保留。')
    if (!['classic', 'prologue', 'campaign'].includes(s.mode) || !validGuide(s))
      throw Error('章节或序章进度异常，原数据已保留。')
    // Convert a voucher save once. Legacy equipment retains its original refund basis in gold.
    const legacyCurrency = s as Run & { vouchers?: number }
    if (legacyCurrency.vouchers !== undefined) {
      if (!Number.isSafeInteger(legacyCurrency.vouchers) || legacyCurrency.vouchers < 0)
        throw Error('旧存档货币异常')
      s.gold += legacyCurrency.vouchers * 10
      for (const item of s.owned) item.paid = Math.min(gears[item.id]?.price ?? Infinity, item.paid * 10)
      delete legacyCurrency.vouchers
      Reflect.deleteProperty(s, 'bonusSpins')
      Reflect.deleteProperty(s, 'freeNext')
      s.carry = s.nudges = s.netSpent = 0
    }
    migrateEquipment(s)
    if (s.tray === undefined) s.tray = []
    if (!Array.isArray(s.tray) || s.tray.some((g) => !g)) throw Error('领奖记录异常，原数据已保留。')
    // Older builds kept mandatory tutorial targets in the real run.
    // The prologue tracks its own cursor and bench separately.
    if ('tutorial' in s) Reflect.deleteProperty(s, 'tutorial')
    const opening = s.phase === 'prep' && s.done === 0 && s.total === 0 && s.gold === rules.firstCost
    const all = [...s.bag, ...s.slots, ...s.tray].filter((g) => g !== null)
    // 老版本可能存于进化二选一界面。保留原产物，接续当时的首条路线。
    if (String(s.phase) === 'evolve') {
      const legacy = s as Run & { choices?: number[]; product?: number }
      const product = all.find((g) => g.id === legacy.product)
      const route = legacy.choices?.[0]
      if (!product || product.l < 3 || route === undefined || ![0, 1, 2, 3].includes(route))
        throw Error('旧进化记录异常，原数据已保留。')
      product.route = route
      s.phase = 'prep'
      delete legacy.product
      delete legacy.choices
    }
    for (const gem of all) {
      if (gem?.t === 5 && gem.stats?.[0] === 20) gem.stats = statsFor(5)
      if (gem?.t === 4 && (gem.stats?.[0] === 4 || gem.stats?.[0] === 3.5))
        gem.stats[0] = statsFor(4, gem.route, gem.l)[0]
      for (const a of gem.aff) {
        if (a.q === 4) {
          a.bind = a.kind >= 4 ? -2 : -1
          a.kind = a.kind === 5 ? 1 : 0
        }
        a.q = 0
      }
    }
    if (
      (!all.length && !opening) ||
      (s.phase === 'fight' && !s.slots.some(Boolean)) ||
      new Set(all.map((g) => g.id)).size !== all.length ||
      all.some(
        (g) => g.t < 0 || g.t >= elements.length || !g.aff.length || ![-1, 0, 1, 2, 3].includes(g.route),
      )
    )
      throw Error('元素记录异常，原数据已保留。')
    if (
      [...s.options, ...s.cards].some((id) => !boosts[id]) ||
      new Set([...s.options, ...s.cards]).size !== s.options.length + s.cards.length ||
      !Number.isSafeInteger(s.netSpent) ||
      s.netSpent >= GOLD_REWARD_COST ||
      ![s.carry, s.compassTenths, s.nudges].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      s.compassTenths >= 10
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
    const req = indexedDB.open(name, 2)
    // Reset only the old game profile during the one-time database upgrade.
    req.onupgradeneeded = () => {
      if (req.result.objectStoreNames.contains('save'))
        req.transaction!.objectStore('save').delete('profile')
      else req.result.createObjectStore('save')
    }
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
