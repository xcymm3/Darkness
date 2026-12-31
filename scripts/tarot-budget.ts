// node scripts/tarot-budget.ts [paired preps per arm]
// A fixed wallet complements boost-balance.ts, which fixes the number of actions.
import { beginPrep, merge, nudge, nudgeCost, nudgePreview, spin, spinCost } from '../src/game/prep.ts'
import { boosts, make, start, type Run } from '../src/game/state.ts'
import { VERSION } from '../src/game/version.ts'

const trials = Number(process.argv[2] ?? 5000)
if (!Number.isSafeInteger(trials) || trials < 1) throw Error('请输入正整数样本量')
type Policy = 'spin' | 'preview' | 'possible'

function act(s: Run, policy: Policy) {
  const full = s.gold >= spinCost(s)
  if (policy !== 'spin' && s.spins && s.gold >= nudgeCost(s)) {
    const best = [0, 1, 2].map((column) => {
      const p = nudgePreview(s, column)
      return { column, score: p.certain.length * 10 + p.possible.length }
    }).sort((a, b) => b.score - a.score)[0]!
    // Spend free nudges last if no visible hit justifies moving a column.
    if (!full || best.score >= (policy === 'preview' ? 10 : 1)) {
      nudge(s, best.column)
      return true
    }
  }
  if (!full) return false
  spin(s)
  return true
}

function measure(arm: string, gold: number, policy: Policy) {
  const cards = arm === 'base' ? [] : arm.split('+')
  if (cards.some((k) => !boosts[k]) || new Set(cards).size !== cards.length) throw Error(arm)
  const sum = {
    actions: 0, nudges: 0, lines: 0, wins: 0, prizes: 0, left: 0, focus: 0,
    matchTwo: 0, atLeastFive: 0, atLeastTen: 0, onlyOne: 0, first: 0,
  }
  for (let i = 0; i < trials; i++) {
    const s = start(17011 + 211 * i, 'budget', 'campaign', 0)
    s.done = 9
    s.gold = gold
    s.cards = cards.slice()
    const leader = s.slots[0] = make(s, 0, { quality: 0 })
    beginPrep(s)
    // Test 转运 after a real, single-material feed. No material is counted as a prize.
    const food = make(s, 0, { quality: 0 })
    food.aff = [{ q: 0, kind: 0, bind: -1, v: 10 }]
    s.tray.push(food)
    merge(s, leader.id, [food.id])
    if (s.tray.length || s.evolution) throw Error('首抽前状态异常')
    while (act(s, policy)) {
      const r = s.rounds[0]!
      if (s.spins === 1) sum.first += r.amount
      sum.wins += Number(r.lines.length > 0)
      sum.lines += r.lines.length
    }
    const count = s.tray.length
    const focus = s.tray.filter((g) => g.t === leader.t).length
    sum.actions += s.spins
    sum.nudges += s.nudges
    sum.prizes += count
    sum.left += s.gold
    sum.focus += focus
    sum.matchTwo += Number(focus >= 2)
    sum.atLeastFive += Number(count >= 5)
    sum.atLeastTen += Number(count >= 10)
    sum.onlyOne += Number(count === 1)
  }
  const means = Object.fromEntries(Object.entries(sum).map(([key, total]) => [key, total / trials]))
  console.log(JSON.stringify({ version: VERSION, trials, arm, gold, policy, ...means }))
}

// Exclude effects that require combat, shopping or a separate quality/XP comparison.
const singles = ['base', ...Object.keys(boosts).filter((k) =>
  k.startsWith('W') || ['E1', 'E3', 'E5', 'E7', 'E8', 'P3'].includes(k))]
const pairs = [
  'W2+W6', 'W2+W9', 'W2+W10', 'W2+W5', 'W2+W7', 'W4+P3', 'W4+W5',
  'W5+W10', 'W5+W6', 'W5+E8', 'W10+E8', 'W8+E3', 'W2+W5+W6+W9+W10',
]
for (const gold of [60, 140])
  for (const arm of [...singles, ...pairs]) measure(arm, gold, 'preview')
for (const policy of ['spin', 'possible'] as const)
  for (const arm of ['base', 'W2', 'W5', 'W7', 'W8', 'W10', 'E3', 'W8+E3'])
    measure(arm, 60, policy)
