import { draw } from '../../src/game/moonMobs.js'

const ink = '#090a0e',
  bone = '#ffedcb',
  shade = '#c2bb9d',
  teal = '#103b3c',
  light = '#28605a',
  night = '#071e24',
  red = '#f51c30',
  garnet = '#8d0c23'

// The preview uses the archer's idle frame 0, in moonMobs.js actor coordinates.
// Both garments use the same hood, cape, bow grip, nock and lantern pivots.
export function drawArcher(c, tier) {
  c.save()
  c.translate(-202, -235)
  if (tier === 0) {
    draw(c, 'archer', 'idle', 0, 48, true)
    c.restore()
    return
  }
  c.translate(192, 235)
  c.scale(0.91, 0.91)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const star = tier === 2
  function at(x, y, angle, paint) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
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

  function cloak() {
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
    path('M-2.75 -2.63Q9.5 .3 16.75 6.15Q1.2 15 -2.75 -2.63M31 .2Q23.3 2.2 19 5.9Q28.9 11.2 31 .2', red)
    path('M-.7 -1.1L13 6L5 3M29 1.6L21 5.5L26 3.4', '#ff5943')
  }

  at(-21, -104, 0, () => {
    at(-16, 18, 0, cloak)
    at(-43, -13, -0.44, quiver)
    path('M-33 -10Q-19 -29 9 -21L21 17L11 44L34 77L12 70L2 88L-15 72L-53 80L-35 35Z', teal, bone)
    path('M-25 8L-19 55L-40 70L-27 33M1 28L4 54L20 70L-2 63Z', ink)
    path('M-34 30L17 24M-34 25L17 19', null, shade)
    if (star) gleam(-9, 52, 5, 8)
    at(0, -37, 0, hood)
    path('M-36 -22L-54 1L-14 -6L10 -1L23 -13L6 -9Z', night, bone)
  })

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
    if (!star) {
      for (let i = 0; i < 8; i++) at(0, 20, (i * Math.PI) / 4, () => path('M-3 -11L0 -20L3 -11Z', bone))
    }
    oval(0, 20, 12, 15, ink, bone)
    oval(0, 20, 8, 11, red)
    path('M-12 20H12M-4 7Q-6 20 -4 33M4 7Q6 20 4 33', null, ink, 2)
    gleam(0, 20, star ? 18 : 4, star ? 22 : 6, bone, star ? ink : undefined)
  }
  // All tiers use the original bow's frame and exactly the same firing axis.
  at(45, -104, 0.38, () => {
    path('M-63 17L1 0', null, bone, 18)
    path('M-63 17L1 0', null, night, 13)
    limb()
    c.save()
    c.scale(1, -1)
    limb()
    c.restore()
    path('M-26 -74L-29 0L-26 74', null, shade, 1.6)
    path('M-91 15L-57 29L-29 1', null, bone, 16)
    path('M-91 15L-57 29L-29 1', null, ink, 12)
    for (const angle of star ? [-0.21, 0, 0.21] : [-0.09, 0.09]) {
      at(-29, -3, angle, () => {
        path('M0 0H94', null, bone, 2)
        path('M91 -6L112 0L91 6L95 0Z', red, bone, 1.5)
      })
    }
    oval(2, 0, 7, 10, bone, ink, 1.25)
    oval(-29, 0, 7, 7, shade, bone)
    if (star) gleam(6, -4, 12, 18, red, bone)
    else path('M-1 -6Q-5 2 3 7Q-7 5 -1 -6Z', shade)
    at(-26, 69, -0.38 + 0.28 * Math.sin(0.1), lantern)
  })
  c.restore()
}
