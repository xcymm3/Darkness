import type { Battle, Fx, Mob, Point } from './battle.ts'
import { arc, burst, fill, glint, tau, type Brush } from './ink.ts'

const tones = ['#ff8759', '#b4efff', '#eaafff', '#d4f853', '#83f7d9', '#bb91ff']
const gold = '#ffcf68'
const ivory = '#fff1d4'
type Label = Point & { time: number; total: number; crit: boolean; overload?: boolean; boss: boolean; id: number }
// Do not change individual hit records or aggregate stats, which also drive
// replay tests. A sliding group follows the last impact, not the moving actor.
export function groupHits(visuals: readonly Fx[]) {
  const buckets = new Map<number, Label>()
  const out: Label[] = []
  for (const v of visuals) {
    const d = v.popup
    if (!d) continue
    const key = d.id * 3 + (d.overload ? 2 : Number(d.crit))
    const bucket = buckets.get(key)
    if (bucket && v.start - bucket.time <= 0.16) {
      bucket.total += d.damage
      bucket.time = v.start
      bucket.x = v.x
      bucket.y = v.y
    } else {
      const label = { x: v.x, y: v.y, time: v.start, crit: d.crit, ...(d.overload && { overload: true }), boss: d.boss, id: d.id, total: d.damage }
      out.push(label)
      buckets.set(key, label)
    }
  }
  return out.sort(
    (a, b) => Number(!!b.overload) - Number(!!a.overload) || Number(b.boss) - Number(a.boss) || Number(b.crit) - Number(a.crit) || b.time - a.time,
  )
}

type Print = (x: number, y: number, value: string, color: string, size: number) => void
export function damageText(g: Brush, b: Battle, limit: number, shots: Point[], print: Print, still: boolean) {
  const { player: p, cam, time: now, suffered } = b
  const labels: Point[] = []
  const clampX = (x: number) => Math.max(cam.x + 22, Math.min(x, cam.x + 618))
  const safe = (x: number, y: number) => !shots.some((a) => Math.abs(a.x - x) < 23 && Math.abs(a.y - y) < 15)
  g.save()
  if (suffered && now - suffered.time < 0.55) {
    const age = now - suffered.time
    const y = Math.max(cam.y + 51, p.y - 40 - (still ? 0 : age * 23))
    for (const side of [p.x - cam.x > 72 ? -1 : 1, p.x - cam.x > 72 ? 1 : -1]) {
      const x = clampX(p.x + side * 32)
      if (!safe(x, y)) continue
      g.globalAlpha = Math.min(1, (0.55 - age) * 8)
      print(x, y, '−' + Number(suffered.amount.toFixed(2)), '#ff585e', 15)
      labels.push({ x, y })
      break
    }
  }
  for (const d of groupHits(b.visuals)) {
    if (labels.length >= limit) break
    const age = now - d.time
    const y = d.y - (d.boss ? 46 : 22) - (still ? 0 : age * 37)
    if (y < cam.y + 43 || y > cam.y + 340 || d.x < cam.x || d.x > cam.x + 640) continue
    const s = String(Math.max(1, Math.round(d.total)))
    const pop = d.crit && !still ? Math.sin(Math.PI * Math.min(1, age / 0.16)) * 5 : 0
    const size = (d.crit ? 18 + pop : 14) + (d.boss ? 1 : 0)
    const bias = d.id % 2 === 1 ? 1 : -1
    for (const shift of d.crit || d.boss ? [0, 29 * bias, -29 * bias] : [0]) {
      const x = clampX(d.x + shift)
      if (Math.abs(x - p.x) < 31 && y > p.y - 61 && y < p.y + 19) continue
      if (
        !safe(x, y) ||
        labels.some((a) => Math.abs(a.x - x) < (s.length > 3 ? 39 : 28) && Math.abs(a.y - y) < 15)
      )
        continue
      g.globalAlpha = Math.min(1, Math.max(0, (0.44 - age) * 7))
      print(x, y, d.overload ? s + '!!' : d.crit ? s + '!' : s, d.overload ? gold : d.crit ? '#ff354a' : ivory, size + (d.overload ? 2 : 0))
      labels.push({ x, y })
      break
    }
  }
  g.restore()
}

export function hitSparks(g: Brush, v: Fx, time: number, quiet: boolean) {
  const t = (time - v.start) / 0.185
  if (t >= 1 || !v.popup || (quiet && !v.popup.crit && !v.popup.boss)) return
  g.save()
  g.translate(v.x, v.y - 2)
  g.rotate(v.popup.id * 2.4 + v.start * 3.36)
  const critical = v.popup.crit
  const color = critical ? gold : tones[v.type]!
  g.globalAlpha *= 1 - t
  glint(g, 0, 0, (critical ? 15 : 9) * (1 - t * 0.8), ivory)
  const n = quiet ? 2 : critical ? 6 : 3
  for (let i = 0; i < n; i++) {
    g.rotate(2.4)
    g.save()
    g.translate(5 + (critical ? 28 : 17) * t * (1 - (i % 3) * 0.15), 0)
    g.scale((1 - t) * (critical ? 1.25 : 0.74), 0.78)
    fill(g, 'M-6 0L-1 -1.45L6 0L1 1.45Z', i % 2 ? ivory : color)
    g.restore()
  }
  g.restore()
}

