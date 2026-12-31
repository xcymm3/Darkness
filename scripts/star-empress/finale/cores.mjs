import {
  g,
  at,
  mirror,
  arc,
  alpha,
  disk,
  line,
  path,
  star,
  glint,
  orbit,
  pulseStar,
  shatter,
  ink,
  black,
  white,
  bone,
  sun,
  red,
  ruby,
  sin,
  cos,
  tau,
  PI,
  wave,
  clamp,
  s,
  noise,
} from './ink.mjs'

export const cores = [
  ['crimson', '绯红', '疾风振翼', '#f32546', '#a71337'],
  ['azure', '苍蓝', '苍穹护卫', '#71cfff', '#1156a7'],
  ['violet', '紫曜', '星矢齐射', '#d38bff', '#873daf'],
  ['gold', '黄金', '星门增援', '#ffbb37', '#c97c1c'],
]
function coronet(blue) {
  const c = blue ? '#1061bb' : ruby
  path('M-13 -47L-26 -75L-10 -66L0 -93L10 -66L26 -75L13 -47 Q0 -52 -13 -47Z', c, bone, 3.5)
  path('M-14 -50L-13 -58L-6 -55L0 -78L6 -55L13 -58L14 -50Z', ink, null)
}
function winged(t, load, act) {
  coronet(false)
  path('M-54 -24L-12 -56L0 -65L12 -56L54 -24L57 22L14 59L0 103L-14 59L-57 22Z', ink, bone, 2)
  mirror(() => {
    const beat = 0.094 * sin(t) - 0.44 * load + 0.35 * act
    at(14, -27, beat, () => {
      path('M-3 3 Q48 1 77 -64 Q83 -7 53 10 L61 -4 Q23 18 -3 17', ink, bone, 3)
      path('M11 7 Q56 -10 70 -39 Q59 -2 11 7', red, null)
    })
    at(31, 11, 0.74 * beat, () => {
      path('M-21 -8 Q45 7 76 -36 Q66 -4 29 14 Q4 26 -15 49', ink, bone, 2.8)
      path('M-3 5 Q43 12 60 -10 Q34 13 -3 5Z', ruby, null)
    })
    glint(23, 21, 10 + 2 * cos(t), 0, bone)
  })
}
function shield(t, load, act) {
  coronet(true)
  path('M0 -58Q32 -56 64 -34Q76 12 47 46L0 105L-47 46Q-76 12 -64 -34Q-32 -56 0 -58Z', ink, bone, 3)
  mirror(() => {
    at(3 * sin(t) + 13 * act - 8 * load, 0, 0.04 * cos(t) + 0.16 * act, () => {
      path(
        'M12 -50Q48 -57 42 -83Q77 -59 78 -26L52 -16Q54 16 35 49L4 94 Q33 30 33 5L24 -14L47 -37Z',
        '#1156a7',
        bone,
        2.75,
      )
      path('M8 90 Q63 28 45 -14 L60 -20Q75 14 8 90', ink, bone, 2.5)
      path('M29 -49Q51 -56 51 -67Q72 -42 73 -32Q61 -52 51 -49L47 -43Z', '#2079c7', null)
      path('M18 68 Q47 24 37 3 Q54 20 18 68Z', '#2594db', null)
    })
    glint(23, 23, 13 - 2 * cos(t), 0, bone)
  })
}
function volley(t, load, act) {
  const spin = t * 0.5 - 0.43 * load + (PI / 2) * act
  at(0, 0, spin, () => {
    for (let i = 0; i < 4; i++) {
      at(0, 0, (i * PI) / 2, () => {
        arc(0, 0, 69 + 2 * sin(t), bone, 3.2, 0.08, 1.45)
        at(0, -68 - 4 * sin(t) + 17 * load - 9 * act, 0, () => {
          path('M0 -34 L7 0 L0 -9 L-7 0Z', bone, null)
        })
        at(0, 0, PI / 4, () =>
          at(0, -68 + 16 * load - 8 * act, 0, () => {
            path('M0 -36L10 -3L5 0L0 24L-5 0L-10 -3Z', '#9148ba', bone, 3)
            path('M0 -27 L0 12 L-4 -2Z', '#d796ff', null)
          }),
        )
      })
    }
  })
}
function doors(t, load, act) {
  mirror(() => {
    const u = act * 0.76
    at(
      15 + 11 * act + 2 * sin(t) - 8 * load,
      0,
      0.045 * act,
      () => {
        path(
          'M5 -73L21 -59L23 -72L31 -89L39 -72L37 -64L52 -44L58 -42L53 -32L53 50Q53 79 68 90Q30 76 5 95Z',
          ink,
          bone,
          2.7,
        )
        path('M10 -62 Q34 -48 44 -22 L44 63 Q20 64 10 84Z', '#f2a22e', null)
        path('M12 -55 Q24 -40 25 -14 L25 65L12 77Z M29 -43 Q39 -35 40 -20L40 61L29 64Z', ink, null)
        path('M31 -80 L34 -69 L31 -54 L28 -69Z', sun, null)
        star(22, 47, 10, 16, sun)
        line('M47 -31L47 62L54 76', bone, 1.7)
      },
      1 - u,
      1,
    )
  })
  star(0, 86 + sin(t) * 4, 5, 12, sun)
}
// A pair of small horned shadows surfacing from the gold gate.
export function minion(x, y, age, flip = 1) {
  const u = s(age, 0, 0.44)
  alpha(u * (1 - s(age, 0.71, 1)), () =>
    at(
      x,
      y + 18 * (1 - u),
      flip * 0.12,
      () => {
        path(
          'M0 -9 Q-14 -6 -18 -20Q-22 -4 -13 2Q-12 10 -17 18 L-6 14 L0 24 L6 14 L17 18 Q12 11 13 2 Q22 -4 18 -20 Q14 -6 0 -9Z',
          ink,
          sun,
          1.5,
        )
        mirror(() => path('M2 4L11 0L8 6L4 7Z', red, null))
      },
      0.55 + 0.5 * u,
      u,
    ),
  )
}
function emblem(k, t, charge, act) {
  const color = cores[k][3],
    r = 1 + 0.071 * sin(2 * t) + charge * 0.32 + 0.18 * act
  ;[winged, shield, volley, doors][k](t, charge, act)
  at(
    0,
    k < 2 ? -5 : 0,
    k === 2 ? t * 0.5 : 0,
    () => {
      const a = 1 + charge * 0.14
      star(0, 0, 44 * a, k === 2 ? 44 : 51, color)
      if (k < 2) path('M-7 6L0 88L7 6Z', color, null)
      star(0, 0, 25 * r, 28 * r, white)
      if (charge > 0.1) star(0, 0, charge * 12, charge * 15, color)
    },
    1 - (k === 3 ? 0.37 * act : 0),
  )
}

