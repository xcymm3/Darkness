import type { Battle, Fx, Missile } from './battle.ts'
import { type Brush, tau, outline, fill, arc, glint, burst } from './ink.ts'
const purple = '#a777ee',
  lilac = '#dbc0ff',
  red = '#ff3359',
  dark = '#121123',
  shade = '#473064',
  ivory = '#fff0d2'
const moon = 'M5 -10C-12 -12 -13 11 4 9Q10 8 11 3Q-2 9 -1 -4Q0 -8 5 -10Z'
const plume = 'M-13 7L-7 1L-11 1L-2 -6L12 -6L5 3L-2 4L1 1Z'
function feather(g: Brush, s: number) {
  g.save()
  g.scale(s, s)
  outline(g, plume, shade, lilac)
  fill(g, 'M-15 9L9 -4L-2 3Z', ivory)
  g.restore()
}
function cat(g: Brush, motion: number, hit: number, royal: boolean, pack: boolean) {
  g.save()
  g.translate(-6, 2)
  g.rotate(motion * 0.32)
  outline(g, 'M3 3Q-14 9 -12 -7Q-8 -14 -7 -7Q-11 2 0 -1Z', dark, lilac)
  g.restore()
  outline(g, 'M-9 7Q-9 -4 -2 -6L7 -5L9 8H3L2 4L1 8H-7Z', dark, lilac)
  g.save()
  g.translate(3 + hit * 2, -6 + motion)
  outline(g, 'M-9 -8L-3 -4H3L10 -9L9 2Q4 9 -7 4Z', dark, lilac)
  fill(g, 'M-7 -5L-4 -3L-6 -2ZM8 -6L5 -3L7 -2Z', purple)
  fill(g, 'M-6 -2L-1 0Q-4 5 -6 -2ZM8 -2L3 0Q6 5 8 -2Z', royal ? ivory : red)
  if (royal) glint(g, 1, -4, 3, red)
  g.restore()
  fill(g, 'M-5 -2L8 0L3 3L-8 1L-17 5L-14 1L-18 -1Z', royal ? red : pack ? purple : red)
  if (royal) {
    g.translate(4, -21)
    g.scale(0.48, 0.48)
    fill(g, moon, ivory)
  }
}
function wolf(g: Brush, motion: number, hit: number, big: boolean) {
  if (big) g.scale(1.22, 1.22)
  g.translate(-6 + hit * 6, -hit * 4)
  g.save()
  g.rotate(motion * 0.1)
  outline(g, 'M-9 2Q-25 6 -32 -9L-25 -6L-27 -12L-15 -5L-7 -6Z', shade, lilac)
  g.restore()
  for (const s of [-1, 1]) {
    g.save()
    g.translate(8 * s, 1)
    g.rotate(motion * 0.55 * s - hit * 0.9 * s)
    outline(g, 'M-5 -2L3 -2L-1 7L3 10H-6Z', dark, lilac)
    g.restore()
  }
  outline(
    g,
    'M-16 0L-9 -7L0 -8L-1 -13L7 -11L8 -18L13 -12L19 -15L18 -8L27 -4L23 1L15 2L10 6L-1 1L-10 3Z',
    dark,
    lilac,
  )
  fill(g, 'M9 -11L4 -4L11 -4L1 5L2 0L-6 2L0 -5L-5 -7Z', big ? ivory : purple)
  fill(g, 'M12 -7L19 -5L13 -3ZM18 0L21 5L22 0Z', red)
  if (big) {
    fill(g, 'M7 -12L0 -22L3 -13L-11 -18L0 -7Z', red)
    glint(g, 13, -6, 2)
  }
}
function raven(g: Brush, motion: number, big: boolean) {
  if (big) {
    g.scale(1.2, 1.2)
    for (const s of [-1, 1]) {
      g.save()
      g.translate(s * 25, -17 + s * motion * 6)
      g.scale(1, 0.8 + motion * 0.22)
      fill(g, 'M-13 -5Q-3 -4 0 0Q4 -6 13 -5L0 6Z', lilac)
      g.restore()
    }
  }
  for (const s of [-1, 1]) {
    g.save()
    g.scale(s, 1)
    g.rotate(0.12 + motion * 0.61)
    outline(g, 'M-2 1L-12 -14L-26 -17L-17 -10L-26 -12L-16 -5L-21 -5L-11 1Z', s < 0 ? shade : dark, lilac)
    fill(g, 'M-20 -13L-10 -10L-4 -1Z', big ? red : purple)
    g.restore()
  }
  outline(g, 'M-15 10L-10 2L-1 -3L3 -10L11 -9L17 -4L10 -3L4 4L-6 5Z', dark, lilac)
  glint(g, 8, -6, 2, red)
  if (big) {
    for (const s of [-1, 1]) {
      g.save()
      g.translate(s * 19, 11)
      feather(g, 0.5)
      g.restore()
    }
  }
}
function knight(g: Brush, motion: number, hit: number, king: boolean) {
  if (king) g.scale(1.14, 1.14)
  g.translate(-7, 0)
  g.save()
  g.rotate(0.09 * motion + hit * 0.5)
  outline(g, 'M-6 -10L-24 12L-15 9L-16 14L3 8L0 -9Z', king ? '#8e1938' : shade, king ? red : purple)
  g.restore()
  outline(g, 'M-10 -8L1 -13L12 -6L10 11H4L1 3L-2 11H-11L-7 -1L-14 1Z', dark, lilac)
  fill(g, 'M-8 -3L8 -6L1 3Z', purple)
  outline(g, 'M-9 -11L-10 -22L0 -26L10 -22L9 -11L2 -7Z', dark, lilac)
  fill(g, 'M-8 -19L8 -16L1 -12Z', red)
  fill(g, 'M0 -25L4 -18L2 -10Z', ivory)
  if (king) outline(g, 'M-11 -31L-3 -26L2 -34L6 -27L13 -31L9 -22H-8Z', ivory, red)
  g.translate(10, 0)
  g.rotate(-0.51 + 2.85 * Math.sin(hit * Math.PI))
  outline(g, 'M-4 -3L-5 -30L0 -40L5 -30L3 -3Z', king ? red : shade, ivory)
  fill(g, 'M0 -38L2 -12L0 -7Z', ivory)
  outline(g, 'M-9 -8L0 -5L9 -8L6 -2H-7Z', purple, lilac)
  glint(g, 0, -5, 3)
}

