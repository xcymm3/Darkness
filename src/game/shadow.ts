import type { Battle, Fx, Missile } from './battle.ts'
import { type Brush, tau, outline, fill, arc, glint, burst } from './ink.ts'
import {
  obsidian as ink,
  aubergine as shade,
  iris,
  lilac,
  silver,
  garnet,
  scarlet,
  portrait,
} from './shadow-icons.ts'

const moon = 'M4 -10C-12 -12 -13 11 4 9Q10 8 11 3Q-2 9 -1 -4Q0 -8 4 -10Z'
const plume = 'M-14 7L-8 1L-11 1Q-4 -8 13 -7L8 0L2 4L5 -1Z'
function feather(g: Brush, s: number, color = iris) {
  g.save()
  g.scale(s, s)
  outline(g, plume, color, lilac)
  fill(g, 'M-15 9L9 -4L-2 3Z', silver)
  g.restore()
}

function cat(g: Brush, spell: number, beat: number, hit: number) {
  const night = spell === 62
  const ribbon = spell === 61 ? iris : scarlet
  g.save()
  g.translate(-3, 3)
  g.rotate(beat * 0.19)
  outline(g, 'M1 1C-9 8 -19 -1 -15 -10Q-14 -16 -9 -14C-6 -11 -15 -8 -10 -3Q-7 0 0 -3Z', ink, lilac)
  fill(g, 'M-15 -8Q-14 -16 -9 -14Q-8 -13 -10 -11Z', night ? silver : iris)
  g.restore()
  outline(g, 'M-10 6Q-11 -3 -1 -5L7 -3L8 3L10 8H4L3 3L2 8H-6L-5 6Z', ink, lilac)
  fill(g, 'M-8 6Q-7 -2 -1 1L-1 7L-4 6Z', shade)
  g.save()
  g.rotate(beat * 0.13 - hit * 0.3)
  fill(g, 'M-2 -5Q-11 -1 -17 -6L-14 -2L-19 -2Q-11 3 -1 -2Z', ribbon)
  g.restore()
  g.translate(2 + hit * 2, -8 + beat * 0.6)
  portrait(g, spell, 0, 0, 0.42, beat * 0.065)
  fill(g, 'M-7 5Q1 10 8 5L4 10L-3 10Z', ribbon)
  glint(g, 1, 10, 2.8, silver)
  if (night) glint(g, -8, -5, 2 + hit, scarlet)
}

function wolf(g: Brush, spell: number, beat: number, stride: number, hit: number) {
  const white = spell === 64,
    twin = spell === 65
  if (white) g.scale(1.18, 1.18)
  g.translate(-4 + hit * 8, -hit * 3)
  g.save()
  g.translate(-11, -2)
  g.rotate(0.12 * beat - hit * 0.23)
  outline(
    g,
    'M3 -3C-6 -15 -14 -4 -22 -14L-21 -9L-26 -12Q-21 1 -10 2L-15 3Q-9 7 2 2Z',
    white ? silver : shade,
    lilac,
  )
  fill(g, 'M-22 -9L-14 -4L-16 -7L-3 -3Q-15 1 -22 -9Z', white ? iris : lilac)
  g.restore()
  for (const side of [-1, 1]) {
    for (const paw of [-1, 1]) {
      g.save()
      g.translate(paw * 10 + side * 1.5, -1)
      g.rotate(paw * (stride * side * 0.7 - hit * 1.18))
      outline(
        g,
        paw === 1 ? 'M-3 -2L2 -2L0 8L3 10L-2 10L-4 3Z' : 'M-3 0L3 -2L1 5L-2 8L1 10L-5 10L-3 5Z',
        side < 0 ? shade : ink,
        side < 0 ? iris : lilac,
        0.75,
      )
      g.restore()
    }
  }
  outline(g, 'M-16 1Q-15 -8 -7 -6L0 -7L-3 -10L4 -10L3 -16L14 -10L16 0L10 6L3 2L0 4L-7 1L-13 4Z', ink, lilac)
  fill(g, 'M-14 -4Q-9 -8 2 -6L0 -1L-8 -4Z', shade)
  fill(g, 'M-5 -11L8 -9L14 -5L11 6L8 3L6 5L-5 1L1 0L-8 -5L0 -5Z', white ? silver : twin ? lilac : iris)
  fill(g, 'M-1 -8L9 -6L5 -2L7 2Z', white ? iris : shade)
  portrait(g, spell, 15 + hit * 2, -7 + beat, 0.49, 0.05 - hit * 0.25)
  g.save()
  g.translate(9, -5)
  g.rotate(beat * 0.14)
  fill(g, 'M0 1L-8 -5L-19 -4L-24 -8L-17 -7L-26 -13L-13 -9L-9 -10Z', white || twin ? scarlet : iris)
  if (white) fill(g, 'M0 0L-14 -11L-8 -11L-16 -18L-7 -13L-5 -17Z', silver)
  if (twin) fill(g, 'M1 1L-9 -2L-22 -1L-14 -4L-5 -4Z', scarlet)
  g.restore()
}

