// Offline costume study. All three skins consume exactly the same sampled
// skeleton, right-facing, ankle plane y = 0. The game does not import this file.
import { pose, clips } from '../../src/game/duskSprout.js'
import { Path2D } from '@napi-rs/canvas'

const ink = '#090a0e',
  ivory = '#ffeace',
  rim = '#dfcba6',
  leaf = '#113d40',
  jade = '#235d5b'
const red = '#ff202e',
  wine = '#600e23',
  rose = '#99142b',
  deep = '#081b1f'
const { sin, cos, PI, max, min } = Math
const tau = 2 * PI
const sat = (t) => max(0, min(1, t))
const smooth = (t) => sat(t) ** 2 * (3 - 2 * sat(t))
const noise = (i) => ((sin(i * 83.72 + 7.29) * 617.73) % 1) * 0.5 + 0.5

export function skeleton(action, frame) {
  const phase = action === 'run' || action === 'idle' ? (frame % clips[action]) / clips[action] : frame
  const p = pose(action, phase)
  const hx = -50 - p.stretch,
    hy = -86 + p.hip
  const sx = 35 + p.stretch,
    sy = -75 + p.chest
  const lean = Math.atan2(sy - hy - 11, sx - hx)
  const cycle = tau * (p.bite || p.dead ? frame / 36 : phase)
  const blink = p.dead
    ? 1 - smooth((frame - 5) / 4)
    : action === 'idle'
      ? 1 - 0.97 * max(0, 1 - Math.abs(phase - 0.72) * 22)
      : 1
  return { ...p, hx, hy, sx, sy, lean, frame, cycle, blink }
}

// Paths are specified around each piece's own pivot, never in screen coordinates.
function brushes(g) {
  function fill(path, color, edge, width = 4) {
    const shape = new Path2D(path)
    if (edge) {
      g.strokeStyle = edge
      g.lineWidth = width
      g.stroke(shape)
    }
    g.fillStyle = color
    g.fill(shape)
  }
  function at(x, y, angle, draw) {
    g.save()
    g.translate(x, y)
    if (angle) g.rotate(angle)
    draw()
    g.restore()
  }
  return { g, fill, at }
}

function paw({ fill, at }, [px, py, front, near], x, y) {
  const outline = near ? ivory : '#81978b',
    skin = near ? ink : deep
  const flex = max(0, 1 - Math.hypot(x - px, y - py) / 145)
  const jointX = (x + px) / 2 + (front ? -1 : 1) * (10 + 35 * flex)
  const jointY = (y + py - 9) / 2
  const limb = (ax, ay, bx, by, r, t, edge) => {
    const len = Math.hypot(bx - ax, by - ay)
    at(ax, ay, Math.atan2(by - ay, bx - ax), () => {
      fill(
        `M0 -${r} Q${len / 2} -${t} ${len} -${t} q${t * 1.9} ${t} 0 ${t * 2} Q${len / 2} ${r} 0 ${r} q${-r * 1.8} -${r} 0 -${r * 2}Z`,
        skin,
        edge ? outline : null,
        near ? 7 : 4,
      )
      if (!edge && near && t === 8) fill(`M0 7Q${len * 0.38} 3 ${len} 5 L${len} 8 L0 9Z`, leaf)
    })
  }
  for (const edge of [true, false]) {
    limb(x, y, jointX, jointY, front ? 16 : 24, 10, edge)
    limb(jointX, jointY, px, py - 9, 10, 8, edge)
  }
  at(px, py, min(0, py) * 0.003, () => {
    fill('M-10 -13Q-12 -3 -6 -3L20 -4Q13 -19 1 -17Z', skin, outline, near ? 5 : 3)
    for (let i = 2; i >= 0; i--)
      at(1 + 7 * i, -7 - i * 0.4, 0.06 * i, () =>
        fill('M-4 1 Q-5 -10 3 -7 Q10 -4 10 7 Q6 2 0 3Z', outline, ink, 2.6),
      )
  })
}

