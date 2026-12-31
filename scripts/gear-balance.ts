// node scripts/gear-balance.ts [pairs per case] [workers] [first seed] [stress|focus|retune|equipped]
// Isolate each gear effect. Unlike gear-campaign.ts, both sides start a wave with
// the same cash, spells, seed and steering policy. The item price isn't debited.
import { isMainThread, Worker, workerData, parentPort } from 'node:worker_threads'
import { Battle } from '../src/game/battle.ts'
import { empty, gears, make, start } from '../src/game/state.ts'
import { syncForm, rolledTrait } from '../src/game/growth.ts'
import { VERSION } from '../src/game/version.ts'
import { steer } from './evade.ts'

const count = Number(process.argv[2] ?? 24),
  workers = Number(process.argv[3] ?? 4),
  first = Number(process.argv[4] ?? 673)
if (![count, workers, first].every((x) => Number.isSafeInteger(x) && x > 0) || count % 6)
  throw Error('样本量应为 6 的正整数倍')
type Scenario = { wave: number; team: string; gold: number; gear: string[]; slots: number; level: number }
const jobs: Scenario[] = []
function series(wave: number, team: string, arms: string[], gold = 60, slots = 3, level = 3) {
  for (const arm of ['', ...arms])
    jobs.push({ wave, team, gold, gear: arm ? arm.split('+') : [], slots, level })
}
const ids = Object.keys(gears)
const attack = ids.filter((k) => !['B1', 'B3', 'B8', 'B9'].includes(k))
const defense = [
  'H1',
  'H2',
  'H3',
  'G2',
  'G4',
  'G1',
  'H1+H2',
  'H2+H3',
  'H1+H2+H3',
  'H1+H2+G2',
  'T1',
  'P2',
  'A1+A2',
  'T3',
  'T2',
]
const bonus = ['G3+C1+C2', 'G3+C1+C2+C3', 'A1+A2', 'A1+A2+T3', 'T1+P2', 'P2+G5+G3']
series(9, 'mix', [...ids, ...bonus, ...defense.filter((a) => a.includes('+') && !bonus.includes(a))])
series(10, 'mix', [...attack, ...bonus])
series(12, 'mix', defense, 60, 3, 4)
for (let t = 0; t < 6; t++) {
  for (const wave of [9, 10]) series(wave, String(t), ['F' + (t + 1), 'G1', 'T2', 'P1'])
}
for (const coins of [0, 150, 300, 750]) series(10, 'money', ['B7', 'B7+C3', 'B7+G3+C2', 'B7+G3+C2+C3'], coins)
for (const n of [1, 2, 3, 4, 5, 6]) series(10, 'six' + n, ['G6', 'P2', 'T1'], 60, 6)
for (const wave of [5, 8]) series(wave, 'purse', ['B8', 'B1', 'B3', 'B9'], 60, 3, wave === 5 ? 2 : 3)
series(
  20,
  'final',
  ['T1', 'P2', 'T2', 'G1', 'B7', 'G3', 'G5', 'H2', 'H3', 'A1+A2', 'T3', 'T1+P2+G3+G5+H2+H3'],
  150,
  6,
  5,
)

// Repeat comparisons on the much larger final boss to avoid truncating damage
// at wave ten's HP cap. Use the same three-slot builds for the mask comparisons.
if (process.argv[5] === 'stress') {
  jobs.length = 0
  for (const coins of [0, 150, 300, 750])
    series(20, 'money', ['B7', 'B7+C3', 'B7+G3+C2', 'B7+G3+C2+C3'], coins)
  for (let n = 1; n <= 6; n++) series(20, 'six' + n, ['G6', 'P2', 'T1'], 60, 6)
}

// Carry the same wound into each trial. H1 may refill it through the real
// departure rule. Other gear only gets healing it earns while fighting.
if (process.argv[5] === 'focus') {
  jobs.length = 0
  for (const wave of [8, 9, 10]) {
    series(wave, 'wounded', ['H1', 'H2', 'H3', 'G4', 'G1', 'G2', 'H2+H3', 'H1+H3', 'H1+H2+H3'])
  }
  for (const wave of [9, 10]) {
    for (const school of [2, 3, 5]) {
      for (const quality of [0, 1, 2, 3]) {
        const specialist = 'F' + (school + 1)
        series(wave, 'pure-' + school + '-' + quality, [specialist, 'G1', 'A1', 'A1+' + specialist])
      }
    }
  }
  // Isolate the value of a crit multiplier at different levels of crit investment.
  series(20, 'crit', ['C1', 'C2', 'C3', 'G3', 'G3+C1', 'G3+C1+C2', 'G3+C1+C2+C3', 'A1', 'A2', 'T3', 'A1+A2+T3'], 60, 3, 5)
}

// Compare the 30% activation boundary with a real low-health start. Include
// wave income at higher coin density and the crown without boss HP clipping.
if (process.argv[5] === 'retune') {
  jobs.length = 0
  for (const wave of [8, 9, 10]) series(wave, 'critical', ['G4', 'G2', 'H2', 'G4+H2'])
  for (const wave of [12, 16, 19]) series(wave, 'late', ['B8', 'B1', 'B3', 'B9'], 60, 6, 5)
  for (const coins of [60, 300, 600, 750])
    series(20, 'crown', ['B7', 'B7+C3', 'B7+G3+C2', 'B7+G3+C2+C3'], coins, 3, 5)
}

// Test a sixth purchase after filling five slots. The baseline keeps the same
// combat kit. Report only the price and identity of the marginal purchase.
const kit = ['G1', 'G2', 'P2', 'H2', 'H3']
if (process.argv[5] === 'equipped') {
  jobs.length = 0
  for (const wave of [12, 16, 19]) series(wave, 'equipped', ['B8', 'B1', 'B3', 'B9'], 60, 6, 5)
}

