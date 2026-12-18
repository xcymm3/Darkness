// The same silhouettes identify the spell on the reel, in a socket and on the HUD.
const red = '#ed2634',
  bone = '#ffefd3',
  ink = '#200f19'
const path = (d: string, fill = red) => `<path d="${d}" fill="${fill}"/>`
const group = (x: number, y: number, size: number, angle: number, shape: string) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${shape}</g>`
const star = path('M0 -11L2 -2L8 0L2 2L0 10L-2 2L-8 0L-2 -2Z', bone)
const flame =
  path(
    'M-2 26C-21 22 -28 5 -15 -11Q-17 0 -12 1C-13 -13 4 -17 2 -33C18 -20 6 -9 11 -3Q18 -7 17 -15C31 5 18 21 6 24C17 13 12 4 7 2Q9 10 4 12C1 9 -3 4 1 -6C-14 5 -12 17 -2 26Z',
  ) +
  path('M-2 26C-17 24 -23 9 -18 1Q-17 13 -10 14Q-12 0 3 -10Q-6 5 8 8Q9 6 9 3C19 16 7 27 -2 26Z', bone) +
  path('M-4 26Q-10 16 -2 10Q-3 17 1 16L5 13Q9 23 -4 26Z', ink)
const shard = path('M-4 14L-8 3L4 -18L2 -4L11 -13L3 9Z') + path('M-8 3L-1 1L-4 14L-12 18Z', bone)
const flare =
  path(
    'M0 -32L5 -11L21 -23L13 -6L31 -8L17 2L28 18L8 12L3 29L-5 14L-25 24L-16 6L-31 -2L-13 -6L-18 -24L-4 -14Z',
  ) +
  path('M0 -15L4 -6L11 -8L7 0L14 7L3 5L0 15L-4 4L-15 7L-8 -1L-12 -11L-3 -6Z', ink) +
  group(0, 0, 1, 0, star)
const crescent = path('M-27 -4Q-17 22 0 20Q19 20 27 -4C29 34 -28 34 -27 -4Z', bone)
const jets =
  path(
    'M-13 17C-11 0 4 -19 31 -21Q17 -17 15 -11L26 -12L12 -5Q24 -4 31 3C10 0 14 15 4 21L6 10Q-6 10 -13 17Z',
  ) +
  path('M-25 20C-14 4 6 -9 17 -9L7 -1L18 0L0 8L5 2Z', bone) +
  group(-22, 17, 1.05, 0, star)
export const fireIcons = [
  group(31, 35, 0.96, 9, flame) + group(11, 17, 0.58, 0, star) + group(54, 40, 0.42, 0, star),
  group(13, 41, 0.54, -17, flame) +
    group(51, 41, 0.54, 17, flame) +
    group(32, 27, 0.78, 0, flame) +
    group(32, 55, 0.65, 0, star),
  group(32, 39, 1, 0, crescent) +
    [-3, -2, -1, 0, 1, 2, 3]
      .map((n) => group(32, 46, 1, 25 * n, group(0, -28, 1 - Math.abs(n) * 0.11, -18, shard)))
      .join('') +
    group(32, 45, 1, 0, star),
  group(32, 34, 1, 0, flare),
  group(19, 23, 0.61, 5, flare) +
    group(46, 17, 0.48, -12, flare) +
    group(39, 43, 0.71, 0, flare) +
    group(11, 49, 0.8, 0, star),
  group(16, 25, 0.99, 7, shard) +
    group(34, 37, 1.28, 7, shard) +
    group(52, 19, 0.78, 7, shard) +
    group(50, 47, 0.67, 0, star),
  path('M4 41Q5 29 38 8L34 17L63 1L44 27L55 23L32 53Q7 70 4 41Z') +
    path('M7 39L19 26L32 29L49 13L34 34L34 45L23 56L12 52Z', bone) +
    path('M11 40L19 32L28 34L30 44L22 51L13 48Z', ink) +
    group(21, 42, 0.67, 18, star) +
    group(47, 50, 0.8, 0, star),
  group(28, 32, 1.05, -9, jets) + group(14, 15, 0.69, 0, star),
  [0, 120, 240]
    .map((a) =>
      group(
        32,
        32,
        1,
        a,
        path('M0 -9Q20 -18 11 -30Q30 -22 18 -9L29 -16Q27 -4 10 -3L18 -1Q4 4 0 -9Z') +
          path('M-4 -10Q9 -9 14 -20Q14 -6 1 -4Z', bone),
      ),
    )
    .join('') + group(32, 32, 0.82, 0, star),
]
