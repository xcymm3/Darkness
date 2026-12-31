import type { Battle, Mob, Point, Warning } from './battle.ts'
import { center, onMap } from './arena.ts'
import { mushroomRadius } from './monster-tiers.ts'
import { threats } from './threats.ts'
import { overlapsWitch, touchesWitch, witchHalfHeight, witchHalfWidth } from './witch-body.ts'
import { beginRitual } from './boss-ritual.ts'
import { cfg, isBossWave } from './state.ts'

export type Field = Point & {
  shape: 'disk' | 'ring' | 'crescent' | 'cross' | 'fan' | 'embers'
  palette: 'moon' | 'star' | 'ember'
  name: string
  start: number
  end: number
  theta: number
  r: number
  inner: number
  spokes: number[]
  nextPulse?: number
}

const tau = Math.PI * 2
const at = ({ x, y }: Point) => ({ x, y })
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

function crescentHit(center: Point & { theta: number }, p: Point, inner: number, outer: number, margin = 0) {
  const r = distance(p, center)
  if (r < inner - margin || r > outer + margin) return false
  const edge = threats.arc - Math.acos(Math.cos(angle(center, p) - center.theta))
  if (edge <= 0) return true
  const along = r * Math.cos(edge)
  const near = Math.min(outer - threats.pad, Math.max(inner + threats.pad, along))
  return Math.hypot(r * Math.sin(edge), along - near) <= threats.pad + margin
}

export function moonHit(w: Warning, p: Point, margin = 0) {
  return w.kind === '落月' ? distance(p, w) <= threats.moon + margin : crescentHit(w, p, threats.inner, threats.outer, margin)
}

export function fieldHit(f: Field, p: Point, margin = 0) {
  if (f.shape === 'fan') return false
  if (f.shape === 'crescent') return crescentHit(f, p, f.inner, f.r, margin)
  const r = distance(p, f)
  if (f.shape === 'cross') {
    const a = angle(f, p) - f.theta
    const x = Math.abs(Math.cos(a) * r),
      y = Math.abs(Math.sin(a) * r)
    return Math.min(x, y) <= threats.starWidth + margin && Math.max(x, y) <= f.r + margin
  }
  return r >= f.inner - margin && r <= f.r + margin
}

export function fieldHitsWitch(f: Field, p: Point, clearance = 0) {
  return overlapsWitch(p, (part, radius) => fieldHit(f, part, radius + clearance))
}

// Only add a pattern if a player moving at base speed can still walk out of it.
// Check the path at each pending impact, including when backed against a wall.
function reachable(b: Battle, next: Field) {
  // Missing the first dodge must not suppress a subsequent meteor.
  // Each new lock gives the player its own full 1.2 s to move.
  const pending = [...b.fields, next].filter((f) =>
    f.shape !== 'fan' && !(f !== next && f.name === '群星坠落' && next.name === f.name))
  const horizon = next.end - b.time
  for (let i = 0; i < 24; i++) {
    const theta = (tau * i) / 24
    for (const speed of [0, 66, 119]) {
      if (i && !speed) continue
      const point = (dt: number) => ({
        x: b.player.x + Math.cos(theta) * dt * speed,
        y: b.player.y + Math.sin(theta) * dt * speed,
      })
      const p = point(horizon)
      if (!onMap(p, witchHalfWidth, witchHalfHeight)) continue
      if (
        pending.some((f) => {
          const dt = f.shape === 'embers' ? Math.min(horizon, f.end - b.time) : f.end - b.time
          return dt >= 0 && dt <= horizon && fieldHitsWitch(f, point(dt), 5)
        })
      )
        continue
      if (
        b.mobs.some(
          (e) =>
            e.hp > 0 &&
            e.warn?.kind === '自爆' &&
            e.warn.end <= next.end &&
            touchesWitch(point(e.warn.end - b.time), e.warn, mushroomRadius(e.tier) + 5),
        )
      )
        continue
      return true
    }
  }
  return false
}

function mark(
  b: Battle,
  center: Point,
  shape: Field['shape'],
  name: string,
  delay: number,
  r: number,
  options: Partial<Pick<Field, 'inner' | 'theta' | 'spokes' | 'palette'>> = {},
) {
  const f: Field = {
    ...at(center),
    shape,
    name,
    start: b.time,
    end: b.time + delay,
    r,
    inner: 0,
    theta: 0,
    spokes: [],
    palette: b.wave === 10 ? 'moon' : 'star',
    ...options,
  }
  if (shape !== 'fan' && !reachable(b, f)) return
  b.fields.push(f)
  b.cues?.add(b.boss ? 'royalWarn' : 'warn')
}

