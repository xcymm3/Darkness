import type { Fx, Missile } from './battle.ts'
import { type Brush, tau, outline, fill, arc, glint, burst } from './ink.ts'

const lime = '#cdf65a',
  green = '#68da6b',
  gold = '#ffe16b',
  ink = '#092b27',
  ivory = '#fff3d6'
const leaf = 'M0 0Q-8 -12 0 -23Q9 -14 0 0Z'
function skull(g: Brush, s: number) {
  g.save()
  g.scale(s, s)
  outline(g, 'M-6 10V5C-21 -13 19 -16 7 5L6 10Z', ink, lime, 1.5)
  fill(g, 'M-8 -3L-1 0Q-8 6 -8 -3ZM8 -3L1 0Q8 6 8 -3ZM0 2L2 5H-2Z', lime)
  g.restore()
}
export function vial(g: Brush, a: Missile, reduced: boolean) {
  const land = a.landing
  if (!land) {
    if (a.poison !== 'venom') return
    g.rotate(a.theta)
    if (!reduced) {
      fill(g, 'M-41 1L-7 -3L0 3ZM-28 -6L-10 -3L-7 0Z', '#89f68273')
      glint(g, -18, 0, 3, lime)
    }
    outline(g, 'M14 0L-3 -5L-1 -2L-13 -5L-9 0L-13 5L-1 2L-3 5Z', ink, lime, 1.3)
    fill(g, 'M14 0L-5 -1L-9 0L-5 1ZM-1 -3L8 0L1 -1Z', ivory)
    fill(g, 'M-11 0L-6 -3L-3 0L-6 3Z', gold)
    return
  }
  const u = 1 - Math.min(1, Math.hypot(a.x - land.point.x, a.y - land.point.y) / Math.max(1, land.distance))
  const tall = a.poison === 'venom' || a.poison === 'rupture'
  const wild = a.poison === 'plague' || a.poison === 'pestilence'
  const c = a.poison === 'deluge' || tall ? gold : lime
  if (!reduced) {
    g.translate(0, -Math.sin(u * Math.PI) * 28)
    g.save()
    g.rotate(a.theta)
    fill(g, 'M-32 3L0 -5V4Z', '#97ed664c')
    glint(g, -16, 0, 3, c)
    g.restore()
    g.rotate(u * 5 - 0.4)
  }
  if (a.poison === 'acid' || a.poison === 'blight') g.scale(1.25, 1.25)
  outline(g, tall ? 'M-4 -10H4V8L0 14L-4 8Z' : 'M-4 -10H4V-5Q15 1 6 9H-6Q-15 1 -4 -5Z', ink, ivory, 1.3)
  fill(g, 'M-4 -13H4V-10H-4Z', c)
  fill(g, tall ? 'M-3 -4H3V7L0 11L-3 7Z' : 'M-7 0Q-2 -3 1 0T7 -1Q8 4 5 7H-5Q-8 4 -7 0Z', c)
  if (a.spell !== undefined && a.spell >= 45) {
    fill(g, 'M-6 -11L-14 -21L-1 -15L0 -24L3 -15L15 -21L6 -11Z', green)
    skull(g, 0.88)
  } else if (wild) skull(g, 0.54)
  else glint(g, -3, -2, 3, ivory)
}

// The fangs close on each hit. Keep the middle and lower edge clear for the
// target, its poison stacks and nearby danger telegraphs.
function venomFangs(g: Brush, radius: number, t: number, hits: number, reduced: boolean) {
  const beat = (t * hits + 1e-6) % 1
  const bite = reduced ? 0 : (1 - beat) ** 3
  const scale = Math.min(1.4, radius / 22)
  g.globalAlpha *= Math.min(1, (1 - t) * hits)
  for (const side of [-1, 1]) {
    g.save()
    g.translate(side * (radius + 4 - 6 * bite), 0)
    g.scale(side * scale, scale * (1 + bite * 0.15))
    outline(g, 'M-7 -15Q1 -14 6 -6L8 -9Q8 4 -6 14Q1 3 -2 -4L-5 -3L-2 -8Z', ink, lime, 1.4)
    fill(g, 'M-5 -13Q2 -10 4 -5L1 -6Q4 0 -4 11Q2 0 -5 -13Z', green)
    fill(g, 'M-4 -11Q4 -4 -4 10Q0 1 -4 -11Z', ivory)
    fill(g, 'M2 -4L5 -1L2 3L0 -1Z', gold)
    if (!reduced) glint(g, 8 + 5 * beat, -2 - 8 * beat, 4 * (1 - beat), ivory)
    g.restore()
  }
}

