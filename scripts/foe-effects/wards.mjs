// Local origin is the impact centre. The caller rotates the entire mark to its locked angle.
import { Path2D } from '@napi-rs/canvas'
const { sin, cos, PI, max, min } = Math,
  tau = 2 * PI
const ink = '#100b14',
  blood = '#ec1335',
  pale = '#fff0ce',
  gold = '#ffac63',
  ruby = '#ff4146'
const clamp = (x) => min(1, max(0, x))
function local(g, x, y, a, paint) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  paint()
  g.restore()
}
function repeat(g, n, fn, start = 0) {
  for (let i = 0; i < n; i++) local(g, 0, 0, start + (tau * i) / n, () => fn(i))
}
function paint(g, d, color, edge, w = 1) {
  const shape = typeof d === 'string' ? new Path2D(d) : d
  if (color) {
    g.fillStyle = color
    g.fill(shape)
  }
  if (edge) {
    g.strokeStyle = edge
    g.lineWidth = w
    g.stroke(shape)
  }
}
function dot(g, x, y, r, c) {
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fillStyle = c
  g.fill()
}
function glow(g, x, y, r, c) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, c)
  grad.addColorStop(1, c.slice(0, 7) + '00')
  dot(g, x, y, r, grad)
}
function jewel(g, x, y, w, h, c) {
  paint(g, `M${x - w} ${y}l${w} ${-h} ${w} ${h} ${-w} ${h}Z`, c)
}
export function contour(kind, r) {
  const path = new Path2D()
  if (kind === 'star') {
    const a = r.starWidth,
      b = r.starReach
    path.moveTo(a, a)
    for (let i = 0; i < 4; i++) {
      const c = cos((i * PI) / 2),
        s = sin((i * PI) / 2)
      for (const [x, y] of [
        [a, b],
        [-a, b],
        [-a, a],
      ])
        path.lineTo(c * x - s * y, s * x + c * y)
    }
  } else if (kind === 'cut') {
    const { outer, inner, pad, arc: a } = r,
      hi = outer - pad,
      lo = inner + pad,
      c = cos(a),
      s = sin(a)
    path.arc(0, 0, outer, a, tau - a)
    path.arc(hi * c, -hi * s, pad, -a, PI / 2 - a)
    path.arc(lo * c, -lo * s, pad, PI / 2 - a, PI - a)
    path.arc(0, 0, inner, -a, a, true)
    path.arc(lo * c, lo * s, pad, PI + a, 1.5 * PI + a)
    path.arc(hi * c, hi * s, pad, 1.5 * PI + a, tau + a)
  } else if (kind === 'ring') {
    path.arc(0, 0, r.crownOuter, 0, tau)
    path.moveTo(r.crownInner, 0)
    path.arc(0, 0, r.crownInner, 0, -tau, true)
  } else if (kind === 'mushroom' || kind === 'moon') path.arc(0, 0, r[kind], 0, tau)
  else throw Error(kind)
  path.closePath()
  return path
}
// Searing gills and spore sacs. The outer tips light in pairs.
function spores(g, p) {
  repeat(
    g,
    12,
    (i) => {
      const lit = min(i, 12 - i) <= p * 6
      local(g, 0, 0, 0.11 * (1 - p), () => {
        paint(g, 'M7 0Q42 -11 59 -9Q66 -7 68 0Q62 12 48 9Q30 3 7 0Z', '#4d0b20', lit ? ruby : '#b51b34', 1.2)
        paint(g, 'M16 0Q47 -1 55 -7Q54 -2 65 0Q54 1 55 7Q45 1 16 0', lit ? '#ff5428' : '#be1930')
        dot(g, 56, 0, 4.5, ink)
        dot(g, 56, 0, lit ? 3 : 1.6, lit ? gold : ruby)
        if (lit) dot(g, 55, -0.8, 1.2, pale)
      })
      local(g, 0, 0, PI / 12, () => {
        paint(g, 'M13 1Q43 -7 65 0Q44 -3 13 1', '#f42d38')
        dot(g, 65, 0, 1.4, gold)
      })
    },
    -PI / 2,
  )
  glow(g, 0, 0, 52, '#ff401698')
  repeat(g, 17, (i) => {
    const v = (p * 1.5 + i * 0.382) % 1
    dot(g, 23 + v * 43, sin(v * 5) * 4, 1.6 * sin(v * PI), i % 2 ? pale : gold)
  })
}
function eye(g, open) {
  paint(g, 'M-24 0 Q0 -22 24 0 Q0 22 -24 0Z', ink, gold, 1.2)
  g.scale(1, 0.2 + 0.8 * open)
  paint(g, 'M-20 0 Q0 -17 20 0 Q0 17 -20 0', blood)
  dot(g, 0, 0, 8, pale)
  jewel(g, 0, 0, 3, 8, ink)
}
function eclipse(g, p, cut) {
  const n = cut ? 12 : 8
  repeat(
    g,
    n,
    (i) => {
      if (cut) {
        paint(
          g,
          'M23 0C54 -3 58 -24 102 -23Q80 -11 85 1L113 -6Q101 24 55 14Q69 9 69 5Q47 -1 23 0Z',
          '#350b1d',
          '#ca1935',
          1.35,
        )
        paint(g, 'M42 -3Q63 -10 92 -18Q65 3 42 -3M64 12Q100 4 109 -3Q102 13 64 12', blood)
        paint(g, 'M36 1Q53 3 70 -7Q58 4 62 8Z', ruby)
        local(g, 87, -1, PI / 2 + 0.28, () => {
          g.scale(0.64, 0.64)
          eye(g, clamp(p * 3 - 0.09 * i))
        })
        jewel(g, 109, -12, 3, 2, gold)
      } else {
        paint(g, 'M20 0Q31 -16 53 -16L43 -7L60 0Q36 26 20 0Z', '#2e0719', '#d5182e')
        paint(g, 'M31 0L49 -6L44 0L53 2L36 8Z', blood)
        jewel(g, 53, 0, 6, 2.5, p > 0.75 ? pale : gold)
      }
    },
    cut ? PI / 12 : 0,
  )
  if (!cut) {
    dot(g, 0, 0, 35, ink)
    dot(g, 0, 0, 32, ruby)
    dot(g, 7 - 6 * p, -6 + 5 * p, 30, ink)
    eye(g, clamp(p * 1.6))
  }
}
function regalia(g, p, ring, phase) {
  const trim = phase === 2 ? '#c4ffef' : gold
  if (ring) {
    repeat(
      g,
      12,
      (i) => {
        paint(
          g,
          'M47 0L73 -18L64 -17L83 -22L96 -26L88 -12L127 0L88 12L96 26L64 17L73 18Z',
          '#300e22',
          '#c8203e',
          1.5,
        )
        paint(g, 'M52 0L85 -15L77 -4L120 0L77 4L85 15Z', blood)
        paint(g, 'M66 0L89 -9L113 0L89 9Z', ink, i % 2 ? ruby : gold, 1.3)
        const v = clamp(p * 2 - (i % 2))
        jewel(g, 89, 0, 9 + v * 13, 2 + 4 * v, v === 1 ? trim : ruby)
        jewel(g, 89, 0, 7, 2, ink)
        jewel(g, 123, 0, 4, 2.5, trim)
      },
      PI / 12,
    )
    repeat(g, 12, () => {
      paint(g, 'M46 0L73 -6L107 0L73 6Z', ink, ruby)
      jewel(g, 72, 0, 19, 3, gold)
      jewel(g, 72, 0, 12, 1.7, ink)
    })
  } else {
    repeat(g, 4, () => {
      paint(g, 'M0 0L49 -15L100 -8L154 0L100 8L49 15Z', '#290c21', ruby, 1.3)
      paint(g, 'M18 0L46 -8L35 -2L110 0L35 2L46 8Z', blood)
      paint(g, 'M76 -15L98 -12L150 0L98 12L76 15L114 0Z', '#b90f32', ruby)
      for (let j = 0; j < 4; j++) {
        jewel(g, 55 + j * 20, 0, 9, 4, p > (3 - j) * 0.23 ? gold : blood)
      }
      jewel(g, 138 - 97 * p, 0, 16, 5, trim)
      jewel(g, 138 - 97 * p, 0, 9, 2.5, ink)
    })
    repeat(g, 4, () => paint(g, 'M0 -14L16 -16L47 0L16 16L0 14Z', ink, gold))
    repeat(g, 4, () => paint(g, 'M-8 -6L36 0L-8 6Z', blood))
    repeat(g, 4, () => jewel(g, 10, 0, 18, 3, trim))
    dot(g, 0, 0, 5, ink)
    dot(g, 0, 0, 2, pale)
  }
}
function release(g, kind, r, v) {
  const t = 1 - (1 - v) ** 3
  if (kind === 'star') {
    repeat(g, 4, () => {
      jewel(g, 0, 0, 205, 18 * (1 - v) ** 2, pale)
      for (let i = 0; i < 6; i++)
        jewel(g, 25 * t + 22 * i, sin(12 * i) * 16 * t, 15 * (1 - v), 2, i % 2 ? pale : gold)
    })
  } else if (kind === 'mushroom') {
    repeat(
      g,
      27,
      (i) => {
        const x = r.mushroom * (0.17 + t * (0.64 + 0.22 * sin(i * 29)))
        const size = (1 - v) * (3 + 1.8 * sin(i * 18))
        jewel(g, x - 10 * (1 - t), 0, 32 * (1 - t), size, i % 3 ? gold : pale)
        dot(g, x, 0, size + 1, ink)
        dot(g, x, 0, size, i % 2 ? gold : ruby)
        dot(g, x - 0.6, -0.6, size * 0.52, pale)
      },
      0.22 * t,
    )
    glow(g, 0, 0, 42 * (1 - v), '#ffb459db')
  } else if (kind === 'ring') {
    repeat(
      g,
      12,
      (i) => {
        local(g, 80 + 44 * t, 0, (i % 2 ? 1 : -1) * v * 0.6, () => {
          paint(g, 'M-36 -6L-8 -4L8 -14L2 -5L29 0L2 5L8 14L-8 4L-36 6L-8 0Z', i % 2 ? gold : pale)
          jewel(g, 0, 0, 12, 3, blood)
        })
        jewel(g, 70 - 23 * t, 0, 26 * (1 - v), 2, pale)
      },
      PI / 12,
    )
  } else {
    const radius = kind === 'cut' ? r.outer : r.moon
    // Swept blades follow the tips of the thorn crown.
    repeat(
      g,
      3,
      () => {
        g.scale(radius / 100, radius / 100)
        paint(g, 'M-93 0 Q-48 -151 99 0Q-4 -102 -93 0', pale)
        paint(g, 'M-89 4 Q-39 -112 74 -18Q-23 -75 -89 4', gold)
        paint(g, 'M-63 -8 Q-2 -72 65 -9Q-15 -48 -63 -8', pale)
      },
      1.55 * t,
    )
    repeat(
      g,
      24,
      (i) => jewel(g, (0.37 + 0.53 * t + 0.09 * sin(55 * i)) * radius, 0, 9, 2, i % 2 ? gold : pale),
      -0.9 * t,
    )
  }
}
export function ward(g, kind, r, elapsed, delay, phase = 1) {
  const age = elapsed - delay
  if (elapsed < 0 || age >= 0.5) return
  const mask = contour(kind, r),
    p = clamp(elapsed / delay),
    flare = clamp((p - 0.79) / 0.21)
  g.save()
  g.lineJoin = 'round'
  if (age > 0) g.globalAlpha = 1 - clamp(age / 0.46)
  paint(g, mask, '#74092199', ink, 4.8)
  g.save()
  g.clip(mask)
  g.globalAlpha = age < 0 ? 0.7 + 0.3 * p : 1 - clamp(age / 0.28)
  if (kind === 'mushroom') spores(g, p)
  else if (kind === 'moon' || kind === 'cut') eclipse(g, p, kind === 'cut')
  else regalia(g, p, kind === 'ring', phase)
  g.globalAlpha = age < 0 ? 1 : 1 - clamp(age / 0.45)
  paint(g, mask, null, '#ff15323b', 12)
  paint(g, mask, null, '#ef122967', 6)
  if (age < 0) {
    // A gold rim travels clockwise with the fuse. Empty space never fills.
    g.save()
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, 230, -PI / 2, tau * p - PI / 2)
    g.closePath()
    g.clip()
    paint(g, mask, null, gold, 7)
    g.restore()
    g.globalAlpha = flare * 0.34
    paint(g, mask, '#ff3d24')
  } else {
    const v = clamp(age / 0.45)
    g.globalAlpha = (1 - v) ** 3
    paint(g, mask, age < 0.045 ? '#ffe3adcf' : ruby)
    g.globalAlpha = 1 - v
    release(g, kind, r, v)
  }
  g.restore()
  paint(g, mask, null, age >= 0 || flare > 0.67 ? pale : ruby, 2)
  g.restore()
}

