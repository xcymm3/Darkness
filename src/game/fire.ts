import type { FireForm } from './state.ts'
import type { Fx } from './battle.ts'

// Ink-cut silhouettes. All distances are in game units, so the edge stays sharp at any DPR.
type Brush = CanvasRenderingContext2D
const bone = '#ffefd1',
  heat = '#ff9966',
  red = '#f32b32',
  dark = '#880e28',
  ink = '#1b0b18'
const tau = Math.PI * 2
const paths = new Map<string, Path2D>()
function fill(g: Brush, d: string, color: string) {
  let path = paths.get(d)
  if (!path) {
    path = new Path2D(d)
    paths.set(d, path)
  }
  g.fillStyle = color
  g.fill(path)
}
function arc(g: Brush, r: number, start: number, end: number, color: string, width: number) {
  g.beginPath()
  g.arc(0, 0, r, start, end)
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke()
}
function glint(g: Brush, x: number, y: number, r: number, color = bone) {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  fill(g, 'M-0.8 0L-.16 -.15L0 -1.2L.16 -.15L.8 0L.16 .15L0 1.2L-.16 .15Z', color)
  g.restore()
}
function flecks(g: Brush, t: number, r: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.36,
      d = r * (0.24 + 0.76 * t) * (0.72 + 0.46 * Math.sin(i * 32 + 1) ** 2)
    g.save()
    g.rotate(a)
    g.translate(d, 0)
    g.scale((1.3 - t) * r * 0.11, (1.1 - t) * 1.9)
    fill(g, 'M-1 0L.4 -1L1.2 0L.2 .9Z', i % 3 ? red : bone)
    g.restore()
  }
}
// A black pocket inside each white-hot barb keeps the flame distinct from enemy bullets.
function plume(g: Brush, length: number, width: number, phase: number) {
  g.save()
  g.scale(length / 65, width / 13)
  g.transform(1, 0.038 * Math.sin(phase), 0, 1, 0, 0)
  fill(
    g,
    'M7 5Q-4 17 -30 8L-24 12Q-46 10 -61 0L-47 3L-65 -6Q-43 2 -34 -3L-44 -9L-16 -5L-26 -12Q-5 -13 7 -4Z',
    dark,
  )
  g.scale(0.9 + 0.11 * Math.sin(phase * 1.34), 1)
  fill(
    g,
    'M6 5Q-7 15 -24 6L-20 10Q-33 9 -43 4L-34 5Q-39 1 -56 -2Q-33 0 -28 -4L-33 -9Q-17 -3 -15 -6L-22 -12Q-1 -10 6 -4Z',
    red,
  )
  fill(g, 'M4 -5Q-3 -10 -14 -8L-9 -4Q-23 -7 -29 -5L-22 -2Q-26 0 -40 1Q-28 6 -11 3L-17 8Q0 10 4 4Z', heat)
  fill(g, 'M5 -3Q-5 -6 -17 -4L-10 -1L-29 2L-9 3L-12 6Q0 8 6 3Z', bone)
  fill(g, 'M0 -1L-8 -3L-5 0L-17 2L0 2Z', red)
  g.restore()
}

export function fireShot(g: Brush, form: FireForm, time: number, reduced: boolean) {
  const heavy = form === 'burst' || form === 'chain',
    crown = form === 'chain'
  const phase = reduced ? 0 : time * 21
  const scale = heavy ? 1.25 : form === 'triple' ? 0.85 : form === 'salvo' ? 0.74 : 1
  g.save()
  g.scale(scale, scale)
  plume(g, reduced ? 25 : form === 'salvo' ? 76 : 55, heavy ? 10 : 9, phase)
  if (!reduced)
    for (let i = 0; i < 5; i++) {
      const t = (time * 3.2 + i * 0.199) % 1
      glint(
        g,
        -11 - t * 47,
        Math.sin(i * 17 + phase * 0.21) * (7 + t * 6),
        (0.4 + 1 - t) * (i % 2 ? 1.4 : 2),
        i % 2 ? red : bone,
      )
    }
  if (heavy) {
    g.rotate(phase * 0.18)
    fill(g, 'M-12 0L-6 -5L-3 -14L3 -8L11 -8L9 -1L14 4L5 7L2 13L-3 8L-11 8Z', red)
    fill(g, 'M-9 -3L-1 -9L7 -6L9 2L3 8L-6 7Z', ink)
    arc(g, 8.8, -2.5, 1.6, bone, 1.3)
    if (crown)
      for (let i = 0; i < 3; i++) {
        g.rotate(tau / 3)
        arc(g, 11.7, 0.12, 1.54, heat, 1.05)
        glint(g, 12, 0, 3.2)
      }
    glint(g, 0, 0, 6.5)
  } else {
    fill(g, 'M-8 -8Q7 -12 10 0Q7 12 -8 7Q-2 5 -11 0Q-5 -3 -8 -8Z', red)
    fill(g, 'M-12 -6Q6 -10 8 0Q6 9 -9 6L-4 3L-14 2L-2 -2Z', bone)
    fill(g, 'M-4 -4A5.6 5.6 0 1 0 4 -4Q2 2 -4 -4Z', ink)
    glint(g, 1, 0, 2.65, heat)
    if (form === 'salvo') fill(g, 'M-15 -6Q10 -12 18 0Q12 10 -12 8Q20 5 5 -5Z', bone)
  }
  g.restore()
}