function tail({ fill, at }, p, tier) {
  const wave = 13 * (p.run ? cos(p.cycle) : sin(p.cycle + 0.2))
  at(p.hx - 30, p.hy + 3, p.tail, () => {
    if (tier === 0) {
      fill(
        `M6 -14Q-10 16 -33 8C-58 2 -87 ${-19 + wave} -101 ${25 + wave} Q-89 ${9 + wave} -66 ${18 + wave}C-31 38 -10 32 16 1Z`,
        ink,
        ivory,
        6,
      )
      fill(
        `M-104 ${31 + wave}Q-86 ${-22 + wave} -53 ${4 + wave}L-68 ${2 + wave}L-62 ${9 + wave}Q-89 ${-6 + wave} -104 ${31 + wave}Z`,
        ivory,
      )
    } else if (tier === 1) {
      fill(`M9 -13Q-28 38 -69 ${-16 + wave}L-74 ${-10 + wave}Q-41 50 7 10Z`, ink, ivory, 6)
      at(-67, wave - 10, wave * 0.009, () => {
        fill('M3 4C-22 2 -19 -25 -39 -37Q-18 -34 -10 -20Q-10 -33 -22 -50Q10 -40 3 4Z', ivory, ink, 3)
        fill('M-3 1Q-21 -12 -24 -25L-9 -11L-10 -17L-6 -15Q-3 -20 -10 -35Q3 -23 -3 1', ink)
      })
    } else {
      fill(
        `M15 -12C-30 11 -100 ${-28 + wave} -59 ${-81 + wave}C-123 ${-54 + wave} -120 26 8 19Z`,
        ink,
        ivory,
        5,
      )
      fill(`M-65 ${-75 + wave} Q-92 ${-32 + wave} -44 -5Q-99 -19 -90 ${-49 + wave}Z`, leaf)
      fill(
        `M-64 ${-81 + wave}Q-101 ${-63 + wave} -101 -13Q-88 ${-62 + wave} -74 ${-62 + wave}L-79 ${-49 + wave}Z`,
        ivory,
      )
    }
  })
}

function body(b, p) {
  const { g, at, fill } = b
  const { hx, hy, sx, sy, lean, feet, stretch } = p
  paw(b, feet[0], hx + 12, hy)
  paw(b, feet[2], sx + 12, sy)
  at((sx + hx) / 2, (sy + hy) / 2, lean, () => {
    g.scale(1 + stretch / 90, 1)
    fill('M-71 24C-104 -21 -61 -57 -21 -56Q40 -65 84 -20L71 14Q22 42 -13 27L-32 34Z', ink, ivory, 8)
    fill('M-75 0Q-71 -48 -8 -45L-27 -32Q-58 -36 -75 0 M-21 13 Q8 28 42 5 L24 24 L-11 21', leaf)
  })
  paw(b, feet[1], hx, hy + 3)
  at(hx, hy, 0, () => {
    fill('M-26 24Q-47 -17 -16 -36Q20 -46 30 -10Q-6 -28 -26 24', ink)
    fill(
      'M-31 22Q-45 -10 -23 -29Q-6 -43 20 -28Q-12 -42 -25 -18Q-36 -3 -31 22 M30 -12Q29 16 15 25L25 21L18 38Q38 22 30 -12',
      ivory,
    )
    fill('M-23 -12Q-5 -32 17 -18Q-7 -21 -23 -12', leaf)
  })
  paw(b, feet[3], sx - 2, sy + 4)
}