// A narrow, barbed lantern arrow. Its red eye is the collision centre.
export function arrow(g, age) {
  const len = min(1, age * 6)
  glow(g, 0, 0, 16, '#ff243caf')
  local(g, -5, 0, 0, () => {
    g.scale(0.04 + len, 1)
    paint(g, 'M0 -2 L-52 0L0 2Z', blood)
    paint(g, 'M0 0 L-36 -1 L-16 0 L-22 2Z', gold)
    for (const side of [-1, 1])
      local(g, 0, 0, 0, () => {
        g.scale(1, side)
        paint(g, 'M1 2 Q-12 3 -23 8 L-19 4 L-33 6 Q-28 0 -11 0Z', ink)
        paint(g, 'M-5 1Q-13 2 -20 6L-15 3L-26 4Q-20 1 -5 1', ruby)
        for (let i = 0; i < 3; i++) {
          const v = (age * 3 + i * 0.31 + side * 0.08 + 1) % 1
          jewel(g, -18 - 28 * v, side * 2 + v * 6, 2 * (1 - v), 0.8, i % 2 ? gold : ruby)
        }
      })
  })
  paint(g, 'M12 0 Q0 -2 -10 -10 L-8 -4 L-17 0 L-8 4 L-10 10 Q0 2 12 0Z', ink, ink, 2.4)
  paint(g, 'M11 0 Q0 -2 -9 -9 L-6 -4 L-15 0 L-6 4 L-9 9 Q0 2 11 0Z', ruby, pale, 1)
  jewel(g, -1, 0, 11, 4.7, ink)
  jewel(g, 0, 0, 7, 4, blood)
  jewel(g, 0, 0, 4.8, 2.4, pale)
}
export function spark(g, v, impact) {
  if (v < 0 || v >= 1) return
  g.save()
  if (impact) {
    g.globalAlpha = 1 - v
    glow(g, 0, 0, 24, ruby)
    repeat(
      g,
      11,
      (i) => jewel(g, 5 + v * (16 + 8 * sin(i * 27)), 0, 9 * (1 - v), 2, i % 3 ? ruby : pale),
      v * 0.25,
    )
  } else {
    glow(g, 0, 0, 10 + 12 * v, '#ff1c2bcd')
    const s = 3 + 10 * v ** 3
    jewel(g, 0, 0, 1.7, s * 1.2, pale)
    jewel(g, 0, 0, s, 1.4, pale)
    repeat(g, 6, () => jewel(g, 20 - 16 * v, 0, 2, 1, ruby), v * 1.4)
  }
  g.restore()
}