export function familiar(g: Brush, p: Battle['companions'][number], now: number, reduced: boolean) {
  const beat = reduced ? 0 : Math.sin(now * (p.kind === 1 ? 17 : 10) + p.index)
  const hit = reduced ? 0 : Math.max(0, (p.strike - now) / 0.18)
  g.save()
  g.translate(p.x, p.y)
  g.scale(p.side, 1)
  g.translate(-p.reach, 0)
  g.fillStyle = '#0009'
  g.beginPath()
  g.ellipse(0, 2, 11, 3, 0, 0, tau)
  g.fill()
  g.translate(0, (p.kind === 2 ? -29 : p.kind === 3 ? -13 : -10) + beat * (p.kind === 2 ? 3 : 1))
  if (p.kind === 3) knight(g, beat, hit, p.form === 'king')
  else if (p.kind === 2) raven(g, beat - hit, p.form === 'flock')
  else if (p.kind === 1) wolf(g, beat, hit, p.form === 'fenrir')
  else cat(g, beat, hit, p.form === 'parade', p.form === 'clowder')
  g.restore()
}
export function shadowShot(g: Brush, a: Missile, reduced: boolean) {
  g.rotate(a.theta)
  const royal = a.shadow === 'parade',
    c = royal ? red : purple
  if (!reduced) fill(g, 'M-27 1L-7 -6L3 0L-4 6Z', royal ? '#ff335980' : '#bd7bf677')
  if (a.shadow === 'flock') return feather(g, 0.98)
  if (a.spell === 62) {
    fill(g, 'M-33 -9L-13 -5L3 -6L12 0L3 6L-10 4L-24 9L-17 0Z', red)
    fill(g, 'M-13 0L-4 -5L8 0L-4 5Z', dark)
    glint(g, -2, 0, 5, ivory)
    return
  }
  if (a.shadow === 'clowder') {
    outline(g, 'M-10 0L-2 -6L8 0L-2 6Z', shade, lilac)
    glint(g, 0, 0, 4, ivory)
  } else {
    arc(g, 6, 0, tau, c, 2.5)
    fill(g, moon, royal ? ivory : lilac)
    glint(g, 3, -1, 4, red)
  }
}
export function shadowEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start),
    r = v.r
  const royal = v.shadow === 'king' || v.shadow === 'fenrir' || v.shadow === 'flock'
  const color = royal ? red : purple
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= Math.min(1, (1 - t) * 2.5)
  if (v.style === 'bite') {
    g.rotate(v.theta ?? 0)
    if (v.spell === 65) {
      for (let i = -1; i <= 1; i++) {
        g.save()
        g.translate(i * 10, 0)
        fill(g, 'M14 -23L2 -4L-9 27L4 12L6 2Z', red)
        fill(g, 'M10 -14L-6 20L4 2Z', ivory)
        g.restore()
      }
    }
    for (const s of [-1, 1]) {
      g.save()
      g.scale(1, s)
      g.translate(0, -(1 - t) * 12)
      fill(g, 'M-24 -12Q0 -18 23 -8L15 -9L10 3L6 -8L-2 4L-4 -8L-14 -1L-11 -9Z', color)
      fill(g, 'M7 -8L12 -9L10 3Z', ivory)
      g.restore()
    }
  } else if (v.style === 'cleave') {
    if (v.spell !== undefined) court(g, v.spell, t, reduced)
    const a = Math.acos(0.2)
    g.rotate(v.theta ?? 0)
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, r, -a, a)
    g.fillStyle = royal ? '#d8205350' : '#9f5be255'
    g.fill()
    const head = reduced ? a : Math.min(a, -a + 0.6 + t * 4)
    arc(g, r - 7, -a, head, color, 10)
    arc(g, r, -a, head, ivory, 1.9)
    if (royal) arc(g, r * 0.72, -a, head, lilac, 3)
    if (v.spell === 71) {
      arc(g, r * 0.8, -head, a, red, 6)
      arc(g, r * 0.88, -head, a, ivory, 1.8)
      g.save()
      g.rotate(-head)
      fill(g, 'M6 0L50 -4L66 0L50 4Z', lilac)
      g.restore()
    }
    g.rotate(head)
    glint(g, r, 0, 11)
    fill(g, 'M7 0L66 -6L78 0L66 4Z', ivory)
  } else if (v.style === 'feather' && v.to) {
    const x = v.to.x - v.x,
      y = v.to.y - v.y + 29
    g.translate(0, -29)
    g.rotate(Math.atan2(y, x))
    g.scale(Math.hypot(x, y) / 60, 1)
    fill(g, 'M0 0L35 -6L60 0L30 2Z', color)
    if (v.spell === 68) {
      fill(g, 'M-5 -17L55 -1L1 -8ZM-2 15L56 2L12 6Z', red)
      fill(g, 'M0 -16L47 -4L6 -10Z', lilac)
    }
    g.translate(41, 0)
    g.rotate(0.53)
    feather(g, 1.12)
  } else if (v.style === 'blast') {
    g.rotate(reduced ? 0 : t * 1.3)
    arc(g, r, 0, tau, color, 1.4)
    if (v.spell === 68) {
      fill(g, 'M-45 22L12 -23L0 -5L38 -23L7 8L13 -3Z', red)
      glint(g, 0, 0, 9, ivory)
    }
    const wolf = v.shadow === 'fenrir'
    for (let i = 0; i < (wolf ? 5 : 7); i++) {
      g.rotate(tau / (wolf ? 5 : 7))
      g.save()
      g.translate(r * (0.55 + 0.45 * t), 0)
      if (wolf) fill(g, moon, ivory)
      else feather(g, 0.86)
      g.restore()
    }
  } else if (!reduced) burst(g, t, r + 6, lilac)
  g.restore()
}

