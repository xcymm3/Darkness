import { fireIcons } from './fire-icons.ts'
import { iceIcons } from './ice-icons.ts'
import { voltIcons } from './volt-icons.ts'
import { poisonIcons, windIcons, shadowIcons } from './sigils.ts'
export { spellIndex } from './spell-index.ts'

// Three related cuts per tier. All marks are drawn on a transparent 64-unit
// tile. The outer silhouette reads first, light cuts survive a 24px socket.
const ivory = '#fff1d2',
  ink = '#090d19'
const p = (d: string, c: string, edge = '') =>
  `<path fill="${c}" d="${d}"${edge ? ' stroke="' + edge + '" stroke-width="2.3" stroke-linejoin="round"' : ''}/>`
const shape = (s: string, x = 32, y = 32, k = 1, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s}</g>`
const inset = (s: string, x: number, y: number, k: number, a = 0) =>
  shape('<g transform="translate(-32 -32)">' + s + '</g>', x, y, k, a)
const wheel = (s: string, n: number, angle = 0) =>
  Array.from({ length: n }, (_, i) => shape(s, 0, 0, 1, angle + (360 * i) / n)).join('')
const star = (x: number, y: number, k = 1, c = ivory) =>
  shape(p('M0 -9L2 -2L7 0L2 2L0 9L-2 2L-7 0L-2 -2Z', c), x, y, k)
const disc = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`

const red = '#f12e3b',
  lava = '#ff8150',
  gold = '#ffd27a',
  ash = '#330d20'
const fireball =
  p('M-20 -5L-11 -18L0 -23L16 -17L23 -3L16 14L4 22L-12 19L-22 6Z', red) +
  p(
    'M-18 -5L-9 -16L-2 -18L-6 -8L-4 -1L-11 -3L-17 4ZM1 -18L14 -14L18 -4L10 -7L5 0L0 -4L3 -11ZM-16 8L-7 2L0 9L-4 16L-11 14ZM8 17L3 9L12 3L18 0L13 12Z',
    ash,
  ) +
  p('M0 -22L-2 -8L2 -3L12 -9L7 0L21 -3L7 4L2 10L-3 19L-1 6L-8 0L-19 6L-9 -4L-4 -3Z', lava) +
  star(-1, 1, 1.15)
const sun =
  wheel(p('M-5 -16Q-4 -21 -7 -26L-1 -22L3 -31L5 -20L9 -21L4 -16Z', red), 8) +
  disc(0, 0, 20, gold) +
  disc(0, 0, 17.7, ink) +
  p('M-16 2Q-10 19 8 11L2 12Q12 9 16 0Q14 16 0 17Q-15 16 -16 2Z', red) +
  star(2, 0, 0.85, gold)
const rain = p('M-5 4L4 -16L4 -5L11 -11L3 7L-9 13Z', red) + p('M-6 6L0 4L-9 13Z', gold)
const fire = [
  // Ember pointed down-left. The hunt variant curls back through a hook.
  p('M3 42Q2 26 32 17L26 24Q40 19 52 3L48 18L61 9Q55 39 36 39L44 33Q39 54 24 59Q6 60 3 42Z', red) +
    p('M8 43Q9 31 27 28L24 33L49 20L33 34L38 33L24 51Q9 56 8 43Z', lava) +
    disc(20, 42, 11, ivory) +
    disc(20, 42, 7, ash) +
    star(19, 41, 0.7) +
    star(46, 46, 0.75, gold),
  fireIcons[1]!,
  p('M7 52C29 70 62 56 61 30C61 8 34 -4 17 9Q40 4 46 26Q49 49 7 52Z', red) +
    p('M8 55Q50 69 54 26Q48 56 8 55Z', gold) +
    inset(fireIcons[0]!, 21, 24, 0.73, 72) +
    p('M9 52L28 41L23 52L32 61Z', ivory) +
    star(55, 13, 0.66),
  shape(fireball) + shape(wheel(p('M-3 -24L0 -31L3 -22Z', gold), 5, 12)),
  fireIcons[4]!,
  shape(fireball, 19, 22, 0.77) +
    shape(fireball, 43, 42, 0.88) +
    p('M38 4Q57 6 59 25L53 18ZM3 36Q7 56 27 59L17 51Z', gold),
  fireIcons[5]!,
  fireIcons[6]!,
  shape(rain, 12, 29, 0.86) +
    shape(rain, 24, 20, 1.1) +
    shape(rain, 41, 17, 0.85) +
    shape(rain, 50, 26, 1.15) +
    shape(rain, 33, 39, 1.28) +
    p('M4 53Q26 62 59 48L50 57L26 62L16 57Z', gold),
  shape(sun),
  shape(sun, 21, 23, 0.72) +
    shape(sun, 43, 42, 0.72, 18) +
    p('M38 2L55 11L60 22L49 14ZM4 43L13 53L26 61L9 56Z', ivory),
  shape(wheel(p('M-4 -6L-5 -20L0 -31L3 -14L9 -20L5 -8Z', red) + p('M0 -12L0 -28L3 -12Z', gold), 8)) +
    disc(32, 32, 13, gold) +
    disc(32, 32, 10, ash) +
    star(32, 32, 1.23),
]

