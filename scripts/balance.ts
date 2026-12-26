// Run with node scripts/balance.ts [runs per policy] [first seed] [difficulty] [gold reserved before shopping].
// Both buyers get the actual three choices. No injected awards or artificial spin cap.
import { play, spendFreeNudges } from './play.ts'
import { buy, choose, price, spin, spinCost } from '../src/game/prep.ts'
import type { Run } from '../src/game/state.ts'

const reserve = Number(process.argv[5] ?? 45)
if (!Number.isSafeInteger(reserve) || reserve < 0) throw Error('预留金额必须为非负整数')
const count = Number(process.argv[2] ?? 25)
const first = Number(process.argv[3] ?? 101)
const difficulty = Number(process.argv[4] ?? 0)
if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(first) || first < 1)
  throw Error('请输入正整数局数和起始种子')

function prepare(s: Run, economy: boolean) {
  if (s.phase === 'choose') {
    const awards = ['W3', 'W4', 'W6', 'W2', 'W7', 'W1', 'W5', 'W9', 'W10', 'W8']
    const savings = ['E3', 'E1', 'E2', 'E7', 'E8', 'E5', 'E9', 'E4', 'E10', 'E6']
    const priority = economy ? savings.concat(awards) : awards.concat(savings)
    choose(s, priority.find((id) => s.options.includes(id))!)
  }
  // Default: reserve the cost of three normal draws, then buy at most one relevant item.
  const shelf = s.stock
    .map((id, i) => ({ id, i }))
    .filter(
      ({ id }) =>
        id &&
        price(s, id) + reserve <= s.gold &&
        (!id.startsWith('F') || s.slots.some((g) => g && id === 'F' + (g.t + 1))),
    )
  const item = shelf.find(({ id }) => economy === id!.startsWith('B')) ?? shelf[0]
  if (item && s.owned.length < 6) buy(s, item.i)
  while (spinCost(s) <= s.gold) spin(s)
  spendFreeNudges(s)
}

function mean(values: number[]) {
  if (!values.length) return null
  return Number((values.reduce((x, y) => x + y, 0) / values.length).toFixed(2))
}
function sample(economy: boolean) {
  const paid: number[] = [],
    arrows: number[] = [],
    nudges: number[] = [],
    established: number[] = []
  const reports = Array.from({ length: count }, (_, i) =>
    play(first + i, false, 'campaign', difficulty, {
      prepare(s) {
        prepare(s, economy)
        nudges.push(s.nudges)
        paid.push(s.spins - s.nudges)
        if (s.cards.filter((id) => id.startsWith('E')).length >= 2) established.push(s.spins - s.nudges)
      },
      beforeWave(b) {
        const seen = new WeakSet()
        const advance = b.advanceShot.bind(b)
        b.advanceShot = (shot) => {
          if (shot.t === 6 && !seen.has(shot)) {
            arrows[b.wave] = (arrows[b.wave] ?? 0) + 1
            seen.add(shot)
          }
          return advance(shot)
        }
      },
    }),
  )
  const combats = reports.flatMap((r) => r.waves)
  const preps = combats.filter((w) => w.spins)
  const wins = reports.filter((r) => r.end === '胜利')
  const rows = Array.from({ length: difficulty === 5 ? 20 : 10 }, (_, i) => {
    const fought = combats.filter((w) => w.wave === i + 1)
    const cleared = reports.filter((r) => r.done >= i + 1).map((r) => r.waves[i]!)
    const gold = cleared.map((w) => w.income).sort((a, b) => a - b)
    return {
      wave: i + 1,
      played: fought.length,
      passed: cleared.length,
      medianGold: gold[Math.floor(gold.length / 2)] ?? null,
      spins: mean(cleared.map((w) => w.spins)),
      arrows: fought.length ? Number(((arrows[i + 1] ?? 0) / fought.length).toFixed(2)) : null,
    }
  })
  return {
    policy: economy ? '经济优先' : '中奖优先',
    first,
    count,
    difficulty,
    reserve,
    wins: wins.length,
    meanActions: mean(preps.map((w) => w.spins)),
    meanFreeNudges: mean(nudges),
    meanPaidDraws: mean(paid),
    meanPaidWithTwoEconomyCards: mean(established),
    meanGearOnWin: mean(wins.map((r) => r.gear.length)),
    rows,
  }
}
console.log(JSON.stringify([sample(false), sample(true)]))