// A seal under the sword hand makes the origin of the slash visible when
// the familiar itself is surrounded by enemies. No darkening across the map.
function court(g: Brush, spell: number, t: number, reduced: boolean) {
  const king = spell === 70,
    pair = spell === 71
  const spin = reduced ? 0 : t
  g.save()
  g.scale(1, 0.5)
  g.rotate(spin * 0.5)
  arc(g, 42, 0, tau, king ? red : purple, 2)
  arc(g, 35, 0, tau, lilac, 1)
  const seals = reduced ? 4 : 8
  for (let j = 0; j < seals; j++) {
    g.rotate(tau / seals)
    fill(g, 'M-2 -32L0 -48L4 -32L0 -24Z', j % 2 ? red : lilac)
  }
  g.restore()
  if (king) {
    g.save()
    g.translate(0, -42 - 12 * spin)
    fill(g, 'M-23 -6L-7 -1L0 -18L8 -1L23 -6L16 10L-16 10Z', red)
    fill(g, 'M-21 -6L-5 3L0 -11L6 3L23 -6L13 6L-13 6Z', ivory)
    glint(g, 0, 2, 6, red)
    g.restore()
  }
  if (!reduced) {
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      g.translate(25 + 10 * spin, -19 - 12 * spin)
      fill(g, 'M-20 25C-2 -1 10 -1 4 -38Q15 -29 12 -18L22 -30Q29 -6 14 2L20 2Q0 21 -20 25Z', '#25142ac7')
      fill(g, 'M-15 21L12 -7L17 -24Q22 -6 6 4L13 3Z', king ? red : purple)
      g.restore()
    }
  }
  if (pair) {
    g.save()
    g.rotate(-0.74)
    fill(g, 'M-3 -53L7 -57L4 16L-3 63L-6 43Z', purple)
    fill(g, 'M0 -47L4 -43L0 54Z', ivory)
    g.restore()
  }
}
