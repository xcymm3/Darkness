import { pathToFileURL } from 'node:url'
import { empty, start, skill, statsFor } from '../src/game/state.ts'
import { Battle } from '../src/game/battle.ts'
import { collect } from '../src/game/inventory.ts'
import {
  depart,
  choose,
  spin,
  spinCost,
  fill,
  merge,
  evolve,
  buy,
  price,
  equip,
} from '../src/game/prep.ts'
export function play(seed: number, log = false) {
  const p = empty()
  const opening = (p.active = start(seed))
  spin(opening)
  for (const g of [...opening.tray]) collect(opening, g.id)
  for (let i = 0; i < 3; i++) {
    const g = opening.bag.find(Boolean)
    if (g) equip(opening, g.id, i)
  }
  depart(opening)
  const summary: string[] = []
  for (let wave = 1; wave <= 10; wave++) {
    const b = new Battle(p.active)
    while (!b.over && b.tick < 60 * 300) {
      b.advance(Math.cos(b.tick / 65), Math.sin(b.tick / 65))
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
    if (s.phase === 'choose')
      choose(
        s,
        ['W3', 'W4', 'E5', 'W5', 'Q1', 'E3', 'W1', 'E4', 'Q2'].find((id) => s.options.includes(id)) ??
          s.options[0]!,
      )
    for (let n = 0; n < 4 && spinCost(s) <= s.gold; n++) spin(s)
    while (s.tray.length && s.bag.includes(null)) collect(s, s.tray[0]!.id)
    for (let i = 0; i < 3; i++)
      if (!s.slots[i]) {
        const g = s.bag.find(Boolean)
        if (g) equip(s, g.id, i)
      }
    for (let j = 0; j < 24; j++) {
      const all = [...s.slots, ...s.bag].filter((g) => g !== null).sort((a, b) => b.l - a.l)
      const base = all.find(
        (g) => g.l < 4 && s.bag.filter((x) => x && x !== g && x.l === g.l).length >= 2,
      )
      if (!base) break
      const chosen = fill(s, base, [])
      for (const g of s.bag)
        if (chosen.length < 2 && g && g !== base && g.l === base.l && !chosen.includes(g.id))
          chosen.push(g.id)
      merge(s, base.id, chosen)
      if (s.phase === 'evolve') evolve(s, s.choices[0]!)
    }
    for (let i = 0; i < s.stock.length; i++) {
      const id = s.stock[i]
      if (
        id &&
        s.owned.length < 6 &&
        (!id.startsWith('F') || s.slots.some((g) => g && id === 'F' + (1 + g.t))) &&
        s.vouchers >= price(s, id)
      )
        buy(s, i)
    }
    depart(s)
  }
  if (log) console.log(seed, summary, p.reports[0]?.end)
  return p.reports[0]!
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  for (let i = 1; i <= 10; i++) play(i, true)

  // Isolate the final wave from shop luck. Use the starter stat line in all slots.
  for (let seed = 1; seed <= 6; seed++) {
    const s = start(seed)
    s.done = 9
    s.phase = 'fight'
    s.slots = [0, 1, 2].map((t) => ({
      stats: statsFor(t),
      lock: false,
      id: t + 1,
      t,
      l: 3,
      route: t === 0 ? 0 : 1,
      aff: [{ kind: 0, q: 0, bind: t }],
    }))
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
