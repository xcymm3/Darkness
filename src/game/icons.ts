import { fireIcons } from './fire-icons.ts'
import { iceIcons } from './ice-icons.ts'
import { voltIcons } from './volt-icons.ts'
import { voltForm, voltForms, fireForm, fireForms, iceForm, iceForms, type Gem } from './state.ts'

// These same marks appear on the reels, in the vault and on the combat HUD.
const glyphs = [
  fireIcons[0]!,
  iceIcons[0],
  voltIcons[0],
  '<path fill="#80b8ae" d="M4 60L13 47Q4 30 24 19L23 27L31 15L43 11L40 19L48 9L57 4L55 29L49 33L55 34Q47 56 18 50L8 62Z"/><path fill="none" stroke="#061516" stroke-width="2.5" d="M13 53L48 16M23 43L21 32M25 40L42 38M35 30L34 24M35 29L45 28"/>',
  '<path d="M4 20H34Q41 20 40 14T30 13L25 11C28 -3 51 2 47 17Q45 26 33 26H11ZM2 30H49Q56 30 54 24L53 20Q65 24 59 32Q57 37 47 37H9ZM11 41H34C53 41 48 66 31 60L24 53Q42 56 37 49Q36 47 31 47H20Z" fill="#72d7da"/>',
  '<path d="M41 4C6 3 -4 49 28 60Q46 65 59 44Q40 52 29 33Q23 17 41 4Z" fill="#c5a4eb"/><path fill="#fff1db" d="M46 11L49 23L60 27L49 30L46 41L43 30L33 27L43 23Z"/>',
  '<path fill="#ffce62" stroke="#fff6d4" stroke-width="2" d="M32 3L38 21L56 8L43 26L62 32L43 38L56 56L38 43L32 62L26 43L8 56L21 38L2 32L21 26L8 8L26 21Z"/><path fill="#813419" d="M32 18L38 32L32 46L26 32Z"/>',
  '<path fill="#774554" stroke="#dc8994" stroke-width="2" d="M25 5L5 25V39L25 59L32 38L21 32L34 5ZM43 7L31 29L42 33L31 59H41L59 39V25Z"/>',
  '<path fill="#c9939d" d="M14 42C-12 0 76 -9 50 42L43 46V55H37V48H34V55H30V48H27V55H21V46Z"/><path fill="#250c1c" d="M13 24L29 31C24 42 13 39 13 24ZM51 24L35 31C40 42 51 39 51 24ZM32 35L36 43H28Z"/>',
  '<g fill="none" stroke="currentColor" stroke-width="3"><circle cx="32" cy="32" r="27"/><circle cx="32" cy="32" r="21"/><path d="M32 9L38 26L55 32L38 38L32 55L26 38L9 32L26 26Z"/></g>',
  '<path d="M9 28V56H55V28M4 26L12 7H52L60 26Q54 37 46 26Q39 37 32 26Q25 37 18 26Q10 37 4 26ZM18 26L22 7M32 8V26M46 26L42 7M25 56V40H39V56" stroke="currentColor" stroke-width="4" fill="none"/>',
  '<path fill="currentColor" d="M6 54L36 23L41 29L12 60ZM24 15L35 4L59 28L48 39ZM7 11L53 58L58 53L12 7Z"/>',
  '<path fill="currentColor" d="M32 1L38 24L61 31L38 37L32 62L25 37L2 31L25 24ZM7 6L23 18L17 23ZM57 6L47 23L41 18ZM8 56L18 40L23 46ZM56 56L41 46L47 41Z"/>',
]
export const symbols =
  '<svg width="0" height="0"><defs>' +
  glyphs.map((shape, i) => `<symbol id="gem${i}" viewBox="0 0 64 64">${shape}</symbol>`).join('') +
  (
    [
      ['fire', fireForms, fireIcons],
      ['ice', iceForms, iceIcons],
      ['volt', voltForms, voltIcons],
    ] as const
  )
    .map(([prefix, forms, icons]) =>
      icons
        .slice(1)
        .map((shape, i) => `<symbol id="${prefix}-${forms[i + 1]}" viewBox="0 0 64 64">${shape}</symbol>`)
        .join(''),
    )
    .join('') +
  '</defs></svg>'
export function gem(item: number | Gem, cl = 'gem') {
  const t = typeof item === 'number' ? item : item.t
  let key = 'gem' + t
  if (typeof item !== 'number' && item.route >= 0) {
    if (t === 0) key = 'fire-' + fireForm(item)
    if (t === 1) key = 'ice-' + iceForm(item)
    if (t === 2) key = 'volt-' + voltForm(item)
  }
  return `<svg aria-hidden="true" class="${cl}"><use href="#${key}"/></svg>`
}
// Positions on the shared 8 × 4 illustration sheet.
const seals: Record<string, number> = {
  W1: 17,
  W2: 3,
  W3: 0,
  W4: 10,
  W5: 29,
  E1: 14,
  E2: 15,
  E3: 13,
  E4: 16,
  E5: 30,
  Q1: 20,
  Q2: 18,
  Q3: 21,
  Q4: 5,
  Q5: 23,
}
export function boostArt(id: string) {
  const n = seals[id]!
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
