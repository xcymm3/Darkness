// The base of the cap, the two wrist roots and the feet are the same across the family.
import { palette, tau, pen, ramp, wave, noise } from './bloom-ink.mjs'
const { ink, ivory, shade, sea, teal, red, wine, ember } = palette
const { sin, cos, PI } = Math

function pose(action, t) {
  if (action === 'idle' || action === 'move') t %= 1
  const phase = (t % 1) * tau
  const move = action === 'move',
    dead = action === 'death'
  const fuse = action === 'detonate' ? ramp(t, 0, 0.55) : 0
  const pulse = fuse * (0.5 - 0.5 * cos((9 * PI * t * t) / 0.3025))
  const hop = move ? Math.sin(PI * ramp(t, 0.11, 0.87)) : 0
  const coil = move ? wave(t, 0.002, 0.1, 0.12, 0.24) + wave(t, 0.75, 0.88, 0.9, 1) : 0
  const collapse = dead ? ramp(t, 0.17, 0.42) : 0
  const hit = dead ? wave(t, 0.01, 0.12, 0.14, 0.32) : 0
  const stumble = dead ? ramp(t, 0, 0.22) : 0
  return {
    phase,
    hop,
    coil,
    collapse,
    hit,
    fuse,
    pulse,
    dead,
    rootX: -20 * stumble + hop * 8,
    rootY: -57 + 3 * sin(phase) - 43 * hop + 5 * coil - 4 * collapse - 16 * hit,
    lean: 0.042 * sin(phase) + (move ? 0.14 * sin(phase) : 0) - 0.31 * hit - 0.32 * collapse,
    blink: dead ? ramp(t, 0.08, 0.22) : action === 'idle' ? wave(t, 0.6, 0.66, 0.68, 0.74) : 0,
    capTilt: 0.052 * sin(phase - 0.5) - 0.035 - 0.11 * hop + 0.05 * coil + 0.21 * hit + 0.57 * collapse,
    capY: -40 + 3 * cos(phase) - 4 * hop + 3 * coil - 9 * fuse - 5 * pulse + 28 * collapse,
    capX: -5 - 5 * hop + 22 * collapse,
    capWidth: 1 + 0.06 * coil - 0.09 * hop + 0.19 * fuse + 0.042 * pulse,
    capHeight: 1 - 0.11 * coil + 0.082 * hop + 0.24 * fuse + 0.07 * pulse - 0.28 * collapse,
  }
}

function feet(b, p) {
  const { at, shape } = b
  for (const dir of [-1, 1]) {
    const x = dir * (27 + 7 * p.coil + 9 * p.collapse) + p.rootX + dir * 14 * p.hop
    const y = -2 - 33 * p.hop - 14 * p.hit - dir * p.hop * 5
    const edge = dir > 0 ? ivory : shade
    const ankle = `M${p.rootX + dir * 20} ${p.rootY + 28}L${x} ${y - 13}`
    shape(ankle, null, edge, 15)
    shape(ankle, null, ink, 11)
    at(x, y, -dir * 0.34 * p.hop, () => {
      shape('M-15 0Q-19 -16 -2 -23Q13 -19 15 -4L13 -1Z', ink, edge, 2)
      for (let j = -1; j < 2; j++)
        at(j * 8, -1, -0.1, () => shape('M-6 0Q-6 -13 2 -11Q8 -8 8 2Q4 -2 -6 0Z', edge, ink, 2))
    })
  }
}

function gills(b, tier, p) {
  const { shape, at, oval, glint } = b
  if (tier > 0) {
    for (const dir of [-1, 1]) {
      at(66 * dir, 9, dir * 0.13 + 0.14 * sin(p.phase - 0.4), () => {
        shape('M-2 -2V21', null, ivory, 2.2)
        if (tier === 2) shape('M-10 17Q-4 21 -1 16Q1 21 7 17L-1 33Z', red, ink, 2)
        else oval(-2, 22, 5, 8, red, ink, 2)
      })
    }
  }
  shape('M-92 11Q-17 -30 91 -4Q94 18 47 19L38 16Q-13 11 -42 26Q-84 33 -92 11Z', ivory, ink, 3)
  for (let i = -5; i <= 5; i++) {
    const x = i * 15
    const lit = p.fuse > 0.06 + 0.14 * Math.abs(i)
    shape(`M${x} ${-9 + (x * x) / 920}Q${x + 7} 6 ${16 + 0.28 * x} 12L${x + 4} 6Z`, lit ? red : ink)
    if (lit) glint(x, 2, 2 + p.pulse * 5, ember)
  }
}

