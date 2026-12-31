// Avatar of Eternal Night. Face, crown, iris, locks, hem, arms and each blade have separate tracks.
// Stage centre (0,0), visor (0,-133), heart (0,-69). All curves drawn for this rig.
import {
  g,
  at,
  mirror,
  alpha,
  path,
  line,
  arc,
  star,
  glint,
  orbit,
  ink,
  black,
  bone,
  shade,
  white,
  wine,
  ruby,
  red,
  sun,
  tau,
  sin,
  cos,
  s,
  wave,
  lerp,
  abs,
  noise,
} from './ink.mjs'

export function pose(kind, f, n) {
  const cycle = kind === 'move' || kind === 'idle'
  const t = tau * (cycle ? (f % n) / n : f / (n - 1))
  const pulse = (...ks) => wave(f, ...ks),
    up = (a, b) => s(f, a, b)
  const q = {
    f,
    t,
    kind,
    x: 0,
    y: 7 * sin(t),
    tilt: 0.007 * sin(t),
    drift: 0,
    nod: 1 - cos(t),
    lift: 0,
    cast: 0,
    raise: 0,
    cross: 0,
    sweep: 0,
    dive: 0,
    spin: 0,
    orbit: 0.045 * sin(t),
    stretch: 0,
    separate: 0,
    fold: 0,
    collapse: 0,
    split: 0,
    vanish: 0,
    crack: 0,
    hit: 0,
    recoil: 0,
    spread: 1,
  }
  if (kind === 'move') {
    q.drift = 0.86 + 0.1 * cos(t)
    q.tilt = 0.135 + 0.024 * sin(t)
    q.y = 10 * sin(t)
    q.x = 6 * cos(t)
    q.sweep = 0.45 + 0.12 * cos(t)
    q.orbit = -0.14 + 0.08 * sin(t)
    q.stretch = -0.3 + 0.3 * sin(t)
    q.raise = 0.08 * sin(t)
  } else if (kind === 'enter' || kind === 'ascend') {
    const k = kind === 'ascend' ? 36 : 12
    q.fold = 1 - up(k - 1, k + 14)
    q.cross = 1 - up(k - 1, k + 10)
    q.stretch = pulse(k - 1, k + 9, k + 10, k + 27)
    q.nod = 9 * q.fold - 5 * q.stretch
    q.cast = pulse(k - 9, k, k + 5, k + 33)
    q.raise = 0.48 * pulse(k - 1, k + 9, k + 11, k + 27)
    q.separate = 0.6 * q.fold
    q.lift = 8 * q.stretch
    q.y += 21 * q.fold - 16 * q.stretch
    q.orbit += 0.86 * q.fold
  } else if (kind === 'hurt') {
    const hit = pulse(0, 3, 3, 13),
      returning = pulse(5, 13, 13, 20)
    q.hit = pulse(0, 2, 2, 6)
    q.tilt = -0.19 * hit + 0.039 * returning
    q.x = -24 * hit + 6 * returning
    q.y += 10 * hit
    q.nod = 8 * hit
    q.stretch = -hit
    q.cross = 0.47 * hit
    q.spin = 0.19 * hit
  } else if (kind === 'dance') {
    const load = pulse(1, 17, 18, 27),
      act = pulse(18, 26, 66, 90)
    q.raise = 0.79 * load + 0.28 * act
    q.sweep = 0.59 * act * sin((f - 19) * 0.127)
    q.cast = pulse(1, 21, 65, 88)
    q.y -= 15 * load + 7 * act
    q.tilt += 0.09 * q.sweep
    q.spin = -0.25 * load + tau * up(17, 84)
    q.stretch = 0.84 * act - 0.65 * load
    q.orbit += 1.26 * act
    q.nod = -6 * load + 3 * act
  } else if (kind === 'fall') {
    const call = pulse(1, 17, 20, 28),
      release = pulse(19, 26, 27, 42)
    q.cast = pulse(1, 20, 57, 80)
    q.raise = call + 0.74 * pulse(25, 36, 39, 47) + 0.83 * pulse(44, 54, 56, 64)
    q.dive = release + 0.9 * pulse(38, 45, 46, 56) + pulse(55, 63, 64, 77)
    q.sweep = call - 0.85 * pulse(26, 36, 38, 47) + 0.75 * pulse(45, 54, 56, 64)
    q.nod = -6 * q.raise + 7 * q.dive
    q.y += -13 * q.raise + 12 * q.dive
    q.tilt += 0.092 * q.sweep
    q.separate = q.raise * 0.55
    q.stretch = 0.68 * q.dive
    q.orbit += -0.36 * q.sweep
  } else if (kind === 'nova') {
    const coil = pulse(1, 26, 30, 36),
      burst = pulse(30, 36, 38, 58)
    q.cross = coil
    q.fold = 0.85 * coil
    q.stretch = 1.09 * burst + 0.26 * pulse(45, 51, 51, 65)
    q.nod = 9 * coil - 7 * burst
    q.raise = 0.52 * burst
    q.cast = pulse(4, 29, 38, 68)
    q.y += 16 * coil - 16 * burst
    q.orbit += 0.33 * coil - 0.25 * burst
    q.lift = 11 * burst
  } else if (kind === 'summon' || kind === 'army') {
    const pull = pulse(0, 18, 25, 36),
      command = pulse(24, 34, 45, 67)
    q.raise = pull * 0.9
    q.cross = 0.32 * pull
    q.dive = 0.85 * command
    q.cast = pulse(2, 22, 38, 64)
    q.nod = -4 * pull + 8 * command
    q.orbit += 0.45 * pull - 0.27 * command
    q.stretch = 0.9 * command - 0.47 * pull
    q.y += -16 * pull + 13 * command
  } else if (kind === 'death') {
    q.recoil = pulse(0, 5, 6, 18)
    q.tilt += -0.16 * q.recoil + 0.12 * pulse(10, 27, 31, 45)
    q.nod = 13 * up(7, 31) - 9 * pulse(0, 5, 5, 15)
    q.hit = pulse(0, 3, 3, 7)
    q.crack = up(6, 31)
    q.collapse = up(4, 33)
    q.separate = up(9, 41)
    q.split = up(22, 53)
    q.dive = 0.86 * q.collapse
    q.cast = pulse(12, 34, 40, 57)
    q.y += -8 * q.recoil + 24 * q.collapse
    q.vanish = up(26, 52)
  }
  return q
}

