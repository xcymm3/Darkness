import { validTree, talentStats, spent, unlit, lit, legacyLit } from './talents.ts'
import { reconcileFeed } from './feeding.ts'
import { aspect, MAX_LEVEL, MAX_TRAITS, costFor, growth, imprintExclusions, learnedLevel, rolledTrait, traitPool, validImprints, validTrait } from './growth.ts'
import { validGuide } from './tutorial.ts'
import { goldRuleRewards, stockOffers } from './prep.ts'
import {
  recordClear,
  validDifficulty,
  waveLimit,
  maxHealth,
  GOLD_REWARD_COST,
  TRAVEL_GOLD,
  PARTNER_TARGET,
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
  ['A3', '噬咒铃'],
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

// Freeze the old rarity and offer rules here. Several IDs were reused in V6,
// so checking old data against the live table could silently legitimize a bad save.
const legacyGrades = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 0, 1, 2, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2]
const legacyRepeats = [0, 1, 3, 4, 8, 9]
const legacyFamily = (kind: number) => (kind === 14 || kind === 15 ? 13 : kind)
function checkLegacyTraits(aff: Trait[], choices: Trait[], version: number) {
  const valid = (a: Trait) =>
    !!a &&
    Number.isInteger(a.kind) &&
    Number.isInteger(a.q) &&
    a.q === legacyGrades[a.kind] &&
    a.v === undefined && a.p === undefined &&
    (a.bind === -1 || (version < 5 && a.kind === 4 && a.bind === -2))
  const known = new Set<number>()
  let original = true
  for (const a of aff) {
    if (!valid(a)) throw Error('旧版元素成长记录异常，已保留存档。')
    if (a.kind >= 13) original = false
    const key = legacyFamily(a.kind)
    // V5 could contain repeated effects from a run begun with the 13-kind pool.
    if (known.has(key) && (!legacyRepeats.includes(key) || known.size < (original ? 11 : 23)))
      throw Error('旧版元素成长记录异常，已保留存档。')
    known.add(key)
  }
  const offered = new Set<number>()
  const size = original && choices.every((a) => a?.kind < 13) ? 13 : 25
  let remaining = size - known.size
  for (const a of choices) {
    if (!valid(a)) throw Error('旧版进化选项异常，已保留存档。')
    const key = legacyFamily(a.kind)
    if (offered.has(key) || (remaining > 0 ? known.has(key) : !legacyRepeats.includes(key)))
      throw Error('旧版进化选项异常，已保留存档。')
    offered.add(key)
    if (!known.has(key)) remaining--
  }
}