function ability(k, f, t, load, act, front) {
  const color = cores[k][3],
    dark = cores[k][4]
  if (!front) {
    alpha(load, () => {
      orbit(138 - 40 * load, t * 0.53, 8, color, 1.4)
    })
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16 + t * 0.33,
        d = (1 - load) * 110 + 39
      glint(d * cos(a), d * sin(a), load * 7, a, i % 2 ? color : bone)
    }
    if (k === 0) {
      for (let i = 0; i < 14; i++) {
        const a = (f - 18 - i * 0.92) / 22
        if (a < 0 || a >= 1) continue
        const w = (i % 2 ? 1 : -1) * (35 + noise(i) * 101),
          y = 128 - 272 * a
        at(w, y, 0.1 * sin(i), () => star(0, 0, 3.8 * sin(a * PI), 42 * sin(a * PI), i % 3 === 0 ? bone : red))
      }
    }
    if (k === 3)
      alpha(act, () => {
        disk(0, 5, 67 * act, black, color, 2, 115)
        arc(0, 5, 72 * act, bone, 1, 0, tau, 120)
        for (let j = 0; j < 10; j++)
          glint(54 * act * cos(t + 0.53 * j), -92 + 184 * noise(j), 6 * sin(t + j) ** 2, 0, sun)
      })
    return
  }
  if (k === 0) {
    for (let i = 0; i < 3; i++) {
      const p = (f - 21 - 5 * i) / 19
      if (p > 0 && p < 1)
        alpha(sin(PI * p), () =>
          at(0, 54 - 184 * p, 0, () => {
            path('M-81 38 L0 0 L81 38 L0 14Z', i === 1 ? bone : red, null)
            line('M-71 42L0 18L71 42', bone, 1.8)
          }),
        )
    }
  } else if (k === 1) {
    for (let i = 0; i < 2; i++) {
      const p = (f - 20 - i * 7) / 29
      if (p > 0 && p < 1)
        alpha(sin(p * PI), () =>
          at(
            0,
            0,
            0,
            () => {
              path('M0 -100 L86 -68 Q87 47 0 103 Q-87 47 -86 -68Z', null, i ? bone : color, 4 * (1 - p) + 1)
              mirror(() => {
                line('M0 -91 L75 -63 Q68 29 37 54', color, 1.8)
                glint(85, -68, 10, 0, white)
              })
            },
            0.78 + s(p) * 0.86,
          ),
        )
    }
  } else if (k === 2) {
    for (let i = 0; i < 2; i++) {
      const p = (f - 21 - i * 10) / 17
      if (p <= 0 || p > 1) continue
      for (let j = 0; j < 8; j++) {
        const d = 58 + p * 92
        at(0, 0, ((j + i * 0.5) * PI) / 4, () =>
          alpha(wave(p, 0, 0.15, 0.73, 1), () =>
            at(0, -d, 0, () => {
              path('M0 -12 L5 5 0 34 -5 5Z', dark, null)
              pulseStar(0, 0, 9, color)
            }),
          ),
        )
      }
    }
  } else {
    for (const j of [-1, 1]) {
      const p = (f - (j < 0 ? 24 : 29)) / 28
      if (p >= 0 && p <= 1) minion(j * (14 + 100 * p), 42 - 74 * sin(PI * p), p, j)
    }
  }
}

