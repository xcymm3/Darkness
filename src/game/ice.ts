import type { Fx } from './battle.ts'
import { arc, fill, glint, type Brush } from './ink.ts'

const tau = Math.PI * 2
const snow = '#fff5da',
  frost = '#b0faff',
  cyan = '#51d7ee',
  blue = '#2d88ad',
  shadow = '#173f60',
  ink = '#07192c'

// Local artwork points right. The two facets share a thin unlit seam.
function crystal(g: Brush, x: number, y: number, length: number, width: number, angle: number, pale = false) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(length / 32, width / 12)
  fill(g, 'M-4 0L6 -6L28 0L6 6Z', pale ? snow : frost)
  fill(g, 'M-2 0L6 -4.8L23 0L6 5Z', shadow)
  fill(g, 'M-2 0L6 -4.8L10 -.4Z', pale ? cyan : blue)
  fill(g, 'M6 -4.8L26 0L10 -.4Z', pale ? snow : cyan)
  fill(g, 'M9 .3L22 .4L6 5Z', pale ? blue : ink)
  fill(g, 'M-2 0L7 .4L6 5Z', pale ? frost : cyan)
  g.restore()
}
function globe(g: Brush, s: number, phase: number) {
  g.save()
  g.scale(s, s)
  fill(g, 'M0 -13L9 -9L13 0L9 9L0 13L-9 9L-13 0L-9 -9Z', snow)
  fill(g, 'M0 -12L8 -8L12 0L8 8L0 12L-8 8L-12 0L-8 -8Z', blue)
  fill(g, 'M-12 0L-8 -8L0 -12L8 -8L-3 -5L-8 6Z', frost)
  fill(g, 'M-8 8L5 5L12 0L8 8L0 12Z', cyan)
  fill(g, 'M-8 -2L-4 -7L5 -7L9 1L3 9L-6 6Z', ink)
  g.rotate(phase)
  glint(g, 0, 0, 7.3)
  glint(g, 0, 0, 3, cyan)
  g.restore()
}

// A broken brushstroke follows the tangent of the two orbiting stones. Draw
// the flecks outside the stroke, away from the snow star at the contact point.
function moonstone(g: Brush, theta: number, now: number, reduced: boolean) {
  if (!reduced) {
    g.save()
    g.scale(1, 0.98 + 0.04 * Math.cos(7 * now))
    fill(
      g,
      'M-5 -3Q-1 -20 -16 -39L-11 -36L-30 -60Q-17 -50 -7 -35L-11 -43Q2 -25 1 -12L4 -17L3 -4Z',
      '#4c757b',
    )
    fill(
      g,
      'M-3 -3Q-2 -25 -19 -46L-10 -34L-14 -42Q-1 -23 1 -5ZM5 -12Q4 -26 -5 -39L1 -32L-3 -41Q7 -29 5 -12ZM-13 -20Q-10 -10 -13 -5L-10 -8ZM-24 -48L-33 -59L-27 -50Z',
      '#84b6bc',
    )
    fill(g, 'M-6 -21L-5 -11L-3 -16ZM6 -25L8 -19L8 -24ZM-16 -38L-21 -40L-22 -44Z', '#cde4dd')
    for (let i = 0; i < 5; i++) {
      const age = (now * 1.14 + i / 5) % 1
      const r = i % 2 ? 12 : -14
      glint(g, r - 18 * age * age, -5 - 47 * age, 3.4 * Math.sin(age * Math.PI), i % 2 ? snow : '#b3dcdd')
    }
    g.restore()
  }
  g.rotate(-theta)
  fill(g, 'M-11 0L-8 -7L-1 -10L6 -9L11 -2L10 4L4 10L-4 10L-9 6Z', snow)
  fill(g, 'M-10 0L-7 -6L-1 -9L5 -8L10 -2L9 3L4 9L-4 9L-8 5Z', '#67959e')
  fill(g, 'M-9 0L-7 -6L-1 -9L5 -8L-1 -6L-7 2ZM0 1L9 -2L8 4L3 8Z', '#abd4d3')
  fill(g, 'M-1 -9L.6 -2L7 -7L2 -.6L10 0L2 .7L8 7L.7 2L0 9L-.8 2L-7 7L-2 .7L-10 0L-2 -.7L-7 -6L-.9 -2Z', snow)
}

