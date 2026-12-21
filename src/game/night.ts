import { threats, type Fx, type Mob, type Warning, type Point } from './battle.ts'
import { arc, fill, outline, glint, burst, tau, type Brush } from './ink.ts'
const bone = '#ffefcd',
  red = '#ff3047',
  wine = '#960e2b',
  black = '#100f1b',
  gold = '#ffbf62',
  smoke = '#663142'
const crescent = 'M5 -14C-16 -12 -13 13 5 14Q-5 2 5 -14Z'
const thorn = 'M-5 0L0 -19L5 0L0 -5Z'
const petal = 'M0 0Q-14 -12 0 -28Q14 -12 0 0Z'
function rosette(g: Brush, r: number, n: number, spin: number, c: string, length = 1) {
  g.save()
  g.rotate(spin)
  for (let i = 0; i < n; i++) {
    g.rotate(tau / n)
    g.save()
    g.translate(0, -r)
    g.scale(length, length)
    fill(g, thorn, c)
    glint(g, 0, -5, 2.7, bone)
    g.restore()
  }
  g.restore()
}
// The two radial edges of 缺月 have rounded ends: the same 8-unit padding used by swept damage.
function cutMoon(g: Brush) {
  const { inner, outer, arc: a } = threats
  const c = Math.cos(a),
    s = Math.sin(a),
    pad = threats.pad
  const hi = outer - pad,
    lo = inner + pad
  g.beginPath()
  g.arc(0, 0, outer, a, tau - a)
  g.arc(hi * c, -hi * s, pad, -a, Math.PI / 2 - a)
  g.arc(lo * c, -lo * s, pad, Math.PI / 2 - a, Math.PI - a)
  g.arc(0, 0, inner, -a, a, true)
  g.arc(lo * c, lo * s, pad, Math.PI + a, 1.5 * Math.PI + a)
  g.arc(hi * c, hi * s, pad, 1.5 * Math.PI + a, tau + a)
  g.closePath()
}
function paintDanger(g: Brush, t: number) {
  g.fillStyle = 'rgba(217,14,39,' + (0.14 + 0.26 * t) + ')'
  g.fill()
  g.lineWidth = 4
  g.strokeStyle = '#1b0814'
  g.stroke()
  g.lineWidth = 2.35
  g.strokeStyle = red
  g.stroke()
  g.lineWidth = 0.9
  g.strokeStyle = bone
  g.stroke()
}
// The warning and impact share geometry with starHit in battle.ts.
function royalSeal(g: Brush, kind: string, t: number, impact: boolean) {
  const { starWidth: w, starReach: r, crownInner: inner, crownOuter: outer } = threats
  g.beginPath()
  if (kind === '空冕') {
    g.arc(0, 0, outer, 0, tau)
    g.moveTo(inner, 0)
    g.arc(0, 0, inner, 0, tau, true)
  } else {
    g.moveTo(-w, -r)
    for (let i = 0; i < 4; i++) {
      g.lineTo(w, -r)
      g.lineTo(w, -w)
      g.lineTo(r, -w)
      g.rotate(Math.PI / 2)
    }
    g.closePath()
  }
  if (impact) {
    g.fillStyle = '#ffe9ac99'
    g.fill()
    g.strokeStyle = gold
    g.lineWidth = 3
    g.stroke()
  } else paintDanger(g, t)
  if (kind === '空冕') {
    arc(g, outer - 6, -Math.PI / 2, -Math.PI / 2 + tau * t, bone, 2)
    rosette(g, 75, 16, t * 0.32, impact ? bone : red, 0.8)
  } else {
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2)
      g.fillStyle = bone
      g.fillRect(-1, -r, 2, r * t)
      glint(g, 0, -r * (1 - t), 8, gold)
    }
  }
}