export function leaveEmbers(b: Battle, e: Point, name = '烬灯菇') {
  // A small, short-lived centre, entirely inside the announced blast.
  if (b.fields.filter((f) => f.shape === 'embers').length >= 4) return
  if (b.fields.some((f) => f.shape !== 'embers' || distance(f, e) < 75)) return
  b.fields.push({
    ...at(e),
    shape: 'embers',
    name: name + ' · 余火',
    start: b.time,
    end: b.time + 2,
    nextPulse: b.time + 0.65,
    r: 36,
    inner: 0,
    spokes: [],
    theta: 0,
    palette: 'ember',
  })
}

export function resolveFields(b: Battle) {
  b.fields = b.fields.filter((f) => {
    if (f.shape === 'embers') {
      if (b.time >= f.end) return false
      if (b.time >= f.nextPulse!) {
        f.nextPulse! += 0.65
        if (fieldHitsWitch(f, b.player)) b.hurtBy(18, f.name)
      }
      return true
    }
    if (f.end > b.time + 1e-6) return true
    const star = f.palette === 'star'
    const source = (star ? '星葬女皇' : '月蚀庭主') + ' · ' + f.name
    if (f.shape === 'fan') {
      for (const theta of f.spokes)
        b.shots.push({
          ...at(f),
          theta,
          t: 6,
          target: null,
          apply: () => {},
          until: b.time + 3.6,
          hostile: star ? 'star' : 'moon',
          harm: star ? 40 : 32,
          speed: star ? 108 : 118,
          source,
        })
      b.cues?.add('bow')
    } else {
      if (fieldHitsWitch(f, b.player)) b.hurtBy(b.wave === 18 ? 50 : 120, source)
      b.cues?.add('quake')
    }
    b.fx(f, 6, 'sealBreak', f.r, 0.32, { field: f })
    return false
  })
}

// Lock a visible gap at wind-up. A delayed wave cannot start off-screen.
function volley(b: Battle, origin: Point, name: string, angleOffset: number, count: number, delay: number) {
  if (!b.visible(origin)) return
  const direction = angle(origin, b.player)
  const gap = direction + angleOffset
  const spokes = Array.from({ length: count - 1 }, (_, i) => gap + ((i + 1) * tau) / count)
  mark(b, origin, 'fan', name, delay, 96, { spokes, theta: gap })
}

export class Encounter {
  private turn = 0
  private calls = 0
  private spells = Infinity
  private omenIndex = 0

  transition() {
    this.turn = 0
    // If the phase changed during a ritual, attack once before the next call.
    this.spells = this.spells === 0 ? 1 : Infinity
  }

  omen(b: Battle) {
    // A preview of the queen's cross in the penultimate act, without boss adds.
    mark(b, b.player, 'cross', '星落前兆', 1.5, 130, { theta: ((this.omenIndex++ % 2) * Math.PI) / 4 })
  }

  afterDash(b: Battle, e: Mob, theta: number) {
    if (b.wave !== 10 || b.run.difficulty < 2 || !b.second || !b.visible(e)) return
    const spokes = [-1, 1].flatMap((side) =>
      [-0.29, 0, 0.29].map((offset) => theta + (side * Math.PI) / 2 + offset),
    )
    mark(b, e, 'fan', '蚀月穿庭', 0.85, 94, { theta, spokes })
  }

  open(b: Battle, e: Mob) {
    const second = b.second
    if (b.queen) {
      b.queen.call(b, 'cast')
      return this.queen(b, e, this.turn++)
    }
    // A ritual occupies a real action slot. A full court skips the cast,
    // rather than accumulating overdue spawns while a boss is off screen.
    if (isBossWave(b.wave) && this.spells >= cfg.boss.ritualTurns[second ? 1 : 0]!) {
      this.spells = 0
      if (beginRitual(b, this.calls)) {
        this.calls++
        return
      }
    }
    this.spells++
    const turn = this.turn++
    if (b.run.difficulty < 2 || b.run.mode !== 'campaign') {
      if (turn % 2 === 0) b.warn(e, second ? '穿庭·返' : '穿庭', 1, 240)
      else {
        b.warn(e, second ? '缺月' : '落月', second ? 1.4 : 1.2)
        // Reacquire after the first telegraph so standing in the crescent's
        // inner refuge forever is unsafe. The tutorial keeps its single hit.
        if (b.wave === 10) b.later(second ? 1.42 : 1.22, () => mark(b, b.player, 'disk', '落月', 0.96, 46))
      }
      return
    }
    switch (turn % 4) {
      case 0:
        b.warn(e, second ? '穿庭·返' : '穿庭', 1, 240)
        break
      case 1:
        this.animate(b, e, '落月', '连环落月', 1.1, 3.15)
        for (const delay of [0, 0.52, 1.04]) {
          const fall = () => mark(b, b.player, 'disk', '连环落月', 1.1, 51)
          if (!delay) fall()
          else b.later(delay, fall)
        }
        break
      case 2:
        this.animate(b, e, '缺月', '月刃扩散', 1, 2.35)
        volley(b, e, '月刃扩散', 0.47, second ? 14 : 10, 1)
        if (second) b.later(0.9, () => volley(b, e, '月刃扩散', -0.32, 12, 0.9))
        break
      default:
        if (!second) b.warn(e, '落月', 1.2)
        else {
          // The inner sanctuary and the opening towards the map centre stay aligned.
          b.warn(e, '缺月', 1.35)
          const center = at(b.player)
          const theta = e.warn!.theta
          b.later(1.4, () => mark(b, center, 'crescent', '残月领域', 1.1, 119, { inner: 60, theta }))
        }
    }
  }

