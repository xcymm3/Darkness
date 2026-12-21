// Character-local warning cues and world-space ammunition. Positive X is the locked
// attack vector. No prediction of the hero's current location or collider changes.
import { Path2D } from '@napi-rs/canvas'
const ivory = '#ffebc7',
  red = '#ff2636',
  wine = '#9c1026',
  black = '#08090f',
  gold = '#ffb458'
const { sin, cos, PI } = Math
const clamp = (t) => Math.max(0, Math.min(1, t))
function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
function paint(g, d, fill, edge, w = 1) {
  const path = new Path2D(d)
  if (edge) {
    g.strokeStyle = edge
    g.lineWidth = w
    g.stroke(path)
  }
  if (fill) {
    g.fillStyle = fill
    g.fill(path)
  }
}
function local(g, x, y, a, draw) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  draw()
  g.restore()
}
function spark(g, x, y, r, col = ivory, angle = 0) {
  if (r <= 0) return
  local(g, x, y, angle, () => {
    g.scale(r, r)
    paint(g, 'M-1 0Q-.1 -.04 0 -.75Q.08 -.04 1 0Q.08 .04 0 .75Q-.1 .04 -1 0', col)
  })
}
function shard(g, x, y, a, w, h, color) {
  local(g, x, y, a, () => {
    g.scale(w, h)
    paint(g, 'M-1 0L0 -1L.52 0L0 1Z', color)
  })
}
// The beast's hooves disturb the ground. The last third of the windup
// concentrates the two horn-shaped marks on the already locked heading.
export function brace(g, progress, boss = false, reversing = false) {
  const p = clamp(progress),
    v = smooth((p - 0.43) / 0.4)
  g.save()
  g.globalAlpha *= smooth(p * 6)
  if (boss) {
    // Fold the open crescent into a blade. A second inward arc signals the return.
    const x = 45 + v * 9
    for (const side of [-1, 1]) {
      local(g, x, 0, 0, () => {
        g.scale(1, side)
        paint(g, 'M6 0Q7 18 -24 30Q-3 17 -4 0Z', wine, black, 2)
        paint(g, 'M5 0Q7 19 -24 30Q1 15 0 0Z', red)
        paint(g, 'M6 0Q6 12 -6 20Q3 10 3 0Z', ivory)
        if (reversing) paint(g, 'M-5 0Q-6 14 -26 24Q-12 12 -11 0Z', gold)
      })
    }
    spark(g, x + 4, 0, 5 + 8 * v, ivory)
    if (reversing) spark(g, x - 8, 0, 5, gold)
  } else {
    const x = 18 + v * 11
    for (const side of [-1, 1]) {
      local(g, x, 0, 0, () => {
        g.scale(1, side * (1.14 - 0.47 * v))
        paint(g, 'M-13 13Q-2 13 9 0Q5 11 -13 13', red, black, 1.8)
        paint(g, 'M-3 10L9 0L3 8Z', ivory)
      })
    }
    spark(g, x + 8, 0, 1 + 6 * smooth((p - 0.72) / 0.2))
  }
  g.restore()
}
export function hornlight(g, x, y, p) {
  const v = smooth((p - 0.35) / 0.45)
  if (!v) return
  local(g, x + 19, y - 3, 0, () => {
    g.globalAlpha *= v
    paint(g, 'M-10 -3Q-2 -4 4 0Q-1 3 -9 2Z', red)
    spark(g, 2, 0, 2.8 * v, ivory, 0.24)
  })
}
// Ground flecks die where the foot landed, never out in front.
export function wake(g, age, runSeconds, speed, boss = false) {
  const interval = boss ? 0.082 : 0.071
  for (let i = 0; i <= Math.floor(runSeconds / interval); i++) {
    const t = (age - i * interval) / (boss ? 0.32 : 0.24)
    if (t <= 0 || t >= 1) continue
    const dir = i % 2 === 0 ? 1 : -1
    const behind = Math.min(age, runSeconds) - i * interval
    const lift = sin(PI * t)
    const x = -speed * behind - (boss ? 17 : 10) - 7 * t
    const y = dir * ((boss ? 14 : 4) + t * 8) + (boss ? 0 : 10)
    shard(
      g,
      x,
      y,
      dir * (0.43 + t * 1.4),
      (boss ? 6 : 3) * lift,
      (boss ? 2.3 : 1.6) * lift,
      boss ? red : '#a99779',
    )
    shard(g, x + 6, y - 6 * lift, 0.53, 2.7 * lift, 1.2 * lift, i % 3 ? (boss ? wine : '#725845') : ivory)
  }
}
export function brake(g, t, boss = false) {
  if (t < 0 || t >= 1) return
  for (let i = 0; i < 8; i++) {
    const u = 1 - (1 - t) ** 2,
      dir = i % 2 ? -1 : 1
    const x = (boss ? 26 : 15) + u * (12 + i * 1.9)
    const y = dir * (2 + u * (5 + i)) + (boss ? 0 : 11) - sin(PI * t) * (i % 3) * 2
    shard(
      g,
      x,
      y,
      dir * (0.21 + 0.5 * t),
      5 * (1 - t),
      1.4 * (1 - t),
      i % 3 ? (boss ? red : '#b69d74') : ivory,
    )
  }
}
// The bow lantern condenses into a faceted seed. Aim stays attached to the bow.
export function nock(g, progress) {
  const v = clamp(progress),
    open = 1 - smooth((v - 0.25) / 0.7)
  g.save()
  g.globalAlpha *= smooth(v * 3)
  for (const j of [-1, 1]) {
    local(g, 0, 0, 0, () => {
      g.scale(1, j)
      g.translate(0, open * 5)
      paint(g, 'M-5 9Q2 3 9 7L2 2Z', red, black, 1.2)
    })
  }
  spark(g, 2, 0, 3 + 7 * v * v, ivory)
  g.restore()
}
export function bolt(g, age) {
  const phase = age * 20
  const grow = smooth(age * 8)
  g.save()
  g.lineJoin = 'round'
  // A red glass lantern pulled into a point, with two torn ribbons behind it.
  for (const j of [-1, 1]) {
    local(g, 0, 0, 0, () => {
      g.scale(grow, j)
      const bend = sin(phase + j) * 1.6
      paint(g, `M-4 1 Q-13 -2 -31 ${6 + bend}Q-20 ${2 + bend} -15 6L-19 8L-8 6Z`, wine, black, 1.5)
      paint(g, `M-5 3 Q-14 -1 -30 ${6 + bend} Q-20 ${2 + bend} -12 5Z`, red)
      paint(g, 'M-7 1Q-10 5 -16 7Q-9 8 -5 5Z', ivory)
      const t = (age * 4 + (j === 1 ? 0.5 : 0)) % 1
      shard(g, -16 - 18 * t, 5 + t * 3, -0.12, 2 * sin(PI * t), sin(PI * t), j === 1 ? gold : red)
    })
  }
  paint(g, 'M-11 0Q-2 -12 13 0Q-2 12 -11 0Z', red, black, 3)
  paint(g, 'M-11 0Q-2 -12 13 0Q-2 12 -11 0Z', red, ivory, 1.6)
  paint(g, 'M-8 0Q0 7 11 0Q2 3 -8 0', wine)
  for (const j of [-1, 1])
    local(g, 0, 0, 0, () => {
      g.scale(1, j)
      paint(g, 'M-6 0L-2 -7L2 -7L7 0L0 -4Z', black)
      paint(g, 'M-5 -1L-1 -6L1 -6L6 -1L0 -4Z', ivory)
    })
  spark(g, 0.2, 0, 4.4 + 0.6 * cos(phase), '#fff8d6')
  g.restore()
}
export function flint(g, elapsed, impact) {
  const t = elapsed / (impact ? 0.235 : 0.15)
  if (t < 0 || t >= 1) return
  const n = impact ? 10 : 6
  spark(g, 0, 0, (impact ? 15 : 10) * (1 - t), ivory, impact ? 0.6 : 0)
  for (let i = 0; i < n; i++) {
    const a = (i * PI * 2) / n + 0.21
    const d = (1 - (1 - t) ** 2) * ((impact ? 18 : 10) + (i % 3) * 3)
    shard(g, d * cos(a), d * sin(a), a, 5 * (1 - t), 1.4 * (1 - t), i % 3 ? red : gold)
  }
}
