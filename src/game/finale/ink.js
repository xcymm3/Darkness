// Drawing primitives shared by the game and the offline motion plates. Coordinates are local to the actor.
export const { sin, cos, PI, abs, min, max, sqrt } = Math,
  tau = 2 * PI,
  sides = [-1, 1]
export const ink = '#090d14',
  bone = '#ffe9cc',
  shade = '#e0bfa0',
  wine = '#561427',
  red = '#f52a44',
  ruby = '#b41031',
  sun = '#ffbc69',
  white = '#fffce3',
  black = '#050910'
export const clamp = (v) => min(1, max(0, v)),
  lerp = (a, b, t) => a + (b - a) * t
export function s(v, a = 0, b = 1) {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const wave = (v, a, b, c, d) => s(v, a, b) * (1 - s(v, c, d)),
  noise = (i) => 0.5 + 0.5 * sin(41.29 * i + 183 * cos(28 * i))
export let g
export function bind(ctx) {
  g = ctx
  g.lineCap = 'round'
  g.lineJoin = 'round'
}
export function at(x, y, ang, fn, sx = 1, sy = sx) {
  if (!sx || !sy) return
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  g.scale(sx, sy)
  fn()
  g.restore()
}
export function alpha(amount, fn) {
  if (amount <= 0) return
  g.save()
  g.globalAlpha *= clamp(amount)
  fn()
  g.restore()
}
export function mirror(fn) {
  for (const j of sides) at(0, 0, 0, () => fn(j), j, 1)
}
function paint(p, col, edge, w) {
  if (col) {
    g.fillStyle = col
    g.fill(p)
  }
  if (edge) {
    g.lineWidth = w
    g.strokeStyle = edge
    g.stroke(p)
  }
}
export function path(d, col = ink, edge = bone, w = 1.5) {
  paint(new Path2D(d), col, edge, w)
}
export function line(d, col = bone, w = 1.5) {
  path(d, null, col, w)
}
export function arc(x, y, r, col = bone, w = 1.5, start = 0, end = tau, h = r) {
  if (r <= 0 || h <= 0) return
  const p = new Path2D()
  p.ellipse(x, y, r, h, 0, start, end)
  paint(p, null, col, w)
}
export function disk(x, y, r, col, edge, w = 1, h = r) {
  if (r <= 0 || h <= 0) return
  const p = new Path2D()
  p.ellipse(x, y, r, h, 0, 0, tau)
  paint(p, col, edge, w)
}
export function star(x, y, w, h, col = bone, ang = 0) {
  if (w <= 0 || h <= 0) return
  at(x, y, ang, () => path('M0 -1 L.15 -.15 1 0 .15 .15 0 1 -.15 .15 -1 0 -.15 -.15 Z', col, null), w, h)
}
export function glint(x, y, r, a = 0, col = white) {
  star(x, y, r * 0.64, r, col, a)
}
export function pulseStar(x, y, r, col, ang = 0) {
  star(x, y, r, r * 1.18, col, ang)
  star(x, y, r * 0.56, r * 0.68, white, ang)
}
export function shatter(x, y, t, r, col, count = 18, gravity = 40) {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < count; i++) {
    const a = ((i + noise(i) * 0.6) * tau) / count,
      v = clamp(t * (1 + 0.45 * noise(i - 60)))
    const d = r * (1 - (1 - v) ** 2) * (0.34 + noise(i + 30) * 0.66)
    const size = (1 - v) * (0.5 + noise(i + 51)) * r * 0.072
    if (size < 0.5) continue
    at(
      x + d * cos(a),
      y + d * sin(a) + gravity * v * v,
      a + t * (noise(i + 10) - 0.5) * 7,
      () => {
        path('M-1 0 L.92 -.3 .44 .18 -.5 .27Z', i % 3 === 0 ? bone : col, null)
      },
      size,
    )
  }
}
export function orbit(r, angle, n, col, w = 1.6, skip = 0) {
  for (let i = 0; i < n; i++) {
    if (skip && i % skip === 0) continue
    const a = angle + (i * tau) / n
    arc(0, 0, r, col, w, a + 0.085, a + tau / n - 0.085)
    star(r * cos(a), r * sin(a), 4 * w, 1.55 * w, col, a)
  }
}
