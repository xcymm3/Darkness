import { meteor } from './finale/body.js'
import { bind } from './finale/ink.js'
import { center, worldW, worldH } from './arena.ts'
import type { Field } from './encounters.ts'
import type { Mob, Point } from './battle.ts'
import { threats } from './threats.ts'
import { contour as wardContour } from './wards.js'
import { runicFuse } from './runic-fuse.ts'
import { arrowAngles } from './elites.ts'
import { arc, fill, glint, outline, tau, type Brush } from './ink.ts'

const dark = '#140913',
  ruby = '#ff3248',
  white = '#fff4df',
  cold = '#cbf5ff',
  gold = '#ffb965'
const clamp = (t: number) => Math.max(0, Math.min(t, 1))

// Silver filaments are anchored in the garden. Only the drifting ash moves over them.
const constellations = [
  [62, 74, 85, 91, 132, 75, 171, 81, 211, 54, 258, 80, 287, 72],
  [83, 182, 111, 143, 155, 165, 183, 156, 177, 186, 155, 165],
  [298, 286, 354, 316, 365, 290, 413, 275, 455, 304],
  [305, 99, 360, 115, 369, 162, 395, 152, 418, 167],
]
export function eternalNight(g: Brush, cam: Point, now: number, reduced: boolean) {
  g.save()
  g.lineWidth = 0.7
  for (let y = 0; y < worldH; y += 344) {
    for (let x = 0; x < worldW; x += 426) {
      if (x > cam.x + 650 || x + 460 < cam.x || y > cam.y + 344 || y + 344 < cam.y) continue
      for (let i = 0; i < constellations.length; i++) {
        const k = (x / 426 + 2 * (y / 344) + i) % 4
        const points = constellations[i]!
        const dx = x - 35 + 8 * k,
          dy = y - 8 * k
        g.strokeStyle = k === 0 ? '#4d1e33' : '#282039'
        g.beginPath()
        for (let j = 0; j < points.length; j += 2) g.lineTo(dx + points[j]!, dy + points[j + 1]!)
        g.stroke()
        for (let j = 0; j < points.length; j += 2) {
          const sx = dx + points[j]!,
            sy = dy + points[j + 1]!
          if (sx < cam.x - 8 || sx > cam.x + 648 || sy < cam.y - 8 || sy > cam.y + 352) continue
          if (j === 4 || j === 0) glint(g, sx, sy, j === 4 ? 5 : 2.8, k === 0 ? '#863146' : '#4a445e')
          else {
            g.fillStyle = '#514462'
            g.fillRect(sx - 0.8, sy - 0.8, 1.6, 1.6)
          }
        }
      }
    }
  }
  // Shattered lunar dial at the original spawn point, etched into the paving.
  if (Math.abs(cam.x + 320 - center.x) < 470 && Math.abs(cam.y + 172 - center.y) < 280) {
    g.save()
    g.translate(center.x, center.y)
    g.scale(1, 0.74)
    for (let i = 0; i < 8; i++) {
      g.rotate(tau / 8)
      arc(g, 96, 0.14, 0.68, '#402033', 0.9)
      arc(g, 100, 0.2, 0.65, '#261a2b', 2)
      fill(g, 'M75 0L96 -5L92 0L132 0L98 3L102 7Z', '#512338')
      glint(g, 87, 0, 4, '#83505d')
    }
    fill(g, 'M9 -31A32 32 0 1 0 28 19A28 28 0 1 1 9 -31Z', '#452339')
    glint(g, 6, -9, 9, '#633148')
    g.restore()
  }
  if (!reduced)
    for (let i = 0; i < 38; i++) {
      const a = (i * 0.613 + now * (0.08 + (i % 3) * 0.021)) % 1
      g.globalAlpha = Math.sin(a * Math.PI) * 0.52
      g.fillStyle = i % 3 ? '#bc324c' : '#c5b1d7'
      g.fillRect((i * 233 + 28 * a) % worldW, worldH * (1 - a), 1, 1.8)
    }
  g.restore()
}

// A thin matching edge above the crowd keeps blocked floor marks legible without
// painting the opaque part of the spell over an enemy's windup or the witch.
function rim(g: Brush, shape: Path2D, color: string, width: number) {
  g.lineWidth = width + 2
  g.strokeStyle = '#130a17bc'
  g.stroke(shape)
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke(shape)
}

const contours = new WeakMap<Field, Path2D>()
function contour(field: Field) {
  let path = contours.get(field)
  if (path) return path
  const { r, shape, inner } = field
  const kind = shape === 'cross' ? 'star' : shape === 'ring' ? 'ring' : shape === 'crescent' ? 'cut' : 'moon'
  path = wardContour(kind, {
    ...threats,
    inner,
    outer: r,
    starReach: r,
    crownOuter: r,
    crownInner: inner,
    moon: r,
  })
  contours.set(field, path)
  return path
}