// Divide the drawn crest into angular sectors. Every sector follows a distinct ballistic path.
function fragments(k, f, t) {
  const color = cores[k][3],
    crack = s(f, 3, 16),
    p = clamp((f - 15) / 34)
  const edge = (i) => (i * tau) / 12 + (noise((i % 12) + 8) - 0.5) * 0.25
  for (let i = 0; i < 12; i++) {
    const a = edge(i),
      b = edge(i + 1),
      dir = (a + b) * 0.5
    const u = clamp(p * (1.04 + noise(i) * 0.36)),
      r = 5 * crack + (65 + noise(i) * 90) * (2 * u - u * u)
    const pt = (a, r) => [r * cos(a), r * sin(a)]
    const side = (a) => [pt(a, 26), pt(a + 0.11, 46), pt(a + 0.035, 57), pt(a, 151)]
    if (u >= 1) continue
    alpha(1 - s(u, 0.37, 0.78), () =>
      at(
        r * cos(dir),
        r * sin(dir) + u * u * 87,
        u * (noise(i + 8) - 0.5) * 3,
        () => {
          g.beginPath()
          g.moveTo(0, 0)
          for (const [x, y] of [...side(a), ...side(b).reverse()]) g.lineTo(x, y)
          g.closePath()
          g.clip()
          emblem(k, t, 0, 0)
          alpha(crack, () =>
            line(
              'M0 0 L' +
                side(a)
                  .slice(0, 3)
                  .map((pt) => pt.join(' '))
                  .join(' L'),
              white,
              2.8,
            ),
          )
        },
        1 - 0.88 * u,
      ),
    )
  }
  shatter(0, 0, (f - 15) / 35, 157, color, 34, 48)
  const kick = wave(f, 5, 15, 16, 24)
  if (kick) star(0, 0, kick * 142, kick * 7, white, -0.22)
  glint(0, 0, kick * 103, 0, color)
  glint(0, 0, kick * 62, 0, white)
}
export function drawCore(k, action, f, n) {
  const loop = action === 'idle',
    t = tau * (loop ? (f % n) / n : f / (n - 1))
  const attack = action === 'attack',
    broken = action === 'break'
  const load = attack ? wave(f, 2, 18, 20, 24) : 0,
    act = attack ? wave(f, 17, 23, 32, 55) : 0
  const kick = broken ? wave(f, 0, 4, 6, 14) : 0
  const y = 8 * sin(t) + load * 11 - act * 11
  at(-kick * 8, y, kick * 0.16 + 0.024 * sin(t), () => {
    if (broken && f > 3) {
      fragments(k, f, t)
    } else {
      if (attack) ability(k, f, t, load, act, false)
      emblem(k, t, load, act)
      if (attack) ability(k, f, t, load, act, true)
    }
  })
}
