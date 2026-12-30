import type { Fx, Missile } from './battle.ts'
import { type Brush, tau, outline, fill, arc, glint, burst } from './ink.ts'
const mint = '#74ffda',
  sky = '#54d8ef',
  white = '#f8ffe4',
  teal = '#0f8592'
const barb = 'M-14 -13Q19 -3 4 15Q3 3 -14 -13Z'
function feather(g: Brush, s: number) {
  g.save()
  g.scale(s, s)
  fill(g, 'M-15 11Q-9 -9 15 -11L7 -1H2L4 2L-3 6Z', mint)
  fill(g, 'M-19 12L10 -8L-4 5Z', white)
  g.restore()
}
export function windShot(g: Brush, a: Missile, reduced: boolean) {
  g.rotate(a.theta)
  const flock = a.wind === 'flight',
    storm = a.wind === 'squall'
  if (!reduced) {
    fill(g, 'M-38 -3L-1 -7L4 2L-8 6Z', '#3bcbc872')
    fill(g, 'M-41 2Q-15 1 -4 5Q-22 0 -41 2Z', white)
  }
  if (a.wind === 'wake') {
    feather(g, 1)
    return
  }
  if (storm) {
    fill(g, 'M-19 -8L13 0L-19 8L-6 0Z', sky)
    fill(g, 'M-12 -4L13 0L-12 4L0 0Z', white)
  } else {
    if (flock) {
      g.save()
      g.translate(-7, 1)
      fill(g, barb, sky)
      g.restore()
    }
    outline(g, barb, mint, white)
    fill(g, 'M-11 -11Q9 -1 4 13L1 1Z', teal)
  }
  glint(g, 4, 0, 3, white)
}
function swirl(g: Brush, r: number, a: number, n: number, c: string) {
  g.save()
  g.rotate(a)
  for (let i = 0; i < n; i++) {
    g.rotate(tau / n)
    const a = 5.6 / n
    g.beginPath()
    g.arc(0, 0, r, 0, a)
    for (let j = 7; j >= 0; j--) {
      const u = j / 8,
        radial = r * (0.8 + 0.2 * u)
      g.lineTo(Math.cos(a * u) * radial, Math.sin(a * u) * radial)
    }
    g.lineTo(r * 0.75, -r * 0.15)
    g.lineTo(r * 0.93, r * 0.045)
    g.lineTo(r, 0)
    g.fillStyle = c
    g.fill()
    arc(g, r, 0, a * 0.82, white, 1.2)
    arc(g, r * 1.065, 0.26, a, c, 0.85)
    glint(g, r, 1, 4, white)
  }
  g.restore()
}
export function windShield(g: Brush, x: number, y: number, now: number, reduced: boolean) {
  g.save()
  g.translate(x, y)
  arc(g, 105, 0, tau, '#54e5d991', 1.1)
  g.rotate(reduced ? 0 : now * 2.4)
  for (let i = 0; i < 5; i++) {
    g.rotate(tau / 5)
    arc(g, 102, 0, 0.91, mint, 2)
    g.save()
    g.translate(104, 0)
    g.rotate(Math.PI / 2)
    outline(g, 'M-10 -4L0 -9L10 -4L7 4L0 10L-7 4Z', '#0b2937', white)
    fill(g, 'M0 -6L6 -3L0 7Z', mint)
    g.restore()
  }
  g.restore()
}
export function windEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start),
    clock = reduced ? 0 : now
  const storm = v.wind === 'hurricane',
    wake = v.wind === 'wake'
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= Math.min(1, (1 - t) * 3)
  if (v.style === 'zone' && (storm || v.wind === 'twister')) {
    // The damage center follows each simulated vortex. The tip of the funnel joins it.
    const p = ((v.pulse ?? 0) * tau) / 3
    const phase = clock * 8 + p
    g.globalAlpha *= (storm ? 0.74 : 0.94) * (0.5 + 0.5 * Math.min(1, t * 6))
    arc(g, v.r, p + clock * 3, p + clock * 3 + (storm ? 1.9 : 5.5), mint, 1.5)
    if (storm && v.spell !== undefined) {
      tempest(g, v.spell, v.r, phase, t, reduced)
      g.restore()
      return
    }
    if (v.spell === 52) {
      arc(g, 25, 0, tau, sky, 1.6)
      arc(g, 18, 0, tau, mint, 1.1)
    } else if (v.spell === 53) {
      fill(g, 'M-39 -7L-8 -10L-14 -6L-29 -2ZM-52 -23L-4 -19L-9 -16L-27 -15Z', mint)
      fill(g, 'M-42 -33Q-2 -53 23 -29Q-10 -45 -42 -33Z', white)
    }
    if (storm) g.translate(Math.cos(phase * 0.5 + p * 0.5) * 21, Math.sin(phase * 0.5 + p * 0.5) * 11)
    const h = (storm ? 0.68 : 1) * (0.38 + 0.62 * Math.min(1, t * 6))
    g.scale(h, h)
    fill(g, 'M-33 -50Q-4 -22 0 4Q10 -30 37 -54Z', '#32b7ac5e')
    for (let i = 0; i < 4; i++) {
      g.save()
      g.translate(Math.sin(phase * 0.6 + i) * 4, -i * 14 - 5)
      g.scale(1, 0.39)
      swirl(g, 10 + i * 9, phase + i, 2, i % 2 ? sky : mint)
      g.restore()
    }
  } else if (v.style === 'zone') {
    g.globalAlpha *= 0.85 - 0.45 * t
    g.rotate((v.theta ?? 0) + clock * 2)
    swirl(g, v.r, 0, wake ? 4 : 2, wake ? '#45d7f7a1' : '#6ee9d477')
    for (let i = 0; i < (wake ? 4 : 2); i++) {
      g.rotate(wake ? tau / 4 : Math.PI)
      g.save()
      g.translate(38, 0)
      g.rotate(1.8)
      feather(g, 0.85)
      g.restore()
    }
  } else if (v.style === 'blast') {
    const small = v.r < 100
    g.globalAlpha *= small ? 0.47 : 0.85
    swirl(g, v.r * (0.44 + 0.56 * t), clock * 6, small ? 3 : 5, small ? sky : mint)
    if (!small) arc(g, v.r, 0, tau, sky, 1)
    if (v.spell === 56) {
      g.rotate(-clock * 2)
      for (let i = 0; i < 6; i++) {
        g.rotate(tau / 6)
        fill(g, 'M73 -40L104 -45L110 -12L106 -16L100 26L90 35L89 -13L81 -10Z', '#4ecccc99')
        fill(g, 'M83 -39L102 -44L102 -11L96 -26L90 6L88 -35Z', mint)
      }
    } else if (v.spell === 55) {
      arc(g, 96, 0, tau, white, 1.6)
    }
  } else if (!reduced) {
    // Knockback leaves two short streaks along the clipped path, even at a wall.
    if (v.style === 'impact' && v.to) {
      g.save()
      const dx = v.x - v.to.x, dy = v.y - v.to.y
      g.rotate(Math.atan2(dy, dx))
      g.scale(Math.hypot(dx, dy) * (1 - t) / 30, 1)
      fill(g, 'M-30 -4L-2 -6L1 -3Z M-22 4L-3 1L-4 5Z', mint)
      g.restore()
    }
    g.rotate(v.theta ?? 0)
    burst(g, t, v.r + 8, sky)
    if (v.style === 'block') swirl(g, 14, t * 2, 3, white)
    else fill(g, 'M-17 12Q-1 -6 18 -12Q-2 3 -17 12Z', mint)
  }
  g.restore()
}

