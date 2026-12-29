// Reusable ink strokes for the two weapon attacks and their death dissolves.
const { sin, cos, PI } = Math
const bone = '#ffedcb',
  blood = '#f51c30',
  black = '#090a0e'
const seed = (n) => (((sin(n * 14.79 + 3.2) * 466.92) % 1) + 1) % 1
export function ease(t, a, b) {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return (3 - 2 * s) * s * s
}
export const pulse = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d))
export function strokes(c) {
  function at(x, y, angle, paint, sx = 1, sy = sx) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(sx, sy)
    paint()
    c.restore()
  }
  function path(d, fill, stroke, width = 3) {
    const p = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke(p)
    }
  }
  function oval(x, y, w, h, fill, stroke, width = 2) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
    c.fillStyle = fill
    c.fill()
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke()
    }
  }
  function gleam(x, y, w, h, fill = bone, stroke) {
    at(x, y, 0, () => {
      c.scale(w / 10, h / 10)
      path('M0 -10L2.05 -2.05L10 0L2.05 2.05L0 10L-2.05 2.05L-10 0L-2.05 -2.05Z', fill, stroke, 1)
    })
  }
  function burst(x, y, t, r, n = 17) {
    if (t < 0 || t >= 1) return
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * (i + seed(i))) / n
      const d = r * (0.52 + seed(i + 53) * 0.48) * (1 - (1 - t) ** 3)
      at(
        x + cos(a) * d,
        y + sin(a) * d * 0.72,
        a,
        () => path('M-12 0L3 -2L10 0L1 2Z', i % 3 ? blood : bone),
        (0.63 + seed(i + 17)) * (1 - t),
      )
    }
  }
  function dust(x, s, w = 1) {
    if (s < 0 || s >= 1) return
    for (let j = 0; j < 12; j++) {
      const k = seed(4 + j)
      const a = j % 2 ? 1 : -1
      at(
        x + a * w * (14 + s * (25 + 44 * k)),
        -5 - (6 + 21 * seed(j)) * sin(PI * s),
        0.32 * a,
        () => path('M-8 2L4 -3L12 1Z', j % 3 ? '#5b8479' : bone),
        w * (1 - s),
      )
    }
  }
  // A ragged ink edge traverses the fallen body, followed by lofted shards.
  function death(t, draw) {
    if (t < 0.77) {
      c.save()
      if (t > 0.39) {
        const edge = -153 + ((t - 0.39) / 0.38) * 192
        c.beginPath()
        c.moveTo(-220, 40)
        for (let x = -220; x <= 220; x += 5) c.lineTo(x, edge + seed(x) * 25)
        c.lineTo(220, 40)
        c.clip()
      }
      draw()
      if (t > 0.035 && t < 0.11) {
        c.globalCompositeOperation = 'source-atop'
        c.globalAlpha *= pulse(t, 0.035, 0.05, 0.075, 0.11)
        c.fillStyle = bone
        c.fillRect(-205, -232, 414, 256)
      }
      c.restore()
    }
    burst(-20, -92, (t - 0.02) / 0.25, 76, 20)
    dust(0, (t - 0.31) / 0.26, 1.12)
    for (let j = 0; j < 103; j++) {
      const begin = 0.43 + 0.25 * seed(j + 8)
      const s = (t - begin) / (0.23 + seed(j + 32) * 0.09)
      if (s < 0 || s >= 1) continue
      const x = -118 + seed(j + 12) * 182 - s * 44
      const y = -Math.min(102, (0.69 - begin) * 500) - (55 + 66 * seed(j + 98)) * s
      at(
        x,
        y,
        2 * PI * seed(j + 73) + 4 * s,
        () => path('M-6 4L-3 -3L7 -7L3 3Z', j % 6 === 0 ? bone : j % 4 === 0 ? blood : black),
        (0.55 + seed(41 + j)) * (1 - s),
      )
    }
  }
  return { at, path, oval, gleam, death, dust, burst }
}
