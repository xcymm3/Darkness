import { cfg } from './state.ts'

type Plan = (typeof cfg.waves)[number]
type Peaks = [number, number, number, number]

// Late waves inherit wave 9's duration and rewards. Both arrays contain final
// counts, so adjusting the bow quota only changes the number of sprouts.
function theme(
  wave: number,
  title: string,
  peaks?: Peaks,
  mix?: [bat: number, guard: number, horn: number, archer: number, ember: number, pod: number, bell: number],
) {
  const base = cfg.waves[Math.min(wave, 9) - 1]!
  if (!mix || !peaks) return { title, plan: base }
  const [bat, guard, horn, archer, ember, pod, bell] = mix
  const population = peaks.reduce((n, count) => n + count, 0)
  const sprout = population - mix.reduce((n, count) => n + count, 0)
  if (sprout < 0) throw new Error('波次人数与配置不符 · ' + title)
  const spawn = { sprout, bat, guard, horn, archer, ember, pod, bell }
  return { title, plan: { ...base, population, spawn, peaks } }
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
  theme(11, '永夜降临', [74, 85, 50, 91], [85, 18, 14, 15, 9, 9, 5]),
  theme(12, '金色军团', [56, 99, 54, 101], [39, 28, 12, 16, 9, 7, 5]),
  theme(13, '万箭齐发', [67, 94, 59, 100], [31, 24, 10, 24, 6, 6, 5]),
  theme(14, '荆棘长廊', [55, 120, 50, 125], [50, 18, 33, 16, 10, 7, 6]),
  theme(15, '灰烬之海', [66, 110, 68, 136], [47, 24, 16, 15, 32, 9, 8]),
  theme(16, '不息繁殖', [97, 134, 70, 129], [45, 21, 18, 14, 12, 31, 7]),
  theme(17, '狂乱仪式', [84, 151, 69, 156], [105, 27, 20, 12, 13, 13, 17]),
  theme(18, '星落前兆', [111, 146, 98, 155], [62, 39, 19, 10, 18, 14, 9]),
  theme(19, '最后的庭园', [97, 162, 83, 218], [111, 40, 37, 10, 24, 19, 14]),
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
