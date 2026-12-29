// Fixed attack and speed affixes, real wave schedules. Count kills without player death truncating a sample.
import { start, make, skill } from '../src/game/state.ts'
import { syncForm } from '../src/game/growth.ts'
import { Battle } from '../src/game/battle.ts'

for (const wave of [9, 15])
  for (const gear of [false, true])
    for (const level of [1, 2, 4])
      for (const quality of [1, 2, 3])
        for (const path of level === 1 ? [-1] : [0, 1]) {
          let kills = 0,
            name = ''
          for (const seed of [501, 502, 503, 504]) {
            const s = start(seed, 'poison', 'campaign', wave === 15 ? 5 : 0)
            s.done = wave - 1
            s.phase = 'fight'
            const g = make(s, 3, { quality })
            s.slots[0] = g
            g.l = level
            g.evolution = path
            g.aff = [{ kind: 0, q: 0, bind: -1, v: 8 }]
            if (level > 1) g.aff.push({ kind: 1, q: 0, bind: -1, v: 8 })
            syncForm(g)
            name = skill(g)
            if (gear) s.owned = [{ id: 'F4', wave: 1, paid: 65 }]
            const b = new Battle(s)
            while (!b.over) b.advance(Math.cos(b.tick / 105), Math.sin(b.tick / 105), true)
            kills += b.report.kills
          }
          console.log(JSON.stringify({ name, wave, gear, level, kills: kills / 4 }))
        }
