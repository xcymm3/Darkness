import {
  active,
  build,
  cfg,
  end,
  enemies,
  gears,
  own,
  rand,
  seq,
  shuffle,
  skill,
  value,
} from './state.ts'
import type { Build, Profile, Run, WaveStats } from './state.ts'
import { gearRoll, offer } from './prep.ts'

export type Point = { x: number; y: number }
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const offset = (a: Point, r: number, t: number) => ({
  x: a.x + r * Math.cos(t),
  y: a.y + r * Math.sin(t),
})
const at = (p: Point) => ({ x: p.x, y: p.y })
const tau = Math.PI * 2
const clamp = (v: number, l: number, h: number) => Math.min(h, Math.max(l, v))
function bound(p: Point) {
  p.x = clamp(p.x, 10, cfg.map[0] - 10)
  p.y = clamp(p.y, 10, cfg.map[1] - 10)
}
const step = (p: Point, b: Point, speed: number) => {
  const d = dist(p, b) || 1
  p.x += ((b.x - p.x) / d) * speed
  p.y += ((b.y - p.y) / d) * speed
  bound(p)
}
function swept(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y,
    t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1)
  return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t)
}
type Warning = Point & { end: number; start: number; theta: number; kind: string; length: number }
export type Mob = Point & {
  id: number
  k: number
  hp: number
  max: number
  speed: number
  drop: boolean
  ready: number
  wait: number
  slow: number
  until: number
  freeze: number
  marks: Record<number, number>
  counts: Record<string, number>
  doses: Record<number, number[]>
  warn: Warning | null
  dash: { theta: number; remaining: number; returning: boolean; struck: boolean } | null
  spores: (() => void)[]
  chest: number
  expire: number
  flash: number
}
type Cast = { slot: number; b: Build; n: number; visited: Set<string>; echo: number; star: number }
type Fx = Point & {
  type: number
  style: string
  r: number
  start: number
  end: number
  to?: Point
  text?: string
}
type Missile = Point & {
  target: Mob | null
  speed: number
  theta: number
  until: number
  t: number
  apply: (e: Mob) => void
  width: number
  seen: Set<number>
}
export class Battle {
  run: Run
  wave: number
  report: WaveStats
  tick = 0
  time = 0
  hp = 100
  player = { x: 640, y: 344 }
  cam = { x: 320, y: 172 }
  face = 2
  moving = false
  stride = 0
  mobs: Mob[] = []
  bags: (Point & { amount: number })[] = []
  visuals: Fx[] = []
  shots: Missile[] = []
  schedule: { time: number; k: number; phase: number; expires: number }[] = []
  events: { time: number; fn: () => void }[] = []
  uid = 0
  cool = [0, 0, 0]
  rounds = [0, 0, 0]
  builds: (Build | null)[]
  boss: Mob | null = null
  second = false
  dashNext = true
  summon = Infinity
  guard = 0
  contact = 0
  hurt = 0
  boots = 0
  armor = false
  flower = false
  incoming = 0
  source = ''
  risk = 1
  over = false
  win = false
  travel = 0
  starSlots = new Set<number>()
  gear: Record<string, number> = {}
  bonuses: { e: Mob; c: Cast; id: string; n: number }[] = []
  deferred: (() => void)[] = []
  zones: ((t: number) => boolean)[] = []
  constructor(run: Run) {
    this.run = structuredClone(run)
    this.wave = run.done + 1
    this.report = {
      wave: this.wave,
      time: 0,
      kills: 0,
      children: 0,
      boxes: 0,
      boxDamage: 0,
      boxKinds: [0, 0, 0, 0],
      best: 0,
      items: {},
      bags: 0,
      income: 0,
      slots: run.slots.map((g) => (g ? skill(g) + ' #' + g.id : '空槽')),
      damage: [0, 0, 0],
      boss: [0, 0, 0],
      cause: '',
      free: [],
      bagGold: 0,
      boxGold: 0,
      interest: 0,
      spins: 0,
      fusions: 0,
      prepMs: 0,
    }
    this.builds = run.slots.map((g) => (g ? build(run, g) : null))
    for (const g of run.slots)
      if (g) for (const a of g.aff) if (a.kind === 4 && active(a, g.t)) this.risk += value(a, true) / 100
    for (const id of Object.keys(gears)) this.gear[id] = own(run, id)
    if (this.wave === 10) {
      this.boss = this.spawn(8, { x: 840, y: 344 })
      this.boss.ready = 2
      return
    }
    const table = cfg.waves[this.wave - 1]!
    const pool = shuffle(
      this.run,
      'mob',
      cfg.enemies.flatMap((e, k) => Array<number>(table.spawn[String(e.id)]!).fill(k)),
    )
    const breaks = [0, 14, 26, 42, 56]
    table.peaks.forEach((n, phase) =>
      seq(n).forEach((i) => {
        const time = breaks[phase]! + (i * (breaks[phase + 1]! - breaks[phase]!)) / n
        this.schedule.push({ time, k: pool.pop()!, phase, expires: time + 2 })
      }),
    )
    for (const a of [10, 34]) {
      const time = a + rand(this.run, 'chest', 6000) / 1000
      this.schedule.push({ time, k: 10, phase: 0, expires: time + 2 })
    }
    this.schedule.sort((a, b) => a.time - b.time)
    this.populate()
  }
  item(id: string) {
    return this.gear[id] ?? 0
  }
  visible(e: Point) {
    return e.x >= this.cam.x && e.x < this.cam.x + 640 && e.y >= this.cam.y && e.y < this.cam.y + 344
  }
  targets() {
    return this.mobs.filter((e) => e.hp > 0 && this.visible(e))
  }
  near(p: Point, range: number) {
    return this.mobs.filter((e) => e.hp > 0 && dist(e, p) <= range)
  }
  closest(p: Point, list = this.targets()) {
    return list.sort((a, b) => dist(p, a) - dist(p, b) || a.id - b.id)
  }
  spawn(k: number, p: Point, drop = k < 8 && this.wave < 10) {
    const def = cfg.enemies[k],
      hp = def?.hp ?? (k === 8 ? cfg.boss.hp : k === 9 ? 8 : 16 + (this.wave - 1) * 4)
    const roll = k === 10 ? rand(this.run, 'chest') : 0
    const e: Mob = {
      ...at(p),
      k,
      hp,
      max: hp,
      id: ++this.uid,
      speed: def?.speed ?? (k === 8 ? cfg.boss.speed : k === 9 ? 80 : 0),
      drop,
      ready: 0,
      wait: k === 9 ? this.time + 0.5 : 0,
      slow: 0,
      until: 0,
      freeze: 0,
      marks: {},
      counts: {},
      doses: {},
      warn: null,
      dash: null,
      spores: [],
      chest: roll < 55 ? 0 : roll < 80 ? 1 : roll < 90 ? 2 : 3,
      expire: k === 10 ? this.time + 15 : Infinity,
      flash: 0,
    }
    bound(e)
    this.mobs.push(e)
    return e
  }
  capacity() {
    return this.mobs.filter((e) => e.hp > 0 && e.k !== 8 && e.k !== 10).length < 48
  }
  place(k: number, phase = 0) {
    if (k !== 10 && !this.capacity()) return false
    const side = rand(this.run, 'mob', 4)
    for (let i = 0; i < 8; i++) {
      const edge =
        i < 2 && (phase === 1 || phase === 3)
          ? (this.wave + rand(this.run, 'mob', 2) * (phase === 1 ? 1 : 2)) % 4
          : (side + i) % 4
      const p =
        k === 10
          ? offset(this.player, 128, (rand(this.run, 'chest', 360) * tau) / 360)
          : {
              x: this.cam.x + (edge === 0 ? -20 : edge === 2 ? 660 : rand(this.run, 'mob', 640)),
              y: this.cam.y + (edge === 1 ? -20 : edge === 3 ? 364 : rand(this.run, 'mob', 344)),
            }
      if (p.x < 10 || p.y < 10 || p.x > 1270 || p.y > 678 || this.mobs.some((e) => dist(e, p) < 20))
        continue
      if (
        k === 10
          ? !this.visible(p) || this.mobs.some((e) => e.warn && dist(p, e.warn) < 70)
          : dist(this.player, p) < 150
      )
        continue
      this.spawn(k, p)
      return true
    }
    return false
  }
  populate() {
    if (this.second && this.time >= this.summon) {
      const n = this.mobs.filter((e) => e.k === 0 && e.hp > 0).length
      for (let i = 0; i < Math.min(3, 6 - n); i++) this.place(0)
      this.summon = this.time + cfg.boss.summonSeconds
    }
    while (this.schedule.length && this.schedule[0]!.time <= this.time) {
      const a = this.schedule.shift()!
      if (this.time >= 56 || this.time > a.expires) continue
      if (!this.place(a.k, a.phase)) {
        a.time += 0.25
        this.schedule.push(a)
        this.schedule.sort((x, y) => x.time - y.time)
      }
    }
  }
  fx(p: Point, type: number, style: string, r: number, duration = 0.22, other: Partial<Fx> = {}) {
    if (this.visuals.length < 380)
      this.visuals.push({
        ...at(p),
        type,
        style,
        r,
        start: this.time,
        end: this.time + duration,
        ...other,
      })
  }
  later(delay: number, fn: () => void) {
    this.events.push({ time: this.time + delay, fn })
  }
  hurtBy(n: number, cause: string) {
    if (n > this.incoming) {
      this.incoming = n
      this.source = cause
    }
  }
  warn(e: Mob, kind: string, delay: number, length = 0, theta = angle(e, this.player)) {
    const p = ['落月', '缺月'].includes(kind) ? this.player : e
    if (kind === '缺月') theta = angle(p, { x: 640, y: 344 })
    e.warn = { ...at(p), kind, start: this.time, end: this.time + delay, length, theta }
  }
  enemy(e: Mob) {
    const now = this.time,
      p = this.player,
      d = dist(e, p),
      k = e.k
    if (e.hp <= 0 || e.wait > now || e.freeze > now) return
    if (k === 10) {
      if (now >= e.expire) e.hp = 0
      return
    }
    if (e.dash) {
      const a = e.dash,
        from = at(e),
        len = Math.min(a.remaining, (k === 8 ? 300 : 320) / 60)
      Object.assign(e, offset(e, len, a.theta))
      bound(e)
      a.remaining -= len
      if (!a.struck && swept(p, from, e) <= (k === 8 ? 24 : 20)) {
        a.struck = true
        this.hurtBy(15, k === 8 ? '月蚀庭主 · 穿庭' : '棘角兽')
      }
      if (a.remaining < 0.0001 || dist(from, e) < len - 0.001) {
        e.dash = null
        if (a.returning) this.warn(e, '折返', 0.9, 240 - a.remaining, a.theta + Math.PI)
        else {
          e.wait = now + (k === 8 ? 0 : 0.6)
          e.ready = e.wait + (k === 8 ? 2.5 : 5)
        }
      }
      return
    }
    if (e.warn) {
      const w = e.warn
      if (w.end > now + 1e-7) return
      e.warn = null
      if (w.length) {
        e.dash = { theta: w.theta, remaining: w.length, returning: w.kind === '穿庭·返', struck: false }
      } else if (k === 4) {
        this.shots.push({
          ...at(w),
          theta: w.theta,
          until: now + 3,
          t: 6,
          speed: 125,
          width: 5,
          target: null,
          seen: new Set(),
          apply: () => {},
        })
        e.ready = now + 4
      } else if (k === 5) {
        if (d <= 72) this.hurtBy(20, '烬灯菇')
        this.fx(e, 6, 'blast', 64)
        e.hp = 0
      } else {
        const radius = dist(p, w)
        const delta = Math.acos(clamp(Math.cos(angle(w, p) - w.theta), -1, 1))
        const edge = Math.PI / 4 - delta
        const inSector =
          edge <= 0
            ? radius >= 22 && radius <= 116
            : radius >= 22 &&
              radius <= 116 &&
              Math.hypot(
                radius * Math.sin(edge),
                radius * Math.cos(edge) - clamp(radius * Math.cos(edge), 30, 108),
              ) <= 8
        if (w.kind === '落月' ? radius <= 62 : inSector) this.hurtBy(25, '月蚀庭主 · ' + w.kind)
        if (w.kind === '落月') this.fx(w, 6, 'blast', 54)
        e.ready = now + 2.5
      }
      return
    }
    if (e.ready <= now && this.visible(e)) {
      if (k === 3 && d >= 80 && d <= 190) return this.warn(e, '冲锋', 0.9, 200)
      if (k === 4 && d <= 170) return this.warn(e, '瞄准', 0.8)
      if (k === 5 && d <= 58) return this.warn(e, '自爆', 1.1)
      if (k === 8) {
        if (this.dashNext) this.warn(e, this.second ? '穿庭·返' : '穿庭', 1, 240)
        else this.warn(e, this.second ? '缺月' : '落月', this.second ? 1.4 : 1.2)
        this.dashNext = !this.dashNext
        return
      }
    }
    if (k === 4 && d <= 170) return
    const haste = k !== 7 && k !== 8 && this.mobs.some((o) => o.k === 7 && o.hp > 0 && dist(e, o) <= 92)
    const speed = (e.speed * (haste ? 1.2 : 1) * (1 - (e.until > now ? e.slow : 0))) / 60
    step(e, p, Math.min(d, speed))
  }
  slow(e: Mob, n: number, duration: number) {
    if (e.k === 10) return
    if (e.until <= this.time) e.slow = 0
    e.slow = Math.max(e.slow, e.k === 8 ? n / 2 : n)
    e.until = Math.max(e.until, this.time + duration)
  }
  damage(e: Mob, amount: number, c: Cast, main = false) {
    if (e.hp <= 0) return
    const n = Math.min(amount, e.hp),
      r = this.report,
      i = c.slot
    e.hp -= n
    e.flash = this.time + 0.065
    if (e.k !== 10) {
      r.damage[i] = r.damage[i]! + n
      r.best = Math.max(r.best, n)
    } else r.boxDamage += n
    if (e.k === 8) r.boss[i] = r.boss[i]! + n
    this.fx(e, c.b.g.t, 'number', 0, 0.44, { text: String(Math.max(1, Math.round(n))) })
    if (e.k === 8 && e.hp > 0 && e.hp <= e.max / 2 && !this.second) {
      this.second = true
      this.summon = this.time
      this.dashNext = true
      this.fx(e, 6, 'blast', 70)
    }
    if (e.hp > 0) return
    if (e.k === 10) {
      r.boxes++
      r.boxKinds[e.chest] = r.boxKinds[e.chest]! + 1
      if (e.chest === 3) r.free.push(gearRoll(this.run, this.wave, r.free, 'chest'))
      else r.boxGold += [20, 40, 80][e.chest]!
      this.fx(e, 7, 'number', 0, 0.9, {
        text: e.chest === 3 ? '装备！' : '金 +' + [20, 40, 80][e.chest],
      })
      return
    }
    if (e.k === 8) return
    if (e.drop) {
      r.kills++
      const chance = rand(this.run, 'loot', 1000)
      if (chance < 50) this.bags.push({ ...at(e), amount: chance < 40 ? 5 : chance < 49 ? 20 : 100 })
    } else r.children++
    if (e.k === 6)
      for (const dx of [-16, 16]) if (this.capacity()) this.spawn(9, { x: e.x + dx, y: e.y })
    e.spores.forEach((fn) => fn())
    if (main && c.b.g.t === 0 && this.item('F5')) this.bonusArea(e, 48, 0.35, c, 'F5')
    if (main && c.b.g.t === 3 && this.item('F8')) {
      this.fx(e, 3, 'zone', 44, 2)
      for (let j = 1; j <= 4; j++) this.later(0.5 * j, () => this.bonusArea(e, 44, 0.1, c, 'F8'))
    }
  }
  bonus(e: Mob, f: number, c: Cast, id: string) {
    if (this.item(id))
      this.bonuses.push({ e, c, id, n: c.b.base * (1 + c.b.damage) * f * this.item(id) })
  }
  bonusArea(p: Point, r: number, f: number, c: Cast, id: string) {
    this.fx(p, c.b.g.t, 'blast', r)
    for (const a of this.near(p, r)) this.bonus(a, f, c, id)
  }
  hit(e: Mob, c: Cast, k: number) {
    if (e.hp <= 0) return
    const t = c.b.g.t,
      now = this.time,
      d = dist(e, this.player),
      m = (id: string) => this.item(id)
    const marked = (i: number) => (e.marks[i] ?? 0) > now
    const amp =
      (marked(5) ? 0.2 : 0) +
      (t === 0 && marked(2) ? m('X1') : 0) +
      (t === 3 && marked(0) ? 0.3 * m('X4') : 0) +
      (t === 2 && marked(1) ? 0.3 * m('X5') : 0) +
      (t === 1 && marked(3) ? 0.3 * m('X6') : 0)
    const add =
      (t === 1 && marked(6) ? 0.12 * m('F2') : 0) +
      (d <= 80 ? 0.15 * m('T1') : d >= 180 ? 0.18 * m('T2') : 0)
    const crit =
      Math.floor(c.b.crit) + (rand(this.run, 'battle', 10000) < (c.b.crit % 1) * 10000 ? 1 : 0)
    const amount = c.b.base * k * (1 + c.b.damage + add) * (1 + amp) * (1 + crit * (c.b.mult - 1))
    const once = (tag: string) => {
      if (c.visited.has(tag)) return false
      c.visited.add(tag)
      return true
    }
    const nearby = (r: number) =>
      this.closest(
        e,
        this.near(e, r).filter((a) => a !== e && this.visible(a)),
      )
    this.damage(e, amount, c, true)
    this.deferred.push(() => {
      e.marks[t] = now + 3
      if (t === 1) e.marks[6] = now + 2
    })
    if (once('first')) {
      if (c.echo) this.bonusArea(e, 48, 0.75, c, 'T5')
      if (c.star) this.bonusArea(e, 72, 1.6, c, 'T6')
      if (t === 0 && m('F9') && c.n % 3 === 0) {
        const p = at(e)
        this.later(0.6, () => this.bonusArea(p, 68, 1.2, c, 'F9'))
      }
      if (t === 2 && m('F3')) {
        const o = nearby(90)[0]
        if (o) this.bonus(o, 0.25, c, 'F3')
      }
      if (t === 2 && m('F11') && c.n % 2 === 0) {
        const p = at(e)
        this.fx(p, 2, 'zone', 64, 1.5)
        for (const j of [1, 2, 3]) this.later(j * 0.5, () => this.bonusArea(p, 64, 0.3, c, 'F11'))
      }
    }
    if (t === 0) {
      if (m('F1')) {
        const key = 'burn' + c.slot
        const burn = () => {
          if (e.hp > 0 && (e.counts[key] ?? 0) >= this.time - 1e-6) {
            this.bonus(e, 0.04, c, 'F1')
            this.later(0.5, burn)
          } else delete e.counts[key]
        }
        if (e.counts[key] === undefined) this.later(0.5, burn)
        e.counts[key] = now + 2
      }
      if (marked(1) && m('X2') && once('x' + e.id)) this.bonusArea(e, 52, 0.65, c, 'X2')
    }
    if (t === 1) {
      if (m('F6') && e.until > now && once('ice' + e.id)) {
        const p = at(e)
        this.later(0.4, () => this.bonusArea(p, 36, 0.35, c, 'F6'))
      }
      if (m('F10')) {
        const group = nearby(120).slice(0, 3)
        for (const a of group.length ? group : [e]) this.bonus(a, 0.45, c, 'F10')
      }
    }
    if (t === 2) {
      if (m('F7') && !nearby(90).length)
        this.bonuses.push({ e, c, id: 'F7', n: amount * 0.24 * m('F7') })
      if (m('X3') && marked(3) && once('x' + e.id))
        for (const a of nearby(110).slice(0, 2)) this.bonus(a, 0.5, c, 'X3')
    }
    if (t === 4) {
      this.slow(e, 0.15, 0.65)
      if (e.k !== 8 && e.k !== 10) step(e, this.player, -5)
    }
    if (t === 3) {
      const ix = 'poison' + c.slot
      const n = (e.counts[ix] = (e.counts[ix] ?? 0) + 1)
      if (n % 3 === 0) this.bonus(e, 0.18, c, 'F4')
      if (n % 6 === 0) this.bonus(e, 0.9, c, 'F12')
    }
  }
  shoot(p: Point, e: Mob, type: number, apply: (e: Mob) => void, theta = 0, width = 0) {
    this.shots.push({
      ...at(p),
      t: type,
      speed: type === 4 ? 580 : width ? 480 : 320,
      theta,
      until: this.time + 3,
      width,
      target: width ? null : e,
      apply,
      seen: new Set(),
    })
  }
  advanceShot(a: Missile) {
    if (a.until <= this.time) return false
    const p = at(a)
    if (a.target) {
      if (a.target.hp <= 0 || !this.visible(a.target)) a.target = this.closest(a)[0] ?? null
      if (!a.target) return false
      a.theta = angle(a, a.target)
    }
    Object.assign(a, offset(a, a.speed / 60, a.theta))
    if (a.t === 6) {
      if (swept(this.player, p, a) <= 13) {
        this.hurtBy(10, '灯弓偶')
        return false
      }
      return a.x > 0 && a.y > 0 && a.x < 1280 && a.y < 688
    }
    if (a.target) {
      if (swept(a.target, p, a) <= (a.target.k === 8 ? 21 : 9)) {
        a.apply(a.target)
        return false
      }
    } else
      for (const e of this.targets())
        if (!a.seen.has(e.id) && swept(e, p, a) <= a.width) {
          a.seen.add(e.id)
          a.apply(e)
        }
    return this.visible(a)
  }
  cast(c: Cast, target: Mob) {
    const b = c.b,
      g = b.g,
      i = g.t,
      r = g.l > 2 ? g.route : -1,
      u = g.l === 4,
      p = at(this.player),
      q = at(target),
      start = this.time
    const bolt = (fn: (e: Mob) => void, to = target, from = p) => this.shoot(from, to, i, fn)
    const strike = (e: Mob, k: number) => this.hit(e, c, k)
    const zone = (a: Point, radius: number, k: number, ignore?: Mob) => {
      this.fx(a, i, 'blast', radius)
      for (const e of this.near(a, radius)) if (e !== ignore) strike(e, k)
    }
    const ray = (a: Point, to: Point) => this.fx(a, i, 'ray', 0, 0.16, { to: at(to) })
    if (i === 0) {
      if (r <= 0)
        bolt((e) => {
          strike(e, r < 0 ? 1 : 1.3)
          zone(e, r < 0 ? 42 : u ? 72 : 62, r < 0 ? 0.6 : 0.9, e)
          if (u) {
            const list = this.closest(e)
            for (let j = 0; j < Math.min(6, list.length * 2); j++)
              bolt((a) => strike(a, 0.25), list[j % list.length]!, e)
          }
        })
      if (r === 1) {
        const n = u ? 8 : 5
        for (let j = 0; j < n; j++) {
          const a = !j || j === n - 1 ? q : offset(q, u ? 40 : 36, (tau * (j - 1)) / (n - 2))
          this.later((j + 1) * (u ? 0.12 : 0.15), () => zone(a, u ? 30 : 26, u ? 0.26 : 0.36))
        }
        if (u) this.later(1.2, () => zone(q, 80, 0.78))
      }
      if (r === 2)
        for (let j = 0; j < (u ? 6 : 3); j++) {
          const hit = new Set<number>(),
            pos = (x: number) =>
              offset(
                this.player,
                40 + (u ? 30 * (1 - Math.abs(2 * x - 1)) : 0),
                tau * (x + j / (u ? 6 : 3)),
              )
          let prev = pos(0)
          this.zones.push((now) => {
            const x = Math.min(1, (now - start) / b.interval),
              a = pos(x)
            this.fx(a, 0, 'orb', 23, 0.019)
            for (const e of this.mobs)
              if (e.hp > 0 && !hit.has(e.id) && swept(e, prev, a) <= 23) {
                hit.add(e.id)
                strike(e, u ? 0.24 : 0.4)
              }
            prev = a
            return x < 1
          })
        }
    }
    if (i === 1) {
      if (r < 0)
        bolt((e) => {
          strike(e, 0.95)
          this.slow(e, 0.25, 1.2)
        })
      if (r === 0) {
        const hits = new Set<number>(),
          iced = new Set<number>()
        for (const shift of u ? [0, -1, 1] : [0]) {
          const t = angle(p, q) + (shift * Math.PI) / 12
          this.shoot(
            p,
            target,
            1,
            (e) => {
              strike(e, !u ? 1.05 : hits.has(e.id) ? 0.2 : 0.9)
              hits.add(e.id)
              this.slow(e, 0.3, 1.2)
            },
            t,
            8,
          )
          if (u)
            for (let n = 1; n <= 16; n++) {
              const a = offset(p, 48 * n, t)
              if (!this.visible(a)) break
              this.later(0.1 * n + 0.35, () => {
                this.fx(a, 1, 'blast', 28)
                for (const e of this.near(a, 28))
                  if (!iced.has(e.id)) {
                    iced.add(e.id)
                    strike(e, 0.35)
                  }
              })
            }
        }
      }
      if (r === 1) {
        let next = q,
          stepNo = 1
        this.zones.push((now) => {
          if (u && stepNo > 1) step(q, next, Math.min(0.75, dist(q, next)))
          this.fx(q, 1, 'zone', u ? 84 : 70, 0.019)
          if (now - start + 1e-6 >= stepNo * 0.5) {
            for (const e of this.near(q, u ? 84 : 70)) {
              strike(e, u ? 0.2 : 0.24)
              this.slow(e, u ? 0.45 : 0.35, 0.8)
            }
            next = at(this.dense() ?? q)
            stepNo++
          }
          return stepNo <= (u ? 6 : 4)
        })
      }
      if (r === 2)
        for (let j = 0; j < (u ? 3 : 1); j++)
          this.later(0.3 * j, () => {
            const hit = new Set<number>(),
              center = at(this.player),
              time = this.time
            this.zones.push((now) => {
              const radius = Math.min(1, (now - time) / 0.35) * (u ? 110 : 92)
              this.fx(center, 1, 'ring', radius, 0.017)
              for (const e of this.near(center, radius))
                if (!hit.has(e.id)) {
                  hit.add(e.id)
                  strike(e, u ? 0.36 : 0.85)
                  if (e.k !== 10 && e.k !== 8) {
                    step(e, center, u ? -10 : -18)
                    if (j === 2) e.freeze = now + 0.6
                  }
                  if (j !== 2) this.slow(e, 0.35, 1)
                }
              return now - time < 0.35
            })
          })
    }
    if (i === 2) {
      if (r === -1 || r === 1) {
        const n = r === -1 ? 3 : u ? 6 : 3
        for (let j = 0; j < n; j++)
          this.later(j * (r < 0 ? 0.12 : u ? 0.1 : 0.15), () => {
            if (target.hp <= 0) return
            ray(offset(target, 110, -Math.PI / 2), target)
            strike(target, r < 0 ? 0.34 : u ? 0.28 : 0.46)
            if (j === n - 1 && u) zone(target, 52, 0.65, target)
          })
      }
      if (r === 0) {
        const visited = new Map<number, number>()
        const chain = (from: Point, e: Mob, n: number) => {
          visited.set(e.id, (visited.get(e.id) ?? 0) + 1)
          ray(from, e)
          strike(e, n ? (u ? 0.25 : 0.35) : u ? 0.85 : 0.8)
          const last = at(e)
          if (n < (u ? 10 : 4))
            this.later(0.06, () => {
              const list = this.closest(last).filter(
                (a) =>
                  a !== e && dist(a, last) <= (u ? 120 : 100) && (visited.get(a.id) ?? 0) < (u ? 3 : 1),
              )
              const next = list.find((a) => !visited.has(a.id)) ?? list[0]
              if (next) chain(last, next, n + 1)
            })
        }
        chain(p, target, 0)
      }
      if (r === 2) {
        const group = this.closest(p)
        for (const j of seq(u ? 4 : 2)) {
          const origin = offset(p, 28, Math.PI + j * 0.95)
          this.fx(origin, 2, 'orb', 9, 0.26)
          bolt((e) => strike(e, u ? 0.3 : 0.55), group[j % group.length] ?? target, origin)
        }
        if (u && c.n % 3 === 0) {
          const to = offset(p, 750, angle(p, q))
          ray(p, to)
          for (const e of group) if (swept(e, p, to) <= 10) strike(e, 0.75)
        }
      }
    }
    if (i === 3) {
      if (r === 0) {
        for (let j = 1; j <= 6; j++)
          this.later(j * 0.5, () => zone(q, u ? 60 + (28 * j) / 6 : 60, u ? 0.22 : 0.2))
        this.fx(q, 3, 'zone', 60, 3)
        if (u)
          this.later(3, () => {
            const dots = seq(3).map((j) => offset(q, 54, (j * tau) / 3))
            for (const a of dots) this.fx(a, 3, 'zone', 36, 1.5)
            for (let j = 1; j <= 3; j++)
              this.later(0.5 * j, () => {
                for (const e of this.mobs)
                  if (e.hp > 0 && dots.some((d) => dist(d, e) <= 36)) strike(e, 0.15)
              })
          })
      } else {
        const group = this.closest(p),
          infected = new Set<number>()
        const apply = (e: Mob, gen = 0) => {
          if (r === 2 && u && gen < 2 && !infected.has(e.id)) {
            infected.add(e.id)
            const spread = () => {
              for (const a of this.closest(e)
                .filter((x) => !infected.has(x.id) && dist(x, e) <= 110)
                .slice(0, 2))
                bolt((v) => apply(v, gen + 1), a, e)
            }
            e.spores.push(spread)
            this.later(1.501, () => (e.spores = e.spores.filter((f) => f !== spread)))
          }
          strike(e, r < 0 ? 0.5 : u ? 0.2 : r === 1 ? 0.18 : 0.16)
          if (r === 1 && u) {
            const doses = (e.doses[c.slot] ?? []).filter((x) => this.time - x < 4)
            doses.push(this.time)
            if (doses.length >= 6) {
              strike(e, 0.6)
              doses.splice(0, 3)
            }
            e.doses[c.slot] = doses
          }
          for (const j of [1, 2, 3])
            this.later(0.5 * j, () => strike(e, r < 0 ? 0.2 : r === 1 ? 0.08 : u ? 0.07 : 0.06))
        }
        if (r < 0) bolt((e) => apply(e))
        if (r === 1) for (const j of [0, 1, 2]) this.later(j * 0.1, () => bolt((e) => apply(e)))
        if (r === 2) for (const j of [0, 1, 2]) bolt((e) => apply(e), group[j % group.length] ?? target)
      }
    }
    if (i === 4) {
      if (r < 1) {
        const count = r < 0 ? 1 : u ? 6 : 3
        for (const j of seq(count))
          this.later(j * 0.045, () => bolt((e) => strike(e, r < 0 ? 1 : u ? 0.32 : 0.54)))
      } else if (r === 1) {
        for (let j = 0; j < 4; j++) this.later(j * 0.12, () => zone(q, u ? 84 : 60, u ? 0.38 : 0.31))
      } else {
        const dir = angle(p, q)
        this.shoot(p, target, i, (e) => strike(e, 1.15), dir, 16)
        if (u)
          this.later(0.24, () =>
            this.shoot(offset(p, 155, dir), target, i, (e) => strike(e, 0.8), dir + Math.PI, 20),
          )
      }
    }
    if (i === 5) {
      const dir = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][this.face]!
      const count = r === 0 ? (u ? 7 : 3) : r === 1 ? 9 : 1
      const length = r === 2 ? (u ? 400 : 310) : r === 1 ? (u ? 138 : 104) : u ? 162 : 116
      const seen = new Set<number>()
      const targets = this.targets()
      for (const j of seq(count)) {
        const theta = dir + (j - (count - 1) / 2) * (r === 1 ? 0.32 : 0.24)
        const to = offset(p, length, theta)
        this.fx(p, i, 'thorn', r === 1 ? 5 : 9, 0.22, { to })
        for (const e of targets) {
          if (seen.has(e.id) || swept(e, p, to) > (r === 1 ? 24 : u ? 26 : 16)) continue
          seen.add(e.id)
          strike(e, r < 0 ? 1 : u ? 1.6 : 1.25)
        }
      }
    }
  }
  dense() {
    const list = this.closest(this.player)
    let best: Mob | undefined,
      score = 0
    for (const e of list) {
      const v = list.filter((a) => dist(a, e) <= 64).length
      if (v > score) {
        best = e
        score = v
      }
    }
    return best
  }
  attack() {
    const starts = this.builds.map((b, i) => {
      if (!b || this.cool[i]! > this.time + 1e-7) return
      const list = this.closest(this.player),
        g = b.g,
        t = g.t,
        r = g.l > 2 ? g.route : -1
      let target: Mob | undefined = list[0]
      if (!target) return
      if ((r === 1 && (t === 0 || t === 1)) || (t === 3 && r === 0)) target = this.dense()
      if (t === 4 && r === 1) target = this.dense()
      if (t === 2 && r === 1) target = list.sort((a, b) => b.hp - a.hp)[0]
      if (
        target &&
        r === 2 &&
        t <= 1 &&
        dist(target, this.player) > (t === 0 ? (g.l === 4 ? 93 : 63) : g.l === 4 ? 110 : 92)
      )
        return
      if (!target) return
      const n = (this.rounds[i] = this.rounds[i]! + 1)
      const echo = this.travel >= 240 ? this.item('T5') : 0
      if (echo) this.travel = 0
      this.starSlots.add(i)
      const star = this.starSlots.size === 3 ? this.item('T6') : 0
      if (star) this.starSlots.clear()
      this.cool[i] = Math.round((this.time + b.interval) * 1e6) / 1e6
      const cast: Cast = { slot: i, b, n, visited: new Set(), echo, star }
      return { cast, target, repeats: 1 + b.extra.filter((p) => rand(this.run, 'battle') < p).length }
    })
    for (const a of starts) if (a) for (let j = 0; j < a.repeats; j++) this.cast(a.cast, a.target)
  }
  advance(dx: number, dy: number, safe = false) {
    if (this.over) return
    this.time = Math.floor((++this.tick * 1e6) / 60) / 1e6
    const p = this.player,
      before = at(p),
      m = Math.hypot(dx, dy)
    if (m > 0.08) {
      const speed =
        (137 * (1 + (this.boots > this.time ? 0.12 * this.item('H2') : 0))) / 60 / Math.max(1, m)
      p.x += dx * speed
      p.y += dy * speed
      bound(p)
    }
    const moved = dist(before, p)
    this.moving = moved > 0
    if (moved) {
      this.stride += moved
      this.travel = Math.min(240, this.travel + moved)
      const x = p.x - before.x,
        y = p.y - before.y,
        diff = Math.abs(x) - Math.abs(y)
      const horizontal =
        Math.abs(diff) <= 0.08 * Math.max(Math.abs(x), Math.abs(y))
          ? [1, 2].includes(this.face)
          : diff > 0
      this.face = horizontal ? (x > 0 ? 2 : 1) : y > 0 ? 0 : 3
    }
    this.cam = { x: clamp(p.x - 320, 0, 640), y: clamp(p.y - 172, 0, 344) }
    this.populate()
    this.incoming = 0
    this.visuals = this.visuals.filter((v) => v.end > this.time)
    for (const e of this.mobs) this.enemy(e)
    this.attack()
    const shots = this.shots
    this.shots = []
    for (const a of shots) if (this.advanceShot(a)) this.shots.push(a)
    const due = this.events.filter((e) => e.time <= this.time + 0.000001)
    this.events = this.events.filter((e) => e.time > this.time + 0.000001)
    due.sort((a, b) => a.time - b.time).forEach((e) => e.fn())
    this.zones = this.zones.filter((z) => z(this.time))
    for (const a of this.bonuses.sort(
      (a, b) => a.c.slot - b.c.slot || a.id.localeCompare(b.id, 'en', { numeric: true }),
    )) {
      if (a.e.hp <= 0) continue
      if (a.e.k !== 10) this.report.items[a.id] = (this.report.items[a.id] ?? 0) + Math.min(a.n, a.e.hp)
      this.damage(a.e, a.n, a.c)
    }
    this.bonuses = []
    this.deferred.forEach((f) => f())
    this.deferred = []
    this.mobs = this.mobs.filter((e) => e.hp > 0)
    this.bags = this.bags.filter((b) => {
      if (dist(b, p) > 48) return true
      const n = b.amount + 2 * this.item('B1')
      this.report.bagGold += n
      this.report.bags++
      this.boots = this.time + 4
      this.fx(b, 7, 'number', 0, 0.8, { text: '+' + n })
      return false
    })
    const touching = this.mobs.find(
      (e) => e.k !== 10 && !(e.k === 9 && e.wait > this.time) && dist(e, p) <= (e.k === 8 ? 36 : 19),
    )
    this.contact = touching ? this.contact + 1 : 0
    const contact = this.contact && this.contact % 6 === 0 ? 2 * this.risk : 0
    let special = 0
    if (this.incoming && this.time >= this.guard - 1e-6) {
      special = this.incoming * this.risk
      if (!this.armor && this.item('H1')) special = Math.max(1, special - 6 * this.item('H1'))
      this.armor = true
      this.guard = this.time + 0.4
    }
    if (contact + special > 0 && !safe) {
      this.hp -= contact + special
      this.hurt = this.time + 0.13
      if (!this.flower && this.hp > 0 && this.hp <= 50) {
        this.flower = true
        this.hp = Math.min(100, this.hp + 8 * this.item('H3'))
      }
    }
    this.win = this.boss ? this.boss.hp <= 0 : this.tick >= 3600
    this.over = this.win || this.hp <= 0
    if (this.hp <= 0 && !this.win) this.report.cause = special ? this.source : enemies[touching?.k ?? 0]!
    if (this.tick % 60 === 0 && this.hp > 0) this.hp = Math.min(100, this.hp + 1)
  }
  income() {
    return (
      this.report.boxGold +
      this.report.bagGold +
      this.report.kills * 2 +
      Math.floor(this.report.kills / 10) * 2 * this.item('B2')
    )
  }
  finish(profile: Profile, abandon = false) {
    const s = this.run,
      r = this.report
    if (
      !profile.active ||
      profile.active.id !== s.id ||
      profile.active.done !== s.done ||
      profile.active.phase !== 'fight' ||
      (!this.over && !abandon)
    )
      return
    profile.active = s
    r.time = this.time
    r.income = this.income()
    s.waves.push(r)
    if (!this.win) {
      end(profile, abandon ? '放弃' : '阵亡', Date.now())
      return
    }
    s.done++
    if (s.done === 10) {
      end(profile, '胜利', Date.now())
      return
    }
    r.interest = this.item('B4') ? Math.min(20, Math.floor(s.gold / 10)) : 0
    r.income += 20 + r.interest
    s.gold += r.income
    for (const id of r.free) {
      s.owned.push({ id, paid: 0, wave: s.done })
      if (gears[id]!.unique)
        s.stock.forEach((v, i) => {
          if (v === id) {
            s.locks[i] = false
            s.stock[i] = null
          }
        })
    }
    offer(s)
  }
}