// Ice uses negative space through facets. An open snowflake, a closed
// hexagon and a crown distinguish frost nova, the storm and the domain.
const blue = '#4dbbd8',
  snow = '#b3f9ff',
  glaze = '#1a567a'
const shard =
  p('M0 -23L9 -1L1 12L-8 -3Z', snow) + p('M0 -21L1 8L-6 -3Z', blue) + p('M-6 -3L6 -1L1 11Z', glaze)
const frostMoon = p('M45 4C-7 8 10 72 56 39C45 65 11 62 5 34Q2 4 45 4Z', snow)
const ice = [
  iceIcons[0],
  iceIcons[1],
  shape(
    wheel(
      p('M-4 -6Q1 -28 28 -15Q4 -14 8 -5L16 -4L-5 6Z', snow) + p('M-2 -6Q8 -27 26 -16L12 -17L4 -10Z', blue),
      3,
    ),
  ) +
    disc(32, 32, 9, ink) +
    star(32, 32, 1.12),
  iceIcons[5],
  iceIcons[6],
  inset(iceIcons[5], 21, 26, 0.7, -7) + inset(iceIcons[5], 45, 39, 0.63, 16) + star(45, 10, 0.7),
  iceIcons[8],
  shape(wheel(p('M-10 -28L0 -31L10 -27L0 -26Z', blue) + shape(shard, 0, -18, 0.53, 16), 8, 12)) +
    star(32, 32, 1.6),
  shape(shard, 21, 24, 0.9, 205) +
    shape(shard, 41, 34, 1.14, 211) +
    shape(shard, 53, 14, 0.58, 205) +
    p('M3 34Q11 57 50 49L38 56L48 55Q13 69 3 34Z', snow) +
    star(46, 14, 0.73),
  iceIcons[3],
  frostMoon +
    shape(shard, 36, 28, 0.87, 0) +
    shape(shard, 50, 26, 0.57, 20) +
    star(53, 10, 0.73) +
    star(19, 45, 0.8, ivory),
  p(
    'M2 44Q9 7 43 5Q22 10 25 23Q38 5 57 18Q30 12 29 36L41 26L39 36L62 26Q52 60 3 57Q28 54 32 41Q14 52 2 44Z',
    blue,
  ) +
    p('M4 39Q8 13 38 6L22 15L17 25L27 21L14 37L8 34ZM12 55Q44 50 57 31L51 43L56 41Q45 55 12 55Z', snow) +
    star(42, 23, 0.93),
]

// Forks, eye-shaped seals and paired blades share a violet-white core.
const violet = '#aa83ff',
  thunder = '#6b3ee9',
  flash = '#fcf4ff'
const bolt =
  p('M-5 -19L9 -19L-2 -2L9 -6L-9 20L-3 4L-14 7Z', violet) + p('M-5 -19L1 -19L-14 7ZM9 -6L-9 20L1 1Z', flash)
