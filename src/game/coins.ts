import { fill, glint, tau, type Brush } from './ink.ts'
import type { Battle, Coin, Point } from './battle.ts'

// One die for the field, the bank, shop prices and the catalogue. The dark cut
// needs to be wide enough to read when the face is only 12 pixels across.
const die = [
  ['M-9 0Q-9-8 0-9L5-7.8Q9-5.5 9 .7L7 6Q4 9.6-2 9L-6.5 7Q-9 4-9 0Z', '#100e18'],
  ['M-7.7 0L7.4-1Q8.5 7 0 8L-5 6.5Z', '#a44b28'],
  ['M-7.6-.6Q-7.6-7.2-.4-7.8Q6.7-8 7.5-.8Q7.3 5.6.1 6.3Q-6.4 6-7.6-.6Z', '#ffba43'],
  ['M-7.6 1Q-8.3-6.3-1-7.8L3-7.5Q-5-6.4-7.6 1M5 4.4L7.2.6Q7 3.2 5 4.4', '#fff0ac'],
  ['M.2-5.6C-7-4.7-6.5 4.5-.4 4.7Q3.3 4.6 4.7 1.4C-.4 3-3.2-2 .2-5.6Z', '#422026'],
  ['M3-5.3L3.7-3 5.8-2.1 3.6-1.5 2.8.6 2.1-1.4 0-2.2 2.2-3Z', '#fff8d9'],
] as const
const face = die.map(([d, color]) => `<path fill="${color}" d="${d}"/>`).join('')
export const coinIcon = `<g transform="translate(32 32) scale(3.45)">${face}</g>`
export const starCoin = `<svg class="insignia" aria-hidden="true" viewBox="-9 -9 18 18">${face}</svg>`

function stamp(c: Brush, size: number, turn = 1) {
  c.save()
  c.scale(size, size)
  if (turn < 0.26) {
    fill(c, 'M-2-8L1-9 3-5 2 8-1 9-3 5Z', '#291420')
    fill(c, 'M-1-7L1-7 1.6 6-.5 7Z', '#ffcc61')
  } else {
    c.scale(turn, 1)
    for (const [d, color] of die) fill(c, d, color)
  }
  c.restore()
}

type Drop = Omit<Coin, 'box'> & { box?: boolean }
const unit = (t: number) => Math.min(1, Math.max(0, t))
const arch = (t: number) => 4 * t * (1 - t)