// A folded wing becomes a fan by rotating each flight feather about its root.
function wing(g: Brush, beat: number, far: boolean, color: string) {
  g.save()
  g.rotate(-0.55 - beat * 0.63)
  g.scale(far ? -0.86 : 1, far ? 0.88 : 1)
  outline(g, 'M1 2Q-2 -11 -11 -11L-25 -19L-20 -11L-24 -12L-14 -2L-14 -4L-8 1Z', far ? shade : ink, lilac)
  for (let j = 0; j < 3; j++) {
    g.save()
    g.translate(-11 + j * 2, -7 + j * 3)
    g.rotate((j - 1) * (0.27 + beat * 0.1))
    fill(g, 'M0 1Q-4 1 -16 -9L-8 -2L-11 -2L0 3Z', j === 0 ? silver : color)
    g.restore()
  }
  g.restore()
}
function raven(g: Brush, spell: number, beat: number, hit: number) {
  const flock = spell === 67,
    swift = spell === 68
  const color = flock ? scarlet : swift ? silver : iris
  if (flock)
    for (const side of [-1, 1]) {
      g.save()
      g.translate(side * 21, -14 + side * beat * 4)
      g.scale(0.33 * side, 0.33)
      wing(g, -beat, false, color)
      wing(g, -beat, true, color)
      portrait(g, spell, 5, 1, 0.35)
      g.restore()
    }
  g.rotate(beat * 0.075 + hit * 0.28)
  wing(g, beat, true, color)
  outline(g, 'M-18 8L-7 0L-12 1L-2 -5L10 -3Q10 5 -6 5L-14 13L-13 9Z', ink, lilac)
  fill(g, 'M-14 7L3 -1L-5 5L-6 3Z', color)
  portrait(g, spell, 8, -5, 0.36, -0.14)
  wing(g, beat, false, color)
  if (swift) fill(g, 'M-26 9L-14 4L-18 8ZM-21 15L-6 6L-12 12Z', scarlet)
}

function blade(g: Brush, angle: number, k: number, color: string) {
  g.save()
  g.rotate(angle)
  g.scale(k, k)
  outline(g, 'M-2 -3L-4 -25L0 -36L4 -25L2 -3L0 2Z', shade, silver)
  fill(g, 'M0 -35L3 -24L1 -7L0 -12ZM-1 -26L-1 -11L-3 -22Z', color)
  outline(g, 'M-7 -7L0 -4L7 -7L5 -2L0 0L-5 -2Z', ink, lilac)
  glint(g, 0, -4, 3, color)
  g.restore()
}
function knight(g: Brush, spell: number, beat: number, hit: number) {
  const king = spell === 70,
    twin = spell === 71
  const color = king ? scarlet : iris
  if (king) g.scale(1.11, 1.11)
  g.translate(-5, 0)
  g.save()
  g.rotate(0.1 * beat + hit * 0.38)
  outline(g, 'M-6 -14Q-18 -13 -19 -4L-28 7L-19 5L-21 11L-16 8L-17 15L-3 9L3 -6Z', king ? garnet : shade, color)
  fill(g, 'M-22 5L-9 -9L-17 9L-12 3L-14 11L-5 3L-7 -11Z', ink)
  g.restore()
  outline(g, 'M-13 -7L-7 -13L6 -11L11 -5L8 3L10 11L4 12L0 5L-3 11L-12 11L-8 5L-9 -1L-13 0Z', ink, lilac)
  fill(g, 'M-7 -7L1 -3L8 -8L2 -1L0 5L-3 1ZM-7 3L-2 4L-4 9L-9 9ZM4 4L8 3L8 8Z', iris)
  if (twin) {
    g.save()
    g.translate(-9, 0)
    blade(g, -0.94 - hit * 1.42, 0.76, iris)
    g.restore()
  }
  portrait(g, spell, hit * 2, -17 + beat * 0.5, 0.45, hit * 0.22)
  outline(g, 'M-3 -7L-14 -13L-16 -7L-8 -3Z', shade, lilac)
  fill(g, 'M-15 -10L-6 -7L-11 -7Z', color)
  g.translate(10, 0)
  blade(g, 0.16 + hit * 1.72, twin ? 0.85 : 1, king || twin ? scarlet : lilac)
}