function fireScars(g: Brush, radius: number, time: number) {
  g.save()
  g.scale(radius / 40, radius / 40)
  for (let i = 0; i < 7; i++) {
    g.rotate(tau / 7)
    fill(g, 'M39 0L27 3L24 1L13 8L5 6L13 6L25 -3L27 0Z', '#bf2d23')
    fill(g, 'M39 0L27 2L25 0L17 4L25 -2L27 1Z', '#ff9338')
  }
  g.restore()
  for (let i = 0; i < 9; i++) {
    const phase = (i * 0.618 + time * 0.9) % 1
    const x = radius * 0.64 * Math.cos(i * 2.4),
      y = radius * 0.55 * Math.sin(i * 3.1)
    glint(g, x, y + 5 - phase * 16, 0.8 + 2 * Math.sin(phase * Math.PI), '#ffb95f')
  }
}

function crest(g: Brush, field: Field) {
  const { shape, r, inner, palette } = field
  const metal = palette === 'star' ? cold : gold
  if (shape === 'cross') {
    for (let i = 0; i < 4; i++) {
      g.rotate(tau / 4)
      g.save()
      g.scale(r / 156, 1)
      fill(g, 'M0 0L48 -12L84 -5L130 -11L155 0L118 12L74 6L40 15Z', '#39091e')
      fill(g, 'M8 0L48 -7L110 0L44 7Z', '#dc143d')
      fill(g, 'M71 0L106 -6L139 0L107 6Z', '#80122f')
      g.restore()
    }
    glint(g, 0, 0, 16, metal)
  } else if (shape === 'ring' || shape === 'crescent') {
    const band = r - inner
    const middle = inner + band / 2
    const teeth = Math.max(8, Math.round(0.12 * middle) * 2)
    for (let i = 0; i < teeth; i++) {
      g.rotate(tau / teeth)
      g.save()
      g.translate(middle, 0)
      g.scale(band / 56, Math.min(1, middle * 0.016))
      fill(g, 'M-25 0L-4 -12L4 -8L25 0L0 13Z', '#4c0b28')
      fill(g, 'M-22 0L0 -6L21 0L0 6Z', ruby)
      fill(g, 'M-14 0L0 -4L14 0L0 4Z', dark)
      glint(g, 0, 0, 3.8, i % 2 ? gold : metal)
      g.restore()
    }
  } else {
    g.scale(r / 40, r / 40)
    for (let i = 0; i < 8; i++) {
      g.rotate(tau / 8)
      fill(g, 'M7 0L26 -6L37 0L26 6Z', '#46091e')
      fill(g, 'M18 0L26 -3L37 0L26 3Z', i % 2 ? ruby : '#ff9859')
    }
    if (palette === 'moon') {
      fill(g, 'M-7 -18A19 19 0 1 0 18 4A16 16 0 1 1 -7 -18Z', gold)
      glint(g, 4, -5, 6, white)
    } else {
      fill(g, 'M-22 0L-6 -5L0 -22L6 -5L22 0L6 5L0 22L-6 5Z', metal)
      glint(g, 0, 0, 11, dark)
      glint(g, 0, 0, 6, ruby)
    }
  }
}

function rays(g: Brush, angles: readonly number[], length: number, progress: number, metal: string) {
  for (const a of angles) {
    g.save()
    g.rotate(a)
    g.beginPath()
    g.moveTo(7, 0)
    g.lineTo(length, 0)
    g.lineWidth = 3
    g.strokeStyle = '#150a12ad'
    g.stroke()
    g.lineWidth = 1.1
    g.strokeStyle = progress > 0.8 ? '#ffbc9d' : '#fc3858'
    g.stroke()
    g.translate(8 + progress * (length - 14), 0)
    outline(g, 'M-4 -3L5 0L-4 3L-2 0Z', metal, dark, 0.9)
    g.restore()
  }
}

export function drawField(g: Brush, field: Field, now: number, reduced: boolean, release = false) {
  const { shape, r, start, end } = field
  if (release ? now < end - 1e-6 || now >= end + 0.32 : now < start || now >= end) return
  const p = clamp((now - start) / (end - start))
  const fade = release ? clamp((now - end) / 0.32) : 0
  const ember = shape === 'embers'
  g.save()
  g.translate(field.x, field.y)
  if (release) g.globalAlpha *= (1 - fade) ** 2
  if (shape === 'fan') {
    rays(g, field.spokes, r, p, field.palette === 'moon' ? gold : cold)
    arc(g, 10, -tau / 4, tau * (p - 0.25), white, 1.8)
  } else {
    const path = contour(field)
    if (shape === 'cross' || shape === 'crescent') g.rotate(field.theta)
    g.lineJoin = 'round'
    g.fillStyle = release ? (reduced ? '#ab2545' : '#ffb191b0') : ember ? '#822312b8' : '#8e0625a8'
    g.fill(path)
    g.save()
    g.clip(path)
    if (ember) fireScars(g, r, reduced ? 0 : now)
    else if (!release) {
      g.save()
      crest(g, field)
      g.restore()
      runicFuse(g, shape, r, field.inner, p)
    } else if (!reduced) {
      for (let i = 0; i < 12; i++) {
        g.rotate(tau / 12)
        glint(g, r * (0.24 + 0.72 * Math.sqrt(fade)), 0, 11 * (1 - fade), white)
      }
    }
    g.restore()
    rim(g, path, release ? white : ember ? '#ff813a' : ruby, 2)
    if (!release) {
      // Sweep the actual contour instead of a circular timer that cuts through safe areas.
      g.save()
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, r + 10, -tau / 4, tau * ((ember ? 1 - p : p) - 0.25))
      g.closePath()
      g.clip()
      g.strokeStyle = ember ? '#ffc464' : p > 0.86 ? white : gold
      g.lineWidth = 2
      g.stroke(path)
      g.restore()
    }
  }
  if (!reduced && field.name === '群星坠落') {
    bind(g)
    g.scale(0.58,0.58)
    meteor((now-end)*25,1)
  }
  g.restore()
}

