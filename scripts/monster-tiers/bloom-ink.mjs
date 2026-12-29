// Botanical actors share the same ink, hit response and cut-paper dissolution.
const { sin, cos, max, min, PI } = Math
export const tau = Math.PI * 2
export const palette = {
  ink: '#090a0e',
  ivory: '#ffedcb',
  shade: '#c2bb9d',
  sea: '#103b3c',
  pine: '#071e24',
  teal: '#28605a',
  red: '#f51c30',
  wine: '#8d0c23',
  mint: '#8df2ce',
  ember: '#ffaf68',
}
export function ramp(t, a, b) {
  const h = min(1, max(0, (t - a) / (b - a)))
  return h * h * (3 - 2 * h)
}
export const wave = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))
export function noise(i) {
  const v = sin((i + 11) * 272.2) * 9167.3
  return v - Math.floor(v)
}
export function pen(c) {
  const { ink, ivory, red } = palette
  function at(x, y, r, paint, sx = 1, sy = sx) {
    c.save()
    c.translate(x, y)
    c.rotate(r)
    c.scale(sx, sy)
    paint()
    c.restore()
  }
  function shade(fill, stroke, w, p) {
    if (fill) {
      c.fillStyle = fill
      if (p) c.fill(p)
      else c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = w
      if (p) c.stroke(p)
      else c.stroke()
    }
  }
  function shape(path, fill, stroke, w = 3) {
    shade(fill, stroke, w, new Path2D(path))
  }
  function oval(x, y, rx, ry, fill, stroke, w = 2) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, tau)
    shade(fill, stroke, w)
  }
  function glint(x, y, r, color, angle = 0) {
    if (r <= 0.01) return
    at(x, y, angle, () => shape('M0 -1.4L.19 -.24L1 0L.19 .2L0 1.4L-.19 .2L-1 0L-.19 -.24Z', color), r)
  }
  function eyes(x, y, size, closed, light = red) {
    for (const dir of [1, -1]) {
      at(
        x + (dir === 1 ? 0 : 24 * size),
        y - (dir === 1 ? 0 : 2 * size),
        0,
        () => {
          shape('M-13 -8Q4 -4 13 3Q-6 15 -13 -8Z', light)
          shape('M-9 -5L9 3L-3 -1Z', light === red ? '#ff5943' : ivory)
        },
        size * dir * (dir === 1 ? 1 : 0.68),
        size * (1 - closed * 0.92),
      )
    }
  }
  function fade(t, paint, accent, width, x = 0) {
    // Stroke and dissolve only on this actor: no overlay on other actors or on the backdrop.
    const cut = ramp(t, 0.38, 0.8)
    if (cut < 1) {
      c.save()
      if (cut > 0) {
        c.beginPath()
        c.moveTo(-210, 36)
        for (let i = -210; i <= 210; i += 4) c.lineTo(i, -164 + 203 * cut - 25 * noise(i))
        c.lineTo(210, 36)
        c.clip()
      }
      paint()
      c.restore()
    }
    if (t > 0 && t < 0.3) {
      const w = Math.sin(PI * ramp(t, 0, 0.3))
      glint(x, -85, 26 * w, accent, 0.52)
      glint(x, -85, 14 * w, ivory, -0.13)
    }
    for (let i = 0; i < 78; i++) {
      const start = 0.39 + 0.31 * noise(i + 4)
      const v = (t - start) / (0.19 + 0.107 * noise(i + 102))
      if (v < 0 || v >= 1) continue
      const fall = 1 - ramp(v, 0.14, 1)
      const xp = x + (noise(i + 23) - 0.5) * width - 27 * v
      const yp = -10 - (0.7 - start) * 288 - v * 88
      at(
        xp,
        yp,
        i + v * 4,
        () => shape('M-7 3L-4 -2L9 -4L3 2Z', i % 5 === 0 ? ivory : i % 3 ? ink : accent),
        fall * (0.43 + noise(i + 9)),
      )
    }
  }
  return { at, shape, oval, glint, eyes, fade }
}
