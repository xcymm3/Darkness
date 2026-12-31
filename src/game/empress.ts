import type { Battle, Mob, Point } from './battle.ts'
import type { Gate } from './boss-ritual.ts'
import { EMPRESS_BARS, EMPRESS_HP } from './state.ts'
import { viewH, viewW } from './arena.ts'

export const coreKind = 11
export const coreTitles = ['绯红', '苍蓝', '紫曜', '黄金'] as const
export const phaseTime = 2
export const vulnerability = 0.3
export const guardPerCore = 0.2
const maxArmy = 32
export const baseCoreHP = 20000
const army = [
  [0, 0, 0, 1, 1, 2, 4, 4],
  [0, 0, 2, 3, 3, 4, 4, 7],
  [0, 1, 0, 3, 0, 1, 5, 0],
]
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const minion = (e: Mob) => e.k < 8 && e.hp > 0

// Two guards share a gate. Sample the visible floor, even at a map corner,
// keeping the nearest pair outside immediate contact and the portals apart.
function gatesFor(b: Battle, kinds: number[], turn: number) {
  const gates: Gate[] = []
  const candidates: Point[] = []
  for (let x = 43; x <= viewW - 43; x += 23)
    for (let y = 76; y <= viewH - 45; y += 22) {
      const p = { x: b.cam.x + x, y: b.cam.y + y }
      if (distance(p, b.player) >= 100) candidates.push(p)
    }
  for (let i = 0; i < kinds.length; i += 2) {
    const angle = (2 * Math.PI * i) / kinds.length + turn * 1.3 + 0.65
    const aim = { x: b.player.x + 158 * Math.cos(angle), y: b.player.y + 140 * Math.sin(angle) }
    let best = candidates[0]!,
      score = Infinity
    for (const p of candidates) {
      const crowded = gates.some((g) => distance(p, g) < 72)
      const blocked = b.mobs.some((e) => e.hp > 0 && distance(p, e) < (e.k === 8 ? 70 : 40))
      const cost = distance(p, aim) + (blocked ? 165 : 0) + (crowded ? 1000 : 0)
      if (cost < score) {
        score = cost
        best = p
      }
    }
    gates.push({ ...best, tier: 2, k: kinds[i]!, ...(i + 1 < kinds.length ? { pair: kinds[i + 1]! } : {}) })
  }
  return gates
}

