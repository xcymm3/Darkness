import { fill, glint, type Brush } from './ink.ts'
import type { Point } from './battle.ts'

// The boots remain the pivot throughout. Lead with the shoulders, then let
// the scarf overshoot once as the witch straightens up and opens her eyes.
export function recoil(age: number, side: number) {
  if (age < 0 || age >= 0.32) return
  const kick = Math.max(0, Math.min(age / 0.06, (0.21 - age) / 0.15))
  const settle = age < 0.15 ? 0 : Math.sin((age - 0.15) * Math.PI / 0.17)
  return {
    angle: side * (0.19 * kick - 0.045 * settle),
    lift: age < 0.14 ? Math.sin(age * Math.PI / 0.14) * 2.4 : 0,
    scarf: 0.24 * Math.sin(age * Math.PI * 2 / 0.32),
    // The closing and opening frames of all four atlases share one timing.
    blink: age < 0.035 ? 34 : age < 0.145 ? 35 : age < 0.19 ? 36 : 0,
  }
}

export function lean(g: Brush, p: Point, pose: NonNullable<ReturnType<typeof recoil>>) {
  g.save()
  g.translate(p.x, p.y - pose.lift)
  g.rotate(pose.angle)
  g.translate(-p.x, -p.y)
}

// A broken, vermilion crescent and flying ink flecks behind the shoulders.
// The enemy projectiles, HP labels, and foot collision mark stay unobscured.
export function splinters(g: Brush, p: Point, age: number, side: number) {
  const t = age / 0.32
  const spread = 1 - (1 - t) ** 3
  g.save()
  g.translate(p.x, p.y - 32)
  g.scale(-side, 1)
  g.globalAlpha = Math.min(1, (1 - t) * 2)
  g.save()
  g.scale(0.74 + spread * 0.46, 0.74 + spread * 0.46)
  g.rotate(0.6 * spread - 0.24)
  fill(g, 'M-11-26Q23-39 29-4L23-12Q28-6 25 6L29 2Q27 25 3 27Q27 19 22-6Q17-29-11-26Z', '#e51935')
  fill(g, 'M13-22Q28-14 24 4L23-6Q21-16 13-22Z', '#ffefd4')
  g.restore()
  for (let i = 0; i < 9; i++) {
    g.save()
    const a = i * 2.4
    const r = 14 + (i % 3 * 7 + 24) * spread
    g.translate(Math.cos(a) * r, Math.sin(a) * r * 0.84 + 14 * t * t)
    g.rotate(a + 0.65 * t)
    g.scale(1 - t, 1 - t)
    fill(g, 'M-9 0L5-2L11 0L4 1L1 0Z', i % 4 ? '#ff2446' : '#ffddba')
    g.restore()
  }
  glint(g, 16 + 9 * spread, -5, 19 * (1 - t) ** 2, '#fff4dc')
  g.restore()
}