export function poisonEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start),
    phase = reduced ? 0 : now * 3
  const kind = v.poison,
    wide = kind === 'acid' || kind === 'blight',
    toxic = kind === 'venom' || kind === 'rupture'
  if (kind === 'venom' && v.style === 'zone' && v.to) {
    if ('hp' in v.to && Number(v.to.hp) <= 0) return
    g.save()
    g.translate(v.to.x, v.to.y)
    venomFangs(g, v.r, t, v.pulse ?? 1, reduced)
    g.restore()
    return
  }
  g.save()
  g.translate(v.x, v.y)
  if (v.style === 'infect' && v.to) {
    const x = v.to.x - v.x,
      y = v.to.y - v.y
    g.globalAlpha *= 1 - t * t
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(x * 0.5, y * 0.5 - 28, x, y)
    g.strokeStyle = lime
    g.lineWidth = 1.5
    g.stroke()
    for (let i = 0; i < 3; i++) {
      const s = reduced ? 0.5 : Math.min(1, Math.max(0, t * 1.75 - 0.2 * i))
      glint(g, x * s, y * s - 56 * s * (1 - s), 6 - i, ivory)
    }
  } else if (v.style === 'blast') {
    g.globalAlpha *= 1 - t * t
    arc(g, v.r, 0, tau, lime, 1.4)
    g.rotate(t * 0.52)
    for (let i = 0; i < 5; i++) {
      g.rotate(tau / 5)
      fill(g, 'M0 -64L11 -28L5 -30L0 -12L-8 -30Z', green)
      fill(g, 'M0 -64L4 -34L0 -25L-3 -30Z', gold)
    }
    if (!reduced) burst(g, t, 69, ivory, 13)
  } else if (v.style === 'zone') {
    const r = v.r
    const c = kind === 'deluge' || toxic ? gold : lime
    g.globalAlpha *= Math.min(1, (1 - t) * 5)
    g.beginPath()
    g.arc(0, 0, r, 0, tau)
    g.fillStyle = kind === 'pestilence' ? '#070817dc' : wide ? '#3d852a70' : '#448f367f'
    g.fill()
    arc(g, r, 0, tau, c, 1.1)
    g.save()
    g.rotate(phase * 0.36)
    const n = wide ? 9 : kind === 'deluge' ? 7 : kind === 'brew' ? 3 : toxic ? 5 : 4
    for (let i = 0; i < n; i++) {
      g.rotate(tau / n)
      arc(g, r * 0.89, 0, (tau / n) * 0.68, green, wide ? 3 : 1.4)
      if (wide || toxic) {
        g.save()
        g.translate(0, -r * 0.58)
        g.scale(0.62, wide ? r / 53 : 0.6)
        fill(g, leaf, kind === 'blight' ? '#a1e94599' : ink)
        fill(g, 'M0 -22L2 -6L0 0L-2 -7Z', c)
        g.restore()
      } else glint(g, r, 0, 3, c)
    }
    g.restore()
    if (v.spell !== undefined && v.spell >= 41) {
      g.save()
      if (v.spell >= 45) g.scale(r / 48, r / 48)
      spores(g, v.spell, r, now - v.start, t, reduced)
      g.restore()
    } else if (kind === 'pestilence' || kind === 'plague' || kind === 'blight') {
      g.save()
      g.translate(0, -r * 0.81)
      skull(g, kind === 'plague' ? 0.72 : 1.06)
      g.restore()
    }
    if (!reduced) {
      for (let i = 0; i < (wide ? 13 : 5); i++) {
        const q = (phase * 0.6 + i * 0.28) % 1
        g.save()
        g.translate(Math.sin(i * 8.65 + 1) * r * 0.78, Math.cos(i * 4.7) * r * 0.63 - 18 * q)
        g.globalAlpha *= Math.sin(q * Math.PI)
        arc(g, 1 + 3 * q, 0, tau, i % 2 ? green : c, 1.25)
        glint(g, -2, -1, 1.75, ivory)
        g.restore()
      }
      if (t < 0.28) burst(g, t / 0.28, r + 13, c)
    }
  } else if (!reduced) burst(g, t, v.r, green)
  g.restore()
}