// Three real moving centers form a storm. Give each a grounded eye and a
// distinct top silhouette, never displacing or multiplying its damage area.
function tempest(g: Brush, spell: number, r: number, phase: number, t: number, quiet: boolean) {
  const swift = spell === 58,
    split = spell === 59
  const clock = phase * (swift ? 1.48 : 1)
  const rise = quiet ? 1 : Math.min(1, t * 6)
  const h = split ? 62 : swift ? 36 : 48
  arc(g, r, clock * 0.4, clock * 0.4 + 4.7, mint, 1.3)
  g.save()
  g.scale(1, rise)
  const sway = quiet ? 0 : Math.sin(clock * 0.75) * 7
  g.transform(1, 0, sway / h, 1, 0, 0)
  fill(g, 'M-33 -46Q-3 -36 0 2Q8 -34 36 -46L12 -27L20 -48L-12 -39Z', '#11666ca8')
  if (split) {
    fill(g, 'M-27 -64L-3 -36L-11 -41L-4 -8L11 -24L5 -22L23 -70L5 -49L9 -51L0 -28Z', sky)
    fill(g, 'M-32 -65L0 -29L21 -68L2 -39L9 -46L-1 -20Z', white)
  }
  const n = quiet ? 2 : swift ? 3 : 4
  for (let i = 0; i < n; i++) {
    const a = (i + 1) / n
    g.save()
    g.translate(Math.sin(clock + i) * 4, -h * a)
    g.scale(0.35 + 0.65 * a, 0.17 + 0.23 * a)
    g.rotate(clock + 2 * a)
    fill(
      g,
      'M-38 -7Q-17 -47 25 -22L15 -27L26 -13Q-10 -28 -38 -7ZM38 7Q17 47 -25 22L-15 27L-26 13Q10 28 38 7Z',
      mint,
    )
    arc(g, 33, 0.22, 2.57, white, 2)
    if (swift) arc(g, 41, 0.54, 3.75, sky, 1.8)
    g.restore()
  }
  g.translate(0, -h)
  if (!split) {
    if (swift) {
      for (const side of [-1, 1]) {
        g.scale(side, 1)
        fill(g, 'M2 0Q14 -20 24 0Q17 20 2 0ZM9 0Q15 8 19 0Q15 -8 9 0Z', white)
      }
    } else {
      fill(g, 'M-22 0Q0 -20 22 0Q0 20 -22 0Z', teal)
      fill(g, 'M-14 0Q0 -12 14 0Q0 12 -14 0Z', mint)
      glint(g, 0, 0, 12, white)
    }
  }
  g.restore()
}
