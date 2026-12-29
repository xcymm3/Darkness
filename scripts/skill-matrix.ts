// Repeat synthetic ranges and real boss openings with every legal starting/evolved form.
// Run: node scripts/skill-matrix.ts [replicates] [firstSeed] > matrix.json
import { Battle, dist } from '../src/game/battle.ts'
import { prepareElite } from '../src/game/elites.ts'
import { aspect, schools, syncForm } from '../src/game/growth.ts'
import { make, start } from '../src/game/state.ts'
import { steer } from './evade.ts'

const replicates = Number(process.argv[2] ?? 4)
const first = Number(process.argv[3] ?? 301)
if (![replicates, first].every((x) => Number.isSafeInteger(x) && x > 0)) throw Error('参数应为正整数')
const arenas = ['dummy', 'dense', 'scatter', 'fast', 'elite', 'moon', 'star'] as const
type Arena = (typeof arenas)[number]
type Skill = [school: number, quality: number, evolution: number]
type Setup = { skills: Skill[]; equipment: string[] }
const mean = (v: number[]) => Math.round((v.reduce((a, b) => a + b) * 10) / v.length) / 10

function trial({ skills, equipment }: Setup, arena: Arena, seed: number) {
  const boss = arena === 'moon' || arena === 'star'
  const run = start(seed, 'test', 'campaign', boss ? 5 : 0)
  run.done = boss ? (arena === 'moon' ? 9 : 19) : 8
  run.phase = 'fight'
  run.owned = equipment.map((id) => ({ id, wave: 1, paid: 0 }))
  run.gold = 150
  skills.forEach(([school, quality, evolution], slot) => {
    const g = make(run, school, { quality })
    g.aff = [{ kind: 0, q: 0, bind: -1, v: 8 }]
    if (evolution >= 0) {
      g.l = 2
      g.evolution = evolution
      g.aff.push({ kind: 1, q: 0, bind: -1, v: 8 })
    }
    syncForm(g)
    run.slots[slot] = g
  })
  const b = new Battle(run)
  const duration = boss ? 24 : 12
  if (!boss) {
    b.schedule = []
    b.mobs = []
    if (arena === 'dummy') {
      const m = b.spawn(8, { x: b.player.x + 76, y: b.player.y })
      m.wait = Infinity
      m.hp = m.max = 10000000
    }
  }
  let close = 0
  let freeze = 0
  const fast = arena === 'fast'
  const elite = arena === 'elite'
  const dense = arena === 'dense'
  while (b.tick < duration * 60 && !b.over) {
    if (!boss && arena !== 'dummy' && b.tick % 60 === 0) {
      const pack = elite ? 3 : fast ? 5 : 8
      for (let i = 0; i < pack; i++) {
        const a = seed + 1.3 * b.time + (dense ? 0.065 * i : (2 * Math.PI * i) / pack)
        const r = fast ? 90 : 126
        const mob = b.spawn(elite ? 2 : fast ? 1 : 0, {
          x: b.player.x + r * Math.cos(a),
          y: b.player.y + r * Math.sin(a),
        })
        if (elite) {
          mob.elite = true
          mob.hp = mob.max *= 2
          prepareElite(mob)
        }
      }
    }
    const dir = boss
      ? steer(b, 8)
      : fast
        ? { x: Math.cos(b.time * 2), y: Math.sin(b.time * 2) }
        : { x: 0, y: 0 }
    b.advance(dir.x, dir.y, true)
    if (b.mobs.some((m) => dist(m, b.player) <= 19)) close++
    for (const mob of b.mobs) if (mob.freeze > b.time) freeze++
  }
  const total = boss ? b.report.boss : b.report.damage
  return {
    damage: total.reduce((a, b) => a + b, 0) / b.time,
    kills: b.report.kills,
    contact: (close * 100) / b.tick,
    frozen: freeze / 60,
  }
}

function sample(group: Setup) {
  return Object.fromEntries(
    arenas.map((arena) => {
      const tests = Array.from({ length: replicates }, (_, i) => trial(group, arena, first + i))
      const avg = (key: keyof (typeof tests)[number]) => mean(tests.map((test) => test[key]))
      return [
        arena,
        { dps: avg('damage'), kills: avg('kills'), contact: avg('contact'), frozen: avg('frozen') },
      ]
    }),
  )
}
const rows = schools.flatMap((school, t) =>
  school.flatMap((_, quality) =>
    [-1, 0, 1].map((evolution) => {
      const g = make(start(first), t, { quality })
      g.evolution = evolution
      const setup: Setup = { skills: [[t, quality, evolution]], equipment: [] }
      return { name: aspect(g).name, t, quality, evolution, ...sample(setup) }
    }),
  ),
)
const teams: Record<string, Setup> = {
  纯火: {
    skills: [
      [0, 0, 0],
      [0, 1, 0],
      [0, 2, 1],
    ],
    equipment: ['F1', 'G1', 'G5'],
  },
  冰电: {
    skills: [
      [2, 2, 1],
      [1, 1, 0],
      [2, 0, 1],
    ],
    equipment: ['F2', 'F3', 'T2'],
  },
  三色: {
    skills: [
      [0, 1, 1],
      [3, 2, 1],
      [5, 1, 0],
    ],
    equipment: ['F4', 'T1', 'T3'],
  },
  召唤: {
    skills: [
      [5, 0, 0],
      [5, 1, 0],
      [5, 2, 0],
    ],
    equipment: ['F6', 'G2', 'G5'],
  },
  孤星: { skills: [[4, 2, 1]], equipment: ['F5', 'G3', 'G6'] },
  持金: {
    skills: [
      [3, 2, 1],
      [4, 0, 0],
      [1, 2, 1],
    ],
    equipment: ['B1', 'B3', 'B7'],
  },
}
const combos = Object.entries(teams).map(([name, setup]) => ({
  name,
  ...setup,
  equipped: sample(setup),
  plain: sample({ ...setup, equipment: [] }),
}))
console.log(JSON.stringify({ first, replicates, rows, combos }))
