import { draw } from '../../src/game/moonMobs.js'
import { ease, pulse, strokes } from './charge-motion.mjs'

const ink = '#090a0e',
  bone = '#ffedcb',
  shade = '#c2bb9d',
  teal = '#103b3c',
  light = '#28605a',
  night = '#071e24',
  red = '#f51c30',
  garnet = '#8d0c23'

// Keep the approved plate at the original game pose.
export function drawArcher(c, tier) {
  if (tier) return animate(c, tier, 'idle', 0)
  c.save()
  c.translate(-202, -235)
  draw(c, 'archer', 'idle', 0, 48, true)
  c.restore()
}

export function animate(c, tier, action, t) {
  const { at, path, oval, gleam, burst, death } = strokes(c)
  const base = tier === 0,
    star = tier === 2
  const shooting = action === 'shoot',
    moving = action === 'move',
    dead = action === 'death'
  if (moving || action === 'idle') t %= 1
  const phase = t * 2 * Math.PI
  const glide = moving ? 0.5 * (1 - Math.cos(phase)) : 0
  const bob = Math.sin(phase)
  const aim = shooting ? pulse(t, 0, 0.22, 0.63, 0.94) : 0
  const pull = shooting
    ? pulse(t, 0.03, 0.335, 0.35, 0.39) + (tier === 1 ? 0.9 * pulse(t, 0.402, 0.495, 0.5, 0.54) : 0)
    : 0
  const recoil = shooting
    ? pulse(t, 0.35, 0.39, 0.398, 0.48) + (tier === 1 ? pulse(t, 0.5, 0.54, 0.55, 0.64) : 0)
    : 0
  const fall = dead ? ease(t, 0.09, 0.34) : 0
  const blink = dead ? ease(t, 0.05, 0.18) : action === 'idle' ? pulse(t, 0.64, 0.69, 0.7, 0.75) : 0
  const y =
    -104 + (moving ? 11 : 4) * bob - 4 * glide + (dead ? 42 * fall - 19 * pulse(t, 0.01, 0.11, 0.12, 0.27) : 0)
  const spin = 0.38 * (1 - aim) + recoil * 0.13 + glide * 0.24 + fall * 1.16
  const bx = 45 + 21 * aim - 14 * recoil + 13 * fall
  const by = y - 16 * aim + 7 * recoil + 25 * fall
  const grip = -29 - 57 * pull
  const bend = 12 * pull
  const bowTip = -26 - bend

  function cloak() {
    if (base) {
      path('M-11 -5Q-84 38 -96 71L-68 53L-76 81L-46 61L-55 79Q-6 45 16 40Z', teal, bone)
      path('M-84 65L-30 21L-64 56L-49 49Z', light)
      return
    }
    if (star) {
      path(
        'M-20 -15C-52 44 -84 20 -98 69C-77 47 -50 66 -30 47Q-43 69 -74 81C-41 81 -19 78 5 51L13 21Z',
        teal,
        bone,
      )
      path('M-93 61C-65 29 -59 51 -24 8C-49 51 -80 40 -93 61', light)
      path('M-33 7C-40 55 -74 50 -94 85C-68 70 -41 90 3 29L8 23Z', night, bone)
      gleam(-73, 45, 7, 6)
      gleam(-62, 64, 5, 5)
    } else {
      path('M-16 -9C-47 34 -84 18 -96 69C-74 43 -38 65 -7 16Z', teal, bone)
      path('M-87 56C-68 29 -50 44 -19 2C-41 42 -66 33 -87 56Z', light)
      path('M-4 -10C-19 49 -58 36 -78 81C-62 66 -36 74 -5 43L13 24Z', night, bone)
      path('M-68 71C-55 54 -40 62 -20 32C-37 62 -55 60 -68 71', red)
    }
  }
  function quiver() {
    for (const x of [-12, -2, 9]) {
      path(`M${x} 20V-56`, null, shade, 2)
      path(`M${x} -36l-5 -9v-15l10 12v15Z`, night, bone, 1.5)
    }
    path('M-20 -26L17 -26L13 46L-18 39Z', night, bone)
    path('M-23 -22L21 -22M-16 -13L16 -13', null, shade)
  }
  function hood() {
    if (base) {
      path('M-43 10L-30 -18L-45 -30Q-11 -54 17 -27L36 -5L27 23L-2 32L-29 20Z', teal, bone, 4)
      path('M-15 13Q-2 -18 17 -23Q29 -15 34 0L27 22L8 26Z', ink, bone)
      path('M-30 -25L-20 -23L-25 -6L-12 -19L-7 -20L-25 4ZM-33 -28Q-11 -40 15 -26L-11 -29L-21 -17Z', light)
    } else {
      if (star) {
        // A broken crescent behind the pointed cap, with a four-point clasp.
        path('M-7 -49Q15 -59 33 -38L29 -36Q14 -53 -7 -49M36 -34Q44 -20 37 -5Q40 -21 32 -32Z', bone)
        path('M-50 7L-31 -11Q-40 -32 -60 -44Q-2 -48 23 -23L36 -4L27 23L-2 32L-29 20Z', teal, bone, 4)
        path('M-51 -40Q-24 -42 5 -28L-29 -33L-34 -24Z', light)
        path('M-43 5L-28 -9L-32 -23L-20 -13L-7 -19L-20 4Z', night)
        gleam(-26, -26, 6, 7)
      } else {
        path(
          'M-45 11L-31 -10Q-43 -24 -68 -32Q-43 -37 -24 -30L-46 -45Q-8 -46 17 -27L36 -5L27 23L-2 32L-29 20Z',
          teal,
          bone,
          4,
        )
        path('M-52 -30Q-31 -31 -16 -21L-23 -26L-8 -22L-25 -4L-21 -15Z', light)
        path('M-36 -41Q-8 -41 12 -28L-14 -32L-8 -28Z', light)
      }
      path('M-15 13Q-2 -18 17 -23Q29 -15 34 0L27 22L8 26Z', ink, bone)
      if (star) gleam(12, -23, 25, 26, bone, ink)
      else {
        path('M-4 -24Q7 -22 18 -29L23 -24L15 -21L12 -14L9 -20Z', bone)
        path('M9 -22L13 -24L12 -18Z', shade)
      }
    }
    at(0, 4, 0, () => {
      c.scale(1, 1 - 0.96 * blink)
      c.translate(0, -4)
      path('M-2.75 -2.63Q9.5 .3 16.75 6.15Q1.2 15 -2.75 -2.63M31 .2Q23.3 2.2 19 5.9Q28.9 11.2 31 .2', red)
      path('M-.7 -1.1L13 6L5 3M29 1.6L21 5.5L26 3.4', '#ff5943')
    })
  }

  function body() {
    at(-21, y, -0.08 * aim + 0.19 * glide + 0.14 * recoil + 0.61 * fall, () => {
      at(
        -16,
        18,
        0.07 * bob + 0.06 * bob * bob + 0.13 * aim + 0.19 * glide + 0.32 * recoil + 0.24 * fall,
        cloak,
      )
      at(-43, -13, -0.44 - 0.06 * bob + 1.44 * fall, quiver)
      at(0, 0, 0, () => {
        c.scale(1, 1 - 0.38 * fall)
        path('M-33 -10Q-19 -29 9 -21L21 17L11 44L34 77L12 70L2 88L-15 72L-53 80L-35 35Z', teal, bone)
        path('M-25 8L-19 55L-40 70L-27 33M1 28L4 54L20 70L-2 63Z', ink)
        path('M-34 30L17 24M-34 25L17 19', null, shade)
        if (star) gleam(-9, 52, 5, 8)
      })
      at(0, -37, -0.09 * bob + 0.18 * aim + 0.33 * fall - 0.18 * recoil, hood)
      path('M-36 -22L-54 1L-14 -6L10 -1L23 -13L6 -9Z', night, bone)
      if (base) oval(-8, -9, 6, 6, '#f8bd6a', bone)
    })
  }

  function limb() {
    if (star) {
      path('M-26 -74Q-1 -51 4 -8L13 0Q16 -17 8 -38L12 -37Q4 -59 -26 -74Z', bone)
      path('M-15 -63Q5 -50 9 -24Q6 -27 4 -26Q-1 -46 -15 -63Z', teal)
      gleam(-1, -43, 5, 8)
    } else {
      path('M0 0C-6 -30 27 -39 -26 -74Q-14 -58 -25 -56C-5 -55 9 -39 -6 -22Q-11 -11 -8 0Z', bone)
      path('M-4 -14Q17 -45 -16 -59Q-12 -60 -16 -64Q19 -45 -4 -14Z', teal)
      path('M7 -3Q2 -14 10 -25L13 -35Q17 -18 7 -3', bone)
    }
  }
  function lantern() {
    path('M0 0V8', null, bone, 2.5)
    if (!star && !base) {
      for (let i = 0; i < 8; i++) at(0, 20, (i * Math.PI) / 4, () => path('M-3 -11L0 -20L3 -11Z', bone))
    }
    oval(0, 20, 12, 15, ink, bone)
    oval(0, 20, 8, 11, dead && t > 0.035 ? garnet : red)
    path('M-12 20H12M-4 7Q-6 20 -4 33M4 7Q6 20 4 33', null, ink, 2)
    gleam(0, 20, star ? 18 : 4, star ? 22 : 6, bone, star ? ink : undefined)
  }

  // The string and both shoulders share the bow's local coordinates. Keep
  // the shoulders fixed at the cloak while the left hand extends to aim.
  function shoulder(x, y0) {
    if (spin === 0.38 && bx === 45 && by === y) return [x, y0]
    const dx = 45 + x * Math.cos(0.38) - y0 * Math.sin(0.38) - bx
    const dy = y + x * Math.sin(0.38) + y0 * Math.cos(0.38) - by
    return [dx * Math.cos(spin) + dy * Math.sin(spin), dy * Math.cos(spin) - dx * Math.sin(spin)]
  }

  const angles = star ? [-0.21, 0, 0.21] : base ? [0] : [-0.09, 0.09]
  function bolt(angle, emitting = false) {
    at(0, 0, angle, () => {
      if (emitting) {
        path('M-18 0L96 -4L108 0L96 4Z', garnet)
        path('M-13 -4L69 -10L61 -6ZM4 6L75 6L55 9Z', red)
      }
      path('M0 0H94', null, base ? '#f8bd6a' : bone, 2)
      if (base) path('M1 -6L19 0L1 6Z', bone)
      path('M91 -6L112 0L91 6L95 0Z', red, bone, 1.5)
      if (!emitting && pull > 0.45) gleam(102, 0, 8 * pull, 15 * pull, bone)
    })
  }
  function weapon() {
    at(bx, by, spin, () => {
      const hold = `M${shoulder(-63, 17).join(' ')}L1 0`
      path(hold, null, bone, 18)
      path(hold, null, night, 13)
      if (base) {
        path(`M${bowTip} -74Q6 -52 6 0Q6 52 ${bowTip} 74Q19 40 13 0Q19 -40 ${bowTip} -74Z`, light, bone)
        for (const sign of [-1, 1]) at(0, sign * 45, sign * 0.34, () => path('M-12 -8L9 -2L-4 6Z', '#f8bd6a'))
      } else {
        for (const sign of [1, -1]) {
          c.save()
          c.scale(1, sign)
          c.transform(1, 0, bend / 74, 1, 0, 0)
          limb()
          c.restore()
        }
      }
      path(`M${bowTip} -74L${grip} 0L${bowTip} 74`, null, shade, 1.6)
      const arm = `M${shoulder(-91, 15).join(' ')}L${grip - 28} ${29 - 15 * pull}L${grip} 1`
      path(arm, null, bone, 16)
      path(arm, null, ink, 12)
      if (!dead || t < 0.12)
        angles.forEach((angle, i) => {
          const fire = tier === 1 && i === 1 ? 0.51 : 0.36
          if (shooting && t >= fire && t <= 0.7) return
          at(grip, -3, 0, () => {
            if (shooting && t > 0.7) c.globalAlpha *= ease(t, 0.7, 0.83)
            if (dead) c.globalAlpha *= 1 - ease(t, 0, 0.12)
            bolt(angle)
          })
        })
      oval(2, 0, 7, 10, bone, ink, 1.25)
      oval(grip, 0, 7, 7, shade, bone)
      if (star) gleam(6, -4, 12, 18, red, bone)
      else if (!base) path('M-1 -6Q-5 2 3 7Q-7 5 -1 -6Z', shade)
      if (!dead || t < 0.22)
        at(
          bowTip,
          69,
          -spin + 0.28 * Math.sin(phase + 0.1) - 0.95 * recoil + glide * 0.6,
          lantern,
          base ? 0.88 : 1,
        )
    })
  }

  function volley() {
    // Fired arrows travel independently of the settling bow and cloak.
    angles.forEach((angle, i) => {
      const fire = tier === 1 && i === 1 ? 0.51 : 0.36
      const u = (t - fire) / 0.145
      if (u < 0 || u >= 1) return
      const y0 = -123 + 4 * Math.sin(fire * 2 * Math.PI)
      at(-19 + 138 * u, y0 + 138 * u * Math.sin(angle), 0, () => {
        c.globalAlpha *= 1 - ease(u, 0.65, 1)
        bolt(angle, true)
      })
      if (i === 0 || tier === 1) {
        burst(76, y0, u, 53, 13)
        gleam(70, y0, 26 * (1 - u), 37 * (1 - u), bone)
      }
    })
  }
  c.save()
  c.translate(-10, 0)
  c.scale(0.91, 0.91)
  c.lineCap = c.lineJoin = 'round'
  const actor = () => {
    at(-16 * ease(t, 0, 0.19) * Number(dead), 0, 0, () => {
      body()
      weapon()
    })
  }
  if (dead) {
    death(t, actor)
    burst(-45, -45, (t - 0.22) / 0.17, 39, 9)
  } else {
    actor()
    if (shooting) volley()
  }
  c.restore()
}
