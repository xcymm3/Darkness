// node scripts/projectile-density.ts [difficulty] [runs] [first seed] [last wave]
// Keep the player alive to sample visible projectiles throughout the campaign.
import { play } from './play.ts'
import { prepare } from './shopping.ts'
import { VERSION } from '../src/game/version.ts'

const difficulty = Number(process.argv[2] ?? 0)
const count = Number(process.argv[3] ?? 10)
const first = Number(process.argv[4] ?? 101)
const last = Number(process.argv[5] ?? 19)
if (![difficulty, count, first, last].every(Number.isSafeInteger) ||
    difficulty < 0 || difficulty > 5 || count < 1 || first < 1 || last < 1 || last > 20)
  throw Error('参数为难度 0～5、局数、起始种子、结束波次 1～20（默认 19）')

// End a partial sample without forcing a win or loss in the simulator.
const sampled = Symbol()
function measure(seed: number) {
  const waves = play(seed, false, 'campaign', difficulty, {
    prepare: s => prepare(s, false, 45),
    beforeWave(b) {
      if (b.wave > last) throw sampled
      const advance = b.advance.bind(b)
      let samples = 0, arrows = 0, omens = 0, boss = 0, peak = 0, crowded = 0
      b.advance = (x, y) => {
        advance(x, y, true)
        if (b.tick % 12 === 0) {
          samples++
          let total = 0
          for (const shot of b.shots) {
            if (!shot.hostile || !b.visible(shot)) continue
            if (shot.hostile === 'arrow') arrows++
            else boss++
            total++
          }
          for (const shot of b.omens.shots) {
            if (shot.start > b.time || !b.visible(shot)) continue
            omens++
            total++
          }
          peak = Math.max(peak, total)
          if (total >= 8) crowded++
        }
        if (b.over) console.log(JSON.stringify({
          version: VERSION, difficulty, seed, wave: b.wave, samples, peak,
          mean: (arrows + omens + boss) / samples,
          arrows: arrows / samples, omens: omens / samples, boss: boss / samples,
          crowdedPercent: 100 * crowded / samples,
        }))
      }
    },
  })
  if (waves.end !== '胜利') throw Error('未完成全部波次，种子 ' + seed)
}

for (let seed = first; seed < first + count; seed++) {
  try {
    measure(seed)
  } catch (error) {
    if (error !== sampled) throw error
  }
}
