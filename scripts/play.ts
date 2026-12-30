import type { Talents } from '../src/game/talents.ts'
import { pathToFileURL } from 'node:url'
import { Lesson } from '../src/game/tutorial.ts'
import { validate } from '../src/game/save.ts'
import { syncForm } from '../src/game/growth.ts'
import { empty, start, waveLimit, skill, make, type Mode, type Run } from '../src/game/state.ts'
import { steer } from './evade.ts'
import { Battle } from '../src/game/battle.ts'
import { collect } from '../src/game/inventory.ts'
import { openRun, depart, choose, spin, spinCost, evolve, merge, buy, price, equip, nudgePreview, nudge, nudgeCost } from '../src/game/prep.ts'
function prepareLesson(s: Run) {
  const l = new Lesson(s)
  while (l.step !== 'move') if (!l.act(l.command)) throw Error(l.step)
}
export function spendFreeNudges(s: Run) {
  // Spend free nudges last. Only use visible symbols, counting all payable lines through the moved column.
  while (s.spins && !nudgeCost(s)) {
    const scores = [0, 1, 2].map((col) => {
      const { certain, possible } = nudgePreview(s, col)
      return certain.length * 10 + possible.length
    })
    nudge(s, scores.indexOf(Math.max(...scores)))
  }
}

export type PlayPolicy = {
  // Balance sweeps can use a real shopping strategy instead of the regression fixture's four-spin cap.
  prepare: (s: Run) => void
  beforeWave?: (battle: Battle) => void
  feed?: (s: Run) => void
  reactionFrames?: number
}
export function play(seed: number, log = false, mode: Mode = 'classic', difficulty = 0, policy?: PlayPolicy, talents?: Talents) {
  const p = empty()
  const opening = (p.active = openRun(seed, String(seed), mode, difficulty, talents))
  if (opening.guide) prepareLesson(opening)
  else {
    if (opening.phase === 'choose') choose(opening, opening.options[0]!)
    for (let i = 0; i < 3 && opening.gold >= spinCost(opening); i++) spin(opening)
    for (const g of [...opening.tray]) collect(opening, g.id)
    for (let i = 0; i < opening.slots.length; i++) {
      const g = opening.bag.find(Boolean)
      if (g) equip(opening, g.id, i)
    }
    depart(opening)
  }
  const summary: string[] = []
  for (let wave = 1; wave <= waveLimit(opening); wave++) {
    const b = new Battle(validate(p).active!)
    policy?.beforeWave?.(b)
    while (!b.over && b.tick < 60 * 900) {
      const closest = b.coins.reduce<(typeof b.coins)[number] | undefined>((best, c) => {
        const d = (a: typeof c) => Math.hypot(a.x - b.player.x, a.y - b.player.y)
        return d(c) < (best ? d(best) : 210) ? c : best
      }, undefined)
      if (b.boss) {
        const dir = steer(b, policy?.reactionFrames)
        b.advance(dir.x, dir.y)
      } else if (closest && b.tick % 300 < 150) b.advance(closest.x - b.player.x, closest.y - b.player.y)
      else b.advance(Math.cos(b.tick / 105), Math.sin(b.tick / 105))
    }
    if (!b.over) throw Error('timeout ' + wave)
    b.finish(p)
    const s = b.run
    summary.push(
      [
        wave,
        b.report.kills,
        b.report.income,
        b.hp.toFixed(0),
        b.time.toFixed(2),
        s.slots.map((g) => (g ? skill(g) + g.l : '-')).join('/'),
      ].join(' '),
    )
    if (!p.active) break
    if (s.guide) {
      prepareLesson(s)
      continue
    }
    if (policy) policy.prepare(s)
    else {
      if (s.phase === 'choose')
        choose(
          s,
          ['W3', 'W4', 'E5', 'W5', 'W8', 'E3', 'W1', 'E4', 'W2'].find((id) => s.options.includes(id)) ??
            s.options[0]!,
        )
      for (let n = 0; n < 4 && spinCost(s) <= s.gold; n++) spin(s)
      spendFreeNudges(s)
    }
    s.waves.at(-1)!.spins = s.spins
    while (s.tray.length && s.bag.includes(null)) collect(s, s.tray[0]!.id)
    // 先把高品质元素放上阵，避免后续被当作普通元素的副材。
    for (const g of s.bag.filter((g) => g && g.quality > 0)) {
      if (!g) continue
      const slot = s.slots.includes(null)
        ? s.slots.indexOf(null)
        : s.slots.findIndex((x) => x && x.l <= g.l && x.quality < g.quality)
      if (slot >= 0) equip(s, g.id, slot)
    }
    for (let i = 0; i < s.slots.length; i++)
      if (!s.slots[i]) {
        const g = s.bag.find(Boolean)
        if (g) equip(s, g.id, i)
      }
    const targets = s.slots.filter((g) => g !== null).sort((a, b) => b.quality - a.quality || b.l - a.l)
    if (policy?.feed) policy.feed(s)
    else for (const g of s.bag) {
      if (!g || !targets.length) continue
      // First unlock all routes, then raise each to the early Lv.4
      // breakpoint before investing the rest in the main carry.
      const base = targets.find((x) => x.l === 1) ?? targets.find((x) => x.l < 4) ?? targets.find(x => x.l < 10)
      if (!base) break
      merge(s, base.id, [g.id])
      while (s.evolution) evolve(s, 0)
    }
    for (let i = 0; !policy && i < s.stock.length; i++) {
      const id = s.stock[i]
      if (
        id &&
        s.owned.length < 6 &&
        (!id.startsWith('F') || s.slots.some((g) => g && id === 'F' + (1 + g.t))) &&
        s.gold >= price(s, id)
      )
        buy(s, i)
    }
    depart(s)
  }
  if (log) console.log(seed, summary, p.reports[0]?.end)
  return p.reports[0]!
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const mode = process.argv[2] ?? 'campaign'
  if (mode !== 'campaign' && mode !== 'classic' && mode !== 'prologue')
    throw Error('请选择 prologue、campaign 或 classic')
  const difficulty = Number(process.argv[3] ?? 0)
  for (let i = 1; i <= 10; i++) play(i, true, mode, difficulty)

  // Isolate the final wave from shop luck. Use the starter stat line in all slots.
  for (let seed = 1; seed <= 6; seed++) {
    const s = start(seed, String(seed), mode, difficulty)
    delete s.guide
    s.done = waveLimit(s) - 1
    s.phase = 'fight'
    s.slots = [0, 1, 2].map((t) => {
      const g = make(s, t, { quality: 0 })
      g.l = 3
      g.evolution = 0
      g.aff = [0, 1, 2].map((kind) => ({ kind, q: 0, bind: -1, v: kind === 2 ? 5 : 8 }))
      syncForm(g)
      return g
    })
    const boss = new Battle(s)
    let second = 0
    while (!boss.over && boss.time < 300) {
      boss.advance(Math.cos(boss.tick / 65), Math.sin(boss.tick / 65))
      if (boss.second && !second) second = boss.time
    }
    console.log(
      'Lv3',
      seed,
      'phase2',
      second.toFixed(1),
      'end',
      boss.time.toFixed(1),
      'won',
      boss.win,
      'hp',
      Math.round(boss.hp),
    )
  }
}