function measure(test: Scenario, i: number) {
  const { wave, team, gold, gear, slots, level } = test
  const seed = first + i * 197
  const r = start(
    seed,
    'comparison',
    'campaign',
    0,
    slots === 6 ? { version: 2, paths: [219, 0, 0] } : undefined,
  )
  if (r.slots.length !== slots) throw Error('出战位数异常')
  r.done = wave - 1
  r.phase = 'fight'
  r.gold = gold
  if (team === 'wounded') r.remainingHP = 90
  if (team === 'critical') r.remainingHP = 45
  const pure = /^pure-([0-5])-([0-3])$/.exec(team)
  const loadout = team === 'equipped' ? [...kit, ...gear] : gear
  r.owned = loadout.map((id) => ({ id, paid: gears[id]!.price, wave: 1 }))
  const size = team.startsWith('six') ? Number(team.slice(3)) : slots
  for (let j = 0; j < size; j++) {
    const kind = pure ? Number(pure[1]) : team.length === 1 ? Number(team) : (i + j) % 6
    const g = make(r, kind, { quality: pure ? Number(pure[2]) : Number(j % 3 === 1) })
    g.l = level
    g.evolution = (j + Math.floor(i / 6)) % 2
    g.aff = [0, 1, 2, 3, 4].slice(0, level).map((k) => rolledTrait(k, (n) => Math.floor(n / 2)))
    syncForm(g)
    r.slots[j] = g
  }
  const b = new Battle(r)
  let low = 0
  while (!b.over && b.tick < 60 * (b.boss ? 24 : b.duration)) {
    if (b.hp < b.maxHP / 2) low++
    if (b.boss) {
      const d = steer(b, 8)
      b.advance(d.x, d.y)
    } else {
      let best = 210,
        x = Math.cos(b.tick / 105),
        y = Math.sin(b.tick / 105)
      if (b.tick % 300 < 150)
        for (const c of b.coins) {
          const dx = c.x - b.player.x,
            dy = c.y - b.player.y,
            d = Math.hypot(dx, dy)
          if (d < best) {
            x = dx
            y = dy
            best = d
          }
        }
      b.advance(x, y)
    }
  }
  const w = b.report
  if (b.win) b.finish({ ...empty(), active: r })
  const earned = b.win ? w.income : 0
  return {
    damage: (b.boss ? w.boss : w.damage).reduce((a, v) => a + v, 0),
    time: b.time,
    kills: w.kills,
    hp: b.win || !b.over ? b.hp : 0,
    pass: Number(b.win || !b.over),
    low: low / 60,
    earned,
    extra: (w.items.B9 ?? 0) + (w.items.B8 ?? 0) + w.interest,
    box: w.boxGold,
  }
}
type Metrics = ReturnType<typeof measure>
function run(test: Scenario) {
  const sample = Array.from({ length: count }, (_, i) => measure(test, i))
  const values = Object.fromEntries(
    (Object.keys(sample[0]!) as (keyof Metrics)[]).map((k) => [k, sample.map((s) => s[k])]),
  ) as Record<keyof Metrics, number[]>
  return { ...test, values }
}
type Row = ReturnType<typeof run>
const mean = (v: number[]) => v.reduce((n, x) => n + x, 0) / v.length
function print(rows: Row[]) {
  if (
    rows.length !== jobs.length ||
    (!['stress', 'focus', 'retune', 'equipped'].includes(process.argv[5] ?? '') && ids.some((id) => !rows.some((row) => row.gear.join() === id)))
  )
    throw Error('样本缺失')
  for (const row of rows) {
    const { wave, team, gold, gear, level, values } = row
    const ref = rows.find((r) => r.team === team && r.wave === wave && r.gold === gold && !r.gear.length)!
    const summary: Record<string, number> = {}
    for (const k of Object.keys(values) as (keyof Metrics)[]) {
      const diff = values[k].map((v, i) => v - ref.values[k][i]!)
      const delta = mean(diff)
      summary[k] = mean(values[k])
      summary[k + 'Delta'] = delta
      summary[k + '95'] = 2.07 * Math.sqrt(mean(diff.map((v) => (v - delta) ** 2)) / (count - 1))
    }
    summary.dmgPct = (100 * summary.damageDelta!) / mean(ref.values.damage)
    summary.dmgPct95 = (100 * summary.damage95!) / mean(ref.values.damage)
    console.log(
      JSON.stringify(
        {
          version: VERSION,
          count,
          first,
          wave,
          team,
          gold,
          level,
          gear: gear.join('+') || 'base',
          cost: gear.reduce((n, k) => n + gears[k]!.price, 0),
          ...summary,
        },
        (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v),
      ),
    )
  }
}
if (isMainThread) {
  const rows: Row[] = []
  let finished = 0
  await Promise.all(
    Array.from(
      { length: Math.min(workers, jobs.length) },
      () =>
        new Promise<void>((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: true, argv: process.argv.slice(2) })
          const next = () => w.postMessage(jobs[finished++] ?? null)
          w.on('message', (r: Row) => {
            rows.push(r)
            if (rows.length % 10 === 0) console.error(rows.length, '/', jobs.length)
            next()
          })
          w.on('error', reject)
          w.on('exit', (code) => (code ? reject(new Error('Worker exit ' + code)) : resolve()))
          next()
        }),
    ),
  )
  const key = (r: Scenario) => [r.wave, r.team, r.gold, r.gear.join('+')].join(' ')
  print(rows.sort((a, b) => key(a).localeCompare(key(b), 'en')))
} else if (workerData)
  parentPort!.on('message', (job: Scenario | null) => {
    if (job) parentPort!.postMessage(run(job))
    else parentPort!.close()
  })
