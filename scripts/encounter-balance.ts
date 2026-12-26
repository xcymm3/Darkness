// Command-line wave telemetry, no gameplay overrides. Alternate loot and economy priorities.
import { play } from './play.ts'
import { prepare } from './shopping.ts'
import type { Battle } from '../src/game/battle.ts'

const difficulty = Number(process.argv[2] ?? 0)
const count = Number(process.argv[3] ?? 20)
const first = Number(process.argv[4] ?? 101)
const reactionFrames = Number(process.argv[5] ?? 8)
if (
  ![difficulty, count, first, reactionFrames].every(Number.isSafeInteger) ||
  difficulty < -1 ||
  difficulty > 5 ||
  count < 1 ||
  reactionFrames < 1 ||
  first < 1
)
  throw Error('参数为难度（序章填 -1）、局数、起始种子、首领战调整方向间隔帧数（默认 8）')
for (let i = 0; i < count; i++) {
  const seed = first + i
  const bosses: Battle[] = []
  const report = play(seed, false, difficulty < 0 ? 'prologue' : 'campaign', Math.max(0, difficulty), {
    reactionFrames,
    prepare(s) {
      prepare(s, seed % 2 === 0, 45)
    },
    beforeWave(b) {
      if (b.boss) bosses.push(b)
    },
  })
  console.log(
    JSON.stringify({
      seed,
      reactionFrames,
      difficulty,
      strategy: seed % 2 === 0 ? '经济' : '中奖',
      done: report.done,
      endWave: report.waves.at(-1)!.wave,
      cause: report.waves.at(-1)!.cause,
      eliteGold: report.waves.reduce((sum, w) => sum + (w.eliteGold ?? 0), 0),
      boss: bosses.map((b) => [b.wave, b.time, b.hp, b.win, b.boss!.max, b.boss!.hp]),
    }),
  )
}