function cap(b, tier, p) {
  const { shape, glint, at, oval } = b
  if (!tier) {
    shape(
      'M-93 3C-77 -27 -45 -34 -24 -61Q-2 -80 25 -54Q58 -27 92 -6Q101 18 68 17Q-4 0 -69 24Q-98 27 -93 3Z',
      ink,
      ivory,
      4,
    )
    shape('M-78 -6Q-52 -25 -35 -34L-36 -24L-21 -34L-32 -19L-62 -13Z', sea)
    for (const [x, y, r] of [
      [-10, -54, 14],
      [-47, -25, 14],
      [23, -30, 16],
      [54, -15, 7],
      [-13, -21, 6],
    ]) {
      at(x, y, 0.009 * x, () => {
        oval(0, 0, r, r * 0.52, wine)
        oval(1, -2, r * 0.74, r * 0.3, p.fuse > 0.65 ? ember : red)
        glint(0, 0, (4 + 12 * p.pulse) * p.fuse, ivory)
      })
    }
  } else if (tier === 1) {
    shape(
      'M-97 10L-79 -16L-83 -25L-57 -27Q-43 -41 -39 -61L-28 -50L-3 -75L18 -59L36 -66L43 -41L75 -33L69 -24L99 -5L89 10L-73 21Z',
      ink,
      ivory,
      4,
    )
    shape('M-85 1L-61 -21L-69 -20L-44 -30L-48 -18L-40 -22L-41 -14L-18 -20L-52 -10Z', teal)
    shape(
      'M-43 -6L-24 -28L-34 -26L-22 -44L-17 -37L-7 -49L-13 -32L-7 -33Z M30 -12L23 -26L31 -21L19 -44L45 -17L39 -20L60 -9Z',
      red,
    )
    shape('M-13 -12L0 -38L-1 -24L14 -42L8 -13Z', wine)
    shape('M-5 -68L-25 -45L-8 -54L2 -41L12 -55Z', p.fuse > 0.5 ? ember : red)
    for (const [x, y] of [
      [-62, -11],
      [-20, -21],
      [27, -28],
      [61, -19],
    ])
      glint(x, y, 4 + p.pulse * 8, p.fuse > 0.45 ? ivory : ember, 0.44)
  } else {
    shape(
      'M-97 8Q-75 -10 -95 -44Q-65 -23 -44 -32Q-49 -48 -52 -53Q-32 -42 -20 -58L6 -71L30 -53Q39 -47 58 -61L49 -39Q75 -33 95 -52Q80 -18 97 -4L94 6L-90 16Z',
      ink,
      ivory,
      4,
    )
    shape(
      'M-93 5Q-74 -6 -85 -31Q-55 -16 -30 -35L-17 -13ZM26 -19Q41 -39 58 -32Q69 -31 88 -42Q75 -22 81 -12Z',
      wine,
    )
    shape(
      'M-93 7Q-71 -1 -76 -24Q-65 -10 -33 -24L-50 -15L-44 -16Z M37 -15L57 -27L54 -22L81 -34L69 -20L76 -20Z',
      red,
    )
    // A crescent mask around the dark spore sac stays readable during inflation.
    at(0, -41, 0.08 * sin(p.phase), () => {
      oval(0, 0, 31, 31, wine, ivory, 2.7)
      oval(0, 0, 27, 27, p.fuse > 0.8 ? ember : red)
      oval(3, -4, 21, 21, ink)
      shape('M-24 -19Q-28 6 -7 16Q10 26 24 8Q15 29 -8 24Q-32 17 -24 -19', ivory)
      glint(4, -5, 10 + 7 * p.pulse, p.fuse > 0.55 ? ember : red)
      glint(4, -5, 5, ivory)
    })
    for (const dir of [-1, 1]) glint(dir * 48, -23, 7 + 4 * p.pulse, ivory, 0.1 * dir)
  }
  gills(b, tier, p)
}

