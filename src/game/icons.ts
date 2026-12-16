// These same marks appear on the reels, in the vault and on the combat HUD.
const glyphs = [
  '<path fill="#e51018" d="M32 1Q43 8 39 25Q52 19 49 12Q63 32 51 47Q47 55 32 62Q-2 49 13 25L15 36Q18 27 25 20Q33 13 32 1Z"/><path d="M23 51Q16 41 31 28L29 40Q35 37 40 31Q46 47 30 54L34 43Z" fill="#38070b"/>',
  '<path fill="#fbedd3" d="M32 1L51 28L32 63L13 28Z"/><path fill="#327879" d="M32 4V40L16 28ZM34 41L49 28L33 59Z"/><path fill="#031417" d="M33 6L41 31L34 37ZM17 31L30 42V57Z"/>',
  '<path fill="#fff0d3" d="M31 3L56 4L37 25L57 21L9 62L26 35L6 39Z"/><path fill="#548583" d="M27 23L47 9L34 24L37 16Z"/>',
  '<path fill="#80b8ae" d="M4 60L13 47Q4 30 24 19L23 27L31 15L43 11L40 19L48 9L57 4L55 29L49 33L55 34Q47 56 18 50L8 62Z"/><path fill="none" stroke="#061516" stroke-width="2.5" d="M13 53L48 16M23 43L21 32M25 40L42 38M35 30L34 24M35 29L45 28"/>',
  '<g fill="none" stroke="currentColor" stroke-width="3"><circle cx="32" cy="32" r="27"/><circle cx="32" cy="32" r="21"/><path d="M32 9L38 26L55 32L38 38L32 55L26 38L9 32L26 26Z"/></g>',
  '<path d="M9 28V56H55V28M4 26L12 7H52L60 26Q54 37 46 26Q39 37 32 26Q25 37 18 26Q10 37 4 26ZM18 26L22 7M32 8V26M46 26L42 7M25 56V40H39V56" stroke="currentColor" stroke-width="4" fill="none"/>',
  '<path fill="currentColor" d="M6 54L36 23L41 29L12 60ZM24 15L35 4L59 28L48 39ZM7 11L53 58L58 53L12 7Z"/>',
  '<path fill="currentColor" d="M32 1L38 24L61 31L38 37L32 62L25 37L2 31L25 24ZM7 6L23 18L17 23ZM57 6L47 23L41 18ZM8 56L18 40L23 46ZM56 56L41 46L47 41Z"/>',
]
export const symbols =
  '<svg width="0" height="0"><defs>' +
  glyphs.map((shape, i) => `<symbol id="gem${i}" viewBox="0 0 64 64">${shape}</symbol>`).join('') +
  '</defs></svg>'
export const gem = (i: number, cl = 'gem') =>
  `<svg aria-hidden="true" class="${cl}"><use href="#gem${i}"/></svg>`
const seals = [
  'L1',
  'L2',
  'L3',
  'L4',
  'L5',
  'L6',
  'L7',
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'E1',
  'E2',
  'E3',
  'E4',
  'E5',
  'Q1',
  'Q2',
  'Q3',
  'Q4',
  'Q5',
  'M1',
  'M2',
  'M3',
  'M4',
  'M5',
  'R1',
  'R2',
  'R3',
  'R4',
  'R5',
]
export function boostArt(id: string) {
  const n = seals.indexOf(id)
  return `<i aria-hidden="true" class="boost-art" style="background-position:${((n % 8) * 100) / 7}% ${(Math.floor(n / 8) * 100) / 3}%"></i>`
}
export const phases = `<svg class="phases" aria-hidden="true" viewBox="0 0 320 40" fill="currentColor">
<path d="M0 20H87M233 20H320" stroke="currentColor"/>
<path d="M40 12L43 18L52 20L43 22L40 28L37 22L28 20L37 18Z M280 12L283 18L292 20L283 22L280 28L277 22L268 20L277 18Z"/>
<g><path d="M114 10A10 10 0 1 0 114 30Q99 20 114 10 M137 7A13 13 0 0 0 137 33Z"/></g>
<path d="M206 10A10 10 0 1 1 206 30Q221 20 206 10 M183 7A13 13 0 0 1 183 33Z"/>
<circle cx="160" cy="20" r="14" fill="#d71021"/><path d="M160 8L162 18L170 20L162 22L160 32L158 22L150 20L158 18Z"/></svg>`
export const btn = (label: string, cmd: string, cl = '', off = false, aria = '') =>
  `<button type="button" data-do="${cmd}" class="${cl}" ${off ? 'disabled' : ''} ${aria ? 'aria-label="' + aria + '"' : ''}>${label}</button>`
