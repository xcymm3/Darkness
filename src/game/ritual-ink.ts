import type { Battle, Point } from './battle.ts'
import { cores } from './finale/cores.js'
import { viewH, viewW } from './arena.ts'
import { sealRadius, type Ritual } from './boss-ritual.ts'
import { arc, fill, glint, outline, tau, type Brush } from './ink.ts'

const ink = '#0c0b18'
const jade = '#74f1d0'
const pearl = '#e5fff1'
const moon = { light: '#ffb49b', color: '#ff485c', dark: '#752137' }
const star = { light: '#eed3ff', color: '#c780ff', dark: '#532583' }
type Dye = typeof moon
type Gate = Ritual['gates'][number]

// A pictogram hints at the family before the creature steps through.
// The looped bow and paired bells are legible even at phone scale.
const signs: Record<number, string> = {
  0: 'M0 9Q1 5-1 2Q-9 2-10-7Q-2-7 0-1Q3-10 10-9Q11-1 2 2L3 7Z',
  1: 'M-2-2L-2-6 0-4 2-6 2-2Q6-8 12-6L10-3 11 4Q7 0 6 5Q2 3 0 8Q-2 3-6 5Q-7 0-11 4L-10-3-12-6Q-6-8-2-2Z',
  2: 'M0-9Q4-6 9-6L8 2Q6 7 0 10Q-6 7-8 2L-9-6Q-4-6 0-9ZM0-5L-2 0 0 5 2 0Z',
  3: 'M-3-3L0-1 3-3Q8-6 7-11Q14-4 7 1L5 3 3 7 0 10-3 7-5 3-7 1Q-14-4-7-11Q-8-6-3-3Z',
  4: 'M-10 10L-9 4-6 4-3 1Q-8-5-6-10Q2-11 7-6L11-10 10-2 8-4Q13 3 10 8Q4 9-1 3L-4 6-4 9ZM-5-8L-2-1 5-5Q2-8-5-8ZM1 1L8 6Q10 2 7-3Z',
  5: 'M-10 2Q0-18 10 2L3 1L5 9H-5L-3 1Z',
  7: 'M-9 8Q-6 4-8 1Q-9-5-6-5L-7-8-4-9-3-6Q0-5-1 0Q-1 3 1 4ZM2 2Q4-1 3-4Q2-8 6-8L7-10 9-9 8-6Q11-4 9 0Q8 2 10 5ZM-6 8L-2 6Q-2 11-6 8ZM4 4L8 5Q5 9 4 4Z',
}
const crescent = 'M8-15Q-7-17-14-5C-21 10-3 23 11 13L15 6Q7 14-4 8Q-13 2-6-9Q-2-14 8-15Z'
const crown = 'M0-18L4-10 12-12 10-5 18 0 10 4 12 12 5 10 0 18-5 10-12 12-10 4-18 0-10-5-12-12-4-10Z'
const sat = (t: number) => Math.min(1, Math.max(0, t))

function thread(g: Brush, from: Point, to: Point, hue: Dye, t: number) {
  const dx = to.x - from.x, dy = to.y - from.y + 13
  const span = Math.hypot(dx, dy)
  if (span < 54) return
  const bend = Math.min(23, 0.1 * span) * (dx > 0 ? 1 : -1)
  g.save()
  g.translate(from.x, from.y - 13)
  g.rotate(Math.atan2(dy, dx))
  g.globalAlpha *= 0.66
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(span * 0.5, 2 * bend, span, 0)
  g.quadraticCurveTo(span * 0.5, 2 * bend + 2, 0, 0)
  g.fillStyle = hue.color
  g.fill()
  for (let i = 0; i < 3; i++) {
    const u = (t * 1.65 + i / 3) % 1
    glint(g, span * u, 4 * bend * u * (1 - u), 2.6, hue.light)
  }
  g.restore()
}

function portal(g: Brush, gate: Gate, hue: Dye, t: number, quiet: boolean) {
  const queen = hue === star
  g.save()
  g.translate(gate.x, gate.y)
  g.beginPath()
  g.arc(0, 0, sealRadius, 0, tau)
  g.fillStyle = '#0d0b19ed'
  g.fill()
  g.save()
  g.rotate((queen ? 1 : -1) * (quiet ? 0 : t * 1.8))
  for (let i = 0; i < 8; i++) {
    g.rotate(tau / 8)
    fill(g, 'M-8-20Q-3-23 4-22L-2-20L-3-17Z', hue.dark)
    fill(g, i % 2 ? 'M0-24L1-21 0-19-1-21Z' : 'M-3-23L0-21 3-23 0-19Z', hue.light)
  }
  g.restore()
  const lift = quiet ? 0 : Math.sin(t * Math.PI)
  g.translate(0, -lift)
  if (queen) {
    outline(g, crown, hue.dark, hue.color, 1.15)
    fill(g, 'M0-13L2-7 14 0 4 4 0 13-4 4-14 0-2-7Z', hue.color)
  } else {
    fill(g, crescent, hue.color)
    fill(g, 'M-12-8Q-18 7-3 14L4 16Q-19 16-15-3Z', hue.light)
    glint(g, 10, -10, 4, hue.light)
    g.translate(2, -1)
  }
  const sign = signs[gate.k]
  if (gate.pair !== undefined) {
    g.scale(0.72,0.72)
    g.translate(-10,0)
    if (sign) outline(g, sign, pearl, ink, 1.6)
    g.translate(20,0)
    outline(g,signs[gate.pair]!,pearl,ink,1.6)
  } else if (sign) outline(g, sign, pearl, ink, 1.6)
  g.restore()
}