// Leave a gap between the trailing edges so the two orbit directions remain visible.
function orbit(g: Brush, v: Fx, now: number, reduced: boolean) {
  const outer = v.r > 80,
    halo = v.ice === 'halo'
  g.rotate(v.theta!)
  if (v.ice === 'twins') return moonstone(g, v.theta!, now, reduced)
  if (outer) g.scale(1, -1)
  g.translate(-v.r, 0)
  const length = halo ? 0.87 : 0.73
  if (!reduced) {
    arc(g, v.r, -length, -0.06, '#54bede55', 1.25)
    arc(g, v.r - 4, -length * 0.68, -0.1, '#c8faffcc', 0.85)
    arc(g, v.r + 3, -length * 0.39, -0.06, cyan, 1.25)
    for (let i = 1; i <= 3; i++) {
      const a = -length * i * 0.29
      const r = v.r + Math.sin(5 * i + now * 8) * 5
      glint(g, Math.cos(a) * r, Math.sin(a) * r, 3.3 - i * 0.57, i % 2 ? frost : snow)
    }
  }
  g.translate(v.r, 0)
  if (halo) {
    if (outer) {
      crystal(g, -1, 0, 24, 10, 0.22, true)
      crystal(g, -4, 0, 15, 7, Math.PI - 0.22)
      glint(g, 0, 0, 6)
    } else {
      fill(g, 'M1 -21L10 -5L1 15L-9 -4Z', cyan)
      fill(g, 'M1 -14L7 -5L1 12L-6 -4Z', ink)
      glint(g, 1, -2, 7)
    }
  } else {
    crystal(g, 0, -9, 27, 15, Math.PI / 2, true)
    glint(g, 0, -1, 5)
  }
}

export function frostCage(g: Brush, x: number, y: number, w: number) {
  g.save()
  g.translate(x, y + w * 0.31)
  g.scale(w / 40, w / 40)
  fill(g, 'M-19 -13L-12 -25L-2 -23L8 -30L19 -15L15 2L-13 3Z', '#65cde443')
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    crystal(g, 12, 0, 22, 8, -1.27)
    crystal(g, 6, 0, 12, 7, -1.55, true)
    g.restore()
  }
  glint(g, 12, -13, 4)
  g.restore()
}

function chips(g: Brush, t: number, n: number, r: number, reduced: boolean) {
  g.globalAlpha *= 1 - t * t
  if (!reduced)
    for (let j = 0; j < n; j++) {
      const a = j * 2.4
      const d = r * (0.25 + 0.75 * t) * (0.66 + 0.3 * Math.cos(j * 31))
      crystal(
        g,
        d * Math.cos(a),
        d * Math.sin(a),
        r * 0.39 * (1 - t) + 2,
        3 * (1 - t) + 1,
        a + t * 2,
        j % 2 === 0,
      )
    }
  glint(g, 0, 0, r * 0.58 * (1 - t), frost)
}