  private animate(b: Battle, e: Mob, kind: string, name: string, delay: number, duration: number) {
    b.warn(
      e,
      kind,
      delay,
      0,
      kind === '星裁' ? (['星葬仪式', '陨星', '星屑'].includes(name) ? Math.PI / 4 : 0) : angle(e, b.player),
    )
    e.warn!.cast = name
    e.ready = b.time + duration
  }

  starVolley(b: Battle, core: Point) {
    volley(b,core,'星矢齐射',0.42,9,0.88)
  }

  private queen(b: Battle, e: Mob, turn: number) {
    const queen = b.queen!
    const phase = queen.phase
    // Only cancel the old queen's choreography. Player casts and other
    // delayed effects must survive the phase boundary.
    const later = (delay: number, fn: () => void) => b.later(delay, () => {
      if (queen.phase === phase && e.hp > 0) fn()
    })
    if (phase === 3) {
      const [action, name, frames, release] = ([
        ['dance', '永夜轮舞', 100, 62],
        ['fall', '群星坠落', 94, 66],
        ['nova', '终焉星爆', 95, 55],
      ] as const)[turn % 3]!
      queen.cast = {action,start:b.time,frames}
      this.animate(b,e,'星裁',name,release/25,frames/25+0.45)
      if (action === 'fall') {
        // Reacquire at each warning, not at impact.
        for (const frame of [30,48,66]) {
          const drop = () => mark(b,b.player,'disk',name,1.2,55)
          if (frame === 30) drop()
          else later((frame-30)/25,drop)
        }
        return
      }
      const origin = at(e)
      const bearing = angle(e,b.player)
      const dance = action === 'dance'
      const beats = dance ? [20,27,34,41,48,55,62] : [35,45,55]
      for (const [i,frame] of beats.entries()) {
        const angleOffset = dance ? 0.205*i : [-0.16,1.67,3.84][i]!
        const gap = bearing+angleOffset
        const count = dance ? 16 : 20
        const spokes = Array.from({length:count}, (_,j) => j)
          .filter(j => dance ? j%4 !== 0 : j >= 2 && j <= count-2)
          .map(j=>gap + tau*j/count)
        const windup = dance ? 0.8 : 1.4
        const emit = () => {
          if (b.visible(origin)) mark(b,origin,'fan',name,windup,96,{spokes,theta:gap})
        }
        if (!i) emit()
        else later(frame/25-windup,emit)
      }
      return
    }
    if (!b.second) {
      switch (turn % 4) {
        case 0:
          return b.warn(e, '星裁', 1.35, 0, Math.floor(turn / 4) % 2 ? Math.PI / 4 : 0)
        case 1:
          this.animate(b, e, '星裁', '星屑', 1.1, 2.8)
          volley(b, e, '星屑', 0.5, 10, 1.1)
          later(1.06, () => volley(b, e, '星屑', -0.36, 12, 0.88))
          return
        case 2:
          return b.warn(e, '空冕', 1.35)
        default:
          this.animate(b, e, '星裁', '陨星', 1.16, 2.8)
          for (const a of [0, 1, 2]) {
            const t = angle(b.player, center) + (a * tau) / 3
            const point = a
              ? { x: b.player.x + 94 * Math.cos(t), y: b.player.y + 94 * Math.sin(t) }
              : b.player
            mark(b, point, 'disk', '陨星', 1.16 + 0.22 * a, 43)
          }
          return
      }
    }
    const p = at(b.player)
    switch (turn % 3) {
      case 0:
        this.animate(b, e, '星裁', '旋转星裁', 1.12, 3.65)
        mark(b, p, 'cross', '旋转星裁', 1.12, 156)
        for (const i of [1, 2])
          later(i * 0.87 + 0.27, () =>
            mark(b, p, 'cross', '旋转星裁', 0.84, 156, { theta: (i * Math.PI) / 6 }),
          )
        break
      case 1:
        this.animate(b, e, '空冕', '双重空冕', 1.12, 3.05)
        mark(b, p, 'ring', '双重空冕', 1.12, 135, { inner: 67 })
        later(1.15, () => mark(b, p, 'ring', '双重空冕', 1.02, 77, { inner: 16 }))
        break
      case 2:
        this.animate(b, e, '星裁', '星葬仪式', 1.1, 3.45)
        volley(b, e, '星葬仪式', 0.42, 13, 1.1)
        for (const i of [1, 2])
          later(i * 0.86, () => volley(b, e, '星葬仪式', i === 1 ? -0.4 : 0.18, 13, 0.94))
    }
  }
}