// A cut jade rune confirms cancellation. Otherwise a backlit cleft opens
// behind the new actor. Neither draws a second damage circle.
function resolve(g: Brush, gate: Gate, hue: Dye, age: number, quiet: boolean) {
  const sealed = gate.sealedAt !== undefined
  const p = age / (sealed ? 0.55 : 0.45)
  if (p < 0 || p >= 1) return
  g.save()
  g.translate(gate.x, gate.y)
  g.globalAlpha *= 1 - p ** 2
  if (sealed) {
    for (let i = 0; i < 9; i++) {
      g.rotate(tau / 9)
      g.save()
      g.translate(0, -sealRadius - (quiet ? 0 : (5 + 5 * (i % 3)) * p))
      fill(g, 'M-6 0L-1-2 5 0 0 2Z', i % 2 ? jade : pearl)
      g.restore()
    }
    // The confirmation rides above the witch's boots as she crosses.
    g.translate(0, -31 - (quiet ? 0 : 12 * p))
    outline(g, 'M-9 0L-7-3-2 1 9-8 3 2-2 7Z', jade, ink, 1.4)
  } else {
    g.scale(1 - 0.85 * p, quiet ? 0.6 : 1 + p * 0.3)
    fill(g, 'M-21 11Q-17 0-15-15L-10-6Q-7-37 0-53L7-14 16-31 13-10 22 10 0 17Z', hue.dark)
    fill(g, 'M-15 9L-7 0-2-41 3-10 8-15 13 11 0 15Z', hue.color)
    glint(g, 0, 10, 13, hue.light)
  }
  g.restore()
}

export function ritualFloor(g: Brush, b: Battle, quiet: boolean) {
  if (!b.boss || b.over) return
  const hue = b.wave === 20 ? star : moon
  // Keep a colour-coded lead to a surviving core when the camera moves.
  if (b.queen?.alive) {
    for (const e of b.queen.cores) {
      if (e.hp <= 0) continue
      const color = cores[e.core!]![3]!
      const x = Math.max(b.cam.x+15,Math.min(b.cam.x+viewW-15,e.x))
      const y = Math.max(b.cam.y+42,Math.min(b.cam.y+viewH-18,e.y))
      if (!quiet) {
        g.save()
        g.globalAlpha *= 0.65
        thread(g,b.boss,e,{color,light:color,dark:ink},b.time*.22)
        g.restore()
      }
      if (!b.visible(e)) {
        g.save()
        g.translate(x,y)
        glint(g,0,0,7,color)
        g.rotate(Math.atan2(e.y-y,e.x-x))
        outline(g,'M5 -4L11 0L5 4L7 0Z',color,ink,1)
        g.restore()
      }
    }
  }
  const past = b.lastRitual
  if (past && b.time < past.end + 0.55)
    for (const gate of past.gates) resolve(g, gate, hue, b.time - (gate.sealedAt ?? past.end), quiet)
  const r = b.ritual
  if (!r) return
  const t = sat((b.time - r.start) / (r.end - r.start))
  if (!quiet)
    for (const gate of r.gates) if (gate.sealedAt === undefined) thread(g, b.boss, gate, hue, t)
  for (const gate of r.gates) {
    if (gate.sealedAt === undefined) portal(g, gate, hue, t, quiet)
    else resolve(g, gate, hue, b.time - gate.sealedAt, quiet)
  }
}

// Above mobs but below damaging tells. Keep the collision edge, inward
// arrows and clock visible at every detail level, including reduced motion.
export function ritualEdge(g: Brush, b: Battle, quiet: boolean) {
  const r = b.ritual
  if (!r || b.over) return
  const t = sat((b.time - r.start) / (r.end - r.start))
  const angle = (t - 0.25) * tau
  const radius = sealRadius
  for (const gate of r.gates) {
    if (gate.sealedAt !== undefined) continue
    g.save()
    g.translate(gate.x, gate.y)
    arc(g, radius, 0, tau, ink, 4.8)
    if (b.queen) {
      arc(g,radius,0,tau,star.dark,1.5)
      arc(g,radius,-tau/4,angle,star.color,2.2)
      glint(g,radius*Math.cos(angle),radius*Math.sin(angle),4,star.light)
      g.restore()
      continue
    }
    arc(g, radius, 0, tau, '#376568', 1.5)
    arc(g, radius, angle, tau * 0.75, jade, 2.2)
    glint(g, radius * Math.cos(angle), radius * Math.sin(angle), 4, pearl)
    for (const dir of [-1, 1]) {
      g.save()
      g.scale(dir, 1)
      g.translate(radius + (quiet ? 0 : 1.6 * Math.cos(t * tau * 2)), 0)
      outline(g, 'M9-8L6 0 9 8-2 0Z', jade, ink, 1.2)
      g.restore()
    }
    g.restore()
  }
}
