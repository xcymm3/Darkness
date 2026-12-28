import type { Fx } from './battle.ts'
import { type Brush, arc, fill, glint } from './ink.ts'

const bone = '#fff0d5',
  iris = '#c4a1ff',
  arcane = '#8e5eff',
  hot = '#fcf8ff',
  lilac = '#e6d5ff',
  violet = '#7141ed',
  ink = '#251738'
const tau = Math.PI * 2

export function voltMark(g: Brush, x: number, y: number) {
  g.save()
  g.translate(x, y)
  fill(g, 'M0 -6H5L1 -1H4L-4 6L-1 1H-4Z', iris)
  g.restore()
}

export function paralysis(g: Brush, x: number, y: number, w: number, now: number, reduced: boolean) {
  g.save()
  g.translate(x, y)
  const offset = reduced ? 0 : 1.4 * Math.sin(now * 31)
  for (let i = 0; i < 2; i++) {
    g.save()
    g.translate(w * 0.38 + offset, 0)
    fill(g, 'M-4 -12L5 -1L1 -1L5 12L-4 -4L0 -3Z', iris)
    glint(g, 4, 9, 2.6, hot)
    g.restore()
    g.rotate(Math.PI)
  }
  g.restore()
}

// Sparks follow a fixed pattern. Rendering never consumes the combat random stream.
function sparks(g: Brush, n: number, r: number, t: number, c: string) {
  g.save()
  for (let i = 0; i < n; i++) {
    g.rotate(2.4)
    const d = r * (0.37 + 0.63 * t) * (1 - 0.12 * (i % 4))
    glint(g, d, 0, (1 - t) * (i % 2 ? 4 : 2.2), i % 2 ? c : hot)
  }
  g.restore()
}

function seal(g: Brush, r: number, a: number, c: string) {
  g.save()
  g.rotate(a)
  for (let i = 0; i < 4; i++) {
    arc(g, r, 0.13, 1.21, c, 1)
    glint(g, r, 0, r * 0.24, hot)
    g.rotate(Math.PI / 2)
  }
  g.restore()
}

// A bolt is drawn along its local X axis. Both ends stay pinned to the hit points.
function bolt(g: Brush, d: number, h: number, w: number, phase: number, c: string) {
  const a = Math.sin(phase) * 0.25 + 0.76,
    b = Math.cos(phase * 1.9) * 0.34 + 0.9
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(0.24 * d, h * a)
  g.lineTo(0.21 * d, -h * 0.32)
  g.lineTo(0.57 * d, -h * b)
  g.lineTo(0.5 * d, h * 0.67)
  g.lineTo(0.8 * d, -h * 0.35)
  g.lineTo(d, 0)
  g.strokeStyle = c
  g.lineWidth = w
  g.stroke()
}

function link(
  g: Brush,
  d: number,
  t: number,
  phase: number,
  order: number,
  advanced: boolean,
  reduced: boolean,
) {
  const h = Math.min(d * 0.13, 9) * (order % 2 ? -1 : 1),
    c = advanced ? lilac : iris
  // The hit is instant. Only the highlight travels between the links.
  const wave = reduced ? 0 : Math.max(0, 1 - Math.abs(t * 8 - (order % 7) - 1) * 0.75)
  bolt(g, d, h, 9, phase, advanced ? '#943bff45' : '#8544ed2f')
  if (advanced) bolt(g, d, -h, 1.6, phase + 1, iris)
  bolt(g, d, h, 3.7 + wave * 2, phase, advanced ? violet : arcane)
  bolt(g, d, h, 1.65 + wave, phase, hot)
  g.translate(d, 0)
  g.rotate(-0.35)
  if (advanced) {
    g.save()
    g.scale(0.9 + wave * 0.36, 0.9 + wave * 0.36)
    fill(g, 'M-15 0Q-11 -12 0 -4Q11 -12 15 0Q11 12 0 4Q-11 12 -15 0Z', c)
    fill(g, 'M-11 0Q-9 -5 -4 0Q-9 5 -11 0ZM11 0Q9 -5 4 0Q9 5 11 0Z', ink)
    g.restore()
  } else {
    seal(g, 16 + wave * 6, t * 2, c)
  }
  glint(g, 0, 0, 6 + wave * 5, hot)
  if (!reduced) sparks(g, 6, 37, t, c)
}