// Preserve matching effects and their original values where possible. Retired
// perks use the closest surviving effect, e.g. the three healing traits become
// life steal, and the former +4 feed becomes +2. No draw advances the run RNG.
const successors = [0, 1, 2, 3, 0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14, 6, 16, 18, 18, 18, 2, 7, 16, 15, 19, 19]
const legacyValues: Record<number, number> = { 0: 8, 1: 8, 2: 5, 3: 25, 5: 1, 6: 40, 7: 100, 8: 15, 9: 12, 10: 180, 11: 25 }
function migrateTraits(g: Gem, choices: Trait[], version: number) {
  if (!Array.isArray(g.aff)) throw Error('旧版元素成长记录异常，已保留存档。')
  checkLegacyTraits(g.aff, choices, version)
  // Reserve surviving unique effects for their original owners. A retired
  // gold perk must not displace a later copy of the actual full-health perk.
  const reserved = new Set(
    [...g.aff, ...choices].map((a) => a.kind).filter((k) => k >= 5 && successors[k] === k),
  )
  const known = new Set<number>()
  const offered: number[] = []
  function convert(a: Trait) {
    const preferred = successors[a.kind]!
    const blocked = imprintExclusions(known, offered)
    // If two retired effects now mean the same thing, use another effect of
    // the original rarity before falling back to stackable basic bonuses.
    const conflict = blocked.includes(preferred) || (preferred !== a.kind && reserved.has(preferred))
    const kind = conflict
      ? [...traitPool[a.q]!, 0, 1, 3].find(
          (k) => !blocked.includes(k) && ![13, 14, 17].includes(k) && !reserved.has(k),
        )!
      : preferred
    const next = rolledTrait(kind, (n) => Math.floor(n / 2))
    const previous = legacyValues[a.kind]
    if (kind === preferred && previous !== undefined) next.v = previous
    if (kind === 10 && a.kind === 10) next.p = 50
    return next
  }
  g.aff = g.aff.map((a) => {
    const next = convert(a)
    known.add(next.kind)
    return next
  })
  for (const [i, a] of choices.entries()) {
    const next = convert(a)
    choices[i] = next
    offered.push(next.kind)
  }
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
    (g.l < 4 && g.xp >= [0, 2, 6, 18][g.l]!) ||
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

function validGrowth(g: Gem, milestone: number, pure: boolean) {
  const evolved = g.l > 1 && milestone !== 2
  if (
    !Number.isInteger(g.t) ||
    !elements[g.t] ||
    !Number.isSafeInteger(g.l) ||
    g.l < 1 || g.l > MAX_LEVEL || (g.l === MAX_LEVEL && g.xp !== 0) ||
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
    g.aff.length > MAX_TRAITS || g.aff.length < (evolved ? 2 : 1) ||
    (milestone ? milestone > g.l || learnedLevel(g) !== milestone - 1 : learnedLevel(g) !== g.l) ||
    ![...g.aff].every(storedTrait) ||
    !validImprints(g.aff, [], pure) ||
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
  const bonus = talentStats(s)
  const opening = s.done === 0 && s.total === 0 && (
    (s.phase === 'prep' && (s.gold === rules.firstCost + bonus.opening ||
      (bonus.draft && s.cards.includes('E7') && [20, TRAVEL_GOLD].includes(s.gold - rules.firstCost - bonus.opening)))) ||
    (bonus.draft && s.phase === 'choose' && s.gold === rules.firstCost + bonus.opening && !s.cards.length)
  )
  if (!Number.isSafeInteger(s.serial) || s.serial < 0 || s.serial === Number.MAX_SAFE_INTEGER)
    throw Error('元素编号异常，原数据已保留。')
  const seen = new Set<number>()
  let pending = s.evolution
  if (
    pending !== undefined &&
    (!pending ||
      s.phase !== 'prep' ||
      (pending.rewritten !== undefined && (!lit(s,1,4) || pending.rewritten !== true)) ||
      !Array.isArray(pending.choices) ||
      ![2, 3].includes(pending.choices.length) ||
      (pending.choices.length === 3 && (s.guide || s.elementVersion === 2)) ||
      (s.elementVersion === 7 && ![...pending.choices].every(storedTrait)))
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
    let milestone = pending?.id === g.id ? pending.level ?? 2 : 0
    if (s.elementVersion < 6) migrateTraits(g, milestone ? pending!.choices : [], s.elementVersion)
    migrateGrowth(g, s.elementVersion, !!milestone)
    if (s.elementVersion < 7 && Array.isArray(g.aff)) {
      if (s.elementVersion === 6) {
        for (const a of [...g.aff, ...(milestone ? pending!.choices : [])]) {
          if (a?.kind === 18 && a.v !== undefined) a.v = Math.round(a.v * 100) / 10
        }
      }
      // Grandfather completed levels. A pending pick beyond either limit is retired.
      if (g.l >= MAX_LEVEL && Number.isSafeInteger(g.l)) {
        g.l = MAX_LEVEL
        g.xp = 0
        delete g.legacyHalf
        if (g.legacySkipped && g.legacySkipped > MAX_LEVEL - 2) g.legacySkipped = MAX_LEVEL - 2
        g.aff = g.aff.slice(0, MAX_TRAITS)
        if (milestone && (milestone > MAX_LEVEL || g.aff.length === MAX_TRAITS)) {
          delete s.evolution
          pending = undefined
          milestone = 0
        }
      }
      if (g.l === 3 && g.xp >= 15 && g.xp < 18) g.xp = 14
    }
    if (g.bonusTrait !== undefined && (g.bonusTrait !== true || (!bonus.pair && !legacyLit(s,1,5) && !(lit(s,1,2) && g.quality >= 2)))) throw Error('额外词条记录异常')
    if (g.mixedFeed !== undefined && (g.mixedFeed !== true || !g.xp)) throw Error('吞噬记录异常')
    if (!validGrowth(g, milestone, s.cards.includes('P4'))) throw Error('元素成长记录异常，已保留存档。')
    if (milestone) owner = g
  }
  if ((!seen.size && !opening) || (s.phase === 'fight' && !s.slots.some(Boolean)))
    throw Error('元素记录异常，原数据已保留。')
  if (pending?.pureFrom !== undefined && (!s.cards.includes('P4') || !Number.isInteger(pending.pureFrom) ||
      pending.pureFrom < 2 || pending.pureFrom > (owner?.l ?? 0) ||
      ((pending.level ?? 2) >= pending.pureFrom && pending.choices.some(a => a.q < 2))))
    throw Error('纯洁无瑕升级记录异常')
  if (pending && (!owner || !validImprints(owner.aff, pending.choices, s.cards.includes('P4'))))
    throw Error('进化选项异常，已保留存档。')
  s.elementVersion = 7
}

export function validate(p: Profile) {
  if (
    !p ||
    p.version !== 2 ||
    !Number.isSafeInteger(p.rev) ||
    p.rev < 0 ||
    !Array.isArray(p.reports) ||
    !p.grants ||
    (p.sharingChoice !== undefined &&
      (!Number.isSafeInteger(p.sharingChoice?.revision) ||
        p.sharingChoice.revision < 1 ||
        typeof p.sharingChoice.enabled !== 'boolean' ||
        (!p.sharingChoice.enabled && p.study !== undefined))) ||
    (p.talents !== undefined && !validTree(p.talents)) ||
    (p.achievements !== undefined && (!Array.isArray(p.achievements) || !p.achievements.every(id => typeof id === 'string'))) ||
    !Number.isSafeInteger(p.crystal)
  )
    throw Error('存档格式异常，已停止写入并保留原数据。')
  // Refund old linear paths once, without changing an in-flight battle snapshot.
  if (Array.isArray(p.talents)) {
    p.crystal += spent(p)
    p.talents = unlit()
  }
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
      (s.talents !== undefined && (s.mode !== 'campaign' || !validTree(s.talents))) ||
      s.slots.length !== talentStats(s).slots ||
      (s.departureGold !== undefined && (s.phase !== 'fight' || !lit(s,2,4) || !Number.isInteger(s.departureGold) || s.departureGold < 5 || s.departureGold > 50 || s.departureGold % 5 !== 0)) ||
      (s.tarotRefreshes !== undefined && (!lit(s,2,1) || ![0,1,2].includes(s.tarotRefreshes))) ||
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
    if (![2, 3, 4, 5, 6, 7].includes(s.elementVersion)) throw Error('未知元素版本，已保留存档。')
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
    if (s.remainingHP !== undefined &&
        (!Number.isFinite(s.remainingHP) || s.remainingHP <= 0 || s.remainingHP > maxHealth(s)))
      throw Error('剩余生命异常，原数据已保留。')
    if (s.tray === undefined) s.tray = []
    if (!Array.isArray(s.tray) || s.tray.some((g) => !g)) throw Error('领奖记录异常，原数据已保留。')
    // Older builds kept mandatory tutorial targets in the real run.
    // The prologue tracks its own cursor and bench separately.
    if ('tutorial' in s) Reflect.deleteProperty(s, 'tutorial')
    if (!Array.isArray(s.options)) throw Error('强化选项异常')
    // The old first lesson paid 30 for a 10-gold spin and a 20-gold arrow.
    // Only top up an outstanding scripted purchase, once, including a saved draft.
    if (s.guide?.version === 3 && s.done === 1 && !s.owned.length && s.waves[0]?.clearGold === 30) {
      s.gold += 5
      s.waves[0].clearGold += 5
      s.waves[0].income += 5
    }
    if (s.boostVersion === undefined) {
      // Remap both the active hand and any saved draft, exactly once.
      const previous: Record<string,string> = {W6:'W10',W10:'W6',E9:'P1',E10:'P5'}
      const convert = (id:string) => Object.hasOwn(previous,id) ? previous[id]! : id
      s.options = s.options.map(convert)
      s.cards = s.cards.map(convert)
      if (s.spins && s.cards.includes('W10')) (s.blessings ??= {}).winner = true
      for (const gem of [...s.bag,...s.slots,...s.tray]) if (gem?.xp) gem.mixedFeed = true
      Reflect.deleteProperty(s,'firstPurchase')
      s.boostVersion = 2
    }
    // Replace a retired card in place, without spending a draft or changing its RNG.
    if (s.cards.includes('E4') || s.options.includes('E4')) {
      const occupied = new Set([...s.cards, ...s.options])
      const replacement = ['E6', 'E7', 'E3', 'E8', 'E1', 'E2', ...Object.keys(boosts)]
        .find(id => !boosts[id]!.gold && !occupied.has(id))
      if (!replacement) throw Error('强化选项异常')
      const convert = (id: string) => id === 'E4' ? replacement : id
      s.cards = s.cards.map(convert)
      s.options = s.options.map(convert)
    }
    if (s.boostVersion === 2) {
      // Keep old earned progress and any choice already displayed. Never roll on load.
      if (s.partnerProgress === 6 || s.partnerProgress === 7) s.partnerProgress = PARTNER_TARGET
      s.boostVersion = 3
    }
    if (s.partnerProgress !== undefined && (!s.cards.includes('P6') ||
        !Number.isInteger(s.partnerProgress) || s.partnerProgress < 0 || s.partnerProgress > PARTNER_TARGET))
      throw Error('最佳搭档进度异常，原数据已保留。')
    const f = s.blessings
    if (s.boostVersion !== 3 || (s.fortunes !== undefined && (!s.cards.includes('P3') ||
        !Array.isArray(s.fortunes) || s.fortunes.length > 20 ||
        s.fortunes.some(t => !Number.isInteger(t) || t < 0 || t >= elements.length))) ||
        (f?.winner !== undefined && (f.winner !== true || !s.cards.includes('W10'))) ||
        (f?.fed !== undefined && (f.fed !== true || !s.cards.some(id => id === 'P1' || id === 'P3'))))
      throw Error('强化进度异常，原数据已保留。')
    if ((s.omenProgress !== undefined && (!Number.isInteger(s.omenProgress) || s.omenProgress < 0 ||
            s.omenProgress >= (legacyLit(s,1,4) ? 5 : 3))) ||
        (f !== undefined && (!f || typeof f !== 'object' ||
          (f.free && !legacyLit(s,2,14)) || (f.half && !legacyLit(s,2,7)) ||
          (f.copies && (!legacyLit(s,1,14) || !Array.isArray(f.copies) || f.copies.length > (legacyLit(s,1,17) ? 2 : 1) ||
            !f.copies.every(storedTrait))) ||
          (f.refunds && (!Array.isArray(f.refunds) || !f.refunds.every(Number.isSafeInteger))) ||
          (f.rewritten !== undefined && (!Number.isInteger(f.rewritten) || f.rewritten < 0 || f.rewritten > 2)))))
      throw Error('天赋进度异常，原数据已保留。')
    validateElements(s)
    reconcileFeed(s)
    // Old 100–149 balances already earned one reward at the new price. Redeem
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
      ![s.carry, s.nudges].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      !Number.isFinite(s.compassTenths) || !Number.isInteger(s.compassTenths * 2) ||
      s.compassTenths < 0 || s.compassTenths >= 10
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
  function transact(next?: Profile, expected?: Profile) {
    return new Promise<Profile>((ok, fail) => {
      const tx = db.transaction('save', next ? 'readwrite' : 'readonly'),
        table = tx.objectStore('save')
      let result: Profile, reason: unknown
      const req = table.get('profile')
      req.onsuccess = () => {
        try {
          const current = readProfile(req.result)
          result = current
          // Completed sessions are immutable. Avoid cloning 20 full games on each drag.
          // Both records share the same transaction and optimistic revision check.
          function put(p: Profile) {
            const archive = p.study
            if (archive) {
              if (expected || !current.study || current.study.totals.finished !== archive.totals.finished)
                table.put(archive.history, 'studyArchive')
              table.put({ ...p, study: { ...archive, history: [] } }, 'profile')
            } else {
              if (current.study) table.delete('studyArchive')
              table.put(p, 'profile')
            }
          }
          // A cloud restore replaces a whole snapshot, never awards or merges rewards.
          if (next && expected) {
            if (current.rev !== expected.rev || current.receipt !== expected.receipt)
              throw Error('另一页已更改存档，请重新读取。')
            next.rev = Math.max(next.rev, current.rev + 1)
            result = validate(next)
            put(result)
          } else if (next && verifyWrite(current, next)) {
            put(next)
            result = next
          } else if (current.study) {
            const archive = table.get('studyArchive')
            archive.onsuccess = () => {
              if (Array.isArray(archive.result)) current.study!.history = archive.result
            }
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
    replace: (expected: Profile, next: Profile) => transact(structuredClone(next), expected),
    // The original shared Craft save may be copied once, only after explicit confirmation.
    legacy: (owner: string, claim = false) => new Promise<Profile | null>((ok, fail) => {
      const tx = db.transaction('save', claim ? 'readwrite' : 'readonly')
      const table = tx.objectStore('save')
      const lock = table.get('migratedTo')
      const data = table.get('profile')
      let profile: Profile | null = null
      data.onsuccess = () => {
        if (lock.result && lock.result !== owner) return
        if (data.result?.rev) {
          try { profile = readProfile(data.result) } catch { return }
          if (claim) table.put(owner,'migratedTo')
        }
      }
      tx.oncomplete = () => ok(profile)
      tx.onabort = () => fail(tx.error ?? Error('本机存档导入中断'))
    }),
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
