// Each silhouette doubles as a small identification mark on a 32px socket.
const gold = '#ffcc45',
  white = '#fffae2',
  lilac = '#cca1ff',
  ink = '#251738',
  amber = '#f18a24'
const cut = (d: string, color = gold) => `<path fill="${color}" d="${d}"/>`
const spin = (shape: string, a: number) => `<g transform="rotate(${a} 32 32)">${shape}</g>`
const star = (x: number, y: number, s: number, color = white) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${cut('M0 -11L3 -3L10 0L3 3L0 11L-3 3L-10 0L-3 -3Z', color)}</g>`
const spear = cut('M27 24L32 1L37 24L32 20ZM29 25L32 22L35 25L32 52Z') + cut('M32 3L32 19L29 21Z', white)
const eye =
  cut('M2 27Q32 -6 62 27Q32 57 2 27Z', lilac) +
  cut('M9 27Q32 4 55 27Q32 48 9 27Z', ink) +
  star(32, 26, 1.4)
const fork =
  cut('M28 5L53 3L35 26L54 22L12 62L25 35L8 39Z') +
  cut('M28 5L53 3L21 29L30 14L15 31Z', white) +
  cut('M12 62L35 33L26 35L54 22Z', amber)
const ring = (x: number, y: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="9" stroke="${color}" stroke-width="5" fill="${ink}"/>` +
  star(x, y, 0.52)
export const voltIcons = [
  fork + star(52, 45, 0.77),
  spin(spear, -44) + spin(spear, 44) + spear + star(32, 49, 1.18),
  Array.from({ length: 7 }, (_, i) =>
    spin(
      cut('M26 19L32 1L38 19L32 15Z', i % 2 ? lilac : gold) + cut('M32 12L34 22H30Z', white),
      (i * 360) / 7,
    ),
  ).join('') + star(32, 32, 1.1),
  spin(
    cut('M26 58L26 20L18 25L32 1L46 25L38 20V58L32 53Z') +
      cut('M32 3L35 38L32 62L29 38Z', white) +
      cut('M12 20Q1 38 24 49L23 41Q10 37 12 20ZM52 20Q63 38 40 49L41 41Q54 37 52 20Z', amber),
    40,
  ),
  spin(
    cut('M7 52L12 6L22 34ZM57 52L52 6L42 34Z', lilac) +
      cut('M32 1L42 26L36 22L39 57L32 63L25 57L28 22L22 26Z') +
      cut('M32 7L35 39L32 57L29 39Z', ink) +
      star(32, 37, 1.5),
    40,
  ),
  cut('M7 44L39 12L35 30L55 9L46 35L25 48L28 31L12 53Z') + ring(13, 48, gold) + ring(51, 14, white),
  cut('M1 32Q8 1 32 24Q56 1 63 32Q55 63 32 40Q9 63 1 32Z', lilac) +
    cut('M10 32Q13 19 26 32Q13 45 10 32ZM38 32Q51 19 54 32Q51 45 38 32Z', ink) +
    cut('M33 4L21 34H31L27 60L45 27H35L43 4Z') +
    star(32, 30, 0.76),
  cut('M24 3H50L33 23L48 21L22 52L28 32H13Z') +
    cut('M24 3H50L21 25Z', white) +
    cut('M13 37Q-10 54 32 56Q70 53 51 37Q79 59 31 62Q-14 57 13 37Z', amber) +
    star(42, 46, 0.8),
  cut('M12 2L27 10L8 15ZM52 2L37 10L56 15ZM18 35L28 61L32 55L36 61L46 35Z') +
    eye +
    cut('M32 62L25 41L32 45L39 41Z', white),
] as const
