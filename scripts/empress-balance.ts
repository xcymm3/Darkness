// Paired fixed builds. Can also run unchanged in a checkout before the finale patch.
import { Battle } from '../src/game/battle.ts'
import { syncForm, rolledTrait } from '../src/game/growth.ts'
import { gears, make, start } from '../src/game/state.ts'
import { VERSION } from '../src/game/version.ts'
import { steer } from './evade.ts'

const count = Number(process.argv[2] ?? 24)
const seekCores = process.argv[3] === 'cores'
if (!Number.isSafeInteger(count) || count < 1) throw Error('样本量须为正整数')
type Team = [name: string, spells: string, equipment: string, level: number, gold: number, traits: number[]]
// Each triple is school, quality and evolution (0 or 1).
const teams: Team[] = [
  ['庭主对照', '010 110 210', 'P2 G1 G2', 4, 110, [0, 1, 2, 3]],
  ['三电', '220 220 210', 'C1 P1 C2 G4 G3 P2', 6, 120, [0, 1, 2, 3, 8, 7]],
  ['毒风冰', '331 321 430 320 120', 'A2 P1 G5 H3 F4 T1', 5, 120, [0, 1, 4, 15, 9]],
  ['五火', '021 010 030 020 030', 'P1 T2 C2 G3 F1 B7', 5, 300, [0, 1, 2, 3, 8]],
  ['极限五火', '021 010 030 020 030', 'P1 T2 C2 G3 F1 B7', 6, 750, [0, 1, 8, 11, 21, 22]],
]
const round = (n: number) => Math.round(n * 10) / 10
function trial(team: Team, wave: number, difficulty: number, seed: number) {
  const [, spells, equipment, level, gold, traits] = team
  const roster = spells.split(' ')
  const r = start(seed, 'empress', 'campaign', difficulty, {
    version: 2,
    paths: [roster.length === 5 ? 91 : 3, 1, 0],
  })
  if (r.slots.length !== roster.length) throw Error('星位数不匹配')
  r.done = wave - 1
  r.phase = 'fight'
  r.gold = gold
  r.owned = equipment.split(' ').map((id) => ({ id, paid: gears[id]!.price, wave: 1 }))
  for (const [i, s] of roster.entries()) {
    const g = make(r, Number(s[0]), { quality: Number(s[1]) })
    g.l = level
    g.evolution = Number(s[2])
    g.aff = traits.map((k) => rolledTrait(k, (n) => Math.floor(n / 2)))
    syncForm(g)
    r.slots[i] = g
  }
  const b = new Battle(r)
  let loss = 0,
    phase = 1,
    broken = 0,
    peak = 0,
    start2 = 0,
    start3 = 0
  const q = b.queen
  while (!b.over && b.tick < 300 * 60) {
    const d = steer(b, 8, seekCores)
    const hp = b.hp
    b.advance(d.x, d.y)
    loss += Math.max(0, hp - Math.max(0, b.hp))
    if (q) {
      if (q.phase === 2 && phase === 1) start2 = b.time
      if (q.phase === 3 && phase === 2) start3 = b.time
      phase = q.phase
      if (phase === 2 && q.cores.length) broken = Math.max(broken, 4 - q.alive)
    }
    peak = Math.max(peak, b.mobs.filter((m) => m.k < 8).length)
  }
  return {
    win: b.win,
    timeout: !b.over,
    time: b.time,
    loss,
    remaining: (b.boss!.hp / b.boss!.max) * 100,
    peak,
    broken,
    start2,
    start3,
    cause: b.report.cause,
  }
}
const median = (values: number[]) => {
  const a = values.sort((a, b) => a - b)
  return a.length ? round((a[Math.floor((a.length - 1) / 2)]! + a[Math.floor(a.length / 2)]!) / 2) : null
}
for (const [i, team] of teams.entries()) {
  const wave = i === 0 ? 10 : 20
  for (const difficulty of i === 0 ? [0] : i === 4 ? [0, 2, 5] : [0, 2]) {
    const rows = Array.from({ length: count }, (_, j) => trial(team, wave, difficulty, 673 + j * 197))
    const wins = rows.filter((x) => x.win)
    const causes: Record<string, number> = {}
    for (const x of rows) if (x.cause) causes[x.cause] = (causes[x.cause] ?? 0) + 1
    console.log(
      JSON.stringify({
        version: VERSION,
        seekCores,
        team: team[0],
        difficulty,
        count,
        wins: wins.length,
        timeouts: rows.filter((x) => x.timeout).length,
        killSeconds: median(wins.map((x) => x.time)),
        endSeconds: median(rows.map((x) => x.time)),
        remaining: median(rows.map((x) => x.remaining)),
        netLoss: median(rows.map((x) => x.loss)),
        peak: median(rows.map((x) => x.peak)),
        p2: rows.filter((x) => x.start2).length,
        p3: rows.filter((x) => x.start3).length,
        cores: median(rows.filter((x) => x.start2).map((x) => x.broken)),
        causes,
      }),
    )
  }
}