const gaze =
  p('M-24 0Q0 -24 24 0Q0 23 -24 0Z', violet) +
  p('M-17 0Q0 -16 17 0Q0 16 -17 0Z', ink) +
  star(0, 0, 1.4, flash)
const volt = [
  voltIcons[0],
  voltIcons[1],
  voltIcons[3],
  voltIcons[5],
  voltIcons[6],
  p(
    'M1 29L16 15L24 19L17 21L8 30L16 42L25 46L14 47ZM63 29L48 15L40 19L47 21L56 30L48 42L39 46L50 47Z',
    violet,
  ) +
    shape(bolt, 33, 31, 1.46, 5) +
    p('M2 31H17L23 26L19 35ZM62 31H47L41 36L45 27Z', flash),
  voltIcons[7],
  p('M4 28Q-1 17 13 15Q22 -6 42 10Q63 9 60 29L47 27L49 18L29 23L29 17L13 28Z', violet) +
    p('M9 25Q10 16 18 19Q24 4 38 10L23 11L20 19Z', flash) +
    shape(bolt, 19, 41, 0.92) +
    shape(bolt, 43, 40, 1.05),
  voltIcons[4],
  voltIcons[8],
  shape(gaze, 19, 20, 0.77, -13) +
    shape(gaze, 45, 18, 0.77, 13) +
    p('M9 31L32 61L54 29L41 33L32 51L22 33Z', thunder) +
    shape(bolt, 32, 43, 0.85, 0),
  p('M3 10L21 17L32 2L43 17L61 10L48 27L32 62L16 27Z', violet) +
    p('M10 17L25 22L32 8L39 22L54 17L33 51Z', thunder) +
    shape(gaze, 32, 28, 1.07) +
    p('M30 36L32 62L36 36Z', flash) +
    star(32, 11, 0.72),
]

const acid = '#b8ef74',
  moss = '#50bc74',
  venom = '#0b3627'
const drop = p('M0 -15C-22 14 16 18 8 -2Z', acid) + p('M-4 -4Q-5 7 5 6Q-7 12 -4 -4Z', venom)
const germ =
  p('M0 -13L5 -10L10 -13L9 -6L14 0L11 8L5 8L4 13L-4 13L-5 8L-10 8L-14 0L-9 -6L-10 -13L-5 -10Z', acid) +
  p('M-10 -3L-1 0L-6 4L-9 2ZM10 -3L1 0L5 4L9 2ZM-2 6L0 4L2 6L0 10Z', venom)
const poison = [
  poisonIcons[0],
  poisonIcons[1],
  poisonIcons[7],
  poisonIcons[3],
  p('M1 37L13 25L9 16L26 22L33 7L38 21L56 16L49 27L63 36L47 42L41 56L34 51L22 58Z', moss) +
    p('M1 36L18 29L21 40L32 46L46 40L50 30L63 36L44 46L33 53L18 45Z', venom) +
    shape(germ, 32, 28, 0.97),
  shape(drop, 19, 24, 1.24, -13) +
    shape(drop, 44, 29, 1.17, 16) +
    p('M3 36Q17 52 36 40Q26 51 6 45L13 57ZM30 53Q51 54 61 37Q60 61 26 59Z', moss) +
    star(34, 18, 0.72),
  poisonIcons[5],
  p('M2 46C4 26 17 22 25 24Q23 1 51 8Q36 9 36 20L50 16L45 28L59 25Q48 55 21 44L27 52Z', moss) +
    p('M3 45Q11 26 29 29Q14 35 17 42ZM20 55Q43 54 59 34Q54 59 20 55Z', acid) +
    shape(drop, 25, 18, 0.85, 14) +
    shape(drop, 46, 35, 0.73, 20),
  poisonIcons[8],
  poisonIcons[6],
  shape(wheel(p('M-3 0L0 -25L4 0Z', moss) + shape(germ, 0, -21, 0.68), 3)) +
    shape(germ, 32, 32, 0.87) +
    star(9, 15, 0.62) +
    star(55, 17, 0.62),
  p('M30 61L25 38L12 35L3 14L17 24L22 17L25 29L31 33L43 20L47 8L50 17L62 9L53 29L36 40L35 55Z', moss) +
    p('M30 52L17 50L7 39L27 45ZM37 54L46 42L59 40L50 50Z', acid) +
    shape(germ, 31, 16, 0.87) +
    star(19, 12, 0.65),
]