type Pet = Battle['companions'][number]
const legacy = {
  cat: 60,
  clowder: 61,
  parade: 62,
  wolf: 63,
  fenrir: 64,
  raven: 66,
  flock: 67,
  knight: 69,
  king: 70,
}
export function familiar(g: Brush, p: Pet, now: number, reduced: boolean) {
  const spell = p.spell ?? legacy[p.form]
  const phase = now * (p.kind === 1 && p.running ? 17 : p.kind === 2 ? 10 : 6) + p.index
  const beat = reduced ? 0 : Math.sin(phase)
  const hit = reduced ? 0 : Math.min(1, Math.max(0, (p.strike - now) / 0.18))
  g.save()
  g.translate(p.x, p.y)
  g.scale(p.side, 1)
  g.translate(-p.reach, 0)
  g.fillStyle = '#070516b0'
  g.beginPath()
  g.ellipse(0, 2, p.kind === 1 ? 17 : 11, 3, 0, 0, tau)
  g.fill()
  g.translate(0, (p.kind === 2 ? -29 : p.kind === 3 ? -13 : -10) + beat * (p.kind === 2 ? 3 : 0.63))
  if (p.kind === 3) knight(g, spell, beat, hit)
  else if (p.kind === 2) raven(g, spell, beat, hit)
  else if (p.kind === 1) wolf(g, spell, beat, p.running ? beat : 0, hit)
  else cat(g, spell, beat, hit)
  g.restore()
}

export function shadowShot(g: Brush, a: Missile, reduced: boolean) {
  g.rotate(a.theta)
  const night = a.spell === 62 || a.shadow === 'parade'
  const cat = a.shadow === 'clowder'
  const color = night ? scarlet : iris
  if (!reduced) {
    fill(g, 'M-28 -4Q-21 1 -10 -4L4 -3L0 4L-16 5L-13 2Z', night ? '#ff33597d' : '#9c69ef85')
    fill(g, 'M-33 4L-9 -2L-16 1ZM-18 -7L-6 -4L-11 -4Z', lilac)
  }
  if (a.shadow === 'flock') return feather(g, 0.96, garnet)
  if (night) {
    outline(g, 'M-22 0Q-8 -11 1 -5L10 0L1 5Q-9 10 -22 0Z', ink, color)
    fill(g, 'M-7 -3L5 0L-7 3L-11 0Z', silver)
    glint(g, -3, 0, 4, scarlet)
  } else if (cat) {
    outline(g, 'M-10 0L-2 -6L8 0L-2 6Z', shade, lilac)
    glint(g, 0, 0, 5, silver)
  } else {
    outline(g, moon, lilac, ink, 1.4)
    glint(g, 4, -2, 4.7, silver)
  }
}

function bite(g: Brush, v: Fx, t: number, reduced: boolean) {
  const twin = v.spell === 65
  const mirror = v.echoWolf
  const white = v.shadow === 'fenrir'
  if (twin) {
    g.scale(v.pulse ?? 1, 1)
    if (mirror) {
      g.save()
      g.translate(-27 + (reduced ? 0 : 16 * t), -8)
      g.globalAlpha *= reduced ? 0.42 : 0.82 * (1 - t)
      if (reduced) portrait(g, 65, 11, -4, 0.42)
      else wolf(g, 65, -t, 0.45, 0.84)
      g.restore()
    }
    // Opposite slash directions describe the real and spectral attacks.
    g.save()
    g.rotate(-0.34)
    for (let i = -1; i <= 1; i++) {
      g.save()
      g.translate(i * 7, i * 2 - 4)
      fill(g, 'M-14 -22Q-2 0 12 18Q-7 4 -14 -22Z', mirror ? scarlet : iris)
      fill(g, 'M-12 -17Q-7 -1 8 15Q-9 0 -12 -17Z', mirror ? silver : lilac)
      g.restore()
    }
    g.restore()
    glint(g, 2, 0, 6 * (1 - t), silver)
    return
  }
  g.rotate(v.theta ?? 0)
  const c = white ? scarlet : iris
  for (const s of [-1, 1]) {
    g.save()
    g.scale(1, s)
    g.translate(0, reduced ? -2 : -13 * (1 - Math.min(1, t * 3)) - 5 * t)
    fill(g, 'M-22 -11Q-3 -19 22 -8L15 -8L10 3L7 -7L-3 0L-3 -7L-11 -2L-9 -9Z', c)
    fill(g, 'M8 -8L13 -8L10 3ZM-8 -11Q4 -14 19 -9Z', silver)
    g.restore()
  }
  glint(g, 0, 0, 5 * (1 - t))
}