// Each curved blade is opaque. The empty intervals between arms are part of the silhouette.
const blade = [
  ['M-57 66 Q17 9 38 -74 Q50 13 -40 69 L-28 47Z', 'M-33 51 Q13 6 34 -47 Q28 11 -33 51'],
  ['M-54 -13 Q6 -2 61 -27 Q28 20 -42 21 L-26 10Z', 'M-41 -7 Q10 0 41 -14 Q12 7 -41 13 L-31 5Z'],
  ['M-36 -63 Q29 -29 43 66 L11 24 L-42 -12 L-17 -3Z', 'M-24 -40 Q24 -13 35 43 Q15 8 -26 -5 L-13 -7Z'],
]
function wings(q) {
  const { t, fold, drift, stretch, separate, split, spin } = q
  at(0, -7, spin, () =>
    mirror((j) => {
      for (let i = 0; i < 3; i++) {
        const motion = sin(t + 0.55 * i + 0.21 * j)
        const x = [142, 185, 185][i] + motion * 4 + stretch * 14 - 17 * j * drift + separate * 9
        const y =
          [-132, -34, 118][i] + [1, -1, -1][i] * 4 * motion + separate * (i - 1) * 12 - (1 - i) * stretch * 5
        const angle =
          0.052 * motion + (i - 1) * (0.11 * stretch - 0.82 * fold) + 0.12 * drift * j + split * (1.6 - i * 0.45)
        const gather = 1 - 0.67 * fold
        at(
          x * gather + split * (23 + i * 4),
          y * gather - 47 * fold + split * 23,
          angle,
          () => {
            path(blade[i][0], ink, bone, 2.25)
            path(blade[i][1], q.hit > 0.5 ? white : red, null)
            if (q.cast)
              alpha(q.cast * 0.85, () =>
                line(['M-29 46Q13 1 29 -37', 'M-34 -5Q4 0 35 -12', 'M-17 -34Q18 -9 30 29'][i], bone, 1.5),
              )
          },
          (1 - 0.44 * fold) * (1 - 0.56 * split),
        )
      }
    }),
  )
}

