import type { Gem } from './state.ts'
import { fireRunes, iceRunes } from './runes-frostfire.ts'
import { voltRunes, windRunes } from './runes-air.ts'
import { poisonRunes, shadowRunes } from './runes-veil.ts'

// Each pair follows the order of the two paths in growth.ts. The border
// and the glyph have separate pivots, so directional marks stay legible.
const schools = [fireRunes, iceRunes, voltRunes, poisonRunes, windRunes, shadowRunes]
const pigment = ['#fb2938','#89dcea','#c8a4ff','#b4d765','#6ee3c5','#b68aff']
const compass = Array.from({length:4}, (_, i) => `<g transform="rotate(${i * 90})">
  <path fill="#ffeed2" d="M0-97L2-83 11-80 2-78 0-70-2-78-11-80-2-82Z"/>
  <path fill="none" stroke="#ffeed2" stroke-width=".9" d="M10-83A84 84 0 0 1 49-68 M68-49A84 84 0 0 1 83-10"/>
  <path d="M13-80Q35-78 52-60Q32-76 13-77ZM74-30L80-10 77-13Z" fill="#ffeed2"/>
  <path fill="currentColor" d="M56-56L66-66 61-57 58-51 54-52 50-48Z"/>
  <path d="M57-68L58-60 67-57 58-56 56-49 55-55 48-57 55-59Z" fill="#ffeed2"/>
</g>`).join('')

const moon = `<g fill="#ffeed2">
  <path d="M-97 0L-124-1-129-5-132-1-156 0-132 1-129 5-124 1Z"/>
  <path d="M-105-11A11 11 0 1 0-105 11Q-117 1-105-11Z"/>
  <path d="M-91-42L-89-36-83-35-89-34-91-27-92-34-97-35-92-36Z"/>
  <circle cx="-95" cy="29" r="1.6"/><circle cx="-103" cy="-23" r=".9"/>
</g>`

const wheel = `<circle r="79" fill="url(#paper-night) #0b0911" stroke="#ffeed2" stroke-width=".9"/>
  <circle r="71" fill="none" opacity=".5" stroke="currentColor" stroke-width=".8"/>
  <g class="sig-dial" fill="none" stroke="currentColor">
    <circle r="75" stroke-dasharray=".9 5.65" stroke-width="2.3"/>
    <circle r="70" stroke-dasharray="34 76" stroke-width="1.7"/>
  </g>
  ${compass}${moon}<g transform="rotate(180)">${moon}</g>`

export function routeInk(g: Gem, side: 0 | 1): string {
  const rune = schools[g.t]![2 * g.quality + side]!
  return `<svg class="route-ink" aria-hidden="true" viewBox="-158 -100 316 200" color="${pigment[g.t]}">
    ${wheel}
    <g class="sig-face">${rune}</g>
  </svg>`
}
