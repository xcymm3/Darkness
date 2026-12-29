// 64-unit silhouettes for the reels and the smaller inventory sockets.
const bone = '#fff1cd',
  ink = '#111122',
  acid = '#c9fa59',
  vine = '#54bd66',
  aqua = '#69ecdb',
  blue = '#359ba5'
const path = (d: string, c: string, edge?: string) =>
  `<path d="${d}" fill="${c}"${edge ? ' stroke="' + edge + '" stroke-width="2.5" stroke-linejoin="round"' : ''}/>`
const place = (s: string, x = 32, y = 32, scale = 1, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${scale})">${s}</g>`
const orbit = (mark: string, n: number) =>
  Array.from({ length: n }, (_, i) => place(mark, 32, 32, 1, (i * 360) / n)).join('')
const spark = (x: number, y: number, c = bone, r = 1) =>
  place(path('M0 -10L2 -2L9 0L2 2L0 10L-2 2L-9 0L-2 -2Z', c), x, y, r)
const flask =
  path('M-11 -22H11V-17H7V-10Q29 1 17 20Q0 33 -17 20Q-29 1 -7 -10V-17H-11Z', ink, bone) +
  path('M-17 1Q-7 -4 1 2T17 1Q21 21 0 23Q-20 21 -17 1Z', vine) +
  path('M-17 1Q-9 -3 0 2T17 1Q11 15 0 13Q-12 15 -17 1ZM-8 -29H8V-23H-8Z', acid) +
  spark(-8, 5, bone, 0.55)
const bead = path('M0 -12Q17 9 0 10Q-16 10 0 -12Z', acid) + path('M-3 -2L-1 6Q-8 4 -3 -2Z', bone)
const skull =
  path('M-10 17V10C-40 -17 36 -26 12 9L9 17Z', acid) +
  path('M-14 -5L-2 0Q-13 10 -14 -5ZM14 -5L2 0Q13 10 14 -5ZM-4 18L-2 10L0 18L4 10L5 18Z', ink)
export const poisonIcons = [
  place(flask, 32, 33, 0.96, 20),
  place(flask, 15, 32, 0.59, -24) + place(flask, 49, 32, 0.59, 24) + place(flask, 32, 37, 0.84),
  orbit(path('M-5 -25L0 -32L5 -25L0 -15Z', acid), 7) + place(flask, 32, 32, 0.52),
  path('M14 36Q-7 49 31 48Q69 46 50 35Q80 44 50 55L43 62L38 54L20 57L11 51Q-6 46 14 36Z', vine) +
    place(bead, 32, 25, 1.7) +
    spark(11, 21) +
    spark(53, 31, acid, 0.55),
  orbit(path('M-4 -18L0 -31L5 -20L0 -13Z', vine), 8) + place(skull, 32, 31, 0.89),
  path('M10 45L32 11L56 45L31 38Z', vine) +
    place(bead, 11, 47, 1.12) +
    place(bead, 53, 47, 1.12) +
    place(bead, 32, 17, 1.21) +
    spark(32, 38),
  path('M2 6L21 17L33 1L43 17L62 6L53 39L32 62L9 42Z', vine) + place(skull, 32, 30, 1.13) + spark(32, 51),
  path('M9 54L39 10L54 25L17 59ZM42 5L50 1L63 14L58 22Z', acid) +
    path('M12 53L44 24L48 29Z', ink) +
    place(bead, 49, 47),
  orbit(path('M0 -31L6 -14L0 -6L-6 -14Z', acid), 5) +
    place(skull, 32, 32, 0.68) +
    spark(32, 32, bone, 0.53),
] as const
const sickle =
  path('M-27 -21Q13 -19 22 13Q-4 -13 -27 -21Z', aqua) + path('M-27 -21Q6 -25 22 13Q8 -9 -27 -21Z', bone)
const windArc =
  path('M-29 -22Q6 -22 29 0Q8 -10 -23 1Q-2 -15 8 -12Z', aqua) +
  path('M-29 -22Q11 -27 29 0Q10 -16 -29 -22Z', bone)
const funnel =
  path(
    'M-30 -23Q-1 -7 30 -25Q23 -8 -12 -5Q11 1 22 -10Q19 7 -8 8L10 8L-9 28L-4 14Q-18 11 -20 0L-11 1Q-27 -5 -30 -23Z',
    aqua,
  ) + path('M-30 -23Q0 -34 30 -25L2 -24L18 -21Q-14 -17 -30 -23Z', bone)
const plume =
  path('M-20 25Q-11 -1 24 -26L19 -6L5 -2L16 1L5 10L-6 12L-4 16Z', aqua) +
  path('M-28 29L17 -17L-10 19Z', bone)
export const windIcons = [
  place(windArc, 32, 33, 1, 45) + place(sickle, 23, 43, 0.68, 45),
  orbit(place(sickle, 0, -14, 0.78, 12), 3) + spark(32, 32),
  orbit(place(sickle, 0, -14, 0.55, 12), 7) + spark(32, 32, aqua),
  place(funnel),
  place(funnel, 13, 29, 0.42, -20) +
    place(funnel, 51, 29, 0.42, 20) +
    place(funnel, 32, 36, 0.9) +
    spark(30, 9),
  orbit(path('M-18 -20L0 -30L18 -20L0 -23Z', aqua), 4) + spark(32, 32, bone, 1.63),
  path('M4 12L32 2L60 12Q60 44 32 62Q4 44 4 12Z', ink, aqua) +
    path('M32 6L54 15L46 37L32 55Z', blue) +
    spark(32, 30, bone, 1.84),
  place(plume, 35, 31, 1.02) + path('M3 30L33 13L18 27ZM7 44L26 32L14 43Z', blue),
  place(plume, 43, 24, 0.78) +
    place(plume, 37, 41, 0.68, 20) +
    place(plume, 20, 25, 0.63, -25) +
    spark(15, 50),
] as const
export { shadowIcons } from './shadow-icons.ts'