export type FinaleAction = 'dance' | 'fall' | 'nova'
export class Empress {
  phase: 1 | 2 | 3 = 1
  lockedUntil = -Infinity
  exposedUntil = -Infinity
  cores: Mob[] = []
  cast?: { action: FinaleAction; start: number; frames: number }
  private turn = 0
  private nextVolley = Infinity
  private readonly boss: Mob
  constructor(b: Battle) {
    this.boss = b.boss!
    this.call(b, 'opening')
  }
  get remainingFloor() {
    if (this.phase === 1) return this.boss.max - this.barSize
    return this.phase === 2 ? Math.round((this.boss.max * EMPRESS_BARS[3]) / EMPRESS_HP) : 0
  }
  get barSize() {
    return Math.round((this.boss.max * EMPRESS_BARS[this.phase]) / EMPRESS_HP)
  }
  get alive() {
    return this.cores.reduce((n, e) => n + Number(e.hp > 0), 0)
  }
  get suppressOmens() {
    return this.phase === 3 || this.alive > 0 || Number.isFinite(this.lockedUntil)
  }
  active(i: number) {
    return (this.cores[i]?.hp ?? 0) > 0
  }
  incoming(now: number) {
    if (now < this.lockedUntil) return 0
    return now < this.exposedUntil ? 1 + vulnerability : 1 - guardPerCore * this.alive
  }
  // Keep one total for reporting, with hard damage boundaries for each life bar.
  transition(b: Battle) {
    if (this.phase === 3) return
    const e = this.boss
    this.phase = this.phase === 1 ? 2 : 3
    this.exposedUntil = -Infinity
    b.second = true
    b.transformedAt = b.time
    this.lockedUntil = e.wait = b.time + phaseTime
    e.ready = e.wait + 0.45
    e.warn = null
    delete e.release
    b.fields.length = 0
    b.shots = b.shots.filter((s) => s.t !== 6)
    b.omens.clear()
    b.cues?.add('eclipse')
    for (const core of this.cores) if (core.hp > 0) this.breakCore(b, core)
    this.cores = []
    this.nextVolley = Infinity
    this.call(b, 'transition')
  }
  private tune(e: Mob, restore: boolean) {
    const hp = restore ? 1 / 1.3 : 1.3
    e.hp *= hp
    e.max *= hp
  }
  private awaken(b: Battle) {
    this.cores = coreTitles.map((_, i) => {
      const e = b.spawn(
        coreKind,
        {
          x: b.cam.x + (i % 2 ? viewW - 130 : 130),
          y: b.cam.y + (i < 2 ? 84 : viewH - 84),
        },
        false,
      )
      e.core = i
      return e
    })
    for (const e of b.mobs) if (minion(e)) this.tune(e, false)
    this.nextVolley = b.time + 5
  }
  breakCore(b: Battle, e: Mob) {
    e.hp = 0
    b.fx(e, 6, 'coreBreak', 24, 2.04, { pulse: e.core! })
    b.cues?.add('shatter')
    if (e.core === 1) for (const m of b.mobs) if (minion(m)) this.tune(m, true)
    if (e.core === 3 && b.ritual?.phase === 2 && b.ritual.gates.length > 4) b.ritual.gates.length = 4
    if (e.core === 2) b.fields = b.fields.filter((f) => f.name !== '星矢齐射')
    if (this.phase === 2 && !this.alive) this.exposedUntil = b.time + 3
  }
  call(b: Battle, occasion: 'opening' | 'transition' | 'cast') {
    const changing = occasion === 'transition'
    const group = [...army[this.phase - 1]!]
    if (changing && this.phase === 2) group.push(0, 0, 0, 0)
    else if (changing) group.push(...group)
    else if (this.active(3)) group.push(0, 0)
    const living = b.mobs.filter(minion)
    if (changing) {
      // Retire oldest guards without a kill, loot, or on-death triggers.
      const dismissed = living.slice(0, Math.max(0, living.length + group.length - maxArmy))
      if (dismissed.length) {
        for (const e of dismissed) e.hp = 0
        b.mobs = b.mobs.filter((e) => !dismissed.includes(e))
      }
    } else group.length = Math.min(group.length, Math.max(0, maxArmy - living.length))
    if (!group.length) return
    const delay = changing ? phaseTime : occasion === 'opening' ? 0.85 : 1.5
    b.ritual = {
      name: '星门敕令',
      phase: this.phase,
      start: b.time,
      end: b.time + delay,
      gates: gatesFor(b, group, this.turn++),
    }
    b.cues?.add('royalWarn')
  }
  advance(b: Battle, volley: (origin: Point) => void) {
    if (this.lockedUntil !== -Infinity && b.time + 1e-6 >= this.lockedUntil) {
      this.lockedUntil = -Infinity
      if (this.phase === 2) this.awaken(b)
    }
    if (this.active(2) && b.time + 1e-6 >= this.nextVolley - 0.88) {
      this.nextVolley += 5
      const core = this.cores[2]!
      if (b.visible(core)) {
        core.attackAt = b.time
        volley(core)
      }
    }
    const r = b.ritual
    if (!r || b.time + 1e-6 < r.end) return
    b.lastRitual = r
    b.ritual = undefined
    for (const core of this.cores) {
      if (core.hp <= 0 || core.core === 2) continue
      if (core.core === 3 && r.gates.length <= 4) continue
      core.attackAt = b.time
    }
    for (const gate of r.gates) {
      for (const [i, k] of [gate.k, gate.pair].entries()) {
        if (k === undefined) continue
        const e = b.spawn(k, { x: gate.x + (i ? 13 : -13), y: gate.y }, false, 2)
        if (this.active(1)) this.tune(e, false)
        e.wait = e.arrivingUntil = b.time + 0.45
      }
    }
    b.cues?.add('quake')
  }
}