function ring(g: Brush, t: number, filled: boolean, reduced: boolean) {
  const rise = reduced ? 1 : Math.min(1, t * 5)
  g.globalAlpha *= Math.min(1, (1 - t) * 3.6)
  g.beginPath()
  g.arc(0, 0, 96, 0, tau)
  if (!filled) g.arc(0, 0, 48, 0, tau, true)
  g.fillStyle = filled ? '#3dbbe531' : '#2eaec92b'
  g.fill()
  arc(g, 95, 0, tau, cyan, 1.6)
  if (!filled) arc(g, 48, 0, tau, '#b4f7ffbb', 1.1)
  for (let j = 0; j < 12; j++) {
    g.rotate(tau / 12)
    arc(g, 90, 0.032, 0.49, j % 2 ? blue : snow, 1)
    if (filled) {
      if (j % 2) {
        fill(g, 'M8 0L66 -6L88 0L66 6Z', '#226884b0')
        fill(g, 'M20 0L51 -3L44 -14L58 -5L71 -17L67 -5L90 0L67 5L71 17L58 5L44 14L51 3Z', blue)
        fill(g, 'M27 0L66 -2L83 0L66 2Z', frost)
        crystal(g, 72, 0, 24 * rise, 14, 0, true)
      } else {
        crystal(g, 48, 0, 25 * rise, 9, 0)
        glint(g, 90, 0, 5)
      }
    } else {
      // Facets grow outward from the inner limit of the annulus.
      crystal(g, 61, 0, (j % 2 ? 31 : 39) * rise, 16, 0, j % 2 === 0)
      crystal(g, 70, -10, 21 * rise, 8, -0.31)
      crystal(g, 70, 10, 21 * rise, 8, 0.31, true)
      glint(g, 55, 0, 3.7)
    }
  }
  if (!reduced) {
    // Loose frost travels along the illuminated edge as the wall rises.
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + t * 0.43,
        d = 52 + 39 * ((i * 0.38 + t) % 1)
      glint(g, d * Math.cos(a), d * Math.sin(a), 1 + 2.8 * Math.sin(i + t * 4) ** 2, i % 2 ? frost : snow)
    }
  }
  if (filled) {
    arc(g, 35, 0, tau, cyan, 1.2)
    g.rotate(reduced ? 0 : t * 0.35)
    for (let j = 0; j < 6; j++) {
      g.rotate(tau / 6)
      fill(g, 'M86 0L43 74.5L49 63L73 21Z', '#aeebfc99')
      if (!reduced) glint(g, 51 + 10 * Math.sin(31 * j), 20 - 26 * t, 3 + t * 2)
    }
  }
}

function nova(g: Brush, t: number, zero: boolean, reduced: boolean) {
  const grow = reduced ? 1 : 1 - (1 - Math.min(1, t * 1.75)) ** 3
  const r = 32 + 100 * grow
  g.globalAlpha *= Math.min(1, (1 - t) * 2)
  if (zero) {
    g.rotate(-0.16)
    if (!reduced) {
      g.beginPath()
      g.arc(0, 0, r, 0, tau)
      g.arc(0, 0, 36, 0, tau, true)
      g.fillStyle = '#34719a44'
      g.fill()
    }
    for (let j = 0; j < 12; j++) {
      g.rotate(tau / 12)
      fill(g, 'M18 0L43 -5L58 -1L84 -9L68 1L91 5L57 6L43 2Z', '#3895b9a1')
      crystal(g, 38, 0, (j % 2 ? 76 : 105) * grow, 17, 0, j % 2 === 0)
      crystal(g, 52, 12, 47 * grow, 9, 0.32)
      arc(g, r, 0.035, 0.41, j % 2 ? frost : blue, j % 2 ? 1.4 : 2.6)
      if (!reduced) glint(g, r - 4, 0, j % 2 ? 4 : 7, snow)
    }
    arc(g, 36 + 12 * t, 0, tau, frost, 1)
  } else {
    g.rotate(0.24)
    for (let j = 0; j < 6; j++) {
      g.rotate(tau / 6)
      arc(g, r, 0.12, 0.92, '#78e8ff9c', 1.25)
      if (!reduced) {
        arc(g, r * 0.76, 0.34, 0.7, blue, 0.92)
        crystal(g, r * 0.46, r * 0.262, 21 * grow, 8, 0.524, true)
      }
      crystal(g, 34, 0, 99 * grow, 13, 0, true)
      for (const d of [-1, 1]) {
        crystal(g, 56 * grow, d * 3, 29 * grow, 7, d * 0.85)
        crystal(g, 78 * grow, d * 4, 37 * grow, 9, d * 0.81, true)
      }
      glint(g, r, 0, 6)
    }
  }
  if (!reduced)
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        dist = (0.32 + 0.67 * t) * 132
      glint(g, Math.cos(a) * dist, Math.sin(a) * dist, 2 + (i % 4), i % 2 ? cyan : snow)
    }
}