function laser(g: Brush, v: Fx, d: number, t: number, phase: number, reduced: boolean) {
  if (v.volt === 'laser') {
    // Hold a straight sightline through the broken ink edges.
    g.save()
    g.scale(d, 1 - t * 0.68)
    fill(g, 'M0 0L.24 -3L.37 -1L.53 -3L.49 -1L1 0L.71 2L.75 1L.39 3L.44 2Z', '#6a949985')
    fill(g, 'M0 0L.19 -2L.37 -.6L.34 -1.6L.8 -.7L1 0L.65 .6L.68 1.4L.22 1L.26 2Z', bone)
    g.restore()
    if (!reduced) bolt(g, d, Math.min(5, d * 0.06), 0.8, phase, bone)
    g.translate(d, 0)
    glint(g, 0, 0, 11 * (1 - t * 0.6), bone)
    if (!reduced) sparks(g, 5, 28, t, bone)
    return
  }
  const web = v.volt === 'web',
    triple = v.volt === 'trident',
    c = web ? lilac : iris
  const w = (web ? 1.65 : triple ? 2 : 2.6) * (1 - t * 0.7)
  g.save()
  g.scale(d, w)
  fill(g, 'M0 0L.26 -3.6L1 0L.26 3.6Z', web ? '#7141ed55' : '#9a73ff44')
  fill(g, 'M0 0L.22 -1.35L1 -.6V.6L.22 1.35Z', web ? violet : arcane)
  fill(g, 'M0 0L.21 -.64L1 -.23V.23L.21 .64Z', hot)
  g.restore()
  if (!reduced && !web) bolt(g, d, 4, 1, phase, iris)
  if (d > 44) {
    // Split rays carry one floating arrowhead per target, keeping the caster clear.
    g.save()
    g.translate(Math.min(d * 0.34, 21) + t * 8, 0)
    if (web) {
      fill(g, 'M-9 0L1 -5L9 0L1 5Z', lilac)
      fill(g, 'M-4 0L1 -2L6 0L1 2Z', ink)
    } else {
      fill(g, 'M-6 -7L9 0L-6 7L-1 0Z', iris)
      fill(g, 'M-6 -7L9 0L-1 0Z', hot)
      if (!triple) {
        g.scale(0.37, 1)
        seal(g, 12, 0, iris)
      }
    }
    g.restore()
  }
  if (web && !v.pulse) seal(g, 21 + t * 6, t * 2, lilac)
  g.translate(d, 0)
  g.rotate(0.34)
  glint(g, 0, 0, (web ? 10 : 16) * (1 - t * 0.62), c)
  glint(g, 0, 0, 8 * (1 - t * 0.6), hot)
  if (!reduced) sparks(g, web ? 6 : 9, 39, Math.sqrt(t), c)
}

function cannon(g: Brush, v: Fx, d: number, t: number, phase: number, reduced: boolean) {
  const dark = v.volt === 'erase',
    c = dark ? lilac : iris
  const w = v.r * (1 - t * 0.78)
  g.save()
  g.scale(d, w)
  fill(g, 'M0 0L.1 -1L.94 -.76L1 0L.94 .76L.1 1Z', dark ? '#a557ff44' : '#a468ff36')
  fill(g, 'M0 0L.14 -.67L.9 -.4L1 0L.9 .4L.14 .67Z', dark ? violet : arcane)
  fill(g, 'M0 0L.17 -.39L.91 -.21L1 0L.91 .21L.17 .39Z', hot)
  if (dark) fill(g, 'M0 0L.18 -.23L1 0L.18 .23Z', ink)
  g.restore()
  for (const side of [-1, 1]) {
    if (!reduced) bolt(g, d, side * w, 1.25, phase, side < 0 ? c : iris)
    g.save()
    g.translate(0, side * w * 0.68)
    fill(g, 'M18 0L62 -1L222 0L68 1Z', c)
    g.restore()
  }
  for (const x of dark ? [26, 48, 86 + d * t * 0.5] : [25, 44 + d * t * 0.63]) {
    g.save()
    g.translate(x, 0)
    g.scale(0.39, 1)
    seal(g, (x === 26 ? 1.6 : 1) * w + 7, phase * 0.2, c)
    g.restore()
  }
  g.translate(d, 0)
  fill(g, 'M-28 -8L0 0L-28 8L-17 0Z', c)
  glint(g, 0, 0, w * 0.8, hot)
}
// The upper seal sits over the victim, independent of caster position.
function thunder(g: Brush, v: Fx, d: number, t: number, phase: number, reduced: boolean) {
  const judgment = v.volt === 'judgment'
  g.save()
  g.translate(d, 0)
  g.rotate(-Math.PI / 2)
  const sign = (v.pulse ?? 0) % 2 ? 1 : -1
  if (judgment) {
    const pair = v.spell === 34,
      verdict = v.spell === 35
    g.translate(0, -100)
    if (pair) {
      // Twin suspended lenses focus on the same hit point, never two targets.
      for (const side of [-1, 1]) {
        g.save()
        g.scale(side, 1)
        fill(g, 'M-2 3L-19 -1L0 100L-6 20Z', violet)
        fill(g, 'M-13 8L0 100L-17 7Z', hot)
        g.translate(-16, 0)
        fill(g, 'M-16 0Q0 -18 16 0Q0 18 -16 0Z', lilac)
        fill(g, 'M-13 0Q0 -12 13 0Q0 12 -13 0Z', ink)
        glint(g, 0, 0, 9, hot)
        g.restore()
      }
      g.restore()
      return
    }
    if (verdict) {
      fill(g, 'M-36 -17L-6 -4L0 -29L6 -4L36 -17L20 8L0 99L-20 8Z', violet)
      fill(g, 'M-28 -11L-3 6L0 -23L3 6L28 -11L13 12L0 100L-13 12Z', iris)
      if (!reduced)
        for (const side of [-1, 1]) {
          g.save()
          g.scale(side, 1)
          fill(g, 'M-18 1L-33 37L-20 30L-30 82L-12 19L-26 29Z', hot)
          g.restore()
        }
    }
    seal(g, 21 + 4 * t, phase * 0.36, iris)
    fill(g, 'M-30 0Q0 -29 30 0Q0 29 -30 0Z', lilac)
    fill(g, 'M-24 0Q0 -22 24 0Q0 22 -24 0Z', ink)
    glint(g, 0, 0, 12, hot)
    fill(g, 'M-14 14L0 96L14 14L0 29Z', violet)
    fill(g, 'M-7 13L0 100L7 13L0 22Z', iris)
    fill(g, 'M0 6L4 20L0 93L-4 20Z', hot)
  } else {
    g.scale(sign, 1)
    if (v.spell === 31) {
      fill(
        g,
        'M-38 -123Q-40 -143 -17 -141Q0 -162 17 -142Q33 -146 36 -125L25 -130L12 -123L-8 -129L-16 -123L-20 -130Z',
        arcane,
      )
      fill(g, 'M-30 -131L-19 -137L-12 -133L-3 -144L13 -135L-3 -137L-13 -128Z', hot)
      fill(g, 'M22 -134L12 -95L25 -101L0 -7L31 -110L18 -104L30 -133Z', lilac)
    }
    // A ragged, descending fork keeps the top of a sky strike distinct from a horizontal laser.
    g.scale(reduced ? 1 : 0.98 + 0.08 * Math.sin(phase), 1)
    fill(
      g,
      'M9 -155L3 -127L1 -128L-6 -109L9 -92L1 -79L4 -79L-8 -64L-3 -40L-7 -35L0 0L-2 -29L1 -43L-5 -61L7 -74L4 -73L14 -94L-1 -111L7 -128L6 -127Z',
      bone,
    )
    if (!reduced) {
      fill(g, 'M4 -82L-14 -67L-11 -58L-20 -46L-9 -57L-12 -66L4 -75ZM-1 -43L10 -55L14 -48L11 -59L-2 -48Z', bone)
      fill(g, 'M-9 -104L-14 -111L-10 -101ZM10 -101L16 -95L12 -103ZM-9 -32L-16 -38L-12 -32Z', bone)
    }
    const flash = 1 - t * 0.8
    g.scale(flash, flash)
    fill(g, 'M-3 -7L-8 -22L-1 -10L6 -17L4 -7L18 -15L8 -4L23 -6L8 0L15 5L4 3L3 11L-1 4L-9 8L-6 2L-19 -2L-7 -4L-16 -14Z', bone)
  }
  g.restore()
}

