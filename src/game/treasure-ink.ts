import { viewH, viewW } from './arena.ts'
import type { Battle, Mob, Point } from './battle.ts'
import { fill, glint, outline, type Brush } from './ink.ts'

const ink = '#0b0a13'
const paper = '#fff2d6'
const cases = [
  { rim: '#db9e65', wood: '#6c3630', lid: '#a55b3c', pale: '#ffdaa5' },
  { rim: '#afdada', wood: '#1f3644', lid: '#406672', pale: '#eefff2' },
  { rim: '#ffc044', wood: '#622824', lid: '#9c4125', pale: '#fff1ae' },
  { rim: '#f45062', wood: '#351627', lid: '#712343', pale: '#ffdcc7' },
]

// The lock alone should distinguish the four cases even at phone size.
function reliquary(g: Brush, kind: number, time: number, quiet: boolean) {
  const { rim, wood, lid, pale } = cases[kind]!
  const top = kind === 0 ? 'M-14-1L-13-7-9-10 11-10 15-6 15-1Z'
    : 'M-14-1Q-14-10-8-11Q1-13 10-11Q16-10 15-1Z'
  outline(g, 'M-14-3L15-3 14 9 10 11-12 11-14 8Z', wood, ink, 2.4)
  outline(g, top, lid, ink, 2.6)
  outline(g, top, lid, rim, 1.05)
  fill(g, 'M-13-2L14-3 14 8 10 10 10 1-13 2ZM9-10Q14-8 14-3L10-3Z', ink)
  fill(g, 'M-14 0L-12 0-11 9 7 10-13 11ZM15-1L14 9 10 11-3 11 10 9 13 7 13-1Z', rim)
  fill(g, 'M-13-4L-9-8 0-9-7-7ZM-11 4L-5 3-10 5ZM4 8L8 6 6 8Z', pale)
  fill(g, 'M-10-1L-9-7-7-10-5-11-7-6-8 9-10 9ZM5-11Q9-10 9-2L8 10 6 10Q8-7 5-11Z', rim)
  fill(g, 'M-15-2L16-3 15-.6 10 .3-14 .5Z', rim)
  fill(g, 'M-14-2L9-3-3-1.5-14-1ZM-9-10L-6-11 5-11 0-10Z', pale)
  if (kind === 0) {
    outline(g, 'M-4-3L2-3 2 3-1 5-4 3Z', pale, ink)
    fill(g, 'M-2 0Q-1-2.5.2 0L-.5 1 0 2.5-2 2.5-1.5 1Z', ink)
    fill(g, 'M-8 6L-3 5-7 7ZM1-7L6-8 2-6ZM2 7L7 5 5 7Z', wood)
  } else if (kind === 1) {
    fill(g, 'M-2-5Q-9 0-2 6L5 2 4-4Z', ink)
    fill(g, 'M.5-5C-7-4-7 5-.5 5Q3 5 4 1C-.5 3-4-1 .5-5Z', pale)
    glint(g, 2, -2.3, 2.1, pale)
  } else if (kind === 2) {
    outline(g, 'M-16-9L-10-6-5-11-1-7 4-13 9-7 16-10 12-3 6-3 0-1-11-3Z', rim, ink)
    fill(g, 'M-12-6L-5-4-1-6 4-8 1-3-7-3ZM7-5L13-7 9-4Z', pale)
    outline(g, 'M-1-6L4 0-1 7-6 0Z', pale, ink, 1.2)
    fill(g, 'M-1-3L1 0-1 4-3 0Z', '#bb251f')
  } else {
    outline(g, 'M-6-4Q-13-3-17-13Q-17 1-7 3M5-4Q13-3 17-13Q17 1 6 3', rim, ink)
    fill(g, 'M-11 0Q-1-12 10 0Q0 12-11 0Z', ink)
    const blink = quiet ? 1 : Math.min(1, Math.abs(time % 3.4 - 1.7) * 10)
    g.save()
    g.scale(1, .11 + .89 * blink)
    fill(g, 'M-8 0Q-1-8 7 0Q0 8-8 0Z', pale)
    fill(g, 'M-1-4Q5 0-1 4Q-6 0-1-4Z', '#dc113a')
    fill(g, 'M-1-3L.2 0-1 3-2 0Z', ink)
    g.restore()
  }
  if (kind && !quiet) {
    const r = Math.max(0, Math.sin(time * 3.4)) ** 5
    if (r > .05) glint(g, 10, -9, r * 4, paper)
  }
}

function hourglass(g: Brush, left: number, quiet: boolean) {
  const urgent = left <= 3
  const sand = urgent ? '#ff6370' : '#ffd176'
  const tint = urgent ? '#ff8690' : paper
  // The pour runs once per second. No frame clock that could drift while paused.
  const t = quiet ? .55 : Math.ceil(left) - left
  g.save()
  g.translate(left > 9 ? -9.8 : -7.6, 0)
  if (t > .8) g.rotate(Math.PI * (t - .8) * 5)
  outline(g, 'M-3.8-5L3.8-5Q3.5-1.8 1 0Q3.5 1.8 3.8 5L-3.8 5Q-3.5 1.8-1 0Q-3.5-1.8-3.8-5Z', ink, ink, 3)
  outline(g, 'M-3.5-5H3.5Q3-2 0 0Q3 2 3.5 5H-3.5Q-3 2 0 0Q-3-2-3.5-5Z', ink, tint, .9)
  fill(g, 'M-4.4-5.6H4.4V-4.5H-4.4ZM-4.4 4.5H4.4V5.6H-4.4Z', tint)
  const level = Math.min(1, t / .8)
  g.fillStyle = sand
  g.beginPath()
  g.moveTo(0, -.6)
  g.lineTo(-2 * (1 - level), -4 + level * 3.4)
  g.lineTo(2 * (1 - level), -4 + level * 3.4)
  g.moveTo(0, 4.25 - level * 3.2)
  g.lineTo(-2.5, 4.25)
  g.lineTo(2.5, 4.25)
  g.fill()
  if (t < .8) g.fillRect(-.47, (t * 3 % 1) * 2.6, .94, 1.25)
  g.restore()
  g.font = 'bold 11px "Moon Type", sans-serif'
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.strokeStyle = ink
  g.lineWidth = 2.8
  g.fillStyle = tint
  const label = Math.ceil(left) + 's'
  g.strokeText(label, 5, 4)
  g.fillText(label, 5, 4)
}