function drawBody(b, tier, p) {
  const { at, shape, eyes, glint } = b
  feet(b, p)
  at(p.rootX, p.rootY, p.lean, () => {
    shape(
      'M-38 -36Q-64 -10 -47 26L-61 46L-38 37L-31 48L-18 41L0 51L16 44L42 48L34 31Q49 -10 35 -34Z',
      ink,
      ivory,
      4,
    )
    shape(
      'M-44 7L-54 23L-37 20L-39 34L-21 27L-16 42L-1 31L12 41L20 31L33 35L29 19L12 23L3 15L-14 25Z',
      tier === 2 ? wine : sea,
      shade,
      2,
    )
    if (tier) shape('M-31 17L-8 24L4 18L27 21L12 26L2 38L-8 28Z', tier === 2 ? ivory : red)
    if (tier === 2) glint(2, 29, 5, red)
    for (const d of [-1, 1]) {
      const angle = -d * (p.hop * 0.93 + p.fuse * 0.85 + 0.14 * sin(p.phase) - p.collapse * 0.44)
      at(d * 35, 5, angle, () => shape('M0 -4Q-21 4 -19 29L-12 23L-8 35L-3 22L4 28L7 6Z', ivory, ink, 2), -d, 1)
    }
    eyes(1, -2, 1.08, p.blink, p.fuse > 0.82 ? ember : red)
    at(p.capX, p.capY, p.capTilt, () => cap(b, tier, p), p.capWidth, p.capHeight)
  })
}

// Only the completed fuse can trigger this burst. Defeat uses the separate collapse below.
function blast(c, b, tier, u) {
  if (u >= 1) return
  const { at, shape, glint, oval } = b
  const expansion = ramp(u, 0, 0.46)
  const fade = 1 - ramp(u, 0.21, 0.84)
  const progress = 1 - (1 - u) ** 3
  c.save()
  c.globalAlpha *= fade
  const radius = 52 + 110 * expansion
  oval(0, -13, radius, radius * 0.14, null, red, 6 * (1 - 0.9 * expansion))
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14
    const h = (84 + noise(i) * 37) * (0.8 + 0.33 * expansion)
    at(
      0,
      -102,
      a,
      () => {
        shape(`M-27 -14L-26 -60L-11 -49L2 -${h}L11 -51L23 -73L29 -15Z`, i % 2 ? wine : red)
        shape(`M-14 -16L-10 -42L-5 -35L2 -${h * 0.82}L8 -31L13 -43L17 -13Z`, i % 2 ? ember : red)
      },
      fade,
      0.84 * fade,
    )
  }
  oval(0, -102, 48 * fade, 38 * fade, ember)
  glint(0, -102, 70 * fade, ivory, 0.15)
  glint(0, -102, 41 * fade, ivory, 0.92)
  c.restore()
  for (let i = 0; i < 39; i++) {
    const a = ((i + noise(i)) * tau) / 39
    const r = 79 + noise(i + 2) * 85
    const x = cos(a) * r * progress,
      y = -98 + sin(a) * r * 0.61 * progress + 12 * u * u
    const size = (1 - ramp(u, 0.2, 1)) * (0.45 + noise(i + 7))
    if (i % 3 === 0) glint(x, y, 8 * size, ivory, a + u)
    else
      at(x, y, a + u * 6, () => shape('M-11 -3L4 -6L10 1L-2 3Z', i % 2 ? ink : tier === 2 ? ember : red), size)
  }
}

export function animate(c, tier, action, t) {
  const p = pose(action, t),
    b = pen(c)
  c.save()
  c.lineCap = c.lineJoin = 'round'
  if (action === 'detonate' && t >= 0.55) blast(c, b, tier, (t - 0.55) / 0.45)
  else if (p.dead) b.fade(t, () => drawBody(b, tier, p), red, 152, -12)
  else {
    if (p.fuse) {
      const rx = 65 + 70 * p.fuse
      b.oval(0, -8, rx, rx * 0.15, '#f51c3026', red, 1.6 + p.pulse * 2)
      for (let i = 0; i < 16; i++) {
        const a = (tau * i) / 16
        b.at(rx * cos(a), -8 + rx * 0.15 * sin(a), 0, () =>
          b.shape('M-5 0L0 -11L5 0L0 -3Z', p.fuse > i / 16 ? ivory : red),
        )
      }
    }
    drawBody(b, tier, p)
  }
  c.restore()
}