// The bud follows the spine instead of swivelling with the jaw.
function back({ g, fill, at }, p, tier) {
  at(p.sx + 4, p.sy - 23, p.lean * 0.44 + p.sweep, () => {
    g.scale(1 + 0.035 * sin(p.cycle), 1)
    if (!tier) {
      fill('M4 -22Q-67 -84 -131 -32Q-82 -43 -51 -9Q-70 -16 -79 -12Q-48 -9 -27 24L18 18Z', ink)
      fill('M-8 -25Q-61 -86 -138 -30Q-74 -62 -36 -21Q-50 -25 -68 -19Q-40 -22 -23 -6Z', ivory)
      fill('M-53 -35Q-23 -34 -9 -11Q-34 -30 -53 -35', leaf)
      fill('M15 -30Q-30 -108 -118 -77Q-51 -73 -28 -21L4 -7Z', ink)
      fill(
        'M9 -34Q-31 -114 -126 -75Q-80 -87 -49 -58L-60 -59Q-36 -50 -22 -27Q-25 -40 -35 -53Q-13 -41 -2 -15Z',
        ivory,
      )
    } else if (tier === 1) {
      fill('M-7 -12Q-60 -85 -120 -42Q-82 -50 -57 -18Q-99 -33 -122 -10Q-74 -25 -46 11L9 15Z', leaf, ink, 5)
      fill(
        'M-123 -42Q-87 -83 -41 -41Q-78 -54 -91 -47Q-79 -48 -61 -31Q-83 -53 -123 -42 M-123 -10Q-94 -39 -51 -9Q-90 -25 -123 -10',
        ivory,
      )
      fill(
        'M20 8C6 -81 -107 -155 -164 -54Q-134 -90 -98 -83L-106 -70L-87 -81Q-67 -79 -52 -65L-69 -55Q-38 -63 -23 -36L-26 -55Q-6 -24 -5 -3Z',
        ivory,
        ink,
        4,
      )
      fill('M-55 -73Q-14 -49 -4 -10L-18 -43Q-38 -68 -55 -73Z', ink)
      at(-70, -8, 0.1 + 0.11 * sin(p.cycle + 0.6) + p.jaw * 0.22, () => {
        fill(
          'M1 2C-21 1 -34 -23 -25 -42L-17 -39Q-19 -47 -14 -56Q-1 -49 7 -51L10 -46Q36 -44 23 -14Q20 -4 1 2Z',
          wine,
          ink,
          5,
        )
        fill('M-16 -51Q23 -41 19 -13Q16 -28 -5 -32Q-16 -36 -16 -51', rose)
        fill('M-24 -39Q-16 -34 -3 -30Q19 -25 10 -5Q4 -17 -12 -18Q-20 -21 -24 -39', rose, ink, 3)
        fill('M-21 -29Q-18 -15 6 -6C-10 -6 -19 -11 -21 -29 M-14 -51L1 -43L-9 -44Z', '#d02434')
      })
      fill('M-91 17Q-89 -7 -67 -15Q-27 -35 -7 -1Q-60 -19 -89 25Z', leaf, ink, 4)
      fill('M-87 12Q-61 -20 -23 -6Q-58 -13 -87 12', jade)
    } else {
      fill(
        'M4 3Q-22 -74 -81 -74Q-128 -77 -150 -29Q-118 -58 -75 -28Q-112 -39 -132 -4Q-99 -28 -65 -5L-23 11Z',
        leaf,
        ink,
        4,
      )
      fill(
        'M-150 -28Q-111 -99 -55 -64Q-103 -66 -119 -51L-103 -53Q-132 -45 -150 -28 M-131 -5Q-103 -47 -69 -23Q-100 -29 -131 -5',
        ivory,
      )
      fill('M-137 -41Q-82 -71 -57 -29Q-98 -63 -137 -41', jade)
    }
  })
}

