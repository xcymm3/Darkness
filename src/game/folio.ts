// Cut ornaments shared by the two moonlit choice screens. No text or hit
// targets are part of a drawing, so labels can still grow with the UI scale.
const sparks = '<i></i>'.repeat(4)
export const watchers = `<div aria-hidden="true" class="watchers">${sparks}</div>`
export const fallenLeaves = `<div aria-hidden="true" class="windfall">${'<i></i>'.repeat(7)}</div>`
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