export function burning(g: Brush, x: number, y: number, phase: number) {
  g.save()
  g.translate(x, y)
  g.scale(1, 1 + 0.13 * Math.sin(phase))
  fill(g, 'M0 5Q-7 2 -3 -4L-2 -1Q1 -4 0 -8Q9 2 0 5Z', red)
  fill(g, 'M0 4Q-3 2 1 -3Q4 2 0 4Z', bone)
  g.restore()
}

// The cone reaches the same 155 units and half-angle as the spell's hit test.
function breath(
  g: Brush,
  theta: number,
  r: number,
  t: number,
  now: number,
  spin: boolean,
  reduced: boolean,
) {
  const phase = reduced ? 0 : now * 17
  const half = Math.acos(0.83)
  g.rotate(theta)
  g.globalAlpha = (1 - t * t) * (reduced ? 0.5 : spin ? 0.74 : 0.92)
  g.beginPath()
  g.arc(0, 0, r, -half, half)
  g.lineTo(0, 0)
  g.fillStyle = '#ed284223'
  g.fill()
  g.save()
  for (const d of [-1, 1]) {
    g.save()
    g.scale(1, d)
    g.rotate(half)
    fill(g, 'M12 0L128 -1L152 0L104 -5L118 -8L74 -5Z', spin ? heat : red)
    g.restore()
  }
  for (let i = -2; i <= 2; i++) {
    g.save()
    const a = i * 0.215 + 0.033 * Math.sin(phase + i * 83)
    g.rotate(a)
    const len = r * (0.92 + 0.08 * Math.sin(i * 19 + phase) - 0.055 * Math.abs(i))
    g.translate(10, 0)
    g.scale((len - 10) / 140, i % 2 ? -1 : 1)
    // Each tongue splits into a hooked tip and a shorter white core.
    g.transform(1, 0.07 * Math.sin(phase * 0.65 + i * 3), 0, 1, 0, 0)
    fill(
      g,
      'M0 0Q40 -4 60 -16L54 -8C85 -19 94 -30 125 -20Q106 -21 103 -14L115 -14Q108 0 140 -3Q118 13 97 7Q111 12 118 26Q91 13 61 13L69 19Q43 7 0 5Z',
      dark,
    )
    fill(
      g,
      'M0 1Q45 -1 83 -16L74 -9Q93 -20 113 -18Q90 -9 109 -4L101 0Q117 7 143 -6Q135 6 109 9L91 5L106 16Q75 8 47 9L54 13Z',
      red,
    )
    fill(g, 'M0 0Q34 5 90 -11Q71 -3 89 -2L80 1Q92 5 114 5C78 14 75 3 60 5L63 9Z', heat)
    fill(g, 'M0 0Q40 2 71 -5L61 0L79 4Q50 1 37 6Z', bone)
    g.restore()
    if (!reduced) {
      const progress = (now * 2.45 + i * 0.37 + 4) % 1
      glint(
        g,
        Math.cos(a) * r * progress,
        Math.sin(a) * r * progress,
        (1.35 - progress) * 3,
        i % 2 ? bone : red,
      )
    }
  }
  g.restore()
  if (spin) {
    g.rotate(0.55)
    for (let j = 0; j < 3; j++) {
      g.scale(0.84, 0.84)
      fill(g, 'M154 3Q162 -87 80 -135L100 -109Q33 -138 -16 -129Q142 -108 154 3Z', j % 2 ? red : heat)
      fill(g, 'M145 -28Q144 -79 93 -112Q128 -77 145 -28Z', bone)
      glint(g, 135, -46, 5)
    }
  }
}

