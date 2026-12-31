// Only this preview imports the existing rigs. Game modules do not depend on these plates.
import { draw as drawPrevious, actions } from '../../../src/game/starEmpress.js'
import { drawTier } from '../../../src/game/tiers/draw.js'
import {
  g,
  at,
  alpha,
  orbit,
  disk,
  arc,
  star,
  pulseStar,
  glint,
  shatter,
  path,
  line,
  mirror,
  black,
  bone,
  wine,
  red,
  sun,
  white,
  ruby,
  noise,
  PI,
  tau,
  cos,
  sin,
  s,
  wave,
  clamp,
} from './ink.mjs'
import { pose, drawQueen } from './queen.mjs'

const rose = '#ff786f'
function flashes(f, x, y, power = 1) {
  const k = wave(f, -5, 0, 1, 9) * power
  if (k <= 0) return
  star(x, y, k * 20, k * 165, bone)
  star(x, y, k * 236, k * 11, red)
  star(x, y, k * 113, k * 14, white)
  glint(x, y, k * 87, 0, white)
}
function particles(f, start, stop) {
  alpha(wave(f, start, start + 15, stop - 13, stop), () => {
    for (let i = 0; i < 36; i++) {
      const h = (noise(i) + f * 0.022) % 1
      const x = (noise(98 + i) - 0.5) * 500 + cos(h * 3 + i) * 24
      star(
        x,
        218 - 429 * h,
        2.1 * sin(PI * h),
        sin(PI * h) * (12 + noise(i + 9) * 10),
        i % 2 ? red : bone,
        0.1 * cos(i),
      )
    }
  })
}
function shift(q, fx) {
  const { f, kind } = q,
    changing = kind === 'ascend',
    beat = changing ? 36 : 12
  const k = f - beat
  const orb = wave(k, -25, -5, 1, 24)
  if (changing && k < 0) {
    // Reuse the real Phase II vector pose up to the moment the eclipsed star closes.
    const j = clamp(f / 33)
    at(
      -340,
      -285 - 5 * s(j),
      0,
      () => {
        drawPrevious(
          g,
          actions.find(([p, id]) => p === 2 && id === 'summon'),
          18 * s(j),
          true,
        )
      },
      1,
    )
  }
  if (k >= 0) {
    alpha(s(k, 0, 6), () => at(0, 0, 0, () => drawQueen(q), 0.9))
  }
  if (k < 25) {
    const r = 20 + orb * 155
    alpha(orb, () =>
      at(0, -32, 0, () => {
        arc(0, 0, r, sun, 2)
        orbit(r + 13, k * 0.033, 12, red, 1.9)
        orbit(r - 32, -k * 0.06, 8, bone, 1.3)
        for (let i = 0; i < 12; i++)
          at(0, 0, (tau * i) / 12 + k * 0.033, () => {
            star(0, r + 12, 4, 15 + (i % 3 === 0 ? 22 : 0), sun)
          })
        const v = wave(k, -14, -1, 0, 9)
        disk(0, 0, 232 * v, black, red, 3)
        star(0, 0, 150 * v, 188 * v, red)
        glint(0, 0, 99 * v, 0, bone)
      }),
    )
  }
  particles(f, 0, beat + 38)
  shatter(0, -36, k / 27, 240, red, 40, 20)
  flashes(k, 0, -47)
  fx.render('nova', g, k * 40, { x: 0, y: -39, scale: 2.25 })
}
function wind(q) {
  for (let i = 0; i < 17; i++) {
    const u = (noise(i) + q.t / tau) % 1
    const y = 155 - 319 * noise(i + 9) + sin(q.t + i) * 5
    star(-55 - 207 * u, y, (12 + noise(50 + i) * 28) * sin(PI * u), 1.5 * sin(PI * u), i % 3 ? red : bone, -0.09)
  }
}
// Formation is a small stage model. Each gate carries a matched pair of the game's high-tier rigs.
function portals(f, augmented, front) {
  const gates = augmented ? 8 : 4
  const group = augmented ? [0, 0, 1, 0, 3, 1, 5, 0, 1, 0, 5, 1, 3, 0, 0, 0] : [0, 1, 0, 3, 0, 1, 5, 0]
  for (let i = 0; i < gates; i++) {
    const side = i % 2 ? 1 : -1,
      k = Math.floor(i / 2)
    const p = f - k * 1.3
    const x = (augmented ? [208, 266, 259, 185][k] : [243, 235][k]) * side
    const y = augmented ? [-117, -10, 97, 197][k] : [-35, 131][k]
    const open = wave(p, 0, 10, 28, 39)
    if (p < 0 || p > 65) continue
    if (!front) {
      alpha(open, () =>
        at(x, y, 0, () => {
          disk(0, 0, 36 * open, black, ruby, 3, 45)
          arc(0, 0, 31 * open, red, 1.7, 0, tau, 40)
          mirror(() => {
            line('M11 -39 L24 -55 22 -33 Q40 -21 38 3 L33 14', sun, 1.8)
            star(33, 15, 6, 11, bone)
          })
          glint(0, -42, 16, 0, red)
          star(0, 0, open * 7, 39, bone)
          arc(0, 42, 48, red, 2, 0, tau, 8)
        }),
      )
    } else {
      for (let j = 0; j < 2; j++) {
        const type = group[i * 2 + j],
          u = clamp((p - 11 - 6 * j) / 42)
        const a = wave(u, 0, 0.16, 0.78, 1)
        if (!a) continue
        const xx = x + side * (j ? 1 : -1) * (13 + 39 * u)
        const yy = y + 17 + 22 * u - 20 * sin(u * PI) + 13 * j
        const z = (0.128 + 0.048 * s(u, 0, 0.35)) * (type === 3 ? 0.97 : 1)
        alpha(a, () => at(xx, yy, 0, () => drawTier(g, type, 2, 'run', (u * 2) % 1), -z * side, z))
      }
    }
  }
}
function dance(q, front) {
  const { f } = q
  if (!front) {
    alpha(wave(f, 1, 17, 59, 84), () =>
      at(0, -8, 0, () => {
        orbit(207, f * 0.067, 12, red, 2, 4)
        orbit(220, -f * 0.026, 12, sun, 1.45, 3)
      }),
    )
  }
  // Six consecutive releases change their bearing. One lane in four is deliberately empty.
  for (let j = 0; j < 7; j++) {
    const u = (f - 20 - 7 * j) / 30
    if (u <= 0 || u >= 1) continue
    const a = 0.3 + j * 0.205 + 0.39 * u
    for (let i = 0; i < 16; i++) {
      if (i % 4 === 3) continue
      const d = 64 + 204 * u
      if (d > 146 !== front) continue
      at(0, -10, (i * tau) / 16 + a, () =>
        at(d, 0, 0.29, () => {
          alpha(wave(u, 0, 0.12, 0.75, 1), () => {
            path('M-49 6 Q-28 -2 1 -5 L7 1 Q-17 -1 -49 6', j % 2 ? ruby : wine, null)
            pulseStar(0, 0, 8.8, j % 2 ? red : sun, PI / 4)
          })
        }),
      )
    }
  }
}
function meteors(q, front, fx) {
  const { f } = q
  const falls = [
    [216, 128, 30],
    [-199, 94, 48],
    [52, 191, 66],
  ]
  for (const [x, y, impact] of falls) {
    const k = f - impact
    if (k < -27 || k >= 24) continue
    if (!front) {
      alpha(wave(k, -25, -14, 2, 10), () =>
        at(
          x,
          y,
          0,
          () => {
            disk(0, 0, 84, '#491124', red, 2)
            orbit(73, k * 0.035, 8, rose, 1.4)
            arc(0, 0, 68 * (1 - s(k, -25, 0)), bone, 2.2)
            star(0, 0, 53, 43, red, PI / 4)
          },
          1,
          0.38,
        ),
      )
    } else {
      const side = x > 0 ? 1 : -1
      if (k < 0) {
        const u = s(k, -15, 0)
        alpha(wave(k, -17, -12, -1, 1), () =>
          at(x - side * 114 * (1 - u), y - 289 * (1 - u), -side * 0.36, () => {
            const h = 88 * s(k, -13, -3)
            path(`M-17 0 L1 -${h} L16 0Z`, ruby, null)
            line(`M0 -${h * 0.68}L0 5`, sun, 4)
            pulseStar(0, 0, 22, red)
            glint(0, 0, 18)
          }),
        )
      }
      const p = wave(k, -2, 1, 2, 11)
      star(x, y - 44 * p, 18 * p, 105 * p, red)
      star(x, y - 26 * p, 8 * p, 76 * p, white)
      star(x, y, 92 * p, 6 * p, bone)
      shatter(x, y - 22, k / 20, 72, red, 17, 3)
      fx.render('nova', g, k * 40, { x, y, scale: 1.02 })
    }
  }
}