function halo(q) {
  const { t, orbit: rot, collapse, cast } = q
  at(0, -125, rot, () =>
    mirror(() => {
      const r = 80 + 4 * sin(t) + 6 * cast
      at(10 + collapse * 49, 0, 0.67 * collapse, () => {
        arc(0, 0, r, sun, 2.2, -0.88, 0.47)
        star(r, 0, 21 + cast * 5, 3, sun)
        star(r * 0.8, -r * 0.59, 36 + cast * 6, 3.5, sun, -0.68)
        star(r * 0.51, -r * 0.43, 21, 1.2, sun, -0.64)
        star(r * 0.84, 10, 15, 1.8, sun)
      })
    }),
  )
}

function hair(q, j) {
  const { t, drift, cast, tilt, collapse } = q
  const end = 104 + 10 * sin(t - 0.52 * j) + 14 * cast - 53 * j * drift + 26 * tilt * j - 26 * collapse
  const curl = 108 + 12 * sin(t - 0.73 + 0.36 * j) + 13 * collapse
  const shoulder = 59 + 6 * sin(t + 0.4 * j) - 12 * j * drift
  path(
    `M3 -144 Q19 -147 22 -118 Q${shoulder} -84 ${end - 16} -77 Q${end + 35} -70 ${end + 15} -35 Q${end + 8} -13 ${end + 31} 12 C${end + 55} 41 ${end + 14} ${curl - 24} ${end - 7} ${curl} C${end + 27} ${curl - 59} 47 69 30 6 Q4 -45 3 -144Z`,
    bone,
    ink,
    1.6,
  )
  path(
    `M23 -103 C58 -60 ${end + 19} -85 ${end + 8} -43 C${end + 3} 0 ${end + 60} 16 ${end + 6} 80 Q${end + 22} 45 ${end + 6} 18 C${end - 21} -24 ${end + 32} -47 ${end - 26} -68 Q51 -76 23 -103`,
    ink,
    null,
  )
  path(
    `M23 -99 C57 -58 ${end + 3} -69 ${end - 12} -33 C${end - 31} 16 ${end + 23} 38 ${end - 17} 77 C${end - 9} 49 ${end - 49} 16 ${end - 30} -30 Q${end - 20} -52 23 -99Z`,
    ink,
    null,
  )
  path(
    `M19 -104 Q49 -77 ${end - 18} -81 Q${end} -82 ${end + 11} -98 Q${end + 1} -73 ${end - 25} -77 Q45 -79 19 -104Z`,
    bone,
    ink,
    0.8,
  )
}

function gown(q) {
  const { t, drift, cast, collapse } = q
  const tail = -62 * drift + 7 * sin(t - 0.92) + 7 * collapse,
    bottom = 215 - 10 * drift + 3 * cos(t)
  path(`M-20 -89 L20 -89 61 122 ${tail} ${bottom} -61 122Z`, ink, null)
  mirror((j) => {
    const tx = j * tail,
      end = 150 + tx * 0.86 + 6 * sin(t - j * 0.4) + 10 * cast,
      hem = 110 + tx * 0.91 + 9 * cos(t - 0.75 * j) + 7 * cast,
      sy = 140 + 7 * sin(t + 0.65 * j)
    path(
      `M19 -56 C24 75 ${end - 28} 52 ${end} ${sy} Q${end - 41} ${sy - 29} ${end - 58} ${sy - 19} L${tx} 173 L0 26Z`,
      wine,
      bone,
      1.6,
    )
    path(
      `M7 -40 C29 79 ${hem - 10} 67 ${hem} 147 Q${hem - 19} 129 ${hem - 32} 156 Q${hem - 39} 176 ${hem - 64} 176 Q${tx + 32} 148 ${tx} ${bottom} Q${tx * 0.35} 123 0 -25Z`,
      ink,
      bone,
      2.4,
    )
    path(`M11 -36 Q26 69 ${hem} 89 Q${hem - 42} 66 27 16Z`, black, null)
    star(60 + 0.74 * tx, 86 + 6 * cos(t - 0.65 * j), 8, 21, bone, -0.16)
  })
  path(
    `M0 -116 L24 -76 Q13 -56 15 -2 Q${20 + tail * 0.54} 54 ${tail * 0.7 + 28} 135 L${tail * 0.7 + 16} 124 L${tail} ${bottom} L${tail * 0.7 - 16} 124 L${tail * 0.7 - 28} 135 Q${-20 + tail * 0.54} 54 -15 -2 Q-13 -56 -24 -76Z`,
    wine,
    bone,
    2.2,
  )
  line(`M0 -60 Q0 -4 ${tail * 0.62} 85`, bone, 1.4)
  star(0.62 * tail, 86, 16, 35, bone, -0.25 * drift)
}