function impact(g: Brush, r: number, t: number, chain: boolean, reduced: boolean) {
  const swell = 0.38 + 0.62 * (1 - (1 - t) ** 3)
  g.globalAlpha = 1 - t * t
  if (!reduced) flecks(g, t, r, chain ? 14 : 9)
  g.scale((swell * r) / 60, (swell * r) / 60)
  for (let i = 0; i < (chain ? 6 : 4); i++) {
    g.rotate(tau / (chain ? 6 : 4))
    fill(
      g,
      'M-1 -59Q38 -60 56 -20L43 -36L49 -21Q32 -48 13 -46L27 -42L10 -44L-15 -31L4 -51L-11 -48L3 -55Z',
      i % 2 ? red : dark,
    )
    fill(g, 'M-3 -60Q26 -60 42 -41L26 -49L28 -46L6 -54L-8 -53L3 -57Z', i % 2 ? bone : heat)
    if (chain) {
      glint(g, 0, -53, 7)
      fill(g, 'M-1 -20L-7 -31L3 -41L1 -32L7 -32Z', heat)
    }
  }
  if (t < 0.64) {
    g.scale(1 - t, 1 - t)
    fill(
      g,
      'M0 -50L7 -12L33 -29L17 -6L49 0L11 8L27 31L6 14L-2 49L-8 12L-35 28L-15 5L-45 -3L-14 -7L-26 -28L-6 -12Z',
      red,
    )
    glint(g, 0, 0, 32)
    glint(g, 0, 0, 15, ink)
  }
}

// Rendered underneath actors and enemy telegraphs. No visual is a source of damage.
export function fireEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const age = now - v.start
  if (age < 0 || now >= v.end) return
  const t = age / (v.end - v.start),
    meteor = v.form === 'meteor'
  g.save()
  g.translate(v.x, v.y)
  if (v.style === 'echo') {
    g.globalAlpha = 1 - t
    g.rotate(v.x * 0.135)
    const radius = v.r * (0.27 + 0.73 * t)
    for (let n = 0; n < 3; n++) {
      g.rotate(tau / 3)
      arc(g, radius, 0.24, 1.82, n ? red : bone, 1.7)
      glint(g, radius, 0, 5)
    }
    glint(g, 0, 0, 16 * (1 - t), heat)
  } else if (v.style === 'jet') breath(g, v.theta!, v.r, t, now, v.form === 'inferno', reduced)
  else if (v.style === 'comet') {
    g.rotate(v.theta!)
    const f = Math.min(1, age / 0.24)
    g.translate(-(1 - f * f) * (meteor ? 144 : 112), 0)
    const size = meteor ? 1.4 : 0.85
    g.scale(size, size)
    g.globalAlpha = Math.min(1, (v.end - now) / 0.1)
    plume(g, reduced ? 28 : meteor ? 79 : 61, meteor ? 10 : 6, now * 23)
    if (meteor) {
      g.rotate(f * 4)
      fill(g, 'M-10 -3L-4 -10L5 -8L11 1L4 9L-6 8Z', heat)
      fill(g, 'M-8 -3L-3 -8L4 -6L8 1L3 7L-5 6Z', ink)
      fill(g, 'M-7 -5L-1 -1L5 -6L2 0L6 4L0 2L-5 6L-3 1Z', bone)
    } else glint(g, 1, 0, 6)
  } else if (v.style === 'zone') {
    g.globalAlpha = Math.min(0.85, (1 - t) * 4)
    g.rotate(reduced ? 0 : age * 0.42)
    for (let j = 0; j < 8; j++) {
      g.rotate(Math.PI / 4)
      arc(g, v.r, 0.12, 0.66, heat, 1)
      arc(g, v.r - 4, 0.15, 0.46, red, 1.2)
      glint(g, v.r, 0, j % 2 ? 2.7 : 5)
    }
  } else if (v.style === 'coal') {
    g.globalAlpha = (1 - t) * 0.67
    g.scale(1, 0.6)
    for (let j = 0; j < 3; j++) {
      g.rotate(tau / 3)
      fill(g, 'M-4 0L15 -6L7 -6L20 -13L30 -9L18 -10L19 -6L36 -4L26 1L27 13L17 2L7 6Z', dark)
      fill(g, 'M0 0L21 -4L17 0L32 -3L12 3L13 0Z', red)
    }
  } else if (v.style === 'blast') {
    if (v.form === 'rain' || meteor) {
      g.globalAlpha = 1 - t
      const s = (v.r / 38) * (0.7 + t * 0.45)
      g.scale(s, s)
      if (!reduced) flecks(g, t, 31, 6)
      g.scale(1, 0.48)
      arc(g, 34, -2, 0.5, heat, 2)
      arc(g, 34, 0.7, 3.6, red, 3)
      g.scale(1, 2.1)
      fill(g, 'M-16 0L-28 -20L-9 -8L-13 -28L0 -16L9 -36L11 -8L28 -18L14 0Z', red)
      glint(g, 0, -5, 14)
    } else impact(g, v.r, t, v.form === 'chain', reduced)
  } else if (v.style === 'spark' || v.style === 'burst') {
    g.rotate(v.theta ?? 0.42)
    if (!reduced) flecks(g, t, v.r * 1.6, 8)
    glint(g, 0, 0, (1 - t) * 17)
  }
  g.restore()
}
