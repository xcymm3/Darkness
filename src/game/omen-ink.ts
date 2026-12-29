import type { Battle } from './battle.ts'
import { center, viewH, viewW } from './arena.ts'
import { arc, fill, outline, glint, tau, type Brush } from './ink.ts'
import { tideSpeed, type Shard, type Seal } from './omens.ts'

const red = '#ff273f',
  rose = '#ff7c68',
  white = '#fff2d4',
  ice = '#dbf7ff',
  ink = '#130815'
const sat = (n: number) => Math.min(1, Math.max(0, n))
const thorn = 'M-13 2Q-9 -5 -9 -11Q-4 -7 -4 -1L0 -5L9 -3L14 -7L12 1Q9 5 3 3L2 9L-2 4Z'
const crescent = 'M-7 -11C12 -10 13 8 -7 11C3 6 2 -7 -7 -11Z'
const star = 'M-11 0L-4 -2L-6 -6L-2 -4L0 -10L2 -4L6 -6L4 -2L11 0L4 2L6 6L2 4L0 10L-2 4L-6 6L-4 2Z'
const needle = 'M-9 -1L-10 -4L-4 -3L-7 -7L2 -4L11 0L-3 5L-8 9L-5 3L-12 4Z'

// The heated rim follows the same world-space radius used for collision.
// Shell and impact are under enemies, a thin duplicate edge is above the crowd.
function seal(g: Brush, s: Seal, now: number, quiet: boolean, edge: boolean) {
  if (now < s.start || (edge && s.struck)) return
  const { r } = s
  const p = sat((now - s.start) / (s.end - s.start))
  const growth = sat((now - s.end) / 0.38)
  const bramble = s.kind === '荆棘牢笼'
  const metal = bramble ? '#ffac76' : ice
  g.save()
  g.translate(s.x, s.y)
  if (edge) {
    arc(g, r, 0, tau, '#ff675b', 1.1)
    arc(g, r, -tau / 4, (p - 0.25) * tau, p > 0.8 ? white : metal, 1.6)
    g.restore()
    return
  }
  if (s.struck) g.globalAlpha *= 1 - growth ** 2
  g.beginPath()
  g.arc(0, 0, r, 0, tau)
  g.fillStyle = s.struck ? '#fb284397' : '#98092794'
  g.fill()
  arc(g, r, 0, tau, ink, 4)
  arc(g, r, 0, tau, s.struck ? white : red, 2)
  g.save()
  g.clip()
  if (bramble) {
    for (let i = 0; i < 8; i++) {
      g.rotate(tau / 8)
      g.save()
      g.translate(0, -r + 4)
      g.scale(1, 0.47 + 0.64 * p)
      outline(g, thorn, '#471429', rose)
      fill(g, 'M-12 1Q-4 0 1 1L13 -4L11 0L2 2L0 7L-2 2Z', red)
      g.translate(0, 1)
      g.scale(1, s.struck ? 0.9 : 0.32 + 0.55 * p)
      outline(g, 'M-5 0Q1 6 -1 17L5 8L5 2L9 4L6 -1Z', red, ink)
      fill(g, 'M0 2L3 5L0 14Z', metal)
      g.restore()
    }
  } else {
    for (let i = 0; i < 4; i++) {
      g.rotate(tau / 4)
      fill(g, 'M-6 -38L0 -15L6 -38L0 -32Z', '#ef374e')
      fill(g, 'M-2 -36L0 -21L2 -36Z', metal)
    }
    if (!s.struck) {
      arc(g, r * (1 - p * 0.9), 0, tau, '#ffb476', 1)
      glint(g, 0, 0, 9, white)
    } else
      for (let i = 0; i < 9; i++) {
        g.rotate(tau / 9)
        fill(g, 'M0 0L-4 -21L1 -37L2 -19L8 -24Z', i % 2 ? rose : red)
        glint(g, 0, -r * (0.4 + 0.58 * growth), 5, metal)
      }
  }
  g.restore()
  if (bramble) {
    // Thorny stalks curl skyward after the root circle closes.
    for (const sign of [-1, 1]) {
      g.save()
      g.scale(sign, 1)
      const grow = s.struck ? 1 + (quiet ? 0 : Math.sin(growth * Math.PI) * 0.2) : p * p * 0.44
      g.translate(-14, 18)
      g.scale(0.8 + grow * 0.2, grow + 0.06)
      outline(
        g,
        'M3 6Q-3 -1 -2 -14L-13 -25L-4 -22Q-8 -37 9 -57C4 -43 4 -44 4 -37L11 -42L4 -29Q6 -20 11 -14L15 -17L14 -10L23 1L11 -6L7 -4L5 -10Q2 -13 1 -18Q3 -3 10 3Z',
        '#4c0f29',
        red,
        1.6,
      )
      fill(g, 'M-1 -23Q-3 -41 7 -53L2 -36L3 -27L8 -18Z', s.struck ? white : rose)
      g.restore()
    }
  }
  if (s.struck) {
    if (!quiet) arc(g, r * (0.4 + 0.65 * growth), 0, tau, white, 4 * (1 - growth))
    glint(g, 0, 0, (quiet ? 13 : 33) * (1 - growth))
  } else if (!bramble && p > 0.45) {
    // Narrow falling star; only its ground seal deals damage.
    const lift = quiet ? 0 : 165 * (1 - p)
    g.translate(lift * 0.5, -lift)
    if (!quiet) fill(g, 'M-6 -1L29 -59L11 -16L21 -27L7 2Z', '#fc5462da')
    outline(g, star, red, ink, 1.5)
    glint(g, 0, 0, 6)
  }
  g.restore()
}

