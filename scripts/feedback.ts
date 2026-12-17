// Offline tuning experiment. No proposed slot actions are wired into the game.
import { Battle } from '../src/game/battle.ts'
import { lineType, matches, rollBoard } from '../src/game/prep.ts'
import { make, start, elements } from '../src/game/state.ts'

const seed = start(4811)
const totals = { boards: 100000, win: 0, canWin: 0, fire: 0, canFire: 0 }
for (let n = 0; n < totals.boards; n++) {
  const b = rollBoard(seed, false)
  const lines = matches(b)
  let canWin = !!lines.length,
    canFire = lines.some((l) => lineType(b, l) === 0)
  totals.win += Number(canWin)
  totals.fire += Number(canFire)
  for (let col = 0; col < 3; col++)
    for (const shift of [1, 2]) {
      const moved = b.slice()
      for (let row = 0; row < 3; row++) moved[col + 3 * row] = b[col + 3 * ((row + shift) % 3)]!
      const next = matches(moved)
      canWin ||= !!next.length
      canFire ||= next.some((l) => lineType(moved, l) === 0)
    }
  totals.canWin += Number(canWin)
  totals.canFire += Number(canFire)
}
console.table(totals)
for (const period of [65, 105]) {
  const stats = elements.map((type, t) => {
    let survived = 0
    for (let seed = 1; seed <= 20; seed++) {
      const s = start(seed)
      s.slots[0] = make(s, t)
      const b = new Battle(s)
      while (!b.over) b.advance(Math.cos(b.tick / period), Math.sin(b.tick / period))
      survived += Number(b.win)
    }
    return { type, period, survived, trials: 20 }
  })
  console.table(stats)
}