// Status motifs hug the silhouette. Never use filled warning circles for friendly magic.
export function ailments(g: Brush, e: Mob, w: number, now: number, quiet: boolean) {
  const m = e.marks
  if (!(m[0]! > now || m[3]! > now || m[4]! > now || m[5]! > now)) return
  g.save()
  g.translate(e.x, e.y)
  const time = quiet ? 0 : now
  const r = w * 0.35
  if (m[0]! > now) {
    for (let i = 0; i < (quiet ? 1 : 3); i++) {
      const t = (time * 2.4 + i * 0.39 + e.id * 0.161) % 1
      g.save()
      g.translate((i % 2 ? -1 : 1) * (r * 0.76 + 3 * Math.cos(t * 5)), (1 - t * 1.8) * r)
      g.scale(0.82, 1.25 - t * 0.55)
      fill(g, 'M-3 3Q-6 0 -1 -6L-1 -2L2 -8Q6 3 0 4Z', '#e03b20')
      fill(g, 'M-1 3Q-3 1 1 -3L2 2L0 4Z', '#ffdf76')
      g.restore()
    }
  }
  if (m[3]! > now) {
    g.lineWidth = 0.9
    g.strokeStyle = '#bfe954'
    g.fillStyle = '#41551e'
    for (let n = 0; n < (quiet ? 1 : 3); n++) {
      const t = (n * 0.38 + e.id * 0.23 + time * 1.2) % 1
      g.beginPath()
      g.arc((n === 1 ? -1 : 1) * (r - 3 + n), r * 0.83 - 14 * t, 1.15 + 1.5 * (1 - t), 0, tau)
      g.fill()
      g.stroke()
    }
  }
  if (m[4]! > now) {
    g.save()
    g.translate(0, r * 0.62)
    g.scale(1, 0.31)
    arc(g, r + 2, 1 + time * 3, 3.8 + time * 3, '#76ddbf', 2.7)
    g.restore()
  }
  if (m[5]! > now) {
    g.translate(-r * 0.9, -r * 0.28)
    fill(g, 'M0 -7L5 0L0 7L-5 0Z', '#301746')
    fill(g, 'M0 -6L1.2 -1L5 0L1.4 1L0 6L-1.4 1L-5 0L-1.2 -1Z', '#daafff')
  }
  g.restore()
}

export function shatterGold(g: Brush, v: Fx, now: number, quiet: boolean) {
  const t = (now - v.start) / (v.end - v.start)
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= 1 - t
  burst(g, t, 30, gold, quiet ? 3 : 8)
  if (!quiet)
    for (let j = 0; j < 7; j++) {
      g.rotate(tau / 7)
      const r = 13 + t * (14 + 5 * (j % 3))
      arc(g, r, t, 0.45 + t, gold, 1.7 * (1 - t))
    }
  g.restore()
}

// A broken halo and its orbiting ornaments accompany the existing transformation
// and defeat clips. These are drawn underneath all projectiles and telegraphs.
export function royalHalo(g: Brush, b: Battle, ending: number, still: boolean) {
  const e = b.boss
  if (!e || still) return
  const t = b.win ? ending : (b.time - b.transformedAt) / 1.18
  if (t < 0 || t >= 1 || !Number.isFinite(t)) return
  const queen = b.wave === 20
  const color = queen ? '#d6afff' : '#f05a67'
  g.save()
  g.translate(e.x, e.y - 9)
  const r = 33 + 78 * (1 - (1 - t) ** 3)
  g.globalAlpha *= (1 - t) ** 0.65
  g.rotate((queen ? 1 : -1) * t * 0.68)
  const n = queen ? 12 : 8
  for (let i = 0; i < n; i++) {
    g.rotate(tau / n)
    arc(g, r, 0.05, tau / n - 0.05, i % 2 ? ivory : color, 2.35 - 1.9 * t)
    arc(g, r - 4, 0.06, tau / n - 0.06, color, 0.86)
    glint(g, r, 0, (i % 2 ? 5 : 9) * (1 - t), ivory)
    if (b.win) glint(g, r * (0.52 + 0.1 * (i % 4)), 6 * Math.sin(t * 9 + i), 5, color)
  }
  if (b.win) burst(g, t, r * 1.2, gold, 21)
  g.restore()
}
