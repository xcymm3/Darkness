import { center, viewH, viewW, worldH, worldW } from './arena.ts'
import { touchesWitch } from './witch-body.ts'
import type { Battle, Point } from './battle.ts'

type Sky = '月蚀之雨' | '星轨交错' | '猩红月轮' | '黑潮'
type Ground = '荆棘牢笼' | '星落'
export type Omen = Sky | Ground
export const tideSpeed = 195
type Cue = { at: number; kind: Omen }
export type Shard = Point & {
  kind: Sky
  start: number
  theta: number
  vx: number
  vy: number
  radius: number
}
export type Seal = Point & { kind: Ground; start: number; end: number; r: number; struck?: boolean }
const tau = Math.PI * 2
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi))
const damage: Record<Omen, number> = {
  月蚀之雨: 18,
  星轨交错: 18,
  猩红月轮: 18,
  黑潮: 32,
  荆棘牢笼: 32,
  星落: 40,
}

// Leave the first ritual clear of omens. Later cues wait for an active
// channel to resolve so the sealing prompt is never displaced mid-cast.
// In wave 18 the existing queen rehearsals occupy 7–8.5, 17–18.5 and 27–28.5.
// The queen's last stand takes priority over new attacks even in a very long fight.
const sequences: Record<number, Omen[]> = {
  10: ['月蚀之雨'],
  11: ['星轨交错'],
  12: ['荆棘牢笼', '星落'],
  13: ['猩红月轮', '黑潮'],
  14: ['荆棘牢笼', '月蚀之雨', '星轨交错'],
  15: ['星落', '黑潮', '猩红月轮'],
  16: ['星轨交错', '荆棘牢笼', '月蚀之雨', '星落'],
  17: ['猩红月轮', '黑潮', '星落', '荆棘牢笼'],
  18: ['黑潮', '荆棘牢笼', '星落', '星轨交错', '猩红月轮'],
  19: ['月蚀之雨', '星轨交错', '猩红月轮', '荆棘牢笼', '黑潮'],
  20: ['星轨交错', '月蚀之雨', '猩红月轮', '黑潮', '星轨交错', '月蚀之雨'],
}
export function omenPlan(wave: number, duration: number): Cue[] {
  const kinds = sequences[wave] ?? []
  return kinds.map((kind, i) => {
    const at =
      wave === 10
        ? 5.5
        : wave === 20
          ? 5 + 7 * i
          : wave === 18
            ? [0.65, 9, 13, 18.85, 28.8][i]!
            : ((i + 0.14) * duration) / kinds.length
    return { at, kind }
  })
}

