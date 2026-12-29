// Cut-paper portraits. These same silhouettes, eyes and masks are drawn
// on the summoned bodies at a smaller scale. No atlas or fonts required.
import { type Brush, fill, outline } from './ink.ts'

export const obsidian = '#0d0d1c',
  aubergine = '#34254d',
  iris = '#8658c8',
  lilac = '#c4a2fa',
  silver = '#f6e8d2',
  garnet = '#a51b40',
  scarlet = '#ff385d'

type Cut = readonly [d: string, pigment: string, edge?: string]
type Face = ReadonlyArray<Cut>

const feline: Face = [
  [
    'M-23 -24Q-12 -21 -8 -13Q-2 -16 7 -13Q17 -24 23 -24L21 -4Q25 0 27 6L21 5L25 11L14 14Q7 21 0 20Q-8 21 -15 14L-25 11L-21 5L-27 6Q-26 1 -21 -4Z',
    obsidian,
    lilac,
  ],
  ['M-20 -19L-11 -12L-18 -5ZM20 -19L11 -12L18 -5Z', iris],
  ['M-21 5L-12 9L-15 10L-5 14L0 20L-12 15ZM21 5L12 9L15 10L5 14L0 20L12 15Z', aubergine],
  ['M-17 -2Q-7 -3 -3 5Q-15 9 -17 -2ZM17 -2Q7 -3 3 5Q15 9 17 -2Z', scarlet],
  ['M-12 -2L-10 7L-8 1ZM12 -2L10 7L8 1ZM-20 -2L-16 -3L-9 -1ZM20 -2L16 -3L9 -1Z', obsidian],
  ['M-6 -9Q0 0 6 -9Q6 -3 0 -2Q-6 -3 -6 -9ZM-3 8L3 8L0 11ZM-11 -1L-8 2L-10 2ZM11 -1L8 2L10 2Z', silver],
]
const moonCat: Face = [
  ...feline,
  ['M-19 -8Q0 0 -1 11L-7 16L-8 11Q-19 7 -19 -8Z', silver],
  ['M-16 -3L-4 4Q-13 8 -16 -3Z', obsidian],
  ['M-10 -3L-8 1L-10 7L-12 1Z', scarlet],
]

// The wolf turns to the right. Retain the long muzzle even in the 24px slot.
const lupine: Face = [
  [
    'M-28 20L-22 7L-27 9L-19 -4L-25 -4L-15 -12L-19 -24L-3 -17L6 -25L10 -14Q16 -12 17 -5L28 -1L25 7L13 8L19 11L11 15L5 14L-11 26L-10 17Z',
    obsidian,
    lilac,
  ],
  ['M-21 2L-14 -8L-17 -7L-11 -13L-15 -20L-4 -13L-11 -3L-9 2L-19 14L-16 5ZM0 -14L5 -21L5 -14Z', aubergine],
  ['M-22 16L-8 1L-12 12L-4 6L-9 15ZM-13 -18L-6 -13L-10 -9Z', iris],
  ['M-7 20L2 4L2 10L10 5L22 4L14 7L10 6L9 11L4 12ZM12 10L17 11L10 13Z', silver],
  ['M-2 -10L12 -6Q7 2 -2 -10Z', scarlet],
  ['M3 -8L9 -6L6 -5ZM15 -6L21 -2L15 -3ZM-5 -12L-2 -17L8 -14Z', silver],
]
const fenrir: Face = [
  ...lupine,
  ['M-19 -23L-2 -15Q8 -17 15 -6L-1 -12L4 -4L11 -4L-2 3L-7 15L-7 6L-22 18L-13 0L-18 1L-10 -9Z', silver],
  ['M-16 11L-7 -7L-7 -2L1 -6ZM-10 7L-3 -2L-2 2Z', iris],
  ['M-4 -11L13 -6L6 -3Z', scarlet],
  ['M0 -21L2 -17L5 -16L1 -15L0 -11L-1 -15L-5 -16L-1 -17Z', scarlet],
]
const phantom: Face = [
  ...lupine,
  ['M-28 21L-15 2L-21 5L-10 -9L-6 -6L-13 9L-7 8Z', lilac],
  ['M-9 -13L10 -6L-1 -2ZM2 3L13 -3L7 4Z', scarlet],
  ['M-2 -8L8 -6L4 -5Z', silver],
]