function crest({ at, fill }, p, tier) {
  if (tier === 0) {
    at(-5, -24, p.sweep * 0.6, () => {
      fill('M42 11Q2 -95 -92 -92Q-34 -76 -18 13Z', ink)
      fill('M46 25Q3 -101 -98 -92Q-28 -84 -14 -11L-4 -23L-17 -53Q13 -35 22 -15Z', ivory)
      fill('M-57 -80Q-11 -59 -4 -23Q-29 -71 -57 -80', ink)
    })
  } else if (tier === 1) {
    at(-19, -32, p.sweep * 0.55, () => {
      fill('M-7 1Q-16 -67 -83 -87Q-33 -91 3 -44L7 -53L9 -33Q16 -26 19 4Z', ivory, ink, 5)
      fill('M3 -24Q-25 -66 -48 -75Q-8 -57 5 -20', ink)
    })
  } else {
    // Each leaf is rooted on the skull. The upper flower opens during windup.
    const flare = p.jaw * 0.21 + p.sweep * 0.24 + 0.046 * sin(p.cycle + 0.1)
    at(25, -37, flare, () => {
      fill('M-14 -4Q1 -65 41 -43Q65 -34 63 0Q53 -18 35 -12Q31 0 13 8Z', ivory, ink, 5)
      fill('M-10 -6L12 -38L12 -17Q29 -30 45 -14Q30 -4 21 10Z', wine, ink, 3)
      fill('M17 -27Q31 -46 47 -33Q37 -36 17 -27', red)
    })
    at(-7, -47, -flare * 0.44, () => {
      fill('M-16 9Q-24 -85 -98 -43C-49 -107 55 -64 37 16Z', ivory, ink, 6)
      fill('M-12 12Q-20 -33 0 -42L17 -24L20 -36Q37 -17 23 12Z', wine, ink, 4)
      fill('M-9 2Q-13 -29 0 -37Q9 -18 4 -3L0 -16L-3 5Z', rose)
      fill('M-40 -64Q3 -63 23 -31Q-11 -58 -40 -64', red)
    })
    at(-30, -18, -flare, () => {
      fill(
        'M24 -2Q0 -54 -39 -61Q-89 -74 -105 -19Q-72 -54 -49 -13L-33 8Q-53 -7 -62 -5Q-29 26 -3 15Z',
        ivory,
        ink,
        6,
      )
      fill('M-3 18Q-12 -4 -48 -15Q-28 -36 -8 -25L-18 -42Q14 -29 9 -3Z', wine, ink, 4)
      fill('M-41 -16Q-18 -26 -4 -9L-5 5Z', rose)
      fill('M-76 -48Q-49 -61 -22 -32Q-42 -44 -76 -48', red)
    })
  }
}

function cheeks({ g, at, fill }, p) {
  const fold = sat((p.chest + p.lift + 3) / 40)
  const spread = 0.14 + 0.085 * sin(p.cycle - 0.6) + p.jaw * 0.32 + fold * 0.24
  at(-23, 17, spread, () => {
    g.scale(1, 1 - fold * 0.32)
    fill('M26 12C5 50 -33 18 -61 60Q-59 -7 -4 -14Z', ivory, ink, 5)
    fill('M-20 21L-17 4L-26 3Q-7 -24 17 2L18 6Q9 15 -20 21', wine, ink, 3)
    fill('M-15 17Q-8 3 8 5L14 7Q4 12 -15 17', rose)
    fill('M-52 40Q-48 13 -24 4Q-36 12 -52 40', red)
  })
  at(2, 24, spread * 0.72, () => {
    g.scale(0.83, 0.75 - fold * 0.4)
    fill('M-8 -4Q2 6 17 10Q31 17 27 42Q14 27 2 25Q-9 20 -8 -4', ivory, ink, 4)
    fill('M-4 2Q23 14 24 34Q16 17 8 17Z', wine)
  })
}