export function fieldEdge(g: Brush, field: Field, now: number) {
  if (now < field.start || now >= field.end || field.shape === 'fan') return
  g.save()
  g.translate(field.x, field.y)
  if (field.shape === 'cross' || field.shape === 'crescent') g.rotate(field.theta)
  g.globalAlpha *= 0.68
  g.lineWidth = 1
  g.strokeStyle = field.shape === 'embers' ? gold : '#ff8076'
  g.stroke(contour(field))
  g.restore()
}

export function eliteSigns(g: Brush, e: Mob, now: number) {
  const aim = e.warn?.kind === '瞄准' ? e.warn : e.follow?.kind === '连射' ? e.follow : null
  if (e.k === 4 && aim) {
    const t = clamp((now - aim.start) / (aim.end - aim.start))
    g.save()
    g.translate(aim.x, aim.y)
    const angles = arrowAngles(aim.theta, e.elite, e.tier)
    rays(g, angles, angles.length > 1 ? 66 : 48, t, e.elite ? gold : white)
    // Both shots travel down one lane. A second notch remains until release.
    if (e.tier === 1 && !e.elite && aim === e.warn) {
      g.rotate(aim.theta)
      g.translate(17 + t * 34, 0)
      outline(g, 'M-4 -3L5 0L-4 3L-2 0Z', white, dark, 0.9)
    }
    g.restore()
  }
  if (e.k === 1 && (e.surgeUntil ?? 0) > now && e.freeze <= now) {
    g.save()
    g.translate(e.x, e.y)
    g.scale(e.facing, 1)
    fill(g, 'M-7 -4L-39 -9L-20 -3L-47 -2L-6 1L-26 7Z', e.elite ? '#ffb04b99' : '#ed2143a6')
    fill(g, 'M-8 -1L-40 -2L-16 1Z', white)
    g.restore()
  }
  if (!e.elite) return
  g.save()
  g.translate(e.x, e.y)
  // The crown remains legible even against the pale rim of an attack.
  g.save()
  g.translate(0, (e.k === 3 ? -39 : -34) - (e.warn ? 2 : 0))
  fill(g, 'M-11 -6 -5 -1 -4 -4 -2 -1 0 -8 3 -1 5 -5 6 -1 11 -6 8 4Q0 2-8 4ZM-8 5Q0 4 8 5L7 6Q0 5-7 6Z', '#ffdf93')
  g.restore()
  if (e.k === 2 && e.ward) {
    const charge = clamp(e.ward / (e.max * 0.25))
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      outline(g, 'M17 -18Q29 -8 19 14L25 7L28 -7Z', '#592441', gold)
      arc(g, 22, -0.77, -0.77 + charge * 1.38, white, 2)
      g.restore()
    }
  }
  g.restore()
}

// Both cores occupy a radius of seven. Tails give a direction but never mark a hit.
export function hostileShot(g: Brush, kind: 'moon' | 'star', age: number, reduced: boolean) {
  const star = kind === 'star'
  const trim = star ? cold : white
  if (!reduced) {
    fill(g, 'M-5 -4L-30 -1L-20 0L-34 3L-5 4Z', '#e31f4788')
    fill(g, 'M-4 -1L-23 0L-4 2Z', ruby)
    glint(g, -15 - 3 * Math.sin(age * 12), 0, 1.5, trim)
  }
  arc(g, 7, 0, tau, dark, 3.5)
  arc(g, 7, 0, tau, trim, 1.2)
  g.fillStyle = '#d41134'
  g.beginPath()
  g.arc(0, 0, 6.5, 0, tau)
  g.fill()
  if (star) {
    glint(g, 0, 0, 6, trim)
    glint(g, 0, 0, 2.6, dark)
  } else {
    fill(g, 'M1 -5Q-7 0 1 5Q-10 0 1 -5M1 -5Q10 0 1 5Q5 0 1 -5Z', trim)
    glint(g, -1, 0, 3, gold)
  }
}
