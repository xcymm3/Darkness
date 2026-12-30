// Cut ornaments shared by the two moonlit choice screens. No text or hit
// targets are part of a drawing, so labels can still grow with the UI scale.
const sparks = '<i></i>'.repeat(4)
export const watchers = `<div aria-hidden="true" class="watchers">${sparks}</div>`
export const fallenLeaves = `<div aria-hidden="true" class="windfall">${'<i></i>'.repeat(7)}</div>`
export const starChart = `<svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor">
  <path d="M5 15 18 5 31 13 26 28 10 30Z M10 30 18 16 31 13 M18 5 18 16 26 28" fill="none" stroke="currentColor" stroke-width="1.5"/>
  <path d="M18 0 20 4 24 5 20 7 18 10 16 7 13 5 16 4ZM5 10 7 14 10 15 7 17 5 20 4 17 0 15 4 14ZM31 8 33 12 36 13 33 15 31 19 30 15 26 13 30 12ZM10 25 12 29 15 30 12 32 10 36 8 32 5 30 8 29ZM26 24 30 28 26 32 22 28Z"/>
  <path fill="var(--paper)" d="M18 8 20 14 26 16 20 18 18 24 16 18 10 16 16 14Z"/>
</svg>`
export const journal = `<svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor">
  <path d="M1 8 4 9 4 26Q11 25 18 30 25 25 32 26L32 9 35 8 35 30Q26 28 18 33 10 28 1 30Z"/>
  <path d="M6 4Q13 4 17 8L17 27Q13 24 6 24ZM30 4Q23 4 19 8L19 27Q23 24 30 24Z"/>
  <path fill="var(--ink)" d="M11 9 12 14 16 16 12 17 11 22 10 17 7 15 10 14ZM21 12 28 9 28 11 21 14ZM21 16 28 13 28 15 21 18Z"/>
  <path fill="#ef3547" d="M23 18 28 17 28 33 25 30 23 34Z"/>
</svg>`
export const nightGarden = `<div aria-hidden="true" class="portrait">
  <i class="pin-star"></i><i class="pin-star"></i><i class="pin-star"></i>
  <i class="blink"></i><i class="blink"></i><i class="blink"></i>
  </div><div aria-hidden="true" class="briar"><i></i><i></i></div>${fallenLeaves}`
export const moons = `<svg aria-hidden="true" viewBox="-90 -18 180 36" fill="currentColor" class="title-moons">
 <path d="M-73-15a15 15 0 1 0 0 30q-18-15 0-30m37 0a16 16 0 1 0 0 30q-12-15 0-30M73-15a15 15 0 1 1 0 30q18-15 0-30m-37 0a16 16 0 1 1 0 30q12-15 0-30"/>
 <circle r="16" fill="#ef2736"/></svg>`

export const rule = `<svg aria-hidden="true" class="leaf-rule" viewBox="-90 -9 180 18" fill="currentColor">
  <path d="M-90 1L-65-1-70 0-32-1.4 -28-1-18-1.2-11 0-20 1-61 .6-47 1.8ZM0-9Q1-1 10 0 1 1 0 9-1 1-10 0-1-1 0-9M89 0L75-.9 76-.5 24-1.4 12 0 30 1 28 .4 61 1.5 60 .7Z"/>
</svg>`

const rays = Array.from({ length: 21 }, (_, i) => {
  const x = 125 + (i - 10) * 8
  const tip = i === 10 ? 0 : 8 + (i * 17) % 30
  return `M${x - 6} 51L${125 + (i - 10) * 11} ${tip} ${x + 5} 51Z`
}).join('')
export const flare = `<svg class="flare" aria-hidden="true" viewBox="0 0 250 550" preserveAspectRatio="none" fill="currentColor">
  <path d="${rays}"/><path d="${rays}" transform="translate(250 550) rotate(180)"/>
</svg>`

export const orbit = `<svg aria-hidden="true" class="branch-orbit" viewBox="-60 -60 120 120" fill="currentColor">
 <path fill="none" stroke="currentColor" stroke-width="1.1" d="M-42 0L0-42 42 0 0 42Z"/>
 <path d="M0-57L4-42 0-35-4-42ZM0 57L4 42 0 35-4 42ZM-57 0L-42 4-35 0-42-4ZM57 0L42 4 35 0 42-4Z"/>
</svg>`