// Streamlines are cut away on the concave side, so the curl reads in motion.
const mint = '#73ead1',
  sea = '#249da2'
const gust =
  p('M-28 1Q-20 -24 17 -22Q4 -21 0 -14Q24 -14 29 -2Q-6 -16 -28 1Z', mint) +
  p('M-19 -15Q-5 -27 20 -22Q-8 -21 -27 -3Z', ivory)
const wind = [
  windIcons[0],
  windIcons[1],
  windIcons[8],
  windIcons[3],
  inset(windIcons[3], 21, 29, 0.65, -12) + inset(windIcons[3], 46, 37, 0.59, 16) + star(12, 49, 0.72),
  p(
    'M3 19H42Q54 19 50 12Q48 9 41 14C48 0 66 12 54 23L46 26ZM9 32L53 30Q70 37 51 48Q58 40 48 38L20 37Z',
    mint,
  ) + p('M1 44L32 42Q44 43 40 53Q35 61 25 55Q38 54 30 49Z', ivory),
  windIcons[5],
  windIcons[6],
  p('M7 18L51 2L43 12L54 12L46 19L57 19L30 61L18 49L31 38L14 41L21 29L5 30Z', sea) +
    p('M3 14L42 5L26 15ZM11 25L40 15L36 25L13 33ZM17 38L34 30L28 43L58 28L35 56Z', mint) +
    star(47, 25, 1),
  windIcons[4],
  shape(wheel(gust, 2)) +
    shape(wheel(p('M-14 0Q-13 -18 9 -11Q-10 -13 -10 3Z', ivory), 2, 65)) +
    star(32, 32, 1.02, mint),
  p(
    'M5 15Q38 16 52 1L32 23L43 21L15 54L19 39L4 48L20 26L9 30L15 20ZM27 60L41 35L50 37L61 12L59 32L47 51Z',
    mint,
  ) +
    p('M3 59L34 20L21 39L30 34ZM32 53L61 6L46 37Z', ivory) +
    star(14, 11, 0.77),
]

const purple = '#cda2ff',
  blood = '#ff405d'
const blade =
  p('M0 -29L5 -16L3 11L12 8L6 15L2 15V24H-2V15L-6 15L-12 8L-3 11L-5 -16Z', purple) +
  p('M0 -29V8L-4 -16Z', ivory) +
  star(0, 12, 0.6, blood)
const shadow = [
  shadowIcons[0],
  shadowIcons[1],
  p('M53 3Q12 14 22 42Q30 59 61 40Q44 69 16 54C-5 41 1 4 53 3Z', purple) +
    p('M25 31L39 35L32 40ZM57 24L42 34L51 35Z', blood) +
    star(41, 17, 0.87),
  shadowIcons[3],
  shadowIcons[4],
  p('M5 32L20 9L13 36L1 51ZM17 39L35 4L31 28L12 57ZM31 41L53 9L46 36L26 62Z', blood) +
    p('M6 11L26 18L36 12L60 27L48 33L31 51L37 35L48 27L31 25Z', ink, purple) +
    p('M32 16L45 23L33 23Z', ivory),
  shadowIcons[5],
  shadowIcons[6],
  p('M6 52L21 32L14 33L29 18L20 20L45 4L58 6L60 21L47 32L46 22L31 46L24 45L18 53Z', purple) +
    p('M4 61L41 23L32 38ZM23 32L36 18L45 17Z', ink) +
    p('M45 8L53 13L44 17Z', blood) +
    star(48, 46, 0.9),
  shadowIcons[7],
  shadowIcons[8],
  shape(blade, 32, 33, 1.06, -42) +
    shape(blade, 32, 33, 1.06, 42) +
    p('M32 16L39 32L32 48L25 32Z', ink, blood) +
    star(32, 32, 0.95),
]

const marks = [...fire, ...ice, ...volt, ...poison, ...wind, ...shadow]
export const spellArt = (index: number) => marks[index]!