// Reserve space for hit numbers above the lid, poison drops below, and the
// witch's broad hat when she passes between the chest and its timer.
export function timerOffset(e: Mob, b: Battle) {
  const x = e.x - b.cam.x, y = e.y - b.cam.y
  const floor = viewH - (Math.abs(x - viewW / 2) > 148 ? 76 : 9)
  const below = e.venomUntil?.some(end => end > b.time) ? 32 : 23
  const above = Math.min(-25, floor - y)
  const room = viewW - 18
  const constrain = (dx: number) => Math.max(18, Math.min(room, x + dx)) - x
  const nearWitch = (dx: number, dy: number) =>
    Math.abs(e.x + dx - b.player.x) < 39 && e.y + dy > b.player.y - 76 && e.y + dy < b.player.y + 9
  let dx = constrain(0)
  let dy = Math.max(below, 61 - y)
  if (dy + y > floor || (nearWitch(dx, dy) && y + above >= 55)) {
    dy = above
    if (e.hp < e.max) dx = constrain(x < viewW / 2 ? 32 : -32)
  }
  if (nearWitch(dx, dy)) {
    const right = constrain(44), left = constrain(-44)
    dx = Math.abs(e.x + right - b.player.x) > Math.abs(e.x + left - b.player.x) ? right : left
  }
  return { x: dx, y: dy }
}

export function drawChest(g: Brush, e: Mob, b: Battle, quiet: boolean) {
  g.save()
  g.translate(e.x, e.y)
  reliquary(g, e.chest, b.time - e.born, quiet)
  if (b.visible(e)) {
    const offset = timerOffset(e, b)
    g.translate(offset.x, offset.y)
    hourglass(g, Math.max(0, e.expire - b.time), quiet)
  }
  g.restore()
}

const cx = viewW / 2, cy = viewH / 2
function onRim(angle: number) {
  const x = Math.cos(angle), y = Math.sin(angle)
  // Both corners can hold the three active elements, depending on handedness.
  let k = Math.min((cx - 23) / Math.abs(x), (cy - (y < 0 ? 72 : 23)) / Math.abs(y))
  if (y > 0) k = Math.min(k, Math.max((cx - 180) / Math.abs(x), (cy - 86) / y))
  return { x: cx + x * k, y: cy + y * k }
}

export function compassPins(b: Battle) {
  const pins: (Point & { angle: number })[] = []
  for (const e of b.mobs) {
    if (e.k !== 10 || b.visible(e) || e.hp <= 0 || e.expire <= b.time) continue
    const x = e.x - b.cam.x, y = e.y - b.cam.y
    const bearing = Math.atan2(y - cy, x - cx)
    let pin = onRim(bearing)
    // Separate nearby dials along the rim, but still point at each actual chest.
    for (let j = 1; j <= 18 && pins.some(p => Math.hypot(pin.x - p.x, pin.y - p.y) < 30); j++) {
      pin = onRim(bearing + Math.ceil(j / 2) * (j % 2 ? .08 : -.08))
    }
    pins.push({ ...pin, angle: Math.atan2(y - pin.y, x - pin.x) })
  }
  return pins
}

export function treasureCompass(g: Brush, b: Battle, quiet: boolean) {
  for (const pin of compassPins(b)) {
    g.save()
    g.translate(b.cam.x + pin.x, b.cam.y + pin.y)
    outline(g, 'M-11 0Q-10-11 0-11Q11-10 11 0Q10 11 0 11Q-11 10-11 0Z', '#142226', ink, 2)
    fill(g, 'M-10 4C-16-9 6-18 11-4Q2-14-6-7L-5-9Q-11-5-10 4ZM11-3Q14 9 1 11L3 10Q-7 11-10 4Q6 18 11-3Z', paper)
    fill(g, 'M-9 0L-5-2-6-6-2-4 0-9 2-4 6-6 5-2 9 0 5 2 6 6 2 4 0 9-2 4-6 6-5 2Z', '#6d9894')
    g.rotate(pin.angle)
    const pulse = quiet ? 0 : .5 - .5 * Math.cos(5 * b.time)
    g.scale(1 + .12 * pulse, 1)
    outline(g, 'M-9 0L0-3 16 0 0 3Z', paper, ink, 1.5)
    fill(g, 'M0-3L16 0 0 3Z', '#ff3346')
    fill(g, 'M1 0L16 0 0 3Z', '#ad1730')
    outline(g, 'M-3 0L0-3 3 0 0 3Z', paper, ink, 1)
    if (pulse > .55) glint(g, 16, 0, (pulse - .55) * 5)
    g.restore()
  }
}
