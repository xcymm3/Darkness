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

const corner = '<path d="M0 49L1 22 3 26 3 17 5 18 6 12 15 5 25 2 22 5 39 1 57 2 29 7 24 6 17 10 13 15 14 12 8 17 5 29 4 27 2 36ZM8 34Q11 7 36 8L25 11 20 15 21 12 14 18 15 20 12 21ZM13 8L9 9 3 16Z"/>'
export const deckEdge = `<svg aria-hidden="true" class="deck-edge" viewBox="0 0 250 470" preserveAspectRatio="none" fill="currentColor">
 <path fill="var(--paper)" d="M29 4Q101 2 222 5Q247 8 246 36L247 432Q244 466 222 466L33 466Q5 465 4 437L4 38Q5 6 29 4Z"/>
 <path fill="none" stroke="currentColor" stroke-width="4.6" d="M36 5Q100 2 216 5Q246 6 245 37L246 428Q246 466 214 465L36 466Q2 464 5 430L4 162 5 41Q4 8 36 5Z"/>
 <path d="M31 6L54 1 68 3 67 1 96 4 91 2 157 2 162 4 188 1 230 5 179 6 185 5 109 6 112 8 101 6 69 7 63 6ZM5 55L2 39 4 61 0 116 3 113 1 144 4 158 2 184 6 236 5 253 8 227 4 201 5 194 6 201 8 90 5 99ZM3 287L0 359 3 340 2 412 5 426 7 385 5 381 9 327 5 334ZM248 42L245 96 247 134 241 186 244 181 244 227 249 157 248 159 250 111 248 91ZM246 208L242 313 244 302 242 391 245 365 248 387 247 317 250 302ZM19 462L48 469 65 467 83 469 121 465 122 468 151 466 138 469 223 465 176 462 147 463 134 461 74 465Z"/>
 ${corner}<g transform="translate(250 0) scale(-1 1)">${corner}</g><g transform="translate(0 470) scale(1 -1)">${corner}</g><g transform="translate(250 470) scale(-1)">${corner}</g>
</svg>`

// Keep rays above and below the engraving, even when two gold cards
// are adjacent. The two fans share a silhouette to mimic a printed block.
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
