import type { Gem, Profile, Run, Trait, WaveStats, Item } from './state.ts'
import type { Battle } from './battle.ts'
import type { CombatLog } from './combat-log.ts'
import { VERSION } from './version.ts'
import { price, spinCost, nudgeCost } from './prep.ts'

export type FieldNotes = {
  wave: number
  startGold: number
  gold: number
  prepMs: number
  decisionsMs: number
  bagPeak: number
  stash: number
  feeds: number
  consumed: number
  trashed: number
  refreshes: number
  offers: { id: string; price: number; affordable: boolean }[]
  trades: { id: string; action: 'buy' | 'sell'; coins: number }[]
  draws: {
    action: 'spin' | 'nudge'
    cost: number
    coins: number
    lines: number
    board: number[]
    rewards: number[][]
  }[]
  choices: { options: string[]; choice: string | null }[]
  upgrades: { id: number; options: Trait[]; choice: number }[]
  slots: (Gem | null)[]
  gear: Item[]
  cards: string[]
  tutorial?: number
  departure?: number
  stats?: WaveStats
  combat?: ReturnType<CombatLog['summary']>
}
export type Session = {
  id: string
  build: string
  latest: string
  mode: Run['mode']
  difficulty: number
  talents: Run['talents'] | null
  waves: FieldNotes[]
  result: '胜利' | '阵亡' | '主动结束' | '放弃' | '未完成'
  done: number
  phase: Run['phase'] | 'end'
}
export type Study = {
  schema: 1
  key: string
  totals: {
    started: number
    finished: number
    cleared: number
    wins: number
    kills: number
    deaths: number
    exits: number
  }
  history: Session[]
  live?: Session
}
export function newStudy(): Study {
  // Independent of Craft identity. Reset when participation ends.
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  )
  return {
    schema: 1,
    key,
    totals: { started: 0, finished: 0, cleared: 0, wins: 0, kills: 0, deaths: 0, exits: 0 },
    history: [],
  }
}

function shelf(s: Run, wave: FieldNotes) {
  s.stock.forEach((id) => {
    if (!id) return
    const cost = price(s, id)
    wave.offers.push({ id, price: cost, affordable: s.gold >= cost })
  })
}
function snapshot(w: FieldNotes, s: Run) {
  w.gold = s.gold
  w.stash = s.tray.length
  w.bagPeak = Math.max(w.bagPeak, s.bag.filter(Boolean).length)
  if (s.guide) w.tutorial = s.guide.cursor
  w.slots = structuredClone(s.slots)
  w.gear = structuredClone(s.owned)
  w.cards = s.cards.slice()
  if (s.phase === 'fight') w.departure = s.gold
}
function nextWave(s: Run): FieldNotes {
  const w: FieldNotes = {
    wave: s.done + 1,
    startGold: s.gold,
    gold: s.gold,
    prepMs: 0,
    decisionsMs: 0,
    bagPeak: 0,
    stash: 0,
    feeds: 0,
    consumed: 0,
    trashed: 0,
    refreshes: 0,
    offers: [],
    trades: [],
    draws: [],
    choices: [],
    upgrades: [],
    slots: [],
    gear: [],
    cards: [],
  }
  snapshot(w, s)
  if (s.phase === 'prep') shelf(s, w)
  return w
}
function recordPrep(w: FieldNotes, old: Run, s: Run) {
  if (
    old.phase === 'choose' &&
    (s.phase !== 'choose' || s.tarotRefreshes !== old.tarotRefreshes || old.options.join() !== s.options.join())
  ) {
    w.choices.push({ options: old.options.slice(), choice: s.cards[old.cards.length] ?? null })
  }
  if (s.refresh > old.refresh) w.refreshes++
  if (
    (s.phase === 'prep' && old.phase === 'choose') ||
    s.refresh > old.refresh ||
    s.stock.some((id, i) => id && id !== old.stock[i])
  )
    shelf(s, w)
  for (const g of s.owned)
    if (!old.owned.some((x) => x.id === g.id)) w.trades.push({ action: 'buy', coins: g.paid, id: g.id })
  for (const g of old.owned)
    if (!s.owned.some((x) => x.id === g.id)) w.trades.push({ action: 'sell', coins: s.gold - old.gold, id: g.id })
  if (s.total > old.total && s.rounds[0]) {
    const nudge = s.nudges > old.nudges,
      r = s.rounds[0]
    w.draws.push({
      action: nudge ? 'nudge' : 'spin',
      cost: nudge ? nudgeCost(old) : spinCost(old),
      coins: r.coins,
      lines: r.lines.length,
      board: r.board.slice(),
      rewards: s.tray.filter((g) => s.fresh.includes(g.id)).map((g) => [g.id, g.t, g.quality]),
    })
  }
  const gems = (r: Run) => [...r.bag, ...r.tray, ...r.slots].filter((g): g is Gem => !!g)
  const before = gems(old),
    after = gems(s)
  const removed = before.filter((g) => !after.some((x) => x.id === g.id)).length
  if (removed) {
    if (after.some((g) => before.some((x) => x.id === g.id && (x.l < g.l || x.xp < g.xp)))) {
      w.feeds++
      w.consumed += removed
    } else w.trashed += removed
  }
  if (old.evolution) {
    const { id, choices } = old.evolution
    const prior = before.find((g) => g.id === id),
      now = after.find((g) => g.id === id)
    if (
      prior &&
      now &&
      (now.aff.length > prior.aff.length || s.evolution?.rewritten !== old.evolution.rewritten)
    ) {
      const chosen = now.aff[prior.aff.length]
      const choice = choices.findIndex((t) => t.kind === chosen?.kind && t.q === chosen?.q && t.v === chosen?.v)
      w.upgrades.push({ id, options: structuredClone(choices), choice })
    }
  }
  snapshot(w, s)
}