// Sap, contagion, and the three plague rites share the pool's true collision
// radius. The plague totem rises over it, never concealing the rim.
function spores(g: Brush, spell: number, r: number, age: number, t: number, quiet: boolean) {
  const peak = quiet ? 1 : Math.min(1, age * 6)
  const glow = '#b4f895'
  const veil = '#184638'
  const clock = quiet ? 0 : t
  if (spell === 41) {
    for (const side of [-1, 1]) {
      g.save()
      g.translate(side * r * 0.37, 0)
      arc(g, r * 0.39, clock * 4, clock * 4 + 4.6, glow, 1.5)
      glint(g, 0, -5, 6, glow)
      g.restore()
    }
    return
  }
  if (spell < 45) {
    if (spell === 42) {
      g.save()
      g.rotate(clock)
      for (let k = 0; k < 3; k++) {
        g.rotate(tau / 3)
        fill(g, 'M-4 -23L0 -29L4 -22L-2 -11Z', glow)
      }
      g.restore()
    } else if (spell === 43) {
      // A rolling swell of sap, with a sharp crest above the foam.
      for (let k = 0; k < 3; k++) {
        const q = (clock * 1.8 + k / 3) % 1
        arc(g, r * (0.21 + 0.77 * q), 0.34, 2.87, glow, 2.4 - q)
      }
      fill(g, 'M-31 0Q-22 -23 11 -22L2 -14L22 -17L13 -7L32 -12Q12 7 -31 0Z', green)
      fill(g, 'M-26 -3Q-17 -15 11 -22L-5 -10L6 -11Z', glow)
    } else {
      g.rotate(clock * 0.5)
      for (let j = 0; j < 6; j++) {
        g.rotate(tau / 6)
        fill(g, 'M-2 -7L0 -38L7 -21L0 -14Z', glow)
      }
    }
    return
  }
  // Each legendary plague has its own shape: a cloaked skull, a triad of
  // spirits or a poisonous thorn that withers inwards after the last tick.
  const triad = spell === 46,
    thorn = spell === 47
  if (!quiet) {
    g.save()
    g.rotate(clock * (thorn ? -1 : 1))
    const petals = thorn ? 5 : 8
    for (let i = 0; i < petals; i++) {
      g.rotate(tau / petals)
      fill(g, 'M4 0Q15 -13 42 -6L26 1L35 9Q21 2 4 0Z', veil)
      fill(g, 'M14 -4L39 -5L24 0L30 2Z', '#6bff87a0')
    }
    g.restore()
  }
  g.translate(0, -peak * (quiet ? 8 : 10 + 16 * t))
  g.scale(0.85 + 0.15 * peak, 0.85 + 0.15 * peak)
  if (triad) {
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3 - Math.PI * 0.5 + clock * 1.3
      g.save()
      g.translate(19 * Math.cos(a), 19 * Math.sin(a))
      fill(g, 'M-8 4Q-2 20 -9 25L5 18L9 21L7 2Z', green)
      skull(g, 0.87)
      g.restore()
    }
  } else {
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      if (thorn) {
        fill(g, 'M1 47L2 11L8 14L15 6L11 -7L21 2L31 -11L26 10L12 16L9 29L26 19L19 33Z', green)
        fill(g, 'M5 42L7 23L13 14L30 -10L26 5L11 20L8 37Z', glow)
      } else {
        fill(g, 'M3 3L12 -8L35 -21L23 -5L29 -7L22 9L28 25L14 18L6 36Z', '#0d2b26')
        fill(g, 'M6 0L33 -19L9 8L19 5L13 16L9 28Z', green)
      }
      g.restore()
    }
    skull(g, thorn ? 1.12 : 1.3)
    if (!thorn) fill(g, 'M-9 -16L-14 -27L-4 -21L0 -32L4 -21L14 -27L9 -16Z', glow)
  }
}
