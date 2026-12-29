import { reconcileFeed } from './feeding.ts'
import { aspect, costFor, growth, learnedLevel, validImprints, validTrait } from './growth.ts'
import { validGuide } from './tutorial.ts'
import { goldRuleRewards, stockOffers } from './prep.ts'
import {
  recordClear,
  validDifficulty,
  waveLimit,
  GOLD_REWARD_COST,
  boosts,
  elements,
  empty,
  rules,
  gears,
  crystals,
} from './state.ts'
import type { Gem, Profile, Run, Trait } from './state.ts'

export const SAVE = 'darkness.garden.v1'
const PREVIOUS_GOLD_REWARD_COST = 150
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

// V5 reuses the retired team damage slot for 聚财, retaining its rarity
// and its position in both learned traits and unfinished offers.
function migrateTraits(aff: Trait[]) {
  if (!Array.isArray(aff)) return
  for (const a of aff) if (a?.kind === 4 && a.q === 0 && a.bind === -2) a.bind = -1
}

function storedTrait(a: Trait) {
  return !!a && Number.isInteger(a.q) && validTrait(a)
}

// V2 granted only a route, V3 also granted a third trait. Preserve completed
// builds (including in-flight fights) rather than forcing pre-battle re-rolls.
// Old Lv.4 overflow bought +5% per 10 XP. Convert pairs to new levels and
// keep a lone half-step until the next level absorbs it.
function migrateGrowth(g: Gem, version: Run['elementVersion'], choosing: boolean) {
  if (version >= 4) return
  const old = g as Gem & { legacyPair?: true }
  if (
    ![1, 2, 3, 4].includes(g.l) ||
    !Number.isSafeInteger(g.xp) ||
    g.xp < 0 ||
    (g.l < 4 && g.xp >= costFor(g.l)) ||
    (old.legacyPair !== undefined && (old.legacyPair !== true || g.l < 3 || choosing))
  )
    throw Error('元素成长记录异常，已保留存档。')
  if (g.l === 4) {
    Object.assign(g, growth(g))
    if (g.xp >= 10) g.legacyHalf = true
  }
  if (g.l >= 3 && !choosing) {
    const skipped = g.l - (version === 2 || old.legacyPair ? 2 : 3)
    if (skipped) g.legacySkipped = skipped
  }
  delete old.legacyPair
}

function validGrowth(g: Gem, milestone: number) {
  const evolved = g.l > 1 && milestone !== 2
  if (
    !Number.isInteger(g.t) ||
    !elements[g.t] ||
    !Number.isSafeInteger(g.l) ||
    g.l < 1 ||
    ![0, 1, 2, 3].includes(g.quality) ||
    !Number.isSafeInteger(g.xp) ||
    g.xp < 0 ||
    g.xp >= costFor(g.l) ||
    typeof g.lock !== 'boolean' ||
    (g.legacySkipped !== undefined &&
      (!Number.isSafeInteger(g.legacySkipped) || g.legacySkipped < 1 || g.legacySkipped > g.l - 2)) ||
    (g.legacyHalf !== undefined && (g.legacyHalf !== true || g.l < 4 || g.xp < 10)) ||
    !(evolved ? [0, 1] : [-1]).includes(g.evolution) ||
    !Array.isArray(g.aff) ||
    g.aff.length < (evolved ? 2 : 1) ||
    (milestone ? milestone > g.l || learnedLevel(g) !== milestone - 1 : learnedLevel(g) !== g.l) ||
    ![...g.aff].every(storedTrait) ||
    !validImprints(g.aff, []) ||
    !Array.isArray(g.stats) ||
    g.stats.length !== 4 ||
    !g.stats.every(Number.isFinite) ||
    !(g.stats[0] > 0 && g.stats[1] > 0 && g.stats[2] >= 0 && g.stats[3] >= 1)
  )
    return false
  // A missing advanced flag would silently switch to the retired Lv.4 rule.
  const form = aspect(g)
  return g.route === form.route && g.advanced === form.advanced
}