// The hand travels on two linked joints. Sleeves follow the moving elbow and lag behind the wrist.
function arms(q, j, glove) {
  const { t, drift, raise, dive, sweep, cross, collapse } = q
  const up = raise * (1 - 0.46 * abs(sweep) + 0.46 * j * sweep)
  const swing = sin(t + 0.32 * j)
  const ax = 31,
    ay = -94
  const wx = 88 + 5 * swing - 98 * cross + 8 * up - 18 * dive + 6 * drift * j
  const wy = -23 - 113 * up - 43 * cross + 48 * dive + 9 * j * sweep + 4 * swing
  const vx = wx - ax,
    vy = wy - ay,
    len = Math.hypot(vx, vy)
  const bend = 0.72 * Math.sqrt(Math.max(0, 55 * 55 - len * len * 0.25))
  const ex = (wx + ax) * 0.5 - (bend * vy) / len,
    ey = (wy + ay) * 0.5 + (bend * vx) / len
  const cx = lerp(ex, wx, 0.64),
    cy = lerp(ey, wy, 0.64),
    tail = 127 + sin(t - j * 0.41) * 9 - 45 * drift * j - 48 * cross + 16 * up
  const edge = 51 + 8 * sin(t - j * 0.71) - 16 * up + 30 * dive + 20 * collapse
  if (glove) {
    line(`M${ax} ${ay + 4} Q${ex + 7} ${ey - 18} ${ex} ${ey}`, bone, 17)
    line(`M${ax} ${ay + 4} Q${ex + 7} ${ey - 18} ${ex} ${ey}`, ink, 14)
    line(`M${ex} ${ey} L${wx} ${wy}`, bone, 10)
    line(`M${ex} ${ey} L${wx} ${wy}`, ink, 8.6)
    at(cx, cy, Math.atan2(wy - ey, wx - ex), () => line('M0 -5L0 5', bone, 2))
    at(wx, wy, 0.33 - 1.24 * up + 0.79 * dive - 3.06 * cross + 0.17 * swing, () => {
      path('M-4 -3Q2 -3 6 -6L11 -6L6 -2L13 0L10 5Q3 5 -4 3', ink, bone, 0.8)
      for (let k = 0; k < 4; k++) {
        const x = [22, 21, 19, 16][k],
          v = -1.2 + k * 1.64
        const finger = `M8 ${v} Q13 ${v + k * 0.4 + 2 * cross} ${x} ${v + 1.75 * k - 2.2 * up + 2 * cross}`
        line(finger, bone, 2.25)
        line(finger, ink, 1.24)
      }
    })
    return
  }
  line(`M${ax} ${ay} L${ex} ${ey}`, bone, 23)
  line(`M${ax} ${ay} L${ex} ${ey}`, ink, 19)
  path(
    `M${ax - 6} ${ay} Q${ex} ${ey - 26} ${cx + 8} ${cy - 11} C${cx + 19} ${cy + 39} ${tail - 49} ${edge - 54} ${tail} ${edge} C${tail - 52} ${edge - 10} ${ex - 19} ${cy + 64} ${ex - 10} ${ey} Z`,
    ink,
    bone,
    2.25,
  )
  path(
    `M${cx - 2} ${cy - 6} C${cx + 4} ${cy + 33} ${tail - 54} ${edge - 43} ${tail - 5} ${edge - 3} C${tail - 48} ${edge - 23} ${cx - 13} ${cy + 30} ${cx - 2} ${cy - 6}`,
    bone,
    null,
  )
  path(`M${ex - 8} ${ey - 1} Q${cx + 6} ${cy - 18} ${cx + 8} ${cy + 2}`, null, shade, 1.6)
}