function supernova(q, front, fx) {
  const { f } = q,
    k = f - 35
  if (!front) {
    const load = wave(f, 3, 27, 31, 41)
    alpha(load, () => {
      at(0, -42, 0, () => {
        disk(0, 0, 141 * load, black, ruby, 3)
        orbit(192 - 50 * load, 0.035 * f, 16, sun, 2)
        orbit(238 - 82 * load, -0.087 * f, 8, red, 3)
        for (let j = 0; j < 18; j++) {
          const u = (noise(10 + j) + 0.05 * f) % 1
          at(0, 0, (j * tau) / 18, () => star(0, 220 - 172 * u, 2, 19 * sin(PI * u), bone))
        }
      })
    })
    return
  }
  flashes(k, 0, -44)
  fx.render('nova', g, k * 40, { x: 0, y: -42, scale: 2.1 })
  for (let i = 0; i < 3; i++) {
    const u = (k - i * 10) / 30
    if (u <= 0 || u >= 1) continue
    const r = 34 + 216 * (1 - (1 - u) ** 1.6),
      ang = [-0.16, 1.67, 3.84][i]
    at(0, -42 + 26 * u, ang, () =>
      alpha(wave(u, 0, 0.13, 0.8, 1), () => {
        arc(0, 0, r, wine, 11 - 6 * u, 0.5, tau - 0.5)
        arc(0, 0, r, i === 1 ? red : sun, 3.5, 0.5, tau - 0.5)
        arc(0, 0, r + 10, red, 1.4, 0.5, tau - 0.5)
        for (let j = 0; j <= 24; j++) {
          const a = 0.5 + (j * (tau - 1)) / 24
          at(r * cos(a), r * sin(a), a, () => {
            const big = j === 0 || j === 24
            pulseStar(0, 0, big ? 13 : 7, i === 1 ? sun : red)
          })
        }
      }),
    )
  }
}
function death(q, fx) {
  const { f, vanish } = q
  const v = wave(f, 10, 30, 49, 57)
  alpha(v, () =>
    at(0, -42, 0, () => {
      orbit(153 - 116 * vanish, 0.125 * f, 10, ruby, 1.7)
      star(0, 0, 8 + 22 * vanish, 36 + 28 * vanish, red)
      glint(0, 0, 39 * vanish, 0, bone)
    }),
  )
  for (let i = 0; i < 78; i++) {
    const u = clamp((f - 23 - noise(i) * 23) / 29)
    if (u === 0 || u === 1) continue
    const x = 145 * sin(i * 73) * (1 - u) + 193 * u * cos(i * 17)
    const y = 197 - 303 * noise(i) - 90 * u + 49 * sin(i * 0.6) * u
    star(x, y, 4 * sin(u * PI), 11 * sin(PI * u), i % 2 ? rose : bone, u * 3.3 + i)
  }
  shatter(0, -32, (f - 52) / 30, 214, sun, 42, 44)
  flashes(f - 52, 0, -42, 0.93)
  fx.render('nova', g, (f - 52) * 40, { x: 0, y: -42, scale: 2.1 })
  // One last ember contracts in the space left by the core.
  const a = wave(f, 57, 63, 67, 90)
  pulseStar(0, -42 - 32 * s(f, 63, 91), a * 12, red)
}
export function stage(kind, f, n, fx) {
  const q = pose(kind, f, n),
    boost = kind === 'ascend'
  const summons = boost || kind === 'army' || kind === 'summon'
  const gatesFrame = f - (boost ? 47 : 22)
  if (summons) portals(gatesFrame, boost || kind === 'army', false)
  if (boost || kind === 'enter') {
    shift(q, fx)
  } else {
    if (kind === 'move') wind(q)
    if (kind === 'dance') dance(q, false)
    if (kind === 'fall') meteors(q, false, fx)
    if (kind === 'nova') supernova(q, false, fx)
    at(0, 0, 0, () => drawQueen(q), 0.9 - 0.065 * wave(f, 1, 20, 68, 96) * Number(kind === 'dance'))
    if (kind === 'dance') dance(q, true)
    if (kind === 'fall') meteors(q, true, fx)
    if (kind === 'nova') supernova(q, true, fx)
    if (kind === 'hurt') {
      flashes(f - 2, 7, -61, 0.46)
      shatter(0, -49, (f - 1) / 17, 117, red, 15)
      fx.render('nova', g, (f - 2) * 40, { x: 0, y: -64, scale: 1.3 })
    }
    if (kind === 'death') death(q, fx)
  }
  if (summons) portals(gatesFrame, boost || kind === 'army', true)
}