// Layered silhouette of the last sovereign. Her mantle opens after the phase change.
export function empress(g: Brush, second: boolean, clock: number) {
  const accent = second ? '#ff233f' : '#b6e6dc'
  const sway = Math.sin(clock * 3)
  g.save()
  g.translate(0, -3 + sway * 2)
  arc(g, 32, 0, tau, gold, 1.5)
  rosette(g, 34, 8, -clock * 0.35, accent, 0.72)
  for (const dir of [-1, 1]) {
    g.save()
    g.scale(dir, 1)
    g.rotate((second ? -0.33 : 0.08) + sway * 0.055)
    outline(g, 'M7 9Q37 8 53 -29Q57 -4 40 7L50 2Q39 23 22 22L30 27L9 23Z', black, accent, 1.4)
    fill(g, 'M15 14Q41 5 49 -14Q43 5 15 14M19 17L39 9L29 17Z', second ? red : '#428082')
    g.restore()
  }
  outline(g, 'M-9 -20L-21 5L-13 2L-30 43L-9 36L0 51L9 36L30 43L13 2L21 5L9 -20Z', black, bone, 1.6)
  fill(g, 'M-9 -4L0 5L9 -4L16 33L6 23L0 43L-6 23L-16 33Z', wine)
  outline(g, 'M-14 -20Q0 -36 14 -20L10 -6L0 3L-10 -6Z', bone, gold)
  fill(g, 'M-14 -19L0 -14L14 -19L9 -9L0 -6L-9 -9Z', black)
  outline(g, 'M-11 -22L-18 -41L-6 -31L0 -49L6 -31L18 -41L11 -22L0 -18Z', wine, gold, 1.6)
  glint(g, 0, -13, 5, red)
  glint(g, 0, 14, 9 + sway, accent)
  g.restore()
}
export function telegraph(g: Brush, a: Warning, boss: boolean, now: number, reduced: boolean) {
  const t = Math.max(0, Math.min(1, (now - a.start) / (a.end - a.start)))
  const phase = reduced ? 0 : t
  g.save()
  g.translate(a.x, a.y)
  g.rotate(a.theta)
  if (a.kind === '空冕' || a.kind === '星裁') {
    royalSeal(g, a.kind, t, false)
  } else if (a.length || a.kind === '瞄准') {
    const r = a.length ? (boss ? threats.bossCharge : threats.charge) : threats.bolt
    const d = a.length || 375
    g.beginPath()
    g.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
    g.arc(d, 0, r, -Math.PI / 2, Math.PI / 2)
    g.closePath()
    paintDanger(g, t)
    g.fillStyle = red
    g.fillRect(0, -0.6, d, 1.2)
    for (let x = 28 + phase * 23; x < d; x += 42) {
      g.save()
      g.translate(x, 0)
      g.scale(0.8, r / 22)
      outline(g, 'M-5 -10L8 0L-5 10L0 0Z', bone, wine)
      g.restore()
    }
    for (const y of [-r + 4, r - 5]) {
      g.fillStyle = bone
      g.fillRect(0, y, d * t, 1.3)
    }
  } else if (a.kind === '缺月') {
    cutMoon(g)
    paintDanger(g, t)
    const lo = threats.arc,
      hi = tau - lo
    arc(g, 111, lo, lo + (hi - lo) * t, bone, 2)
    for (let i = 0; i < 12; i++) {
      g.save()
      g.rotate(lo + ((hi - lo) * (i + 0.5)) / 12)
      g.translate(92 - phase * 21, 0)
      g.rotate(Math.PI / 2)
      fill(g, petal, i % 2 ? wine : red)
      glint(g, 0, -8, 3)
      g.restore()
    }
    // Gold arrows sit entirely inside the safe opening.
    for (const x of [46, 66, 86]) {
      g.save()
      g.translate(x, 0)
      outline(g, 'M-6 -7L6 0L-6 7L-2 0Z', bone, black)
      g.restore()
    }
  } else {
    const moon = a.kind === '落月',
      r = moon ? threats.moon : threats.mushroom
    g.beginPath()
    g.arc(0, 0, r, 0, tau)
    paintDanger(g, t)
    arc(g, r - 4, -Math.PI / 2, t * tau - Math.PI / 2, bone, 2.4)
    arc(g, r * (1 - phase * 0.63), 0, tau, red, 1)
    rosette(g, r - 19, moon ? 8 : 6, phase * 1.18, red, 0.93)
    if (moon) {
      g.rotate(-a.theta)
      fill(g, crescent, bone)
    }
  }
  g.restore()
}
export function aura(g: Brush, e: Mob, now: number, awakened: boolean, reduced: boolean) {
  const clock = reduced ? 0 : now
  g.save()
  g.translate(e.x, e.y)
  if (e.k === 8) {
    const r = awakened ? 54 : 47
    g.rotate(clock * (awakened ? 0.62 : 0.23))
    arc(g, r, 0, tau, awakened ? '#ff173b99' : '#ffc06c88', 1.2)
    arc(g, r - 4, 0, tau, '#f8ddb550', 0.6)
    rosette(g, r, awakened ? 16 : 8, 0, awakened ? red : gold, awakened ? 0.85 : 0.53)
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2)
      g.save()
      g.translate(0, -r)
      g.scale(0.64, 0.64)
      outline(g, crescent, bone, black)
      g.restore()
    }
  } else if (e.k === 7) {
    g.rotate(clock * 0.66)
    g.fillStyle = '#75beb610'
    g.beginPath()
    g.arc(0, 0, 92, 0, tau)
    g.fill()
    for (let j = 0; j < 6; j++) {
      g.rotate(tau / 6)
      arc(g, 92, 0, 0.89, '#82d2bbac', 1)
      glint(g, 92, 0, 4, '#97f9d0')
    }
  }
  g.restore()
}
export function enemyPose(g: Brush, e: Mob, hero: Point, now: number, reduced: boolean) {
  const moving = !reduced && now >= e.wait && now >= e.freeze && e.k !== 10
  const cycle = moving ? Math.sin(now * (e.k === 1 ? 19 : 8) + e.id) : 0
  const dir = Math.atan2(hero.y - e.y, hero.x - e.x)
  const load = e.warn ? Math.min(1, (now - e.warn.start) / (e.warn.end - e.warn.start)) : 0
  const windup = moving ? load : 0
  g.translate(e.x, e.y)
  if (e.dash) {
    g.save()
    g.rotate(e.dash.theta)
    const boss = e.k === 8
    if (!reduced) {
      if (boss) g.scale(1.6, 1.5)
      fill(g, 'M-81 -13L-20 -11L-41 -21L19 -9L11 8L-74 16L-36 5L-99 4L-29 -2Z', '#cb163695')
      fill(g, 'M-84 1L17 -4L13 -1Z', bone)
      fill(g, 'M-59 -11L0 -10L-11 -6ZM-66 14L11 6L0 11Z', red)
    }
    g.restore()
  }
  if (!moving) return
  const lunge = e.dash ? 5 : Math.hypot(hero.x - e.x, hero.y - e.y) < 32 ? 3 * Math.max(0, cycle) : 0
  g.translate(
    Math.cos(dir) * (lunge - windup * 4),
    Math.sin(dir) * (lunge - windup * 4) + cycle * (e.k === 1 ? 3 : 1.35),
  )
  if (e.k === 8) {
    g.translate(0, -windup * 6)
  } else if (e.k === 5 && windup) {
    const size = 1 + windup * (0.2 + 0.08 * cycle)
    g.scale(size, size)
  } else {
    g.rotate(e.dash ? 0.17 * Math.cos(e.dash.theta) : 0.04 * cycle)
    if (e.k === 1) g.scale(1 + cycle * 0.08, 1 - cycle * 0.08)
    if (e.k === 3 || e.k === 4) g.rotate(-windup * 0.24 * Math.cos(dir))
  }
}
export function bolt(g: Brush, reduced: boolean) {
  if (!reduced) {
    fill(g, 'M-29 0L-6 -4L-10 -8L5 -3V3L-12 7L-7 3Z', wine)
    fill(g, 'M-25 0L0 -1V1Z', red)
  }
  outline(g, 'M-8 0L-1 -6L9 0L-1 6Z', red, bone, 1)
  glint(g, 0, 0, 4)
}
function ashes(g: Brush, r: number, t: number, seed: number, c: string, n: number) {
  g.save()
  g.rotate(seed)
  for (let i = 0; i < n; i++) {
    g.rotate(2.4)
    g.save()
    g.translate(r * (0.18 + 0.82 * t) * (0.56 + 0.11 * (i % 5)), 0)
    g.rotate(seed + t * (i % 2 ? 3 : -3))
    const s = (1 - t) * (0.5 + (i % 3) * 0.18) * Math.min(1.3, r / 34)
    g.scale(s, s)
    fill(g, 'M-3 -4L6 0L-2 3L0 0Z', i % 4 ? c : bone)
    g.restore()
  }
  g.restore()
}
function phantom(g: Brush, img: HTMLImageElement, k: number, t: number) {
  // Three strips of the actual monster separate as its shadow burns away.
  const col = img.width / 4,
    row = img.height / 3,
    cell = k === 9 ? 8 : k
  const w = k === 9 ? 22 : 38
  g.save()
  g.globalAlpha *= 0.85 * (1 - t)
  for (let i = 0; i < 3; i++) {
    const dy = (2 - i) * t * 8
    g.drawImage(
      img,
      (cell % 4) * col,
      Math.floor(cell / 4) * row + (i * row) / 3,
      col,
      row / 3,
      -w / 2 + (i % 2 ? -1 : 1) * t * 12,
      -w / 2 + (i * w) / 3 - dy,
      w,
      w / 3,
    )
  }
  g.restore()
}
export function enemyEffect(g: Brush, v: Fx, now: number, reduced: boolean, foes: HTMLImageElement) {
  const t = Math.min(1, Math.max(0, (now - v.start) / (v.end - v.start))),
    r = v.r
  const phase = reduced ? 0.5 : t
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= Math.min(1, (1 - t) * 2)
  if (v.style === '空冕' || v.style === '星裁') {
    g.rotate(v.theta ?? 0)
    royalSeal(g, v.style, 1, true)
  } else if (v.style === 'death') {
    const k = v.pulse!,
      seed = v.theta ?? 0
    if (!reduced) {
      if (k !== 10) phantom(g, foes, k, t)
      ashes(g, r, phase, seed, k === 10 ? gold : k === 7 ? '#a3eaca' : red, 9)
    }
    g.rotate(seed)
    if (k === 6) {
      glint(g, 8, 0, 6, red)
      glint(g, -8, 0, 6, red)
    } else if (k === 2 || k === 3) {
      rosette(g, 6 + phase * 13, 5, phase, smoke, 0.46)
    } else if (k === 1 || k === 4 || k === 7) fill(g, crescent, k === 7 ? gold : red)
    if (!reduced) glint(g, 0, 0, 12 * (1 - t))
  } else if (v.style === 'claw' || v.style === 'loose') {
    g.rotate(v.theta ?? 0)
    if (v.style === 'loose') {
      g.translate(17 + phase * 10, 0)
      glint(g, 0, 0, 10, red)
      if (!reduced) burst(g, t, 18, bone)
    } else {
      const cuts = v.pulse === 8 ? 5 : v.pulse === 1 ? 2 : 3
      for (let j = 0; j < cuts; j++) {
        g.save()
        g.translate((j - (cuts - 1) * 0.5) * 5 + phase * 6, 0)
        fill(g, 'M-10 13Q-2 -7 12 -16Q-4 3 -10 13Z', red)
        fill(g, 'M-7 8L10 -14L-4 6Z', bone)
        g.restore()
      }
    }
  } else if (v.style === 'crescent') {
    g.rotate(v.theta ?? 0)
    cutMoon(g)
    g.fillStyle = '#d713384f'
    g.fill()
    g.clip()
    arc(g, r - 2, 0, tau, bone, 3)
    for (let i = 0; i < 18; i++) {
      g.rotate(tau / 18)
      g.save()
      g.scale(0.92, 0.65 + phase * 0.35)
      fill(g, 'M-8 -15L0 -115L10 -29L0 -52Z', red)
      fill(g, 'M-3 -67L0 -108L3 -64Z', bone)
      g.restore()
    }
  } else {
    const moon = v.style === 'moon',
      shift = v.style === 'eclipse'
    const radius = r * (0.4 + 0.6 * phase)
    if (moon || shift) {
      g.fillStyle = '#160716d0'
      g.beginPath()
      g.arc(0, 0, r * 0.76, 0, tau)
      g.fill()
      g.save()
      g.rotate(phase * 0.8)
      g.scale(2.45, 2.45)
      fill(g, crescent, bone)
      g.restore()
    }
    g.save()
    g.rotate(phase * 0.5)
    for (let i = 0; i < (shift ? 12 : 8); i++) {
      g.rotate(tau / (shift ? 12 : 8))
      g.save()
      g.translate(0, -radius * 0.47)
      const s = radius / 56
      g.scale(s, s)
      fill(g, petal, shift ? wine : red)
      fill(g, thorn, moon ? bone : gold)
      g.restore()
    }
    g.restore()
    arc(g, r, 0, tau, red, 1.6)
    arc(g, radius, 0, tau, bone, 1)
    if (!reduced) ashes(g, r * 1.15, t, 0, red, 16)
  }
  g.restore()
}
export function eclipseSky(g: Brush, cam: Point, phase: boolean, clock: number) {
  // Inset corner marks leave the combat field clear, even on narrow phones.
  g.save()
  g.translate(cam.x + 320, cam.y + 172)
  const c = phase ? '#ff234383' : '#ffdda04d'
  for (const dx of [-1, 1])
    for (const dy of [-1, 1]) {
      g.save()
      g.scale(dx, dy)
      g.translate(317, 169)
      fill(g, 'M0 0H-103L-30 -2L-17 -6L-12 -3L-4 -11L-8 -22L-2 -31L0 -91Z', c)
      glint(g, -14, -15, 5 + Math.sin(clock * 3), phase ? red : gold)
      g.restore()
    }
  g.restore()
}
export function coronation(g: Brush, p: Point, t: number, advanced: boolean) {
  g.save()
  g.translate(p.x, p.y)
  g.globalAlpha *= Math.sin(Math.PI * t)
  arc(g, 68 + t * 32, 0, tau, advanced ? red : gold, 1.5)
  rosette(g, 65 + t * 34, 12, t, advanced ? red : gold, 0.98)
  g.restore()
}
export function finale(g: Brush, p: Point, art: HTMLImageElement, second: boolean, t: number, queen = false) {
  g.save()
  g.translate(p.x, p.y)
  const half = art.width / 2
  if (queen) {
    g.save()
    g.globalAlpha = Math.max(0, 1 - 1.4 * t)
    g.scale(1 + t, 1 - t)
    empress(g, second, t * 3)
    g.restore()
  } else if (t < 0.71) {
    const q = t / 0.71
    g.save()
    g.globalAlpha = 1 - q * q
    for (let i = 0; i < 9; i++) {
      g.drawImage(
        art,
        second ? half : 0,
        (art.height * i) / 9,
        half,
        art.height / 9,
        -50 + q * q * (i % 2 ? -1 : 1) * (20 + i * 4),
        -53 + i * 11.2 - 26 * q,
        100,
        11.3,
      )
    }
    g.restore()
  }
  g.globalAlpha = Math.min(1, (1 - t) * 3)
  ashes(g, 148, t, 4, red, 37)
  arc(g, 26 + 105 * t, 0, tau, red, 1.6)
  rosette(g, 23 + 79 * t, 12, t * 2, gold, 1 - t)
  g.scale(1 + Math.sin(t * Math.PI) * 3, 1 + Math.sin(t * Math.PI) * 3)
  fill(g, crescent, bone)
  glint(g, 1, 1, 14 * (1 - t), bone)
  g.restore()
}