export function iceShard(g: Brush, reduced: boolean) {
  if (!reduced) {
    fill(g, 'M2 0L-44 -5L-23 0L-40 5Z', '#3ea9cfaa')
    glint(g, -24, 3, 3)
  }
  crystal(g, -10, 0, 27, 10, 0, true)
}
function rebound(g: Brush, v: Fx, t: number, reduced: boolean) {
  const dx = v.to!.x - v.x,
    dy = v.to!.y - v.y
  const length = Math.hypot(dx, dy)
  g.rotate(Math.atan2(dy, dx))
  // Both hits are instant. Keep the entire hit line visible under the travelling glint.
  g.globalAlpha *= Math.min(1, (1 - t) * 5)
  g.save()
  g.scale(length / 200, 1)
  fill(g, 'M0 -2L154 -6L200 0L154 6L0 2Z', '#57e9ff56')
  fill(g, 'M0 0L157 -1L200 0L157 1Z', frost)
  if (!reduced) for (let j = 1; j < 7; j++) glint(g, j * 29, 7 * Math.sin(j * 7 + t * 3), 2.4, cyan)
  g.restore()
  g.translate(length * (reduced ? 0.75 : 1 - (1 - t) ** 1.55), 0)
  if (v.ice === 'storm') {
    g.rotate(reduced ? 0 : t * 4.3)
    for (let j = 0; j < 5; j++) {
      g.rotate(tau / 5)
      fill(g, 'M4 -5Q30 -19 10 -29Q19 -28 25 -20L23 -23Q29 -8 7 4Z', cyan)
      crystal(g, 9, -7, 17, 8, -0.98, true)
    }
    globe(g, 0.87, 0)
  } else {
    fill(g, 'M7 -17Q-11 -9 -68 -11L-49 -6L-85 0L-36 4L-58 10Q-14 7 7 17L22 0Z', blue)
    fill(g, 'M-7 -10L-45 -8L-26 -2L-67 0L-26 2L-45 8L-7 10Z', frost)
    globe(g, 1.23, t * 2)
    arc(g, 19, -1.34, 1.34, snow, 1.5)
  }
}

export function iceEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start)
  g.save()
  g.translate(v.x, v.y)
  switch (v.style) {
    case 'snowfall': {
      g.globalAlpha *= Math.min(0.8, (1 - t) * 2)
      const halo = v.ice === 'halo'
      const roll = reduced ? 0 : t
      g.rotate(roll * 0.8)
      // The thin broken ring outlines the actual hit area without hiding enemy attacks.
      for (let i = 0; i < 8; i++) {
        g.rotate(tau / 8)
        arc(g, v.r, 0.08, 0.66, i % 2 ? cyan : snow, 1)
        if (v.spell === 18 || halo) {
          // The mist shears off the outside of the storm. It stays behind
          // characters and does not paint over the witch at the origin.
          g.save()
          g.scale(v.r / 120, v.r / 120)
          fill(g, 'M115 -22Q143 37 64 94L86 66Q77 73 46 86Q97 50 115 -22Z', '#81d9ff32')
          fill(g, 'M112 2Q102 60 68 68L79 52L37 69Q93 39 112 2Z', '#bef2ff38')
          if (!reduced) {
            arc(g, 96, 0.05, 0.44, '#e2fdffab', 1)
            glint(g, 94, 9, 5, frost)
          }
          g.restore()
        }
        if (v.spell === 20) {
          // Crystal sickles travel with the blizzard rather than spawning new hits.
          g.save()
          g.translate(v.r * 0.7, 0)
          g.rotate(roll * 2.1)
          fill(g, 'M-20 -33Q21 -16 5 34L0 16L-9 25L-2 -3Z', cyan)
          fill(g, 'M-18 -30Q12 -11 5 30L-1 -4Z', snow)
          g.restore()
        } else if (halo) {
          arc(g, 60, 0.1, 0.72, blue, 1.4)
          crystal(g, v.r - 26, 0, 21, 9, 0.1, true)
        }
        for (let j = 0; j < (reduced ? 1 : 3); j++) {
          const a = i * 3 + j
          const fall = (roll * 1.4 + a * 0.618) % 1
          const x = (0.17 + ((a * 0.39) % 0.71)) * v.r
          glint(g, x, fall * 40 - 20, 1.5 + 2.2 * Math.sin(fall * Math.PI), j % 2 ? cyan : snow)
        }
      }
      break
    }
    case 'orb':
      orbit(g, v, now, reduced)
      break
    case 'zone':
      if (v.spell !== undefined && v.spell >= 21) iceCourt(g, v.spell, v.r, t, reduced)
      else ring(g, t, v.ice === 'domain', reduced)
      break
    case 'blast':
      if (v.spell === 17) {
        g.globalAlpha *= 0.85
        arc(g, 26 + 74 * t, 0, tau, frost, 2)
        arc(g, 33 + 74 * t, 0, tau, blue, 1)
        g.rotate(-0.28)
      }
      nova(g, t, v.ice === 'zero', reduced)
      break
    case 'returning':
      rebound(g, v, t, reduced)
      break
    case 'chip':
    case 'burst':
    case 'shatter':
      chips(g, t, v.style === 'shatter' ? 12 : 5, v.r, reduced)
  }
  g.restore()
}