function blast(g: Brush, v: Fx, t: number, reduced: boolean) {
  const wolf = v.shadow === 'fenrir'
  const swift = v.spell === 68
  const flock = v.shadow === 'flock'
  const color = wolf || flock ? scarlet : iris
  if (!reduced) g.rotate(t * (swift ? 2 : 1))
  const radius = v.r * (reduced ? 1 : 1 - 0.64 * (1 - t) ** 3)
  if (wolf) {
    for (let i = 0; i < 3; i++) {
      g.rotate(tau / 3)
      g.save()
      g.scale(radius / 62, radius / 62)
      fill(g, 'M0 -62Q39 -64 56 -27L50 -32Q60 -21 62 0Q46 -48 0 -49L12 -52L0 -54Z', garnet)
      fill(g, 'M0 -62Q32 -63 50 -37Q27 -57 0 -59Z', silver)
      fill(g, 'M5 -57Q51 -54 58 -9Q37 -48 13 -48L20 -52Z', scarlet)
      g.restore()
    }
    return
  }
  const n = flock ? 8 : swift ? 4 : 6
  for (let i = 0; i < n; i++) {
    g.rotate(tau / n)
    arc(g, radius, 0, (tau / n) * 0.76, color, swift ? 2.5 : 1)
    g.save()
    g.translate(radius * 0.78, 0)
    g.rotate(swift ? 0.19 : 1.3)
    feather(g, swift ? 1 : 0.74, i % 2 ? shade : color)
    g.restore()
  }
  if (!reduced) burst(g, t, v.r * 0.84, lilac, n)
}

function cleave(g: Brush, v: Fx, t: number, reduced: boolean) {
  const a = Math.acos(0.2)
  const king = v.shadow === 'king'
  const twin = v.spell === 71
  if (king) {
    g.save()
    g.translate(0, -38 - (reduced ? 0 : t * 9))
    fill(g, 'M-19 -8L-7 -2L0 -15L8 -2L19 -8L12 5H-12Z', garnet)
    fill(g, 'M-16 -5L-6 0L0 -13L6 0L16 -5L11 3H-11Z', silver)
    glint(g, 0, -2, 4, scarlet)
    g.restore()
  }
  g.rotate(v.theta ?? 0)
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, v.r, -a, a)
  g.fillStyle = king ? '#ad1a4348' : '#7c58b84c'
  g.fill()
  const head = reduced ? a : -a + Math.min(2 * a, 0.35 + t * 4.8)
  for (const side of twin ? [1, -1] : [1]) {
    g.save()
    g.scale(1, side)
    const r = side === 1 ? v.r : v.r * 0.78
    arc(g, r - 6, -a, head, king || side < 0 ? scarlet : iris, 9)
    arc(g, r, -a, head, silver, 1.7)
    g.rotate(head)
    g.scale(r / 76, r / 76)
    fill(g, 'M8 2L48 -4L73 0L45 5Z', side === 1 ? lilac : scarlet)
    fill(g, 'M18 0L50 -2L76 0Z', silver)
    glint(g, 75, 0, reduced ? 5 : 11)
    g.restore()
  }
  if (king && !reduced) {
    for (let i = -2; i <= 2; i++) {
      g.save()
      g.rotate(i * 0.48)
      g.translate(10 + t * 45, 0)
      fill(g, 'M0 0L14 -4L9 -1L22 0L10 2L16 4Z', silver)
      g.restore()
    }
  }
}

export function shadowEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = (now - v.start) / (v.end - v.start)
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= Math.min(1, (1 - t) * 2.5)
  if (v.style === 'bite') bite(g, v, t, reduced)
  else if (v.style === 'cleave') cleave(g, v, t, reduced)
  else if (v.style === 'blast') blast(g, v, t, reduced)
  else if (v.style === 'feather' && v.to) {
    const x = v.to.x - v.x,
      y = v.to.y - v.y + 29
    g.translate(0, -29)
    g.rotate(Math.atan2(y, x))
    g.scale(Math.hypot(x, y) / 60, 1)
    fill(g, 'M0 0L35 -5L60 0L30 2Z', v.shadow === 'flock' ? scarlet : iris)
    if (v.spell === 68) fill(g, 'M0 -12L58 -1L18 -6ZM0 9L50 2L19 7Z', silver)
    g.translate(41, 0)
    g.rotate(0.53)
    feather(g, 1.12)
  } else if (!reduced) burst(g, t, v.r + 6, lilac)
  g.restore()
}