// A fixed hinge and bite contact point, even on the long-fanged skin.
function head(b, p, tier) {
  const { g, at, fill } = b
  const gap = p.jaw * 0.99
  at(p.sx + 29, p.sy - 14, p.nod, () => {
    crest(b, p, tier)
    if (tier === 2) {
      at(24, 30 - (p.dead ? 10 * sat(p.chest / 39) : 0), gap * 0.59 - 0.18 - p.nod, () => {
        g.scale(0.9, 0.76 - 0.49 * sat((p.chest + p.lift + 2) / 34))
        fill('M-9 -2Q15 12 48 3Q67 16 59 44Q50 25 24 24Q2 24 -9 -2Z', ivory, ink, 4)
        fill('M-5 1Q19 13 35 3L45 10Q6 29 -5 1', wine)
        fill('M38 13Q53 14 55 30Z', red)
      })
    }
    const open = p.jaw > 0.18 || tier === 2
    if (open) {
      const turn = gap + (tier === 2 ? 0.23 : 0)
      fill(`M6 17L63 20L${11 + 47 * cos(turn)} ${26 + 47 * sin(turn)}Z`, wine)
      at(11, 23, turn, () => {
        fill('M-9 -6L51 1Q37 19 5 17L-12 11Z', ink, tier === 2 ? ink : ivory, 4)
        if (p.jaw > 0.36)
          fill('M1 0L8 -5L12 1L19 -8L24 1L36 -10L39 2L45 -4L46 5Q24 13 1 0Z', tier === 2 ? rim : ivory)
        if (tier === 2) fill('M-5 2Q5 -9 22 -1Q37 8 48 1Q45 15 22 9Z', red)
      })
    }
    fill(
      'M-51 3Q-46 -54 -7 -57Q36 -60 52 -22Q66 -4 66 21Q47 28 16 24Q11 44 -33 42L-24 23L-46 31Q-42 15 -51 3Z',
      ink,
    )
    if (tier === 0) {
      fill('M44 -25Q29 -63 11 -74L20 -53Q1 -68 -15 -67Q1 -71 8 -68L27 -59L24 -71Q44 -54 44 -25', ivory)
    } else if (tier === 1) {
      fill('M-26 -45Q29 -84 60 -24Q23 -75 -26 -45', ivory)
      fill('M-9 -51Q-6 -65 23 -83Q11 -66 3 -47Z M24 -49Q43 -67 60 -72Q47 -61 36 -39Z', ivory, ink, 3)
      fill('M-5 -52L14 -73L0 -50Z M30 -48L50 -65L35 -47Z', ink)
    }
    if (tier !== 2) {
      fill('M65 17Q65 -28 36 -54Q63 -41 69 -6Z', ivory)
      fill('M-40 -31Q-16 -58 2 -37L-7 -38L5 -23Q-15 -43 -40 -31', leaf)
      fill('M-30 12Q-30 38 -54 49Q-32 44 -23 31L-30 47Q-14 30 -30 12', ivory)
    }
    if (!open) {
      fill('M-24 11Q24 6 65 19Q44 54 -4 39L-29 27Z', ink)
      fill('M-19 36Q21 49 56 27Q24 52 -19 36', rim)
    } else if (tier === 2) {
      fill('M4 22Q32 10 65 19Q26 20 7 33Z', ink)
      fill('M23 22Q30 31 24 43Q38 32 37 20Z M50 19Q60 28 56 41Q67 29 63 19Z', ivory, ink, 2.6)
      cheeks(b, p)
    } else {
      fill('M12 22L20 30L24 23L33 31L36 24L47 39L54 23L59 29L63 20Z', ivory)
    }
    if (p.blink > 0)
      at(31, 0, 0, () => {
        g.scale(1, p.blink)
        fill('M-21 -18Q9 -10 20 9Q-11 29 -21 -18Z', red)
        fill('M-15 -13Q4 -6 13 7Q2 2 -15 -13', '#ff5337')
      })
  })
}

export function drawSprout(g, tier, p) {
  if (p.dead && p.frame >= 26) return
  const b = brushes(g)
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.translate(p.x, p.lift)
  if (p.dead && p.frame > 13) {
    const u = sat((p.frame - 13) / 13)
    g.translate(0, -4 * u)
    g.scale(1 + 0.05 * u, 1 - 0.54 * u)
    g.beginPath()
    g.moveTo(-245, 12)
    for (let x = -245; x <= 245; x += 4)
      g.lineTo(x, -241 + u * 292 + sin(x * 1.04) * u * 32 + cos(x * 0.081) * 14)
    g.lineTo(245, 12)
    g.clip()
  }
  tail(b, p, tier)
  body(b, p)
  back(b, p, tier)
  head(b, p, tier)
  g.restore()
  // This function draws on a cleared transparent cell before compositing.
  if (p.dead && (p.frame === 2 || p.frame === 3)) {
    g.save()
    g.globalCompositeOperation = 'source-atop'
    g.globalAlpha = p.frame === 2 ? 0.9 : 0.54
    g.fillStyle = p.frame === 2 ? ivory : rose
    g.fillRect(-310, -320, 600, 340)
    g.restore()
  }
}

// Reuse the same beats, emitter origins and kickback on all three skins.
export function trails(g, p) {
  if (!p.bite || p.frame < 11 || p.frame > 19) return
  const { at, fill } = brushes(g)
  const t = (p.frame - 10) / 9
  at(p.x - 8, p.lift - 96, -0.09, () => {
    g.globalAlpha = Math.sin(PI * t) * 0.82
    fill('M23 -34Q-24 -3 -198 23Q-63 16 10 12L-28 2L32 2Z', red)
    fill('M-59 -9L-180 -2L-96 -19Z M-8 25L-185 42L-121 40Z', rose)
    fill('M-67 9L-203 31L-73 18Z', ivory)
  })
}

