// Keep the orbit count and the central void readable even on a 32px socket.
const frost = '#a7f6fc',
  snow = '#fff3db',
  blue = '#42b4cf',
  deep = '#174d68',
  ink = '#081828'
const path = (d: string, c = frost) => `<path d="${d}" fill="${c}"/>`
const place = (art: string, x: number, y: number, s = 1, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${art}</g>`
const radial = (n: number, shape: string) =>
  Array.from({ length: n }, (_, i) => place(shape, 32, 32, 1, (i * 360) / n)).join('')
const star = path('M0 -12L3 -3L10 0L3 3L0 12L-3 3L-10 0L-3 -3Z', snow)
const shard =
  path('M0 -18L10 -3L0 16L-10 -3Z', snow) +
  path('M0 -14L8 -3L0 12L-8 -3Z', blue) +
  path('M0 -14V3L-8 -3Z') +
  path('M0 3L8 -3L0 12Z', deep)
const globe =
  path('M0 -15L11 -10L15 1L9 12L-3 15L-13 8L-15 -4L-8 -12Z', snow) +
  path('M0 -13L11 -7L13 4L4 13L-8 10L-13 -2L-7 -10Z', blue) +
  path('M-10 0L-2 -9L10 -4L6 8L-4 11Z', deep) +
  place(star, 0, 0, 0.79, -12)
const comet =
  path('M-26 9Q-44 -18 4 -30Q-34 -12 -19 3Z', blue) +
  path('M-30 2Q-34 -16 -11 -22L-20 -14L-17 -14Z', snow)
const crown =
  path(
    'M-30 -15L-23 -9L-22 -21L-15 -13L-10 -25L-6 -15L0 -31L6 -15L12 -24L15 -13L22 -21L23 -9L30 -15L25 2Q0 20 -25 2Z',
    blue,
  ) +
  path(
    'M-28 -12L-20 -5L-21 -17L-11 -4L-9 -18L-4 -6L0 -29L3 -6L12 -19L10 -4L21 -16L20 -5L28 -12L22 1Q0 13 -22 1Z',
    frost,
  ) +
  path('M-23 -1Q0 9 23 -1Q0 15 -23 -1Z', deep)
const snowArm =
  path('M-2 0L-2 -11L-11 -17L-10 -22L-2 -16L-4 -24L0 -31L4 -24L2 -16L10 -22L11 -17L2 -11L2 0Z') +
  path('M0 -29L2 -24L0 -4L-2 -24Z', snow)
const spear =
  path('M-1 -6L-7 -13L0 -31L7 -13L1 -6Z') +
  path('M0 -29L5 -14L0 -10Z', deep) +
  path('M-2 -7L-11 -16L-8 -5Z', blue)
const sweep =
  path('M-26 17Q-32 -34 23 -21L18 -30L32 -17L18 -4L21 -14Q-21 -20 -26 17Z') +
  path('M-25 5Q-20 -21 12 -17Q-15 -15 -25 5Z', snow)
export const iceIcons = [
  radial(2, comet) + place(globe, 20, 23, 0.97) + place(globe, 44, 41, 0.97),
  radial(6, place(shard, 0, -20, 0.63, 0)) + place(star, 32, 32, 0.86),
  radial(2, comet) +
    radial(6, place(shard, 0, -15, 0.47, 30)) +
    place(star, 32, 32, 0.65) +
    place(star, 9, 43, 0.62) +
    place(star, 55, 21, 0.62),
  place(crown, 32, 37) + path('M4 28Q2 48 32 48T60 28Q66 55 32 56Q-2 55 4 28Z', snow),
  radial(6, path('M0 -31L26 -15L19 -16L0 -25L-19 -16L-26 -15Z', blue) + place(shard, 0, -18, 0.57)) +
    place(star, 32, 32, 1),
  radial(6, snowArm) + place(star, 32, 32, 0.64, 45),
  radial(8, spear) + path('M32 21L43 32L32 43L21 32Z', ink) + place(star, 32, 32, 0.94),
  radial(2, sweep) + place(globe, 32, 32, 0.82),
  radial(
    3,
    path('M-7 -5Q-14 -21 12 -29Q-2 -20 1 -10L10 -21L8 -9L1 -5Z', blue) + place(shard, 13, -14, 0.84, 42),
  ) + place(star, 32, 32, 0.73),
] as const