function moonDial(g: Brush, b: Battle, quiet: boolean) {
  const dial = b.omens.dial!
  const age = b.time - dial.start
  const phase = sat((age - 1.03) / 1.52)
  g.save()
  g.translate(center.x, center.y)
  g.globalAlpha *= sat((dial.end - b.time) * 3)
  g.rotate(dial.theta + dial.turn * 4 * phase)
  const spokes = b.boss ? 4 : 6
  for (let i = 0; i < spokes; i++) {
    g.rotate(tau / spokes)
    arc(g, 30, -0.25, 0.25, ink, 6)
    arc(g, 30, -0.25, 0.25, red, 3)
    outline(g, 'M14 1Q30 -5 28 -15L32 -5L39 -2L32 4L30 12L26 6Z', '#6a1124', red, 1.3)
    fill(g, 'M20 0L30 -2L38 -1L29 2Z', white)
  }
  arc(g, 21, 0, tau, '#220d1df5', 5)
  arc(g, 21, 0, tau, rose, 1)
  if (!quiet) g.rotate(age * 1.4)
  outline(g, 'M-8 -17Q-10 9 17 7A19 19 0 1 1 -8 -17Z', '#bb0d2e', '#ff654c')
  glint(g, 2, -2, 7, white)
  g.restore()
}

export function omenFloor(g: Brush, b: Battle, quiet: boolean) {
  if (b.omens.dial) moonDial(g, b, quiet)
  for (const s of b.omens.seals) seal(g, s, b.time, quiet, false)
}

// Point into the safe passage, even when the leading edge is still off screen.
function tideMarkers(g: Brush, b: Battle) {
  const { x, y, side, start, gap } = b.omens.tide!
  const front = x + Math.max(0, b.time - start) * tideSpeed * side
  const edge = side > 0 ? b.cam.x + 14 : b.cam.x + viewW - 14
  if ((front - b.player.x) * side > 75) return
  g.save()
  g.translate((front - edge) * side > 0 ? front : edge, y)
  g.scale(side, 1)
  for (const sign of [-1, 1]) {
    g.save()
    g.scale(1, sign)
    g.translate(0, gap)
    outline(g, 'M-8 3L0 -9L8 3L0 -1Z', '#6cffe4', ink, 2)
    fill(g, 'M-2 -10L0 -15L2 -10L0 -6Z', white)
    if ((front - edge) * side < 0)
      for (let i = 12; i < viewH; i += 26) {
        g.translate(0, 26)
        outline(g, 'M-5 -7L6 0L-5 7L-2 0Z', rose, ink, 2)
      }
    g.restore()
  }
  g.restore()
}

function projectile(g: Brush, a: Shard, age: number, quiet: boolean) {
  if (age < -0.9 || (age < 0 && a.kind === '黑潮')) return
  g.save()
  g.translate(a.x, a.y)
  g.rotate(a.theta)
  if (age < 0) {
    const wheel = a.kind === '猩红月轮'
    if (wheel && age < -0.32) {
      g.restore()
      return
    }
    const length = wheel ? 15 : 33
    g.globalAlpha *= wheel ? 1 : 1 + age * 0.66
    g.translate(length, 0)
    outline(g, 'M-13 0L-4 -1L-6 -4L4 0L-6 4L-4 1Z', age > -0.18 ? white : red, ink, 1.2)
    g.restore()
    return
  }
  if (!quiet && a.kind !== '黑潮') {
    fill(g, 'M-1 -4L-18 -2L-14 0L-25 1L-3 3Z', '#e31942ae')
    fill(g, 'M-5 0L-20 -1L-5 1Z', '#ff956e')
  }
  switch (a.kind) {
    case '月蚀之雨':
      outline(g, crescent, red, ink, 1.9)
      fill(g, 'M-4 -10Q11 -1 -4 10Q15 0 -4 -10Z', '#ffad76')
      glint(g, 0, -1, 3, white)
      break
    case '星轨交错':
      outline(g, star, '#f71b51', ink, 1.7)
      glint(g, 0, 0, 6.3, ice)
      break
    case '猩红月轮':
      outline(g, 'M-10 0Q-4 -10 6 -3L10 0L6 3Q-1 7 -8 9L-4 4Z', '#ff2439', ink, 1.4)
      fill(g, 'M-5 -2L1 -4L7 0L0 3Z', '#ffb473')
      glint(g, 2, 0, 3)
      break
    case '黑潮':
      outline(g, needle, ink, red, 1.6)
      fill(g, 'M-5 -4L5 0L-5 4L-2 0Z', rose)
      glint(g, 1, 0, 3)
      break
  }
  g.restore()
}

export function omenFront(g: Brush, b: Battle, quiet: boolean) {
  if (b.omens.tide) tideMarkers(g, b)
  for (const s of b.omens.seals) seal(g, s, b.time, quiet, true)
  for (const a of b.omens.shots) {
    const x = a.x - b.cam.x,
      y = a.y - b.cam.y
    if (x < -48 || x > viewW + 48 || y < -48 || y > viewH + 48) continue
    projectile(g, a, b.time - a.start, quiet)
  }
}