function debris(b, origin, t) {
  if (t < 0 || t >= 1) return
  const { g, at, fill } = b
  for (let j = 0; j < 12; j++) {
    const n = noise(j + 8)
    const x = origin - (n - 0.25) * 29 - (n * 0.7 + 0.3) * t * 75
    const y = -3 - sin(t * PI) * (6 + noise(j) * 16)
    at(x, y, (n - 0.5) * 0.8, () => {
      g.scale(1 - t, 1 - t)
      fill('M-12 1L5 -3L10 0L3 2Z', j % 5 === 0 ? ivory : '#58817a')
    })
  }
}

function splinters(b, x, y, t, n, radius) {
  if (t < 0 || t >= 1) return
  const { g, fill, at } = b
  for (let i = 0; i < n; i++) {
    const angle = tau * (i / n + 0.14 * noise(i * 13))
    const distance = radius * (0.37 + 0.63 * noise(i)) * (0.3 + 1.15 * t)
    at(x + distance * cos(angle), y + distance * sin(angle) * 0.84, angle, () => {
      g.scale(1 - t, 1 - t)
      fill('M-11 -1L3 -2L11 1L2 3Z', i % 3 ? red : ivory)
    })
  }
}

export function effects(g, p, tier) {
  const b = brushes(g),
    { at, fill } = b
  const i = p.frame
  if (p.run) {
    const t = p.cycle / tau
    for (const [start, x] of [
      [0.29, 55],
      [0.68, -23],
    ]) {
      const d = (t + 1 - start) % 1
      debris(b, x - 117 * d, d / 0.47)
    }
  }
  if (p.bite) {
    debris(b, -67, (i - 9) / 11)
    debris(b, 164, (i - 21) / 12)
    if (i < 18 || i >= 24) return
    const t = (i - 18) / 6
    at(245, -78, -0.32 + t * 0.28, () => {
      g.scale(1 - t, 1 - t)
      fill('M-47 3L-8 -4L-19 -47L3 -9L17 -30L8 -5L34 1L8 5L23 45L-1 11L-22 30L-10 4Z', red)
      fill('M-47 3L0 -2L-13 -33L5 0L23 1L4 3L14 27L-2 5Z', ivory)
    })
    splinters(b, 235, -78, t, 13, 34)
  }
  if (p.dead) {
    debris(b, -55, (i - 10) / 14)
    splinters(b, -25, -107, (i - 1) / 9, 24, 93)
    // The dark fragments lift from the same moving edge that erodes the body.
    for (let j = 0; j < 148; j++) {
      const start = 14 + 10 * noise(205 + j),
        t = (i - start) / (7 + noise(981 + j) * 7)
      if (t < 0 || t >= 1) continue
      const wind = noise(j + 113)
      const x = -206 + noise(j + 43) * 251 - t * wind * 56
      const y = -min(116, (25 - start) * 15) - (60 + 98 * wind) * t
      at(x, y, tau * noise(j) - t * 4, () => {
        const size = (0.36 + noise(j + 9)) * (1 - t)
        g.scale(size, size)
        fill(
          'M-7 3L-2 -5L8 -9L4 -1L-4 6Z',
          j % 6 === 0 ? ivory : j % 3 === 0 ? red : ink,
          j % 5 ? null : rim,
          1,
        )
      })
    }
    if (!tier) return
    // Loose petals separate from the crown after ground contact.
    for (let j = 0; j < tier * 3; j++) {
      const t = (i - 11 - j * 1.45) / 15
      if (t < 0 || t >= 1) continue
      const n = noise(j + 36)
      at(
        -20 - j * 15 + cos(j * 3) * t * 71,
        -83 + 5 * j - t * (112 - 8 * j) - sin(t * PI) * 31,
        j * 0.9 + t * 4.8,
        () => {
          g.scale(1 - t, (1 - t) * (0.28 + 0.72 * Math.abs(cos(t * PI * 2 + n))))
          fill('M-13 5Q-2 -13 17 -8Q5 -3 2 3Q-5 8 -13 5Z', tier === 2 && j % 2 ? ivory : rose, ink, 2)
          fill('M-9 3Q1 -3 9 -4Q-5 6 -9 3Z', red)
        },
      )
    }
  }
}
