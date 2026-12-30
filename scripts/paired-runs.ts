// Compare both priorities on identical initial seeds. Usage: node scripts/paired-runs.ts -1 40 101
import { readingSteps } from '../src/game/reading.ts'
import { buy, sell, price, refund, cashback, refill, refreshFee } from '../src/game/prep.ts'
import type { Run } from '../src/game/state.ts'
import { play } from './play.ts'
import { prepare } from './shopping.ts'

const difficulty = Number(process.argv[2])
const count = Number(process.argv[3] ?? 40)
const first = Number(process.argv[4] ?? 101)
if (
  ![difficulty, count, first].every(Number.isSafeInteger) ||
  difficulty < -1 ||
  difficulty > 5 ||
  count <= 0 ||
  first <= 0
) {
  throw Error('请输入难度（序章为 -1）、每流派样本数和起始种子')
}
// Optional sensitivity check. Never force a shop roll, increase gold or bypass the real quote.
const restock = process.argv[5] === 'trade'
function upgrade(s: Run) {
  const schools = new Set(s.slots.flatMap((g) => (g ? [g.t] : [])))
  const score = (id: string) => {
    if (id.startsWith('F')) return schools.has(Number(id[1]) - 1) ? 3 : 0
    if (id === 'T1') return schools.size === 3 ? 5 : 0
    if (id === 'T2') return schools.size === 2 ? 5 : 0
    if (id === 'T3') return schools.size + 1
    if (id === 'G6') return s.slots.includes(null) ? 4 : 0
    if (id === 'G5') return 4
    return id.startsWith('B') ? 1 : 2
  }
  const lowest = s.owned
    .map(({ id }, slot) => ({ rank: score(id), slot }))
    .sort((a, b) => a.rank - b.rank)[0]!
  function trySwap() {
    const ordered = s.stock
      .flatMap((id, i) => (id ? [{ i, rank: score(id) }] : []))
      .sort((a, b) => b.rank - a.rank)
    for (const { i, rank } of ordered) {
      if (rank <= lowest.rank) break
      const cost = price(s, s.stock[i]!)
      const balance = s.gold + refund(s.owned[lowest.slot]!.paid, s) - cost
      if (balance < 0 || balance + cashback(s, cost) < 45) continue
      sell(s, lowest.slot)
      buy(s, i)
      return true
    }
    return false
  }
  if (!trySwap() && refreshFee(s) + 45 <= s.gold) {
    refill(s)
    trySwap()
  }
}
const spinMs = readingSteps(false).at(-1)!.at
const nudgeMs = readingSteps(true).at(-1)!.at

for (let seed = first; seed < first + count; seed++) {
  for (const economy of [false, true]) {
    const rounds: { wave: number; paid: number; free: number; ms: number; loot: number }[] = []
    const report = play(seed, false, difficulty < 0 ? 'prologue' : 'campaign', Math.max(difficulty, 0), {
      reactionFrames: 8,
      prepare(s) {
        const previous = s.tray.length
        prepare(s, economy, 45, restock ? upgrade : undefined)
        const paid = s.spins - s.nudges
        rounds.push({
          wave: s.done,
          paid,
          free: s.nudges,
          ms: paid * spinMs + s.nudges * nudgeMs,
          loot: s.tray.length - previous,
        })
      },
    })
    console.log(
      JSON.stringify({
        difficulty,
        seed,
        economy,
        rounds,
        won: report.end === '胜利',
        done: report.done,
        cause: report.waves.at(-1)!.cause,
        gear: report.gear.map((item) => item.id),
        cards: report.cards,
        bosses: report.waves.filter((w) => w.wave % 10 === 0 && w.wave <= report.done).map((w) => w.time),
      }),
    )
  }
}