// Sample the toss at the instant the magnet takes over, even if the coin is
// still in the air. Render coordinates never feed back into the pickup test.
export function drawCoin(
  c: Brush,
  coin: Drop,
  target: Point,
  now: number,
  reduced: boolean,
  quiet = false,
) {
  const pull = !reduced && coin.pull
  const anchor = pull || coin
  const time = pull ? pull.time : now
  const n = coin.order ?? 0
  const phase = anchor.x * .13 + anchor.y * .08
  const size = coin.box ? .65 : coin.elite ? .78 : .9
  const age = reduced || coin.born === undefined ? 1 : time - coin.born
  const duration = coin.box ? .34 + (n % 5) * .036 : .33
  const toss = unit(age / duration)
  const bounce = arch(unit((age - duration) / .13))
  const height = arch(toss) * (coin.box ? 18 + (n * 11) % 22 : 19) + 4 * bounce
  const drift = reduced || quiet ? 0 : Math.sin(time * 3.1 + phase)
  let x = anchor.x, y = anchor.y
  if (coin.source && toss < 1) {
    const spread = 1 - (1 - toss) ** 2 + .75 * arch(toss)
    x = coin.source.x + (x - coin.source.x) * spread
    y = coin.source.y + (y - coin.source.y) * spread
  }
  c.save()
  if (!pull && !coin.pulled && (!coin.box || n % 3 === 0)) {
    c.beginPath()
    c.ellipse(x, y + 3, 8 * size, 2.2 * size, 0, 0, tau)
    c.fillStyle = '#060710ae'
    c.fill()
  }
  y -= size * 5 + height + drift * .95
  if (pull) {
    const remaining = Math.hypot(target.x - coin.x, target.y - coin.y)
    const t = unit((pull.distance - remaining) / (pull.distance - 5))
    const dx = target.x - x, dy = target.y - 6 - y
    const bend = Math.min(19, pull.distance * .29) + n % 4
    const bx = dy * .19, by = -bend
    const px = x + dx * t + bx * arch(t), py = y + dy * t + by * arch(t)
    if (!quiet && (!coin.box || n % 3 === 0)) {
      const a = Math.max(0, t - .48)
      const tx = x + dx * a + bx * arch(a), ty = y + dy * a + by * arch(a)
      const cx = tx + (t - a) * (.5 * dx + 2 * bx * (1 - 2 * a))
      const cy = ty + (t - a) * (.5 * dy + 2 * by * (1 - 2 * a))
      c.beginPath()
      c.moveTo(tx, ty)
      c.quadraticCurveTo(cx, cy, px, py)
      c.lineWidth = 4
      c.strokeStyle = '#ff932448'
      c.stroke()
      c.lineWidth = 1.2
      c.strokeStyle = '#ffe299'
      c.stroke()
      glint(c, tx, ty, 2.4, '#ffc561')
    }
    c.translate(px, py)
    stamp(c, size * (1 - t ** 3 * .7), 1 - .43 * arch(t))
    if (t > .62 && !quiet) glint(c, 0, 0, 5 * t, '#fff8d9')
  } else {
    c.translate(x, y)
    c.rotate(-.14 + drift * .09)
    stamp(c, size * (.55 + .45 * unit(toss * 4)), Math.abs(Math.cos(toss * tau)))
    if (!quiet && !reduced && !coin.box) {
      const shine = Math.max(0, Math.cos(now * 2.6 + phase) * 6 - 5)
      if (shine) glint(c, -4, -5, shine * 4.2, '#fff6c6')
    }
  }
  c.restore()
}

export function collectLight(c: Brush, p: Point, t: number) {
  if (t < 0 || t >= 1) return
  const radius = 11 + 16 * Math.sqrt(t)
  c.save()
  c.translate(p.x, p.y - 3)
  c.globalAlpha *= 1 - t
  c.save()
  c.scale(radius, radius * .43)
  c.rotate(1.9 * t)
  for (let i = 0; i < 2; i++) {
    fill(c, 'M-1 0Q-.9-1.4 .89-.55Q-.68-1-1 0Z', '#ffcf6c')
    c.rotate(Math.PI)
  }
  c.restore()
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5 + .35
    const x = Math.cos(a) * radius, y = Math.sin(a) * radius * .45 - (i % 2 ? 27 : 12) * t
    glint(c, x, y, (1 - t) * 5.5, i % 2 ? '#ffbd4b' : '#ffefaf')
  }
  c.restore()
}

export function drawReceipt(
  c: Brush, p: Point, cam: Point, receipt: NonNullable<Battle['collection']>, now: number, reduced: boolean,
) {
  const t = (now - receipt.last) / .54
  if (t >= 1) return
  const pulse = reduced ? 0 : unit((now - receipt.pulse) / .24)
  const zoom = 1 + .18 * Math.sin(Math.PI * pulse)
  // Stay clear of the stream of coins and move beside the hat at the top edge.
  const overhead = p.y - cam.y >= 137
  const x = Math.min(cam.x + 605, Math.max(cam.x + 35, p.x + (overhead ? 0 : p.x - cam.x > 550 ? -49 : 49)))
  const y = Math.max(cam.y + 52, p.y - (overhead ? 80 : 51) - (reduced ? 0 : 7 * t))
  c.save()
  c.translate(x, y)
  c.scale(zoom, zoom)
  c.globalAlpha *= Math.min(1, 4 * (1 - t))
  const total = '+' + receipt.amount
  c.font = 'bold 16px "Moon Type", sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  const start = (16 - c.measureText(total).width) / 2
  c.lineJoin = 'round'
  c.lineWidth = 3.5
  c.strokeStyle = '#120f19'
  c.strokeText(total, start, 0)
  c.fillStyle = '#ffd477'
  c.fillText(total, start, 0)
  c.translate(start - 9, -.8)
  stamp(c, .76)
  c.restore()
}