// All glyphs, including the rain and side volleys, are stamped onto the map at
// wind-up. Moving the camera never steers a projectile or teleports a warning.
export class Nightfall {
  readonly plan: Cue[]
  private cursor = 0
  private seed: number
  private titleUntil = 0
  private thorns = 0
  private nextThorn = 0
  title: Omen | '' = ''
  shots: Shard[] = []
  seals: Seal[] = []
  tide?: { x: number; y: number; side: number; start: number; gap: number }
  dial?: { start: number; theta: number; turn: number; end: number }
  constructor(wave: number, duration: number, seed: number) {
    this.plan = omenPlan(wave, duration)
    this.seed = seed ^ Math.imul(wave, 0x9e3779b9)
  }
  private roll() {
    // Neither a missed attack nor a different dodge should change the player's
    // next loot roll or the positions of future spawns.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  private volley(kind: Sky, x: number, y: number, start: number, theta: number, speed: number) {
    this.shots.push({
      x,
      y,
      kind,
      start,
      theta,
      vx: speed * Math.cos(theta),
      vy: speed * Math.sin(theta),
      radius: kind === '黑潮' ? 9 : 8,
    })
  }
  private summon(b: Battle, kind: Omen) {
    const { cam, player, time: now, boss } = b
    this.title = kind
    this.titleUntil = now + 1.4
    b.cues?.add('royalWarn')
    switch (kind) {
      case '月蚀之雨': {
        const n = boss ? 8 : 11
        for (let j = 0; j < 3; j++) {
          const lean = (this.roll() - 0.5) * 0.22
          for (let i = 0; i < n; i++) {
            const x = cam.x + ((i + 0.3 + this.roll() * 0.4) * viewW) / n
            this.volley(
              kind,
              x,
              cam.y,
              now + 0.9 + j * 0.46 + 0.14 * this.roll(),
              Math.PI / 2 + lean + (this.roll() - 0.5) * 0.06,
              96 + 18 * this.roll(),
            )
          }
        }
        break
      }
      case '星轨交错': {
        const n = boss ? 3 : 4
        for (const side of [-1, 1]) {
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < n; i++) {
              const high = ((i + j) % 2 === 0) === (side === 1)
              const y = cam.y + ((i + (high ? 0.22 : 0.78)) * viewH) / n
              const angle = Math.atan2(high ? 0.18 : -0.18, side)
              this.volley(kind, cam.x + (side > 0 ? 0 : viewW), y, now + 0.96 + j * 0.67, angle, 181)
            }
        }
        break
      }
      case '荆棘牢笼':
        this.thorns = 4
        this.nextThorn = now
        break
      case '猩红月轮': {
        const theta = this.roll() * tau
        const turn = this.roll() > 0.5 ? 0.22 : -0.22
        const count = boss ? 4 : 6
        this.dial = { start: now, theta, turn, end: now + 2.95 }
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < count; i++) {
            const angle = theta + j * turn + (i * tau) / count
            this.volley(
              kind,
              center.x + 38 * Math.cos(angle),
              center.y + 38 * Math.sin(angle),
              now + 1.03 + j * 0.38,
              angle,
              133,
            )
          }
        break
      }
      case '星落': {
        // Keep a clear corridor between craters, even at a map corner.
        for (let i = 0; i < 7; i++)
          for (let attempt = 0; attempt < 20; attempt++) {
            const x = cam.x + 40 + (viewW - 80) * this.roll()
            const y = cam.y + 40 + (viewH - 80) * this.roll()
            if (this.seals.some((s) => Math.hypot(s.x - x, s.y - y) < 105)) continue
            const start = now + i * 0.17
            this.seals.push({ x, y, kind, start, end: start + 1.15, r: 39 })
            break
          }
        break
      }
      case '黑潮': {
        const side = player.x < center.x ? -1 : 1
        const x = side > 0 ? 0 : worldW
        const gap = boss ? 64 : 48
        const y = clamp(
          player.y + (this.roll() < 0.5 ? 1 : -1) * 80,
          cam.y + gap + 12,
          cam.y + viewH - gap - 12,
        )
        const start = now + 1.1
        this.tide = { x, y, side, start, gap }
        for (const sign of [-1, 1])
          for (let offset = gap + 9; offset < worldH; offset += 17) {
            const py = y + sign * offset
            if (py >= 0 && py <= worldH) this.volley(kind, x, py, start, side > 0 ? 0 : Math.PI, tideSpeed)
          }
      }
    }
  }
  clear() {
    this.title = ''
    this.thorns = 0
    this.seals.length = this.shots.length = 0
    delete this.dial
    delete this.tide
  }
  advance(b: Battle) {
    const now = b.time
    const next = this.plan[this.cursor]
    if (next && !b.ritual && now + 1e-6 >= next.at) {
      this.cursor++
      if (!b.queen?.suppressOmens) this.summon(b, next.kind)
    }
    if (now >= this.titleUntil) this.title = ''
    if (this.thorns && now + 1e-6 >= this.nextThorn) {
      this.thorns--
      this.nextThorn = now + 0.7
      this.seals.push({ ...b.player, start: now, end: now + 0.87, kind: '荆棘牢笼', r: 34 })
      b.cues?.add('warn')
    }
    if (this.dial && this.dial.end <= now) delete this.dial
    if (this.tide && now > this.tide.start + worldW / tideSpeed) delete this.tide
    if (this.seals.length)
      this.seals = this.seals.filter((s) => {
        const age = now - s.end
        if (!s.struck && age >= -1e-6) {
          s.struck = true
          if (touchesWitch(b.player, s, s.r))
            b.hurtBy(damage[s.kind], '永夜异象 · ' + s.kind, b.player.x - s.x)
          b.cues?.add(s.kind === '荆棘牢笼' ? 'lunge' : 'quake')
        }
        return age < 0.38
      })
    if (this.shots.length)
      this.shots = this.shots.filter((s) => {
        if (now + 1e-6 < s.start) return true
        const from = { x: s.x, y: s.y }
        s.x += s.vx / 60
        s.y += s.vy / 60
        if (b.shield > now && Math.hypot(b.player.x - s.x, b.player.y - s.y) < 105) {
          b.fx(s, 4, 'block', 16, 0.2, { wind: 'aegis', theta: s.theta })
          return false
        }
        if (touchesWitch(b.player, s, s.radius, from)) {
          b.fx(s, 6, 'shards', 0, 0.32)
          b.hurtBy(damage[s.kind], '永夜异象 · ' + s.kind, s.vx)
          return false
        }
        return s.x >= 0 && s.y >= 0 && s.x <= worldW && s.y <= worldH
      })
  }
}