const corvid: Face = [
  [
    'M-25 22L-20 10L-27 12Q-17 4 -15 -8L-24 -7L-11 -16L-16 -19L2 -20Q15 -21 18 -10Q29 -8 27 6L23 2L14 3L8 10L10 13L-11 22L-5 13Z',
    obsidian,
    lilac,
  ],
  ['M-19 -11L-5 -19L10 -17L-8 -14L-12 -6ZM-21 17L-8 -6L-6 1L0 -4L-3 6L2 3L-8 16L-7 10Z', iris],
  ['M14 -10Q24 -9 26 1Q21 -3 8 2L13 -4L8 -5Z', silver],
  ['M-4 -11L12 -8Q2 2 -4 -11Z', scarlet],
  ['M0 -10L6 -9L4 -7ZM-10 23L-2 11L2 9L6 12Z', silver],
]
const swift: Face = [
  ...corvid,
  ['M-23 -8L-5 -20Q10 -22 16 -10L-9 -14L-4 -12ZM-17 11L-7 -3L-8 5Z', silver],
  ['M-20 -3L7 -9L1 -5Z', scarlet],
]
const helm: Face = [
  ['M-19 0L-23 -21L-12 -17L0 -25L12 -17L23 -21L19 0L16 14L0 24L-16 14Z', obsidian, lilac],
  [
    'M-19 -16L-11 -12L0 -22L11 -12L19 -16L16 -5L0 0L-16 -5ZM-15 0L-10 2L-8 14L-14 10ZM15 0L10 2L8 14L14 10Z',
    iris,
  ],
  ['M-17 -5L-2 0L-4 5L-14 1ZM17 -5L2 0L4 5L14 1Z', scarlet],
  ['M0 -22L3 -10L10 -9L3 -7L0 20L-3 -7L-10 -9L-3 -10ZM-14 10L-7 14L0 21ZM14 10L7 14L0 21Z', silver],
]
const regent: Face = [
  ...helm,
  ['M-22 -14L-27 -30L-12 -23L0 -37L12 -23L27 -30L22 -14L0 -19Z', silver, obsidian],
  ['M0 -32L5 -25L0 -20L-5 -25Z', scarlet],
]
const twin: Face = [
  ...helm,
  ['M-22 -20L-11 -14L-4 -18L-5 1L-16 -4L-9 4L-6 15L-19 5Z', silver],
  ['M-18 -6L-6 -2L-6 4Z', scarlet],
]
export const masks: Face[] = [
  feline,
  feline,
  moonCat,
  lupine,
  fenrir,
  phantom,
  corvid,
  corvid,
  swift,
  helm,
  regent,
  twin,
]
export function portrait(g: Brush, spell: number, x: number, y: number, scale: number, angle = 0) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(scale, scale)
  for (const [cut, color, edge] of masks[spell - 60]!) {
    if (edge) outline(g, cut, color, edge, 2.65)
    else fill(g, cut, color)
  }
  g.restore()
}

const cut = (d: string, c: string, edge?: string) =>
  `<path fill="${c}" d="${d}"${edge ? ' stroke="' + edge + '" stroke-width="2.5" stroke-linejoin="round"' : ''}/>`
const face = (mask: Face, x = 32, y = 32, scale = 1, flip = false, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${flip ? -scale : scale} ${scale})">${mask.map(([d, c, e]) => cut(d, c, e)).join('')}</g>`
const flare = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${cut('M0 -10L2 -2L7 0L2 2L0 10L-2 2L-7 0L-2 -2Z', silver)}</g>`
const crescent = cut('M49 3C3 -1 -3 59 52 55Q21 72 6 46C-10 18 18 -5 49 3Z', scarlet)
const slash = cut('M2 61L21 24L17 28L30 5L27 27L24 26ZM17 62L42 13L37 39Z', iris)
const pauldron = cut('M1 25L16 32L25 54L9 49ZM63 25L48 32L39 54L55 49Z', iris)
const star = cut('M31 40L35 48L45 50L35 53L31 63L29 53L19 50L29 48Z', silver)

export const shadowSpells = [
  cut('M3 43L31 45L59 43L32 60L18 59L23 54L9 55Z', garnet) +
    face(feline, 32, 29, 1.03) +
    cut('M9 43Q32 52 55 43L32 57L14 52Z', scarlet) +
    flare(32, 54, 0.77),
  face(feline, 16, 21, 0.53, false, -14) +
    face(feline, 48, 21, 0.53, false, 14) +
    face(feline, 32, 39, 0.84) +
    flare(32, 56, 0.6),
  crescent + face(moonCat, 37, 33, 0.86, false, -12) + flare(52, 10, 0.84),
  face(lupine, 32, 32, 1.02),
  crescent + face(fenrir, 36, 33, 0.92, false, -9) + flare(14, 10, 0.77),
  cut('M33 1L39 21L32 50L26 20Z', scarlet) +
    face(phantom, 19, 25, 0.58, false, 26) +
    face(phantom, 45, 25, 0.58, true, -26) +
    star,
  face(corvid, 32, 30, 1.04) + cut('M9 59L32 48L23 57L24 51Z', scarlet),
  face(corvid, 13, 20, 0.42, false, 22) +
    face(corvid, 51, 20, 0.42, true, -22) +
    face(corvid, 32, 39, 0.86, false, -12) +
    flare(32, 9, 0.78),
  slash + face(swift, 38, 26, 0.8, false, -28) + cut('M3 56L29 28L21 47Z', scarlet) + flare(52, 44, 0.6),
  pauldron + face(helm, 32, 30, 0.99) + flare(32, 55, 0.68),
  cut('M0 22L20 35L32 63L8 51ZM64 22L44 35L32 63L56 51Z', scarlet) +
    face(regent, 32, 36, 0.9) +
    flare(32, 55, 0.77),
  cut('M1 2L12 9L59 55L52 59L6 16ZM63 2L52 9L5 55L12 59L58 16Z', silver) + face(twin, 32, 34, 0.84) + star,
] as const

// Old deterministic fixtures and saved route identifiers still ask for nine forms.
export const shadowIcons = [
  shadowSpells[0],
  shadowSpells[1],
  face(feline, 32, 33, 0.8) + flare(32, 6, 0.6) + flare(10, 50, 0.5) + flare(54, 50, 0.5),
  shadowSpells[3],
  shadowSpells[4],
  shadowSpells[6],
  shadowSpells[7],
  shadowSpells[9],
  shadowSpells[10],
] as const
