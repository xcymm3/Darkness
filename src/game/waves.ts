import { cfg } from './state.ts'

type Plan = (typeof cfg.waves)[number]
type Peaks = [number, number, number, number]

// The catalog sets duration, population and rewards. Each title has a fixed mix,
// with sprouts filling the remaining budget. Combat still shuffles all spawns.
function theme(
  wave: number,
  title: string,
  peaks?: Peaks,
  mix?: [bat: number, guard: number, horn: number, archer: number, ember: number, pod: number, bell: number],
) {
  const base = cfg.waves[Math.min(wave, 9) - 1]!
  if (!mix || !peaks) return { title, plan: base }
  const [bat, guard, horn, archer, ember, pod, bell] = mix
  const sprout = base.population - mix.reduce((n, count) => n + count, 0)
  if (sprout < 0 || peaks.reduce((n, count) => n + count, 0) !== base.population)
    throw new Error('波次人数与配置不符 · ' + title)
  const population = [300, 310, 320, 350, 380, 430, 460, 510, 560][wave - 11]!
  // Round cumulative boundaries so the four packs always sum to the budget.
  function scale<T extends number[]>(values: T, total: number): T {
    const sum = values.reduce((a, b) => a + b, 0)
    let running = 0, previous = 0
    return values.map(value => {
      running += value
      const end = Math.round(running * total / sum)
      const count = end - previous
      previous = end
      return count
    }) as T
  }
  const ranged = Math.round(archer * 0.85)
  const melee = { sprout, bat, guard, horn, ember, pod, bell }
  const counts = scale(Object.values(melee), population - ranged)
  ;(Object.keys(melee) as (keyof typeof melee)[]).forEach((k, i) => { melee[k] = counts[i]! })
  const spawn = { ...melee, archer: ranged }
  return { title, plan: { ...base, population, spawn, peaks: scale(peaks, population) } }
}

const themes = [
  theme(1, '暮色初临'),
  theme(2, '夜翼掠影'),
  theme(3, '林间冷箭'),
  theme(4, '荆棘突袭'),
  theme(5, '铁甲围城'),
  theme(6, '灰烬绽放'),
  theme(7, '孢子繁殖'),
  theme(8, '狂乱花园'),
  theme(9, '月蚀前夜'),
  theme(10, '月蚀庭主'),
  theme(11, '永夜降临', [74, 85, 50, 91], [85, 17, 14, 18, 9, 9, 5]),
  theme(12, '金色军团', [54, 96, 52, 98], [38, 26, 12, 20, 9, 6, 5]),
  theme(13, '万箭齐发', [63, 88, 55, 94], [28, 22, 9, 32, 6, 5, 5]),
  theme(14, '荆棘长廊', [47, 103, 43, 107], [42, 15, 28, 20, 8, 6, 5]),
  theme(15, '灰烬之海', [52, 87, 54, 107], [36, 19, 12, 20, 25, 7, 6]),
  theme(16, '不息繁殖', [68, 93, 49, 90], [31, 14, 12, 21, 8, 21, 5]),
  theme(17, '狂乱仪式', [55, 98, 45, 102], [66, 17, 13, 22, 8, 8, 11]),
  theme(18, '星落前兆', [65, 86, 58, 91], [35, 22, 11, 23, 10, 8, 5]),
  theme(19, '最后的庭园', [52, 87, 44, 117], [57, 20, 19, 26, 12, 10, 7]),
  theme(20, '星葬女皇'),
]

export function waveTitle(wave: number, practice = false) {
  return practice && wave === 3 ? '庭主幻影' : (themes[wave - 1]?.title ?? '')
}

export function wavePlan(wave: number, practice = false): Plan {
  const plan = themes[wave - 1]!.plan
  if (!practice || wave > 2) return plan
  // Keep the first two scripted prologue fights independent of the campaign.
  const first = wave === 1
  const population = first ? 35 : 55
  return {
    ...plan,
    spawn: { ...plan.spawn, sprout: first ? 35 : 48, bat: first ? 0 : 7 },
    peaks: first ? [7, 10, 6, 12] : [11, 16, 10, 18],
    duration: first ? 12 : 16,
    population,
    coinDrops: population,
    chests: 1,
  }
}
