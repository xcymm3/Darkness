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
  const land = a.landing!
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
  if (wild) skull(g, 0.54)
  else glint(g, -3, -2, 3, ivory)
}
export function poisonEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start),
    phase = reduced ? 0 : now * 3
  const kind = v.poison,
    wide = kind === 'acid' || kind === 'blight',
    toxic = kind === 'venom' || kind === 'rupture'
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
    if (kind === 'pestilence' || kind === 'plague' || kind === 'blight') {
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