function validateElements(s: Run) {
  const opening = s.phase === 'prep' && s.done === 0 && s.total === 0 && s.gold === rules.firstCost
  if (!Number.isSafeInteger(s.serial) || s.serial < 0 || s.serial === Number.MAX_SAFE_INTEGER)
    throw Error('元素编号异常，原数据已保留。')
  const seen = new Set<number>()
  const pending = s.evolution
  if (pending && s.elementVersion < 5) migrateTraits(pending.choices)
  if (
    pending !== undefined &&
    (!pending ||
      s.phase !== 'prep' ||
      !Array.isArray(pending.choices) ||
      ![2, 3].includes(pending.choices.length) ||
      (pending.choices.length === 3 && (s.guide || s.elementVersion === 2)) ||
      ![...pending.choices].every(storedTrait))
  )
    throw Error('进化选项异常，已保留存档。')
  if (pending && pending.choices.length === 3) {
    if (s.elementVersion === 3) pending.level = 3
    if (pending.level === undefined || !Number.isSafeInteger(pending.level) || pending.level < 3)
      throw Error('进化选项异常，已保留存档。')
  } else if (pending?.level !== undefined) throw Error('进化选项异常，已保留存档。')
  let owner: Gem | undefined
  for (const g of [...s.slots, ...s.bag, ...s.tray]) {
    if (g === null) continue
    if (!g || !Number.isSafeInteger(g.id) || g.id < 1 || g.id > s.serial || seen.has(g.id))
      throw Error('元素编号异常，原数据已保留。')
    seen.add(g.id)
    const milestone = pending?.id === g.id ? pending.level ?? 2 : 0
    if (s.elementVersion < 5) migrateTraits(g.aff)
    migrateGrowth(g, s.elementVersion, !!milestone)
    if (!validGrowth(g, milestone)) throw Error('元素成长记录异常，已保留存档。')
    if (milestone) owner = g
  }
  if ((!seen.size && !opening) || (s.phase === 'fight' && !s.slots.some(Boolean)))
    throw Error('元素记录异常，原数据已保留。')
  if (pending && (!owner || !validImprints(owner.aff, pending.choices)))
    throw Error('进化选项异常，已保留存档。')
  s.elementVersion = 5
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
  // Older reports did not store the target. Recover it before rebuilding
  // unlocks, without carrying the old target over to an unfinished run.
  for (const r of p.reports) {
    if (!r || (r.limit !== undefined && r.limit !== 10 && r.limit !== 20))
      throw Error('战报波次异常，原数据已保留。')
    r.limit ??= r.done > 10 || (r.mode === 'campaign' && r.difficulty === 5) ? 20 : 10
  }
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
      typeof s.id !== 'string' ||
      !s.id ||
      Object.hasOwn(p.grants, s.id) ||
      !Array.isArray(s.bag) ||
      s.bag.length !== rules.capacity ||
      !Array.isArray(s.slots) ||
      s.slots.length !== 3 ||
      !Array.isArray(s.cards) ||
      !Array.isArray(s.owned) ||
      !Array.isArray(s.waves) ||
      !Number.isInteger(s.done) ||
      s.done >= waveLimit(s) ||
      s.done < 0 ||
      !s.seed ||
      !['fight', 'choose', 'prep', 'evolve', 'rescue'].includes(s.phase) ||
      !Number.isSafeInteger(s.gold) ||
      s.gold < 0 ||
      (s.phase === 'choose' && (!Array.isArray(s.options) || s.options.length !== 3))
    )
      throw Error('活动对局无法读取，原数据已保留。')
    // Old active runs are read only. Settlement is an explicit player choice.
    if (s.elementVersion === undefined) return p
    if (![2, 3, 4, 5].includes(s.elementVersion)) throw Error('未知元素版本，已保留存档。')
    if (
      !['prep', 'fight', 'choose'].includes(s.phase) ||
      s.owned.length > 6 ||
      s.owned.some((o) => !gears[o.id] && !retiredGear.has(o.id)) ||
      new Set(s.owned.map((o) => o.id)).size !== s.owned.length
    )
      throw Error('对局状态异常，原数据已保留。')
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
    validateElements(s)
    reconcileFeed(s)
    // Old 120–149 balances already earned one reward at the new price. Redeem
    // before the next action and append it so scripted claims retain their IDs.
    if (
      s.cards.includes('E5') &&
      Number.isSafeInteger(s.netSpent) &&
      s.netSpent >= GOLD_REWARD_COST &&
      s.netSpent < PREVIOUS_GOLD_REWARD_COST
    ) {
      const earned = goldRuleRewards(s, 0)
      s.tray.push(...earned)
      s.fresh = [...(s.fresh ?? []), ...earned.map((g) => g.id)]
    }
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
  const old = current.active
  if (old && next.active?.id === old.id && next.active.serial < old.serial)
    throw Error('元素编号不能回退，原进度已保留。')
  if (old && old.elementVersion === undefined) {
    // Only the confirmed retirement transaction may replace a legacy run.
    const report = next.reports[0]
    const award = crystals(old.done)
    if (
      next.active ||
      !next.ending ||
      report?.id !== old.id ||
      report.end !== '放弃' ||
      report.done !== old.done ||
      report.reward !== award ||
      next.grants[old.id] !== award ||
      next.crystal !== current.crystal + award
    )
      throw Error('请先确认结算旧版对局，原进度已保留。')
  }
  return true
}

function readProfile(data: Profile | undefined) {
  if (data === undefined) return empty()
  // Only a genuine original profile gets the envelope upgrade. Keep the run
  // untouched until confirmation and never write during a read transaction.
  const version: number = data?.version
  if (
    version === 1 &&
    data.tutorialSeen === undefined &&
    data.clearedDifficulties === undefined &&
    data.active?.elementVersion === undefined
  )
    return validate({ ...data, version: 2 })
  return validate(data)
}

export async function openStore(name = SAVE) {
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open(name, 2)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('save')) req.result.createObjectStore('save')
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
          const current = readProfile(req.result)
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
