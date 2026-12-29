import { livingIcon } from './living-icons.ts'
import { spellArt, spellIndex } from './spell-art.ts'
import { coinIcon } from './coins.ts'
import { fireIcons } from './fire-icons.ts'
import { iceIcons } from './ice-icons.ts'
import { voltIcons } from './volt-icons.ts'
import { poisonIcons, windIcons, shadowIcons } from './sigils.ts'
import {
  poisonForm,
  windForm,
  shadowForm,
  poisonForms,
  windForms,
  shadowForms,
  voltForm,
  voltForms,
  fireForm,
  fireForms,
  iceForm,
  iceForms,
  type Gem,
} from './state.ts'

// These same marks appear on the reels, in the vault and on the combat HUD.
const glyphs = [
  ...Array.from({ length: 6 }, (_, t) => spellArt(12 * t)),
  '<path fill="#ffce62" stroke="#fff6d4" stroke-width="2" d="M32 3L38 21L56 8L43 26L62 32L43 38L56 56L38 43L32 62L26 43L8 56L21 38L2 32L21 26L8 8L26 21Z"/><path fill="#813419" d="M32 18L38 32L32 46L26 32Z"/>',
  '<path fill="#774554" stroke="#dc8994" stroke-width="2" d="M25 5L5 25V39L25 59L32 38L21 32L34 5ZM43 7L31 29L42 33L31 59H41L59 39V25Z"/>',
  '<path fill="#c9939d" d="M14 42C-12 0 76 -9 50 42L43 46V55H37V48H34V55H30V48H27V55H21V46Z"/><path fill="#250c1c" d="M13 24L29 31C24 42 13 39 13 24ZM51 24L35 31C40 42 51 39 51 24ZM32 35L36 43H28Z"/>',
  coinIcon,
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
      ['poison', poisonForms, poisonIcons],
      ['wind', windForms, windIcons],
      ['shadow', shadowForms, shadowIcons],
    ] as const
  )
    .map(([prefix, forms, icons]) =>
      icons
        .slice(1)
        .map((shape, i) => `<symbol id="${prefix}-${forms[i + 1]}" viewBox="0 0 64 64">${shape}</symbol>`)
        .join(''),
    )
    .join('') +
  Array.from({ length: 72 }, (_, i) =>
    i % 12 === 0 ? '' : `<symbol id="spell-${i}" viewBox="0 0 64 64">${spellArt(i)}</symbol>`,
  ).join('') +
  '</defs></svg>'
export function gem(item: number | Gem, cl = 'gem') {
  const t = typeof item === 'number' ? item : item.t
  let key = 'gem' + t
  const spell = typeof item === 'number' ? undefined : spellIndex(item)
  if (spell !== undefined) {
    if (spell % 12 !== 0) key = 'spell-' + spell
  } else if (typeof item !== 'number' && item.route >= 0) {
    if (t === 0) key = 'fire-' + fireForm(item)
    if (t === 1) key = 'ice-' + iceForm(item)
    if (t === 2) key = 'volt-' + voltForm(item)
    if (t === 3) key = 'poison-' + poisonForm(item)
    if (t === 4) key = 'wind-' + windForm(item)
    if (t === 5) key = 'shadow-' + shadowForm(item)
  }
  return `<svg aria-hidden="true" class="${cl}" viewBox="0 0 64 64">${livingIcon(t, key)}</svg>`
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
  W6: 20,
  W7: 18,
  W8: 21,
  W9: 5,
  W10: 23,
  E6: 9,
  E7: 12,
  E8: 19,
  E9: 22,
  E10: 31,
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