// Invoked on the candidate IndexedDB transaction. Failed/retried commits cannot double-count.
// Opening preparation belongs to wave 1, and each later preparation to the wave about to start.
export function observePlay(before: Profile, next: Profile, battle: Battle | null, elapsedMs: number) {
  const a = next.study
  if (!a || !before.study || a.key !== before.study.key) return
  // A device can pause cloud sync without opting out or losing past sessions.
  if (next.sync === false) {
    delete a.live
    return
  }
  const prev = before.active,
    run = next.active
  const live = a.live
  if (prev && live && live.id === prev.id) {
    const w = live.waves.at(-1)!
    const report = next.reports[0]?.id === prev.id ? next.reports[0] : null
    const same = run?.id === prev.id ? run : null
    const stats = (report ?? same)?.waves[prev.done]
    live.latest = VERSION
    live.done = report?.done ?? same?.done ?? prev.done
    live.phase = same?.phase ?? 'end'
    if (prev.phase !== 'fight') {
      if (prev.phase === 'choose') w.decisionsMs += elapsedMs
      else w.prepMs += elapsedMs
      if (same) recordPrep(w, prev, same)
    }
    if (stats && !w.stats) {
      w.stats = structuredClone(stats)
      const death = report?.end === '阵亡' && !report.withdrawn && stats.cause !== '主动结束'
      if (battle?.log && battle.run.id === prev.id && battle.wave === stats.wave)
        w.combat = battle.log.summary(battle.hp, death)
      a.totals.kills += stats.kills + stats.children
      if (live.done > prev.done) a.totals.cleared++
      if (same) live.waves.push(nextWave(same))
    }
    if (report) {
      live.result = report.withdrawn || stats?.cause === '主动结束' ? '主动结束' : report.end
      a.totals.finished++
      if (live.result === '胜利') a.totals.wins++
      else if (live.result === '阵亡') a.totals.deaths++
      else a.totals.exits++
      a.history.unshift(live)
      a.history.length = Math.min(20, a.history.length)
      delete a.live
    }
  }
  if (run && run.id !== prev?.id) {
    a.totals.started++
    a.live = {
      id: run.id,
      build: VERSION,
      latest: VERSION,
      mode: run.mode,
      difficulty: run.difficulty,
      talents: structuredClone(run.talents ?? null),
      done: run.done,
      phase: run.phase,
      result: '未完成',
      waves: [nextWave(run)],
    }
  }
}