export function voltEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = Math.max(0, Math.min(1, (now - v.start) / (v.end - v.start)))
  const order = v.pulse ?? 0
  const phase = order * 2.4 + (reduced ? 0 : t * 9)
  g.save()
  g.translate(v.x, v.y)
  g.lineJoin = 'bevel'
  g.globalAlpha *= (reduced ? 0.73 : 1) * Math.min(1, (1 - t) * 1.6)
  if (v.style === 'burst') {
    if (!reduced) sparks(g, 8, v.r * 1.35, t, iris)
  } else if (v.style === 'blast') {
    const c = v.volt === 'judgment' ? lilac : iris
    seal(g, v.r * (0.7 + t * 0.3), t * 0.75, c)
    glint(g, 0, 0, 14 * (1 - t), hot)
    if (!reduced) sparks(g, 9, v.r, t, c)
  } else if (v.to) {
    // Unobstructed single-target rays start at the witch's hand. Piercing
    // beams stay on the actual collision axis, including at close range.
    const lifted =
      v.volt === 'laser' ||
      v.volt === 'trident' ||
      v.volt === 'web' ||
      ((v.volt === 'chain' || v.volt === 'infinite') && v.pulse === 0)
    const lift = lifted ? 17 : 0
    g.translate(0, -lift)
    const dx = v.to.x - v.x,
      dy = v.to.y - v.y + lift
    const d = Math.hypot(dx, dy)
    g.rotate(Math.atan2(dy, dx))
    switch (v.volt) {
      case 'pierce':
      case 'erase':
        cannon(g, v, d, t, phase, reduced)
        break
      case 'chain':
      case 'infinite':
        if (v.spell === 29) {
          // A travelling pulse on each link. The conductor still spans both hits.
          const x = d * (reduced ? 0.5 : Math.min(1, t * 2.3))
          g.save()
          g.translate(x, 0)
          g.scale(0.32, 1)
          arc(g, 17, 0, tau, hot, 2)
          arc(g, 22, 0, tau, iris, 1.4)
          g.restore()
          fill(g, 'M3 -9L22 -5L32 0L21 4L5 9L21 0Z', lilac)
        }
        link(g, d, t, phase, order, v.volt === 'infinite', reduced)
        break
      case 'bolt':
      case 'judgment':
        thunder(g, v, d, t, phase, reduced)
        break
      default:
        laser(g, v, d, t, phase, reduced)
    }
  }
  g.restore()
}