// The legendary circle has no central blind spot. Its crystalline border
// stays fixed to the actual radius even when the inward tide is moving.
function iceCourt(g: Brush, spell: number, r: number, t: number, quiet: boolean) {
  const night = spell === 22,
    tide = spell === 23
  const age = quiet ? 0.36 : t
  const rise = Math.min(1, age * 6)
  const n = quiet ? 6 : night ? 8 : 12
  g.globalAlpha *= Math.min(1, (1 - t) * 3)
  g.fillStyle = night ? '#14205383' : '#2682a833'
  g.beginPath()
  g.arc(0, 0, r, 0, tau)
  g.fill()
  arc(g, r, 0, tau, night ? '#9a96ff' : frost, 1.25)
  if (tide) {
    arc(g, r * (1 - 0.74 * age), 0, tau, cyan, 2)
    arc(g, r * (1 - 0.61 * age), 0, tau, snow, 1)
  }
  if (night) {
    g.save()
    g.translate(0, -54 - rise * 9)
    fill(g, 'M9 -22C-9 -12 -7 11 18 11C3 34 -27 11 -20 -8Q-13 -24 9 -22Z', frost)
    glint(g, 7, -3, 8, snow)
    g.restore()
  }
  g.rotate(tide ? -0.9 * age : night ? Math.PI / n : 0.28 * age)
  for (let i = 0; i < n; i++) {
    g.rotate(tau / n)
    const large = i % 2 === 0
    if (tide) {
      fill(g, 'M-10 -79Q-8 -94 35 -84Q10 -82 2 -69L-18 -52Q-6 -65 -10 -79Z', large ? cyan : blue)
      fill(g, 'M-11 -79Q-5 -92 29 -85L6 -82L-2 -77Z', snow)
    } else {
      g.save()
      g.translate(0, -r + 5)
      g.scale(large ? 1 : 0.66, rise * (night ? 1.24 : large ? 1 : 0.64))
      fill(
        g,
        night ? 'M0 -3L13 24L0 52L-12 25Z' : 'M0 -3L13 19L16 9L11 34L0 46L-11 34L-16 9L-13 19Z',
        night ? '#8082ed' : blue,
      )
      fill(g, 'M0 -2L9 20L0 43L-7 19Z', frost)
      fill(g, 'M0 4L6 21L0 40Z', night ? '#5149b7' : cyan)
      fill(g, 'M0 -2L-6 17L0 10L-2 29Z', snow)
      g.restore()
    }
    if (!quiet) {
      glint(g, 0, -89, large ? 6 : 3, snow)
      fill(g, 'M22 -17L37 -35L30 -35L75 -56L41 -38L45 -34Z', '#88e9fa9a')
    }
  }
}