function face(q) {
  const { t, drift, nod, cast, collapse, split } = q
  at(8 * drift, -133 + nod + 1.2 * sin(t - 0.31), -0.05 * drift + 0.1 * collapse, () => {
    path(
      'M0 -17Q16 -19 22 -1 Q23 17 42 30 Q24 29 13 18 L2 37 L-19 17 Q-22 28 -41 31 Q-21 6 -20 -4 Q-14 -21 0 -17Z',
      bone,
      ink,
      1.4,
    )
    path('M0 -14 Q19 -12 17 5 L12 14 0 21 -13 13 -17 0 Q-14 -14 0 -14Z', bone, ink, 1.15)
    path('M-17 -4 Q-7 -23 0 -12 Q6 -21 17 -4 Q8 -17 0 -7 Q-7 -17 -17 -4Z', ink, null)
    at(3 * drift, 0, 0, () => {
      path('M-19 -8 L0 -5 L19 -8 14 6 5 6 0 8 -6 6 -15 6 Z', black, null)
      path('M-3 12L0 10.8L3 12L0 13Z', wine, null)
      star(0, 0, 5 + cast * 2, 8 + cast * 2, red)
      if (cast) glint(0, 0, cast * 4)
    })
    at(-3 * drift, -19 - 3 * cos(t) - q.lift - 4 * q.cast, 0.02 * sin(t) - 0.22 * collapse, () => {
      mirror((j) =>
        at(9 * split, -split * 11, j * 0.28 * split, () => {
          path('M13 -6 L39 -40 L27 -4 L16 0 Z', wine, sun, 2)
          path('M19 -8 L32 -29 L28 -12Z', ruby, null)
        }),
      )
      at(0, -2 - 14 * split, split * 0.31, () => {
        path('M-12 -20L0 -58L12 -20L6 -1L0 -4L-7 0Z', wine, sun, 2.15)
        path('M0 -49 L7 -18 L0 -10 L-8 -19Z', '#741926', null)
      })
    })
  })
}

function chest(q) {
  const { t, cast, hit, crack } = q
  mirror(() => {
    path('M0 -98 L2 -111 L19 -115 L11 -98 Q24 -107 47 -100 Q30 -87 19 -89 L8 -80 L0 -91', ink, bone, 1.5)
    path('M12 -96 L35 -99 Q24 -89 11 -91Z', shade, null)
  })
  at(0, -69, 0, () => {
    path('M-27 0 A27 27 0 0 1 27 0 Q27 21 9 25 L0 43 -8 25 Q-27 21 -27 0Z', black, bone, 1.8)
    const r = 18 + sin(t) * 1.3 + cast * 6
    arc(0, 0, r, red, 1.1 + cast)
    at(0, 0, q.orbit * 0.27, () => {
      const h = 24 + 3 * sin(2 * t) + 11 * cast
      star(0, 0, h, h * 1.13, red)
      star(0, 0, h * 0.66, h * 0.82, white)
      star(0, 0, h * cast * 0.31, h * cast * 0.31, red)
    })
    if (crack)
      alpha(crack, () => {
        line('M5 -7 L23 -20 L28 -16 L56 -38 M-12 11 L-26 24 -16 35 -41 56 M0 22 L7 52 -4 65 14 97 -3 131', red, 3)
        line('M5 -7L23 -20L28 -16L56 -38 M0 22L7 52 -4 65 14 97', bone, 1)
      })
    if (hit) star(0, 0, 82 * hit, 5, white, 0.71)
  })
}

// Shatter the robe along an irregular rising edge instead of dimming the whole character.
export function drawQueen(q) {
  at(q.x, q.y, q.tilt, () => {
    const { vanish } = q
    alpha(1 - s(vanish, 0.48, 1), () => {
      halo(q)
      wings(q)
    })
    if (vanish >= 1) return
    g.save()
    if (vanish > 0) {
      const cutoff = 260 - 525 * vanish
      g.beginPath()
      g.moveTo(-270, -284)
      g.lineTo(-270, cutoff)
      for (let x = -270; x < 280; x += 9) g.lineTo(x, cutoff - 41 * noise(x))
      g.lineTo(280, -284)
      g.clip()
    }
    mirror((j) => hair(q, j))
    gown(q)
    mirror((j) => arms(q, j, false))
    face(q)
    chest(q)
    mirror((j) => arms(q, j, true))
    g.restore()
  })
}
