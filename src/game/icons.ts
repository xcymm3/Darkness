const paths = [
  [
    '#ffb331',
    '#f02f36',
    '#912442',
    'M31 3 Q50 16 48 32 L54 24 Q68 49 43 59 Q14 69 7 43 Q4 30 19 18 Q16 30 23 30 Q34 21 31 3Z',
    'M31 54L16 39L26 42L37 21L44 40L36 51L36 39Z',
  ],
  [
    '#9cffff',
    '#198cdb',
    '#27548e',
    'M32 2L48 17L53 41L32 62L11 41L16 17Z',
    'M32 5L26 24L16 19L23 39L32 58L31 34L45 21L38 24Z',
  ],
  [
    '#ffc0ff',
    '#8651e3',
    '#492678',
    'M30 4L56 4L38 25L57 23L13 61L24 36L6 37Z',
    'M31 8L49 7L30 28L45 28L24 47L31 32L15 32Z',
  ],
  [
    '#bafa70',
    '#11986c',
    '#135762',
    'M55 3 Q55 13 58 26 Q61 55 29 56 L15 53L6 60L9 48 Q-2 21 25 14Z',
    'M50 12L30 38L46 32L24 45L13 51L24 37L21 26L29 32Z',
  ],
]
export const symbols = `<svg width="0" height="0"><defs>${paths
  .map(
    ([a, b, c, d, p], i) => `
<linearGradient id="g${i}" x2=".25" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<symbol id="gem${i}" viewBox="0 0 64 64"><path d="${d}" fill="url(#g${i})" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
<path d="${p}" fill="#fffad0"/><path fill="white" d="M19 7L21 13L27 15L21 17L19 23L17 17L11 15L17 13Z"/></symbol>`,
  )
  .join('')}</defs></svg>`
export const gem = (i: number) => `<svg aria-hidden="true" class="gem"><use href="#gem${i}"/></svg>`
export const btn = (label: string, cmd: string, cl = '', off = false, aria = '') =>
  `<button type="button" data-do="${cmd}" class="${cl}" ${off ? 'disabled' : ''} ${aria ? 'aria-label="' + aria + '"' : ''}>${label}</button>`
