// node scripts/gear-campaign.ts [seeds per group] [workers] [first seed] [priority|support]
// Real offers and prices. Common seeds, tarot preference, feeding and steering in all arms.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { buy, choose, price, refill, spin, spinCost } from '../src/game/prep.ts'
import { VERSION } from '../src/game/version.ts'
import { play, spendFreeNudges } from './play.ts'

const mixed = ['H3', 'H2', 'G2', 'P2', 'G3', 'H1', 'G1', 'G5']
const mainPlans = {
  draw: [],
  reserve: [],
  attack: ['T1', 'P2', 'G5', 'G1', 'G2', 'G3', 'C1', 'C2', 'P1'],
  survival: ['H3', 'H2', 'H1', 'G2', 'G4'],
  mix: mixed,
  income: ['B3', 'B7', ...mixed],
  cheap: ['G2', 'H1', 'G3', 'G1', 'C1', 'G4', 'A1', 'A2'],
  interest: ['B3', ...mixed],
}
const variants = {
  contract: ['B9', ...mixed],
  pouch: ['B8', ...mixed],
  compass: ['B1', ...mixed],
  power: ['T2', ...mixed],
  noSeal: mixed.filter((id) => id !== 'P2'),
}
// Change one shopping preference at a time. These arms preserve the same
// refresh, budget and battle policy as mix, including cross-wave wounds.
const support = {
  noHeart: mixed.filter((id) => id !== 'H1'),
  noRose: mixed.filter((id) => id !== 'H2'),
  noArmor: mixed.filter((id) => id !== 'H3'),
  noFeather: mixed.filter((id) => id !== 'G2'),
  noStone: mixed.filter((id) => id !== 'G1'),
  candle: ['A1', ...mixed],
  tusk: ['G4', ...mixed],
  prism: ['T1', ...mixed],
}
const plans = { ...mainPlans, ...variants, ...support }
type Plan = keyof typeof plans
const count = Number(process.argv[2] ?? 64),
  threads = Number(process.argv[3] ?? 4),
  first = Number(process.argv[4] ?? 41701)
if (![count, threads, first].every((v) => Number.isSafeInteger(v) && v > 0)) throw Error('请输入正整数')
function campaign(id: Plan, seed: number) {
  let spins = 0
  const order = plans[id]
  const result = play(seed, false, 'campaign', 0, {
    reactionFrames: 8,
    prepare(s) {
      if (s.phase === 'choose') {
        const priority = ['W2', 'W3', 'W1', 'W7', 'E3', 'E7', 'E8', 'W6', 'W4']
        choose(s, priority.find((k) => s.options.includes(k)) ?? s.options[0]!)
      }
      if (order.length && s.owned.length < 6) {
        const best = () => order.find((k) => s.stock.includes(k) && price(s, k) + 10 <= s.gold)
        if (!best()) refill(s)
        const item = best()
        if (item) buy(s, s.stock.indexOf(item))
      }
      const cap = id === 'draw' ? Infinity : 3
      for (let i = 0; i < cap && s.gold >= spinCost(s); i++) spin(s)
      spendFreeNudges(s)
      spins += s.spins
    },
  })
  // Ignore coins left on a failed run's last wave. Do not attribute normal
  // chest income to the compass, whose extra pickups are not itemized.
  const cleared = result.waves.slice(0, result.done)
  const income = cleared.reduce((n, w) => n + w.interest + (w.items.B8 ?? 0) + (w.items.B9 ?? 0), 0)
  return {
    id,
    seed,
    done: result.done,
    spins,
    income,
    gear: result.gear.map((g) => g.id),
    cost: result.gear.reduce((n, g) => n + g.paid, 0),
  }
}
type RecordRow = ReturnType<typeof campaign>
if (isMainThread) {
  const mode = process.argv[5]
  const priority = mode === 'priority' || mode === 'support'
  const extras = mode === 'support' ? support : variants
  const arms = Object.keys(priority ? { mix: mixed, ...extras } : mainPlans) as Plan[]
  const jobs = arms.flatMap((id) =>
    Array.from({ length: count }, (_, i) => ({ id, seed: first + i * 193 })),
  )
  const results: RecordRow[] = []
  await Promise.all(
    Array.from(
      { length: Math.min(threads, jobs.length) },
      () =>
        new Promise<void>((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: true })
          const next = () => w.postMessage(jobs.pop() ?? null)
          w.on('message', (r: RecordRow) => {
            results.push(r)
            if (results.length % 32 === 0) console.error('campaigns', results.length)
            next()
          })
          w.on('error', reject)
          w.on('exit', (code) => (code ? reject(new Error('Worker exit ' + code)) : resolve()))
          next()
        }),
    ),
  )
  const rows = (id: Plan) => results.filter((r) => r.id === id).sort((a, b) => a.seed - b.seed)
  const mean = (values: number[]) => values.reduce((s, x) => s + x, 0) / values.length
  const baseline = priority ? 'mix' : 'reserve'
  const base = rows(baseline)
  for (const id of arms) {
    const r = rows(id)
    if (r.length !== count || r.some((x, i) => x.seed !== base[i]!.seed)) throw Error('unpaired arms')
    const done = r.map((x) => x.done),
      delta = done.map((n, i) => n - base[i]!.done),
      diff = mean(delta)
    console.log(
      JSON.stringify({
        version: VERSION,
        id,
        baseline,
        count,
        first,
        mean: mean(done),
        diff,
        half95: count > 1 ? 2 * Math.sqrt(mean(delta.map((v) => (v - diff) ** 2)) / (count - 1)) : null,
        passed: [5, 10, 15, 20].map((k) => done.filter((n) => n >= k).length),
        bought: mean(r.map((x) => x.gear.length)),
        cost: mean(r.map((x) => x.cost)),
        spins: mean(r.map((x) => x.spins)),
        income: mean(r.map((x) => x.income)),
        counts: orderCounts(r),
        done,
      }),
    )
  }
} else if (workerData) {
  parentPort!.on('message', (job: { id: Plan; seed: number } | null) => {
    if (!job) return parentPort!.close()
    parentPort!.postMessage(campaign(job.id, job.seed))
  })
}
function orderCounts(rows: RecordRow[]) {
  const counts: Record<string, number> = {}
  for (const row of rows) for (const id of row.gear) counts[id] = (counts[id] ?? 0) + 1
  return counts
}
