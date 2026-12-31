import { lit, legacyLit } from './talents.ts'
import { cameraAt, center, onMap, worldW, worldH, viewW, viewH } from './arena.ts'
import { casting, impacts, signature } from './sound.ts'
import { frostInterval, poisonRamp, venom, windCrash } from './growth.ts'
import { spellIndex } from './spell-index.ts'
import { wavePlan } from './waves.ts'
import { Nightfall } from './omens.ts'
import { Empress, baseCoreHP, coreKind } from './empress.ts'
import { channelRitual, type Ritual } from './boss-ritual.ts'
import {
  type Tier, antler, antlerHit, dominantTier, families, familyPool, monsterName, mushroomRadius, secondArrowDelay,
} from './monster-tiers.ts'
import { Encounter, type Field, resolveFields, leaveEmbers, moonHit } from './encounters.ts'
import {
  advanced,
  build,
  CAMPAIGN_HEALTH,
  WAVE_REWARD,
  MID_BOSS_REWARD,
  challenge,
  bossMaxHP,
  EMPRESS_HP,
  eliteChance,
  isBossWave,
  waveLimit,
  has,
  familiarCount,
  fireForm,
  iceForm,
  voltForm,
  poisonForm,
  windForm,
  shadowForm,
  type PoisonForm,
  type WindForm,
  type ShadowForm,
  crownStacks,
  BASE_HP,
  maxHealth,
  departureHealth,
  interestGold,
  lowBalanceReward,
  cfg,
  end,
  gears,
  own,
  rand,
  seq,
  shuffle,
  skill,
} from './state.ts'
import type { VoltForm, IceForm, FireForm, Build, Profile, Run, WaveStats } from './state.ts'
import { finishGuidance } from './tutorial.ts'
import { offer } from './prep.ts'
import { arrowAngles, bellRadius, prepareElite, pursuit, splitOffsets } from './elites.ts'

import { threats } from './threats.ts'
import { overlapsWitch, touchesWitch, witchHalfHeight, witchHalfWidth } from './witch-body.ts'
export { threats }
export type Point = { x: number; y: number }
export type Coin = Point & {
  box: boolean
  elite?: boolean
  pulled: boolean
  // Visual anchors only. Pickup, carry and the end-of-wave sweep always use x/y.
  born?: number
  source?: Point
  order?: number
  pull?: Point & { distance: number; time: number }
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const offset = (a: Point, r: number, t: number) => ({
  x: a.x + r * Math.cos(t),
  y: a.y + r * Math.sin(t),
})
const at = (p: Point) => ({ x: p.x, y: p.y })
// Candidates arrive nearest first. Keep the closer one on a tie.
const highestHealth = (list: Mob[]) =>
  list.reduce<Mob | undefined>((best, e) => !best || e.hp > best.hp ? e : best, undefined)
const tau = Math.PI * 2
const clamp = (v: number, l: number, h: number) => Math.min(h, Math.max(l, v))
function bound(p: Point, insetX = 10, insetY = 10) {
  p.x = clamp(p.x, insetX, worldW - insetX)
  p.y = clamp(p.y, insetY, worldH - insetY)
}
const step = (p: Point, b: Point, speed: number) => {
  const d = dist(p, b) || 1
  p.x += ((b.x - p.x) / d) * speed
  p.y += ((b.y - p.y) / d) * speed
  bound(p)
}
const bodyRadius = (e: Mob) => e.k === 8 ? 28 : e.k === 9 ? 7 : 11
function swept(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y,
    t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1)
  return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t)
}
export type Warning = Point & { cast?: string; phase?: number; end: number; start: number; theta: number; kind: string; length: number }

export function starHit(w: Warning, p: Point, margin = 0) {
  const r = dist(w, p)
  if (w.kind === '空冕') return r >= threats.crownInner - margin && r <= threats.crownOuter + margin
  const a = angle(w, p) - w.theta
  const x = Math.abs(r * Math.cos(a)), y = Math.abs(r * Math.sin(a))
  return Math.min(x, y) <= threats.starWidth + margin && Math.max(x, y) <= threats.starReach + margin
}
type Follow = Point & { kind: '连射' | '挑击'; start: number; end: number; theta: number; returnLength?: number }
export type Mob = Point & {
  tier: Tier
  core?: number
  lastContactTick?: number
  follow?: Follow
  elite: boolean
  ward?: number
  surgeUntil?: number
  id: number
  k: number
  hp: number
  max: number
  speed: number
  drop: boolean
  ready: number
  wait: number
  arrivingUntil?: number
  slow: number
  until: number
  freeze: number
  marks: Record<number, number>
  counts: Record<string, number>
  warn: Warning | null
  dash: { kind: string; length: number; theta: number; remaining: number; returning: boolean; struck: boolean } | null
  burn?: { cast: Cast; until: number }
  poison?: { layers: Cast[]; until: number }
  chill?: number
  erosion?: number
  spores: (() => void)[]
  chest: number
  expire: number
  flash: number
  born: number
  facing: number
  attackAt: number
  recoilAt: number
  release?: { kind: string; time: number; theta: number; phase: number }
}
type Cast = { slot: number; b: Build; n: number; round: number; volley?: boolean }
type Art = { spell?: number | undefined; poison?: PoisonForm; wind?: WindForm; shadow?: ShadowForm }
export type Fx = Point &
  Art & {
    volt?: VoltForm
    pulse?: number
    ice?: IceForm
    form?: FireForm
    theta?: number
    type: number
    field?: Field
    style: string
    r: number
    start: number
    end: number
    to?: Point
    text?: string
    popup?: { id: number; damage: number; crit: boolean; boss: boolean }
    gilded?: boolean
    echoWolf?: boolean
    tier?: Tier
  }
export type Missile = Point &
  Art & {
    form?: FireForm
    hostile?: 'moon' | 'star' | 'arrow'
    source?: string
    harm?: number
    target: Mob | null
    speed: number
    theta: number
    until: number
    t: number
    apply: (e: Mob) => void
    landing?: { distance: number; point: Point; burst: (p: Point) => void }
  }
export const PICKUP_RADIUS = 80
// Independent rolls keep loot and attack sequences stable across resumes.
export function bloodRoll(seed: number, wave: number, id: number) {
  let n = seed ^ Math.imul(wave, 0x17a9bd7) ^ Math.imul(id, 0x1a2e675)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export const MAX_HP = BASE_HP
export const FLINCH_COOLDOWN = 0.6
// Only direct hits roll for a critical strike and an elemental status.
// dot also covers instant ailment damage. Neither kind can trigger life steal.
type DamageOptions = { roll?: number; secondary?: boolean; cap?: number; dot?: boolean; windLoot?: boolean }
export class Battle {
  run: Run
  wave: number
  report: WaveStats
  tick = 0
  time = 0
  readonly maxHP: number
  hp: number
  player: Point = { ...center }
  cam = cameraAt(this.player)
  face = 2
  moving = false
  stride = 0
  mobs: Mob[] = []
  duration: number
  coins: Coin[] = []
  companions: (Point & {
    slot: number
    form: ShadowForm
    spell?: number | undefined
    quarry?: number
    running?: boolean
    kind: number
    index: number
    side: number
    reach: number
    strike: number
  })[] = []
  visuals: Fx[] = []
  collection?: { amount: number; last: number; pulse: number }
  siphon?: { amount: number; time: number }
  // The live client drains these after its fixed steps. Simulations need no audio context.
  cues?: Set<import('./sound.ts').Cue>
  shots: Missile[] = []
  schedule: { time: number; k: number; tier: Tier; phase: number; expires: number }[] = []
  events: { time: number; fn: () => void }[] = []
  uid = 0
  cool: number[]
  rounds: number[]
  private readonly drains: number[]
  private readonly received: number
  builds: (Build | null)[]
  boss: Mob | null = null
  readonly queen?: Empress
  second = false
  transformedAt = -Infinity
  ritual: Ritual | undefined
  lastRitual?: Ritual
  readonly blood: Point[] = []
  private readonly deathEffects: (() => void)[] = []
  private roseReady = 0
  private pactReady = 0
  private pursuitUntil = 0
  private firstWound = true
  barrier = 0
  private interval(b: Build) {
    return (this.frenzy ? b.frenzyInterval : b.interval) / (this.tick < this.pursuitUntil ? 1.08 : 1)
  }
  get frenzy() {
    return this.hp > 0 && this.hp < this.maxHP * 0.3 && !!this.item('G4')
  }
  private strongest = 0
  hurt = 0
  private lastClawTick = -Infinity
  flinchAt = -Infinity
  flinchSide = 1
  private incomingX = 0
  suffered?: { time: number; amount: number }
  incoming = 0
  source = ''
  over = false
  win = false
  travel = 0
  gear: Record<string, number> = {}
  private readonly practice: boolean
  private readonly coinDrops: number
  private readonly population: number
  private readonly aimingArchers = new Set<Mob>()
  private nextArcherAt = 0
  private readonly encounter = new Encounter()
  readonly omens: Nightfall
  fields: Field[] = []
  eliteDrops = 0
  get bossName() {
    return this.wave === 20 ? '星葬女皇' : '月蚀庭主'
  }
  log?: import('./combat-log.ts').CombatLog
  constructor(run: Run) {
    this.practice = !!run.guide
    this.run = structuredClone(run)
    this.cool = run.slots.map(() => 0)
    this.rounds = run.slots.map(() => 0)
    this.drains = run.slots.map(() => 0)
    this.maxHP = maxHealth(run)
    this.hp = departureHealth(run)
    if (lit(run,0,8)) this.barrier = this.maxHP / 4
    this.wave = run.done + 1
    const bossDrill = this.practice && this.wave === 3
    const table = wavePlan(this.wave, this.practice)
    this.duration = isBossWave(this.wave) || bossDrill ? Infinity : table.duration
    this.omens = new Nightfall(this.wave, this.duration, run.seed)
    this.coinDrops = table.coinDrops
    this.population = table.population
    run.slots.forEach((g, slot) => {
      if (g)
        for (let i = 0; i < familiarCount(g); i++)
          this.companions.push({
            ...this.player,
            form: shadowForm(g),
            spell: spellIndex(g),
            kind: g.route,
            slot,
            index: i,
            side: 1,
            reach: 0,
            strike: 0,
          })
    })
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
      bonusGold: 0,
      clearGold: 0,
      ...(run.departureGold ? {departureGold:run.departureGold} : {}),
      missed: 0,
      income: 0,
      slots: run.slots.map((g) => (g ? skill(g) + ' #' + g.id : '空槽')),
      damage: run.slots.map(() => 0),
      boss: run.slots.map(() => 0),
      cause: '',
      mobGold: 0,
      boxGold: 0,
      interest: 0,
      spins: 0,
      fusions: 0,
      prepMs: 0,
    }
    this.builds = run.slots.map((g) => (g ? build(run, g) : null))
    this.received = this.builds.find((b) => b)?.received ?? 1
    for (const id of Object.keys(gears)) this.gear[id] = own(run, id)
    if (isBossWave(this.wave) || bossDrill) {
      this.boss = this.spawn(8, { x: center.x + 200, y: center.y })
      this.boss.ready = bossDrill ? 2 : 1.25
      if (this.wave === 20) this.queen = new Empress(this)
      return
    }
    if (this.wave === 18)
      for (const at of [7, 17, 27]) this.later(at, () => this.encounter.omen(this))
    const pool = shuffle(
      this.run,
      'mob',
      cfg.enemies.flatMap((e, k) => familyPool(k, this.wave, table.spawn[e.id]!)),
    )
    const breaks = [0, 14, 26, 42, 56].map((t) => (t * this.duration) / 60)
    table.peaks.forEach((n, phase) =>
      seq(n).forEach((i) => {
        const time = breaks[phase]! + (i * (breaks[phase + 1]! - breaks[phase]!)) / n
        this.schedule.push({ time, ...pool.pop()!, phase, expires: time + 2 })
      }),
    )
    const spawns = table.chests
    for (let i = 0; i < spawns; i++) {
      const time = (this.duration * (i + 0.32 + rand(this.run, 'chest') * 0.003)) / spawns
      for (let j = 0; j < (has(this.run, 'E2') ? 2 : 1); j++)
        this.schedule.push({ time, k: 10, tier: 0, phase: 0, expires: time + 2 })
    }
    this.schedule.sort((a, b) => a.time - b.time)
    this.populate()
  }
  item(id: string) {
    return this.gear[id] ?? 0
  }
  visible(e: Point) {
    return e.x >= this.cam.x && e.x < this.cam.x + viewW && e.y >= this.cam.y && e.y < this.cam.y + viewH
  }
  private available(e: Mob) {
    return e.hp > 0 && !(e.k === 8 && this.queen && this.time < this.queen.lockedUntil)
  }
  targets() {
    return this.mobs.filter((e) => this.available(e) && this.visible(e))
  }
  near(p: Point, range: number) {
    return this.mobs.filter((e) => this.available(e) && dist(e, p) <= range)
  }
  private focusCore(e: Mob) {
    return e.k === coreKind && dist(this.player,e) <= 95
  }
  closest(p: Point, list = this.targets()) {
    const range = (e: Mob) => {
      const d = dist(p, e)
      return p === this.player && this.focusCore(e) ? d - 96 : d
    }
    return list.sort((a, b) => range(a) - range(b) || a.id - b.id)
  }
  spawn(k: number, p: Point, drop = k < 8 && !isBossWave(this.wave), rank: Tier = dominantTier(this.wave)) {
    const rule = challenge(this.run.difficulty)
    const chance = eliteChance(this.run, this.wave)
    const elite = (k < 8 || k === 9) && chance > 0 && rand(this.run, 'elite', 1000) < chance * 10
    const tier = k < 8 || k === 9 ? rank : 0
    const def = families[k]?.[tier]
    const campaign = this.run.mode === 'campaign' ? CAMPAIGN_HEALTH * rule.healthMultiplier : 1
    // Only treasure has wave-dependent durability. Enemy ranks have fixed data.
    const hp = k === 8
      ? bossMaxHP(this.run, this.wave)
      : k === coreKind ? Math.round(this.boss!.max * baseCoreHP / EMPRESS_HP)
      : k === 10 ? (this.item('B1') ? 1 : 16 + (this.wave - 1) * 4) : def!.hp * campaign * (elite ? 2 : 1)
    const roll = k === 10 ? rand(this.run, 'chest') : 0
    const e: Mob = {
      ...at(p),
      k,
      tier,
      elite,
      hp,
      max: hp,
      id: ++this.uid,
      speed: def?.speed ?? (k === 8 ? cfg.boss.speed : 0),
      drop,
      ready: 0,
      wait: k === 9 ? this.time + 0.5 : 0,
      slow: 0,
      until: 0,
      freeze: 0,
      marks: {},
      counts: {},
      warn: null,
      dash: null,
      spores: [],
      chest: roll < 55 ? 0 : roll < 80 ? 1 : roll < 90 ? 2 : 3,
      expire: k === 10 ? this.time + 15 : Infinity,
      flash: 0,
      born: this.time,
      facing: p.x > this.player.x ? -1 : 1,
      attackAt: -Infinity,
      recoilAt: -Infinity,
    }
    prepareElite(e)
    bound(e)
    this.mobs.push(e)
    return e
  }
  capacity() {
    return this.mobs.filter((e) => e.hp > 0 && e.k !== 8 && e.k < 10).length < 150
  }
  place(k: number, tier: Tier = dominantTier(this.wave)) {
    if (k !== 10 && !this.capacity()) return false
    // Pick a random legal edge per arrival. No scripted flanks, walls or lanes.
    const sides: number[] = []
    if (this.cam.x >= 30) sides.push(0)
    if (this.cam.y >= 30) sides.push(1)
    if (this.cam.x + viewW <= worldW - 30) sides.push(2)
    if (this.cam.y + viewH <= worldH - 30) sides.push(3)
    const chestDistance = !this.practice && this.wave <= 2 ? 104 : 128
    for (let i = 0; i < 8; i++) {
      const edge = k === 10 ? 0 : sides[rand(this.run, 'mob', sides.length)]!
      const p =
        k === 10
          ? offset(this.player, chestDistance, (rand(this.run, 'chest', 360) * tau) / 360)
          : {
              x: this.cam.x + (edge === 0 ? -20 : edge === 2 ? viewW + 20 : rand(this.run, 'mob', viewW)),
              y: this.cam.y + (edge === 1 ? -20 : edge === 3 ? viewH + 20 : rand(this.run, 'mob', viewH)),
            }
      if (!onMap(p, 10) || this.mobs.some((e) => dist(e, p) < 20))
        continue
      if (
        k === 10
          ? !this.visible(p) || this.mobs.some((e) => e.warn && dist(p, e.warn) < 70)
          : dist(this.player, p) < 150
      )
        continue
      this.spawn(k, p, undefined, tier)
      return true
    }
    return false
  }
  populate() {
    // Boss rooms have no ambient spawner. Only a completed cast can create guards.
    if (this.boss) return
    while (this.schedule.length && this.schedule[0]!.time <= this.time) {
      const a = this.schedule.shift()!
      if (this.time >= (this.duration * 56) / 60 || this.time > a.expires) continue
      if (!this.place(a.k, a.tier)) {
        a.time += 0.25
        this.schedule.push(a)
        this.schedule.sort((x, y) => x.time - y.time)
      }
    }
  }
  fx(p: Point, type: number, style: string, r: number, duration = 0.22, other: Partial<Fx> = {}) {
    if (this.visuals.length >= 380) return
    const effect = {
      ...at(p),
      type,
      style,
      r,
      start: this.time,
      end: this.time + duration,
      ...other,
    }
    this.visuals.push(effect)
    return effect
  }
  later(delay: number, fn: () => void) {
    this.events.push({ time: this.time + delay, fn })
  }
  hurtBy(n: number, cause: string, impulseX = 0) {
    this.log?.incomingHit(cause,n)
    this.incoming += n
    if (n > this.strongest) {
      this.strongest = n
      this.incomingX = impulseX
      this.source = cause
    }
  }
  warn(e: Mob, kind: string, delay: number, length = 0, theta = angle(e, this.player)) {
    if (e.k === 4) {
      if (this.time + 1e-7 < this.nextArcherAt) return
      // A kill can interrupt a draw. Check the reserved slots, not the entire wave.
      for (const bow of this.aimingArchers)
        if (bow.hp <= 0 || !bow.warn) this.aimingArchers.delete(bow)
      if (this.aimingArchers.size >= threats.archerLimit) return
      this.aimingArchers.add(e)
      this.nextArcherAt = this.time + threats.archerSpacing
    }
    const p = ['落月', '缺月', '空冕', '星裁'].includes(kind) ? this.player : e
    if (kind === '缺月') theta = angle(p, center)
    if (e.k === 8 || this.visible(e)) this.cues?.add(e.k === 8 ? 'royalWarn' : e.elite ? 'eliteWarn' : 'warn')
    e.warn = { ...at(p), phase: this.second ? 2 : 1, kind, start: this.time, end: this.time + delay, length, theta }
  }
  private shootArrows(e: Mob, origin: Point & { theta: number }) {
    const angles = arrowAngles(origin.theta, e.elite, e.tier)
    this.cues?.add('bow')
    this.fx(origin, 6, 'loose', 20, 0.22, { theta: origin.theta, tier: e.tier })
    for (const theta of angles)
      this.shots.push({
        ...at(origin),
        theta,
        until: this.time + 3,
        t: 6,
        hostile: 'arrow',
        source: monsterName(e),
        harm: angles.length > 1 ? threats.fanDamage : threats.boltDamage,
        speed: threats.boltSpeed,
        target: null,
        apply: () => {},
      })
  }

  // Owned by the caster rather than a detached timer. A kill interrupts the
  // follow-up and a freeze pauses both the warning and the release pose.
  private followThrough(e: Mob, follow: Follow) {
    const now = this.time
    if (e.freeze > now) {
      follow.start += 1 / 60
      follow.end += 1 / 60
      if (e.release) e.release.time += 1 / 60
      return
    }
    if (now + 1e-7 < follow.end) return
    delete e.follow
    if (follow.kind === '连射') {
      this.shootArrows(e, follow)
      if (e.release) e.release.time = now - secondArrowDelay
      return
    }
    if (e.release) e.release.time = now - antler.delay
    if (overlapsWitch(this.player, (part, r) => antlerHit(follow, e.tier, part, r)))
      this.hurtBy(50, monsterName(e) + ' · 挑击', this.player.x - follow.x)
    this.cues?.add('lunge')
    this.fx(follow, 6, 'antler', antler.reach, 0.26, { theta: follow.theta, tier: e.tier })
    if (follow.returnLength && this.visible(e)) {
      this.warn(e, '折返', 0.9, follow.returnLength, follow.theta + Math.PI)
    } else {
      e.wait = now + 0.24
      e.ready = e.wait + 5
    }
  }

  enemy(e: Mob) {
    const now = this.time,
      p = this.player,
      d = dist(e, p),
      k = e.k
    if (e.hp <= 0) return
    if (k === coreKind || (k === 8 && this.queen && now < this.queen.lockedUntil)) return
    if (k === 8 && !this.queen && this.ritual) return channelRitual(this, this.ritual)
    if (e.follow) return this.followThrough(e, e.follow)
    if (e.freeze > now) {
      if (e.warn) {
        e.warn.start += 1 / 60
        e.warn.end += 1 / 60
      }
      return
    }
    if (e.wait > now) return
    if (k === 10) {
      if (now >= e.expire) e.hp = 0
      return
    }
    // Visual cues follow the simulation clock and never schedule damage.
    if (!e.warn && !e.dash) {
      if (Math.abs(p.x - e.x) > 2 && now - e.attackAt > 0.45) e.facing = p.x > e.x ? 1 : -1
      if (d <= 35 && now - e.attackAt > 0.74 && (k <= 2 || k === 6 || k === 9))
        e.attackAt = now
      if (
        k === 7 && now - e.attackAt > 2.7 &&
        this.mobs.some((o) => (o.k < 7 || o.k === 9) && o.hp > 0 && dist(e, o) <= bellRadius(e))
      )
        e.attackAt = now
    }
    if (e.dash) {
      const a = e.dash,
        from = at(e),
        len = Math.min(a.remaining, (k === 8 ? 300 : 320) / 60)
      Object.assign(e, offset(e, len, a.theta))
      bound(e)
      a.remaining -= len
      if (!a.struck && touchesWitch(p, e, k === 8 ? threats.bossCharge : threats.charge, from)) {
        a.struck = true
        this.hurtBy(k === 8 ? 90 : 70, k === 8 ? '月蚀庭主 · 穿庭' : monsterName(e), Math.cos(a.theta))
      }
      if (a.remaining < 0.0001 || dist(from, e) < len - 0.001) {
        e.release = { kind: a.kind, time: now, theta: a.theta, phase: this.second ? 2 : 1 }
        this.fx(e, 6, 'brake', 0, 0.32, { pulse: k, theta: a.theta })
        e.dash = null
        const covered = a.length - a.remaining - len + dist(from, e)
        if (k === 3 && e.tier > 0) {
          e.follow = { ...at(e), kind: '挑击', theta: a.theta, start: now, end: now + antler.delay }
          if (e.elite && a.kind === '冲锋' && covered >= 20) e.follow.returnLength = covered
          return
        }
        if (k === 8 && !a.returning && a.kind !== '穿庭·返') this.encounter.afterDash(this, e, a.theta)
        if (a.returning && covered >= 20) this.warn(e, '折返', 0.9, covered, a.theta + Math.PI)
        else if (k === 3 && e.elite && a.kind === '冲锋' && covered >= 20 && this.visible(e))
          this.warn(e, '折返', 0.9, covered, a.theta + Math.PI)
        else {
          e.wait = now + (k === 8 ? 0 : 0.6)
          e.ready = e.wait + (k !== 8 ? 5 : this.practice ? 2.5 : this.second ? 1.08 : 1.35)
        }
      }
      return
    }
    if (e.warn) {
      const w = e.warn
      if (w.end > now + 1e-7) return
      e.warn = null
      e.release = { kind: w.kind, time: now, theta: w.theta, phase: w.phase ?? 1 }
      if (w.length) {
        this.cues?.add('lunge')
        e.dash = { kind: w.kind, length: w.length, theta: w.theta, remaining: w.length, returning: w.kind === '穿庭·返', struck: false }
      } else if (k === 4) {
        this.aimingArchers.delete(e)
        this.shootArrows(e, w)
        if (e.tier === 1 && !e.elite)
          e.follow = { ...at(w), kind: '连射', theta: w.theta, start: now, end: now + secondArrowDelay }
        e.ready = now + (this.run.difficulty >= 4 ? threats.lateArcherCooldown : threats.archerCooldown)
      } else if (k === 5) {
        const radius = mushroomRadius(e.tier)
        if (touchesWitch(p, w, radius)) this.hurtBy(90, monsterName(e), p.x - w.x)
        this.cues?.add('quake')
        this.cues?.add('kill')
        this.fx(w, 6, 'bloom', radius, 0.46, { tier: e.tier })
        if (e.elite) leaveEmbers(this, w, monsterName(e))
        e.hp = 0
      } else if (w.cast) {
        // The matching fields own both the warning geometry and the hit.
        e.ready = Math.max(e.ready, now + 1.05)
      } else if (w.kind === '空冕' || w.kind === '星裁') {
        if (overlapsWitch(p, (part, r) => starHit(w, part, r))) this.hurtBy(120, this.bossName + ' · ' + w.kind)
        this.cues?.add('quake')
        this.fx(w, 6, w.kind, threats.starReach, 0.46, { theta: w.theta, pulse: e.release.phase })
        e.ready = now + (this.second ? 1.05 : 1.25)
      } else {
        if (overlapsWitch(p, (part, r) => moonHit(w, part, r))) this.hurtBy(120, '月蚀庭主 · ' + w.kind)
        this.cues?.add('quake')
        this.fx(
          w,
          6,
          w.kind === '落月' ? 'moon' : 'crescent',
          w.kind === '落月' ? threats.moon : threats.outer,
          0.46,
          { theta: w.theta },
        )
        e.ready = now + (this.practice ? 2.5 : 1.45)
      }
      return
    }
    if (k === 4 && d <= threats.archerRange && this.visible(e)) {
      if (e.ready <= now + 1e-7) this.warn(e, '瞄准', threats.aimSeconds)
      return
    }
    if (e.ready <= now && this.visible(e)) {
      if (k === 3 && d >= 80 && d <= 190) return this.warn(e, '冲锋', 0.9, 200)
      if (k === 5 && d <= 58) return this.warn(e, '自爆', 1.1)
      if (k === 8 && (this.practice || now >= this.transformedAt + 1.25))
        return this.encounter.open(this, e)
    }
    // Rejoin the visible arena after a long kite. Never start a cast from off-screen.
    if (k === 8 && !this.visible(e)) {
      step(e, p, Math.min(d, 175 / 60))
      return
    }
    const haste = k !== 7 && k !== 8 && this.mobs.some((o) => o.k === 7 && o.hp > 0 && dist(e, o) <= bellRadius(o))
    const hasteAura = k < 8 && this.queen?.active(0) ? 1.2 : 1
    const speed = (hasteAura * e.speed * pursuit(e, d, now, haste) * (1 - this.slowAmount(e))) / 60
    step(e, p, Math.min(d, speed))
  }
  private slowAmount(e: Mob) {
    // Innate slows never extend a stronger chill beyond its own expiration.
    return Math.max(e.until > this.time ? e.slow : 0, e.marks[1]! > this.time ? e.chill ?? 0 : 0)
  }
  slow(e: Mob, n: number, duration: number) {
    if (e.k === 10) return
    if (e.until <= this.time) e.slow = 0
    e.slow = Math.max(e.slow, e.k === 8 ? n / 2 : n)
    e.until = Math.max(e.until, this.time + duration)
  }
  private heal(amount: number, kind: string) {
    if (this.hp <= 0) return
    const prior = this.hp
    this.hp = Math.min(this.maxHP, this.hp + amount)
    this.log?.heal(kind,amount,this.hp-prior)
  }
  private leech(c: Cast, loss: number) {
    if (loss <= 0 || this.hp <= 0) return
    const before = this.hp
    if (legacyLit(this.run,0,5) && this.tick >= this.pactReady) {
      const amount = this.maxHP * 0.02
      if (legacyLit(this.run,0,9)) this.barrier = Math.min(this.maxHP * 0.1, this.barrier + Math.max(0, this.hp + amount - this.maxHP))
      if (this.hp < this.maxHP || legacyLit(this.run,0,9)) {
        this.heal(amount,'天赋')
        this.pactReady = this.tick + (legacyLit(this.run,0,8) ? 90 : 120)
      }
    }
    if (this.hp === this.maxHP && before === this.maxHP) return
    if (this.hp < this.maxHP && c.b.leech && this.tick >= this.drains[c.slot]!) {
      this.heal(this.maxHP * c.b.leech,'吸血词条')
      this.drains[c.slot] = this.tick + 60
    }
    if (this.hp < this.maxHP && this.item('H2') && this.tick >= this.roseReady) {
      this.heal(this.maxHP * 0.01,'饮血蔷薇')
      this.roseReady = this.tick + 15
    }
    if (this.hp === before) return
    const prior = this.siphon && this.time - this.siphon.time < 0.25 ? this.siphon.amount : 0
    this.siphon = { amount: prior + this.hp - before, time: this.time }
  }
  damage(e: Mob, amount: number, c: Cast, { roll, secondary, cap, dot, windLoot = false }: DamageOptions = {}) {
    if (!this.available(e)) return
    const t = c.b.g.t
    const count = this.item('T3') ? Object.values(e.marks).filter((v) => v > this.time).length : 0
    const amp = 1 + (e.marks[5]! > this.time ? e.erosion ?? 0.2 : 0) + count * 0.3
    const b = c.b
    const crit = roll !== undefined && (roll < Math.round(b.crit * 10000) || (e.hp === e.max && legacyLit(this.run,0,4)))
    if (crit) amount *= b.mult
    const conditional =
      (1 + b.wounded * (1 - this.hp / this.maxHP)) *
      (this.hp === this.maxHP ? 1 + b.full : 1) *
      (e.hp < e.max * 0.3 ? 1 + b.execute : e.hp > e.max * 0.7 ? 1 + b.high : 1)
    const queen = e.k === 8 ? this.queen : undefined
    const attempted = Math.min(cap ?? Infinity, amount * amp * conditional) * (queen?.incoming(this.time) ?? 1)
    const absorbed = Math.min(e.ward ?? 0, attempted)
    if (absorbed) e.ward = e.ward! - absorbed
    const loss = Math.min(Math.max(0, e.hp - (queen?.remainingFloor ?? 0)), attempted - absorbed)
    const n = loss + absorbed,
      r = this.report,
      i = c.slot
    e.hp -= loss
    this.cues?.add(spellIndex(c.b.g) === undefined ? 'hit' : impacts[t]!)
    if (crit) this.cues?.add('critical')
    e.flash = this.time + 0.065
    if (e.k === 8 && this.time - e.recoilAt >= 0.85) e.recoilAt = this.time
    if (e.k !== 10) {
      this.log?.hit(i, !!dot, crit, n, attempted, e.hp <= 0 && e.k !== coreKind)
      r.damage[i]! += n
      r.best = Math.max(n, r.best)
    } else r.boxDamage += n
    if (e.k === 8) r.boss[i]! += n
    const numberAt = secondary ? { x: e.x + 20, y: e.y + 10 } : e
    this.fx(numberAt, t, 'number', 0, 0.44, {
      text: String(Math.max(1, Math.round(n))),
      popup: { id: e.id, damage: n, crit, boss: e.k === 8 },
      ...(t === 2 && c.b.g.route === 3 ? { volt: voltForm(c.b.g) } : {}),
    })
    if (queen) {
      if (this.log && e.hp <= e.max / 2 && e.hp + loss > e.max / 2) this.log.bossHalf = this.time
      if (e.hp > 0 && e.hp <= queen.remainingFloor) {
        queen.transition(this)
        this.encounter.transition()
      }
    } else if (e.k === 8 && e.hp > 0 && e.hp <= e.max / 2 && !this.second) {
      this.second = true
      if (this.log) this.log.bossHalf = this.time
      this.encounter.transition()
      this.cues?.add('eclipse')
      this.transformedAt = e.warn || e.dash || this.ritual ? Infinity : this.time
    }
    if (e.k !== 10 && !dot) this.leech(c, loss)
    if (e.hp > 0) return
    if (e.k === coreKind) return this.queen!.breakCore(this,e)
    if (crit && e.k !== 10 && legacyLit(this.run,0,7)) this.pursuitUntil = this.tick + 180
    if (e.k !== 8) {
      this.cues?.add(e.k === 10 ? 'chest' : e.elite ? 'eliteBreak' : 'kill')
      this.fx(e, 6, 'death', e.k === 9 ? 21 : 34, e.k === 10 ? 0.32 : 0.56, {
        pulse: e.k,
        tier: e.tier,
        theta: e.facing,
        gilded: !!e.elite,
      })
    }
    this.fx(e, t, 'burst', 19, 0.28)
    if (e.k === 10) {
      r.boxes++
      r.boxKinds[e.chest]!++
      let amount = [5, 10, 15, 20 + rand(this.run, 'loot', 11)][e.chest]!
      if (this.item('B1')) {
        // Keep old save units. A half-tenth (5%) is exact, including across waves.
        const tenths = this.run.compassTenths + amount * 3.5
        amount += Math.floor(tenths / 10)
        this.run.compassTenths = tenths % 10
      }
      for (let i = 0; i < amount; i++) {
        const coin = offset(e, 5 * Math.sqrt(i), i * 2.4)
        bound(coin)
        this.coins.push({ ...coin, box: true, pulled: false, born: this.time, order: i, source: at(e) })
      }
      return
    }
    if (e.k === 8) return
    if (e.drop) r.kills++
    else r.children++
    // Evenly space whole coins across kills, starting with a guaranteed first drop.
    // Split enemies share the same cadence. Chest loot and boss summons stay separate.
    if (e.elite && !this.boss && this.eliteDrops < 15) {
      for (let i = 0; i < 3; i++) {
        const coin = offset(e, 9, (tau * i) / 3)
        bound(coin)
        this.coins.push({ ...coin, box: false, elite: true, pulled: windLoot, born: this.time, order: i, source: at(e) })
      }
      this.eliteDrops += 3
    }
    const kills = r.kills + r.children
    if (!this.boss && ((kills - 1) * this.coinDrops) % this.population < this.coinDrops) {
      this.coins.push({ ...at(e), box: false, pulled: windLoot, born: this.time })
    }
    if (e.k === 6) {
      const offsets = splitOffsets(e.elite, e.tier)
      const spread = offsets.at(-1)!
      const x = clamp(e.x, 10 + spread, worldW - 10 - spread)
      for (const dx of offsets) {
        if (!this.capacity()) break
        this.spawn(9, { x: x + dx, y: e.y }, false, e.tier)
      }
    }
    // Fire and poison can kill the next carrier immediately. Drain newly
    // appended effects in order, without recursing through an entire wave.
    if (e.spores.length) {
      const queue = this.deathEffects
      const running = queue.length > 0
      e.spores.forEach(fn => queue.push(fn))
      if (!running) {
        for (const effect of queue) effect()
        queue.length = 0
      }
    }
  }
  // All matching sources share the target's cooldown. A miss spends nothing.
  private applyStatus(e: Mob, c: Cast, spread = false) {
    const t = c.b.g.t, { status, statusChance } = c.b
    const now = this.time, key = 'status' + t
    if (e.k === 10 || !this.available(e)) return
    if ((e.counts[key] ?? 0) > now + 1e-6) return 'cooldown'
    if (!spread && rand(this.run, 'proc', 10000) >= Math.round(statusChance * 10000)) return
    const duration = t === 2 && e.elite ? status.duration / 2 : status.duration
    const after = t === 1 || t === 2 || t === 4
    e.counts[key] = now + status.cooldown + (after ? duration : 0)
    // Wind is instantaneous. Its mark lasts through the cooldown for other effects.
    if (this.log) this.log.slots[c.slot]!.status++
    e.marks[t] = now + (duration || status.cooldown)
    // Register on-death effects before the hit, including a lethal first hit.
    if (t === 0 && this.item('F1')) e.spores[0] = () => {
      if (e.marks[0]! > this.time) this.blast(e, c, 48, 0.7, true)
    }
    if (t === 3) {
      const firstTick = this.preparePoison(e, c, !spread)
      if (!spread) return firstTick
      firstTick()
    }
    if (t === 1) e.chill = status.strength * (e.k === 8 ? 0.5 : e.elite ? 0.7 : 1)
    if (t === 2 && e.k !== 8) e.freeze = e.marks[t]
    if (t === 5) e.erosion = status.strength
    return 'applied'
  }
  private frost(e: Mob, c: Cast) {
    const until = e.marks[1]!
    const pulse = () => {
      if (e.hp <= 0 || e.marks[1] !== until || this.time + 1e-6 >= until) return
      this.damage(e, c.n * c.b.status.attackRatio, c, { dot: true })
      if (e.hp > 0 && this.time + frostInterval + 1e-6 < until) this.later(frostInterval, pulse)
    }
    pulse()
  }
  private thunderheart(origin: Mob, c: Cast) {
    let from = origin
    const struck = new Set([origin])
    for (let i = 0; i < 3; i++) {
      const candidates = this.near(from, 110).filter(f => f.k !== 10 && !struck.has(f))
      const next = this.closest(from, candidates)[0]
      if (!next) {
        if (!i && origin.hp > 0) {
          this.fx(offset(origin, 155, -1.62), 2, 'ray', 5, 0.25, { to: at(origin), volt: 'bolt' })
          this.damage(origin, 2 * c.n, c, { dot: true })
        }
        return
      }
      struck.add(next)
      this.fx(from, 2, 'ray', 2, 0.21, { to: at(next), volt: 'chain', pulse: i + 1 })
      this.damage(next, 1.5 * c.n, c, { dot: true })
      from = next
    }
  }
  private knockback(e: Mob, c: Cast) {
    const { strength, attackRatio, collision } = c.b.status
    const damage = c.n * attackRatio
    const crash = damage * collision
    if (e.k === 8 || e.k === coreKind) {
      this.damage(e, crash * windCrash.impact, c, { dot: true })
      return
    }
    const from = at(e)
    const theta = angle(this.player, e)
    const dest = offset(e, strength * (e.elite ? 0.5 : 1), theta)
    const wall = dest.x <= 10 || dest.x >= worldW - 10 || dest.y <= 10 || dest.y >= worldH - 10
    bound(dest)
    Object.assign(e, dest)
    // Sweep the actual, clipped displacement. Only the pushed enemy moves.
    const radius = bodyRadius(e)
    const struck = this.closest(from, this.mobs.filter(f =>
      f !== e && f.hp > 0 && f.k !== 10 &&
      swept(f, from, dest) <= radius + bodyRadius(f),
    )).slice(0, windCrash.targets)
    const impact = (struck.length ? windCrash.impact : 0) + (wall ? windCrash.wall : 0)
    this.fx(dest, 4, 'impact', impact ? 20 : 10, 0.18, { theta, to: from })
    if (!impact) {
      this.damage(e, damage * windCrash.pressure, c, { dot: true })
      return
    }
    const options = { dot: true, windLoot: !!this.item('F5') }
    this.damage(e, crash * impact, c, options)
    for (const other of struck) this.damage(other, crash, c, options)
  }
  dot(e: Mob, c: Cast, t: number, primary = true) {
    const until = this.time + c.b.status.duration
    e.marks[t] = until
    if (t === 0) {
      // First burn at t=0, then 1 and 2. Refresh the owner and expiry, never
      // reset the clock or pay a second instant tick on an active burn.
      if (e.burn && e.burn.until > this.time + 1e-6) {
        e.burn.cast = c
        e.burn.until = until
        return
      }
      const burn = { cast: c, until }
      e.burn = burn
      const tick = () => {
        if (e.burn !== burn) return
        if (e.hp <= 0 || burn.until <= this.time + 1e-6) {
          delete e.burn
          return
        }
        const { cast } = burn, { strength, attackRatio, cap } = cast.b.status
        const amount = cast.n * attackRatio + e.max * strength * (e.k === 8 ? 0.1 : 1)
        this.damage(e, amount, cast, { cap: cast.n * cap, dot: true })
        if (e.hp > 0) this.later(1, tick)
        else delete e.burn
      }
      tick()
      return
    }
    this.preparePoison(e, c, primary)()
  }
  // Arm the carrier before a potentially lethal hit. Direct damage resolves
  // before the instant ticks, while a death spread has no direct hit to wait for.
  private preparePoison(e: Mob, c: Cast, primary: boolean) {
    const g = c.b.g
    const until = e.marks[3]!
    if (!e.poison || e.poison.until <= this.time + 1e-6) e.poison = { layers: [], until }
    const poison = e.poison
    const before = poison.layers.length
    poison.until = until
    const burst = g.route === 3 && advanced(g)
    const add = primary && g.route === 3 && !burst ? 2 : 1
    for (let i = 0; i < add; i++) {
      if (poison.layers.length >= c.b.status.poisonLimit) {
        // Keep the outgoing layer's clock. Fast reapplications at the cap
        // would otherwise postpone damage and lower the sustained DPS.
        const oldest = poison.layers.shift()!
        poison.layers.push(Object.assign(oldest, c))
        continue
      }
      const layer = { ...c }
      poison.layers.push(layer)
      const tick = () => {
        if (e.hp <= 0 || e.poison !== poison || poison.until <= this.time + 1e-6) return
        this.poisonTick(e, layer, poison.layers.length)
        if (e.hp > 0) this.later(1, tick)
      }
      this.later(1, tick)
    }
    if (burst && primary) {
      const key = 'poisonBurst' + c.slot
      e.counts[key] = ((e.counts[key] ?? 0) + 1) % 5
      if (e.counts[key] === 0) this.later(0, () => this.blast(e, c, 65, 2))
    }
    if (primary && g.route === 2) {
      e.spores[3] = () => {
        if (poison.until <= this.time + 1e-6) return
        for (const f of this.near(e, 65).filter((m) => m.k !== 10).slice(0, 4)) {
          this.fx(e, 3, 'infect', 0, 0.36, { spell: spellIndex(g), poison: poisonForm(g), to: at(f) })
          this.applyStatus(f, c, true)
        }
        if (g.route === 2 && advanced(g)) this.pool(e, c, 32, 3)
      }
    }
    // Both layers of a needle see the same stack count. Only newly filled
    // slots tick immediately. Replacing a full slot keeps its existing clock.
    const count = poison.layers.length
    return () => {
      for (let i = before; i < count && e.hp > 0; i++) this.poisonTick(e, c, count)
    }
  }
  private poisonTick(e: Mob, layer: Cast, count: number) {
    const amount = layer.n * layer.b.status.strength * (1 + poisonRamp * count)
    this.damage(e, amount, layer, { dot: true })
  }
  hit(e: Mob, c: Cast, scale = 1) {
    if (!this.available(e)) return
    const t = c.b.g.t
    const roll = rand(this.run, 'battle', 10000)
    if (t === 1) {
      const chilled = e.marks[1]! > this.time
      const shatter = c.b.g.route === 2 && advanced(c.b.g) && chilled
      if (chilled && this.item('F2')) scale *= 1.5
      this.fx(e, 1, shatter ? 'shatter' : 'chip', shatter ? 36 : 16, 0.32)
    }
    // Only the direct hit that met an existing cooldown can earn Calamity.
    const status = this.applyStatus(e, c)
    if (status === 'cooldown') scale *= 1 + c.b.calamity
    this.damage(e, c.n * scale, c, { roll })
    // Resolve instant ailment damage after the primary hit so its crit, HP
    // checks and life steal use the original target HP.
    if (typeof status === 'function') return status()
    if (status !== 'applied') return
    if (t === 2) {
      this.damage(e, c.n * c.b.status.attackRatio, c, { dot: true })
      if (this.item('F3')) this.thunderheart(e, c)
    }
    if (e.hp <= 0) return
    if (t === 0) this.dot(e, c, t)
    if (t === 1) this.frost(e, c)
    if (t === 4) this.knockback(e, c)
  }
  blast(p: Point, c: Cast, r: number, m: number, ignite = false) {
    const echo = c.b.g.t === 0 && fireForm(c.b.g) === 'chain'
    const g = c.b.g
    const art = g.t === 3 ? { poison: poisonForm(g) } : g.t === 5 ? { shadow: shadowForm(g) } : {}
    this.fx(p, g.t, echo ? 'echo' : 'blast', r, echo || g.t === 3 ? 0.36 : 0.22, {
      spell: spellIndex(g),
      ...art,
    })
    for (const e of this.near(p, r)) {
      // Register a new carrier even if the burst itself is lethal.
      const kindled = ignite && this.applyStatus(e, c, true) === 'applied'
      this.damage(e, c.n * m, c, { secondary: g.t === 5, dot: ignite })
      if (kindled && e.hp > 0) this.dot(e, c, 0)
    }
  }
  private attachVenom(e: Mob, c: Cast) {
    this.fx(e, 3, 'zone', e.k === 8 ? 53 : e.elite ? 28 : 22, 1, {
      spell: spellIndex(c.b.g), poison: 'venom', to: e, pulse: venom.hits,
    })
    const strike = () => {
      if (e.hp <= 0) return
      // Read before applying this hit, so newly inflicted layers boost the next strike.
      const layers = e.poison && e.poison.until > this.time + 1e-6 ? e.poison.layers.length : 0
      this.hit(e, c, 1 + layers * venom.perLayer)
    }
    strike()
    for (let i = 1; i < venom.hits; i++) this.later(i / venom.hits, strike)
  }
  pool(p: Point, c: Cast, r: number, n: number) {
    const center = at(p),
      wide = c.b.g.route === 1
    const zone = this.fx(center, 3, 'zone', r, 0.3 * n, {
      spell: spellIndex(c.b.g),
      poison: poisonForm(c.b.g),
    })
    for (let i = 0; i < n; i++)
      this.later(0.04 + i * 0.26, () => {
        const radius = r + (wide && advanced(c.b.g) ? i * 7 : 0)
        if (zone) zone.r = radius
        for (const e of this.closest(center, this.near(center, radius)).slice(
          0,
          wide ? 20 : c.b.g.route >= 0 ? 6 : 2,
        ))
          this.hit(e, c)
      })
  }
  shoot(p: Point, e: Mob, type: number, apply: (e: Mob) => void, art: Art & { form?: FireForm } = {}, tracking = false) {
    this.shots.push({
      ...at(p),
      ...art,
      t: type,
      speed: type === 4 ? 580 : type === 3 ? 440 : 320,
      theta: angle(p, e),
      until: type === 4 ? Infinity : this.time + 3,
      target: type === 4 || tracking ? e : null,
      apply,
    })
  }
  throwBottle(p: Point, e: Mob, burst: (p: Point) => void, poison: PoisonForm = 'vial', spell?: number) {
    // Estimate an intercept once. Neither the target nor a later turn can move this landing point.
    const speed = 440
    const distance = dist(p, e),
      moving = e.freeze <= this.time && !e.warn && !e.follow && e.wait <= this.time
    const approach = moving ? e.speed * (1 - this.slowAmount(e)) : 0
    const point = offset(
      e,
      Math.min(distance, approach * (distance / (speed + approach) + 0.12)),
      angle(e, p),
    )
    this.shots.push({
      ...at(p),
      t: 3,
      speed,
      theta: angle(p, point),
      target: null,
      until: this.time + 3,
      apply: () => {},
      poison,
      spell,
      landing: { distance: dist(p, point), point, burst },
    })
  }
  advanceShot(a: Missile) {
    if (a.until <= this.time) return false
    const p = at(a)
    if (a.target) {
      if (!this.available(a.target) || !this.visible(a.target)) {
        const candidates = this.closest(a)
        a.target = (a.poison === 'venom' ? highestHealth(candidates) : candidates[0]) ?? null
      }
      if (!a.target) return false
      a.theta = angle(a, a.target)
    }
    if (a.landing && dist(a, a.landing.point) <= a.speed / 60) {
      a.landing.burst(a.landing.point)
      return false
    }
    Object.assign(a, offset(a, a.speed / 60, a.theta))
    if (a.landing) return true
    if (a.t === 6) {
      if (this.shield > this.time && dist(a, this.player) < 105) {
        this.fx(a, 4, 'block', 16, 0.2, { wind: 'aegis', theta: a.theta })
        return false
      }
      const hitRadius = a.hostile === 'star' && this.queen?.phase === 3 ? 5
        : a.hostile === 'moon' || a.hostile === 'star' ? 7 : threats.bolt
      if (touchesWitch(this.player, a, hitRadius, p)) {
        this.fx(a, 6, 'shards', 0, 0.32)
        this.hurtBy(a.harm ?? threats.boltDamage, a.source ?? '灯弓偶', Math.cos(a.theta))
        return false
      }
      return a.x > 0 && a.y > 0 && a.x < worldW && a.y < worldH
    }
    const hits = (e: Mob) => swept(e, p, a) <= (e.k === 8 ? 21 : e.k === coreKind ? 17 : 9)
    const victim = a.target ? (hits(a.target) ? a.target : null) : this.targets().find(hits)
    if (victim) {
      if (a.wind || a.shadow) this.fx(a, a.t, 'impact', 15, 0.18, { theta: a.theta })
      a.apply(victim)
      return false
    }
    return this.visible(a)
  }
  private noteCast(b: Build) {
    if (!this.cues) return
    const { t, quality } = b.g
    this.cues.add(quality === 3 ? signature[t]! : casting[t]!)
    if (quality === 2) this.cues.add('omen')
  }
  cast(c: Cast, target: Mob, list: Mob[]) {
    const g = c.b.g,
      spell = spellIndex(g),
      t = g.t,
      r = g.route,
      max = r >= 0 && advanced(g),
      count = r === 0 ? (max ? 7 : 3) : 1
    const p = at(this.player),
      theta = angle(p, target),
      aim = (i: number) => list[i % list.length]!
    const ray = (a: Point, b: Point, w = 2, pulse = 0) => {
      if (t === 1) return this.fx(a, t, 'returning', w, 0.22, { spell, to: at(b), ice: iceForm(g) })
      const duration = r === 3 ? 0.24 : r === 1 && max ? 0.18 : 0.4
      this.fx(a, t, 'ray', w, duration, { spell, to: at(b), volt: voltForm(g), pulse })
    }
    const area = (center: Point, radius: number, m = 1) => {
      this.fx(
        center,
        t,
        'blast',
        radius,
        0.22,
        t === 0
          ? { spell, form: fireForm(g) }
          : t === 2
            ? { spell, volt: voltForm(g) }
            : { spell, wind: windForm(g) },
      )
      for (const f of this.near(center, radius)) this.hit(f, c, m)
    }
    const line = (
      a: Point,
      dir: number,
      len: number,
      width: number,
      limit = Infinity,
      m = 1,
      pulse = 0,
    ) => {
      const to = offset(a, len, dir)
      ray(a, to, width, pulse)
      const hits = this.closest(
        a,
        this.targets().filter((f) => swept(f, a, to) <= width + 8),
      ).slice(0, limit)
      for (const e of hits) this.hit(e, c, m)
      return hits
    }
    if (t === 0) {
      const form = fireForm(g)
      if (r === 2) {
        const center = at(
          this.focusCore(target) ? target : list
            .slice(0, 18)
            .map((e) => ({ e, n: this.near(e, 54).length }))
            .sort((a, b) => b.n - a.n)[0]!.e,
        )
        if (c.b.pattern === 'sun' || c.b.pattern === 'corona') {
          // A single delayed impact, followed by three ticks at the marked position.
          const corona = c.b.pattern === 'corona'
          this.fx(center, 0, 'zone', 82, 1.05, { spell, form })
          this.fx(center, 0, 'comet', 82, 0.34, { spell, form, theta: 1.78 })
          this.later(0.24, () => {
            area(center, 82, 3.6)
            this.fx(center, 0, 'coal', 62, 0.76, { spell, form })
          })
          for (let i = 1; i <= 3; i++)
            this.later(0.24 + i * 0.23, () => {
              if (corona) area(center, 82 + 18 * i, 2.4)
              else for (const e of this.near(center, 62)) this.hit(e, c, 0.9)
            })
          return
        }
        this.fx(center, 0, 'zone', 65, max ? 1.4 : 0.74, { spell, form })
        for (let i = 0; i < (max ? 9 : 5); i++) {
          const point = offset(center, i ? 32 : 0, i * 2.4)
          // Lead each scheduled hit visually without delaying its damage or consuming RNG.
          const impact = this.time + i * 0.12
          this.fx(point, 0, 'comet', max ? 50 : 38, 0.24, {
            start: impact - 0.24,
            end: impact + 0.1,
            spell,
            form,
            theta: 1.98 + 0.09 * Math.sin(i * 5),
          })
          this.later(i * 0.12, () => {
            area(point, max ? 50 : 38, 0.9)
            if (max) {
              this.fx(point, 0, 'coal', 38, 0.38, { spell, form })
              this.later(0.38, () => area(point, 38, 0.5))
            }
          })
        }
      } else if (r === 3) {
        for (let i = 0; i < (max ? 10 : 5); i++)
          this.later(0.08 * i, () => {
            const a = theta + (max ? (tau * i) / 10 : 0)
            this.fx(this.player, t, 'jet', 155, max ? 0.26 : 0.12, { spell, form, theta: a })
            for (const e of this.near(this.player, 155))
              if (Math.cos(angle(this.player, e) - a) > 0.83) this.hit(e, c, 0.7)
          })
      } else
        for (let i = 0; i < count; i++)
          this.shoot(
            p,
            aim(i),
            t,
            (e) => {
              if (r !== 1) {
                this.fx(e, 0, 'spark', 22, 0.2, { spell, form, theta: angle(p, e) })
                return this.hit(e, c)
              }
              const group = this.near(e, 66)
              area(e, 66, 1.35)
              if (max) for (const f of group) if (f.hp <= 0) this.blast(f, c, 65, 1)
            },
            { spell, form },
            c.b.mode === 'hunt',
          )
    } else if (t === 1) {
      if (c.b.pattern === 'snow' || c.b.pattern === 'hail') {
        const hail = c.b.pattern === 'hail'
        const radius = hail ? 152 : 120
        this.fx(p, 1, 'snowfall', radius, 0.57, { spell, ice: iceForm(g) })
        for (let i = 0; i < 3; i++)
          this.later(i * 0.16, () => {
            for (const e of this.near(p, radius)) {
              this.slow(e, 0.3, 0.38)
              this.hit(e, c, hail && dist(e, p) > 60 ? 1.45 : 0.87)
            }
          })
      } else if (r === 1 || r === 2) {
        const radius = r === 1 ? 96 : 132
        this.fx(p, t, r === 1 ? 'zone' : 'blast', radius, 0.45, { spell, ice: iceForm(g) })
        for (const e of this.near(p, radius)) {
          if (r === 1 && !max && dist(p, e) < 48) continue
          if (max) this.slow(e, 0.45, 1)
          this.hit(e, c, r === 2 ? (max && e.marks[1]! > this.time ? 4 : 1.65) : 1)
        }
      } else if (r === 3) {
        line(p, theta, 200, 16)
        this.later(0.22, () =>
          line(offset(p, 200, theta), angle(offset(p, 200, theta), this.player), 215, 16),
        )
        if (max) for (let i = 0; i < 5; i++) this.shoot(p, aim(i), t, (e) => this.hit(e, c))
      } else for (const e of list) this.hit(e, c, 1.5)
    } else if (t === 2) {
      if (r === 1) {
        for (let i = 0; i < (max ? 5 : 1); i++)
          this.later(0.1 * i, () => {
            const e = this.closest(this.player)[0]
            if (e) line(this.player, angle(this.player, e), 250, 13, Infinity, max ? 0.72 : 1.6, i)
          })
      } else if (r === 2) {
        let from = p,
          remaining = 6
        const pool = list.slice()
        while (pool.length && remaining-- > 0) {
          const e = this.closest(from, pool).shift()!
          ray(from, e, 2, list.length - pool.length - 1)
          this.hit(e, c)
          if (max && e.hp <= 0) remaining++
          from = e
        }
      } else if (r === 3) {
        for (let i = 0; i < (max ? 9 : 5); i++)
          this.later(i * 0.085, () => {
            const alive = this.targets()
            const e = max
              ? alive.find(e => this.focusCore(e)) ?? alive.sort((a, b) => b.hp - a.hp)[0]
              : alive[rand(this.run, 'battle', alive.length || 1)]
            if (e) {
              ray(offset(e, 155, -1.62), e, 5, i)
              area(e, 34)
            }
          })
      } else
        for (let i = 0; i < count; i++) {
          // Repeated hits on the same target share one beam.
          if (i < list.length) ray(p, aim(i), 2, i)
          this.hit(aim(i), c)
        }
    } else if (t === 3) {
      if (poisonForm(g) === 'venom') {
        this.shoot(p, this.focusCore(target) ? target : highestHealth(list) ?? target, t, (e) => this.attachVenom(e, c), { spell, poison: 'venom' }, true)
        return
      }
      // Only the initial epic and legendary impacts gain a third tick.
      // Leave the expanding pool, secondary infections and legacy forms untouched.
      const plague = g.advanced !== undefined && g.quality >= 2
      const radius = r === 1 ? 52 : plague ? (g.quality === 3 ? 48 : 42) : 27
      const ticks = r === 1 ? 6 : plague ? 3 : 2
      for (let i = 0; i < count; i++)
        this.later(i * 0.07, () =>
          this.throwBottle(p, aim(i), (e) => this.pool(e, c, radius, ticks), poisonForm(g), spell),
        )
    } else if (t === 4) {
      const wind = windForm(g)
      const blade = (i: number) => this.shoot(p, aim(i), t, (e) => this.hit(e, c), { spell, wind })
      if (r === 1) {
        for (let i = 0; i < (max ? 3 : 1); i++) {
          const core = at(p),
            dir = angle(p, aim(i))
          let vortex: Fx | undefined
          for (let j = 0; j < 12; j++)
            this.later(j * 0.075, () => {
              const next = max && this.closest(core)[0]
              if (next) step(core, next, 12)
              else Object.assign(core, offset(core, 13, dir))
              if (!vortex) vortex = this.fx(core, t, 'zone', 43, 1, { spell, wind, pulse: i })
              if (vortex) Object.assign(vortex, at(core))
              for (const e of this.near(core, 43)) {
                if (max && e.k !== 8 && e.k < 10) step(e, core, 8)
                this.hit(e, c, 0.32)
              }
            })
        }
      } else if (r === 2) {
        area(p, 115, 1.2)
        for (const e of this.near(p, 115)) if (e.k !== 8 && e.k < 10) step(e, p, -22 * c.b.status.collision)
        if (max) this.shield = this.time + c.b.interval + 0.03
      } else if (r === 3) {
        if (c.b.pattern === 'trail') blade(0)
        this.fx(p, t, 'zone', 55, 1, { spell, wind, theta: theta })
        for (let i = 0; i < 5; i++) this.later(0.2 * i, () => area(p, 55, 0.42))
        if (c.volley) for (let i = 0; i < 6; i++) blade(i)
      } else for (let i = 0; i < count; i++) this.later(i * 0.028, () => blade(i))
    }
  }
  summonAttack(b: Build, slot: number) {
    const { route } = b.g,
      max = advanced(b.g)
    const shadow = shadowForm(b.g)
    const spell = spellIndex(b.g)
    const pack = this.companions.filter((a) => a.slot === slot)
    const targets = this.targets()
    const lead = pack[0]
    if (!lead) return
    const flank = b.pattern === 'flank'
    const strongest = (a: Mob, b: Mob) => b.hp - a.hp || a.id - b.id
    // The twin-fang wolf sticks to one quarry until it dies or leaves the
    // screen. Re-sorting on every bite would ping-pong between equal targets.
    let target = targets.find(e => this.focusCore(e)) ?? (flank ? targets.find((e) => e.id === lead.quarry) : undefined)
    if (!target) {
      target = route === 3 || flank ? targets.sort(strongest)[0] : this.closest(lead, targets)[0]
      if (flank) {
        if (target) lead.quarry = target.id
        else delete lead.quarry
      }
    }
    for (const pet of pack) {
      const phase = (tau * this.companions.indexOf(pet)) / this.companions.length
      const home = offset(this.player, pack.length > 1 ? 52 : 36, phase + this.time * 0.7)
      const goal =
        !target || route <= 0 ? home : route === 2 ? offset(target, 36, this.time * 3 + phase) : target
      if (!this.visible(pet) && dist(pet, this.player) > 430) Object.assign(pet, home)
      const speed = route === 1 ? 420 : route === 3 ? 225 : 290
      const distance = dist(pet, goal)
      pet.running = distance > speed / 60
      step(pet, goal, Math.min(distance, speed / 60))
      // Keep the muzzle / sword hand near contact without shifting the hit test.
      pet.reach =
        target && (route === 1 || route === 3)
          ? Math.max(0, (route === 1 ? 34 : 24) - dist(pet, target))
          : 0
      const dx = (target ?? goal).x - pet.x
      if (Math.abs(dx) > 1) pet.side = Math.sign(dx)
    }
    if (!target || this.cool[slot]! > this.time) return
    const range = route === 1 ? 35 : route === 3 ? 56 : route === 2 ? 92 : Infinity
    if (dist(lead, target) > range) return
    const round = ++this.rounds[slot]!
    this.cool[slot] = this.time + this.interval(b)
    this.noteCast(b)
    const approach = lead.side
    const strike = (mirror = false, scale = 1) => {
      const c = { b, slot, round, n: b.base * (1 + b.damage) * scale }
      // Repeats must respect the familiar's reach and its targeting rule.
      let victim: Mob | undefined = target
      if (target.hp <= 0 || !this.visible(target) || dist(lead, target) > range) {
        const candidates = this.targets().filter((e) => dist(lead, e) <= range)
        victim = route === 3 || flank
          ? candidates.sort(strongest)[0]
          : this.closest(lead, candidates)[0]
      }
      if (!victim) return
      if (!mirror) for (const pet of pack) pet.strike = this.time + 0.18
      if (route <= 0) {
        const list = this.closest(lead)
        for (const pet of pack) {
          const t = list[pet.index % list.length] ?? victim
          this.shoot(pet, t, 5, (e) => this.hit(e, c, route === 0 ? 0.55 : 1), { spell, shadow })
        }
      } else if (route === 1) {
        // A spectral flank is an echo of this cast, never an extra companion.
        this.fx(victim, 5, 'bite', 22, 0.25, {
          spell, shadow, theta: angle(lead, victim), pulse: mirror ? -approach : lead.side,
          ...(mirror ? { echoWolf: true } : {}),
        })
        this.hit(victim, c, 1.9)
        if (max) {
          this.blast(victim, c, 62, 0.8)
          if (victim.hp <= 0) this.cool[slot] = this.time
        }
      } else if (route === 2) {
        this.fx(lead, 5, 'feather', 3, 0.22, { spell, shadow, to: at(victim) })
        this.fx(victim, 5, 'blast', 48, 0.32, { spell, shadow })
        for (const e of this.near(victim, 48)) this.hit(e, c, 0.95)
        if (max)
          for (const e of this.closest(victim).slice(0, 4))
            this.shoot(victim, e, 5, (a) => this.hit(a, c, 0.7), { spell, shadow })
      } else {
        const dir = angle(lead, victim)
        this.fx(lead, 5, 'cleave', 76, 0.29, { spell, shadow, theta: dir })
        for (const e of this.near(lead, 76)) {
          if (e !== victim && Math.cos(angle(lead, e) - dir) < 0.2) continue
          this.hit(e, c, 1.65)
          if (max && e.hp > 0) this.damage(e, Math.min(e.max * 0.08, e.k === 8 ? 120 : Infinity), c, { secondary: true })
        }
      }
    }
    strike()
    if (!slot && !(round % 3) && legacyLit(this.run,0,13)) {
      const scale = legacyLit(this.run,0,15) ? 1.25 : 1
      this.later(0.18, () => strike(false, scale))
      if (b.mode === 'echo') this.later(0.31, () => strike(flank, scale))
    }
    const copies = this.copies(b, round)
    for (let i = 0; i < copies; i++) {
      const delay = i * (b.mode === 'echo' ? 0.18 : 0.08)
      if (i) this.later(delay, strike)
      if (b.mode === 'echo') this.later(delay + 0.13, () => strike(flank))
    }
  }
  // The hourglass and 回响 each copy a complete skill (including native double casts).
  // Additional casts cannot roll again or spend another unit of movement charge.
  private copies(b: Build, round: number) {
    const echo = b.echoChance > 0 && rand(this.run, 'proc', 10000) < Math.round(b.echoChance * 10000)
    return 1 + Number(round % 5 === 0 && this.item('G5')) + Number(echo)
  }
  shield = 0
  attack() {
    const p = this.player
    this.builds.forEach((b, slot) => {
      if (!b) return
      const { t, route: r } = b.g
      if (t === 5) return this.summonAttack(b, slot)
      const orbit = t === 1 && r <= 0 && b.pattern !== 'hail'
      const balls = orbit
        ? seq(r === 0 ? (advanced(b.g) ? 12 : 6) : 2).map((i) => {
            const outer = i >= 6
            const radius = outer ? 105 : 76
            const theta = (outer ? -1 : 1) * this.time * 4.8 + (tau * i) / (r === 0 ? 6 : 2) + slot * 0.6
            const point = offset(p, radius, theta)
            this.fx(point, 1, 'orb', radius, 0.016, { spell: spellIndex(b.g), ice: iceForm(b.g), theta })
            return point
          })
        : []
      if (!orbit && this.cool[slot]! > this.time + 1e-6) return
      const targets = () =>
        this.closest(
          p,
          this.targets().filter((e) => {
            const d = dist(p, e)
            if (orbit)
              return (
                (e.counts['orbit' + slot] ?? 0) <= this.time &&
                balls.some((o) => dist(o, e) <= (e.k === 8 ? 39 : 24))
              )
            if (b.pattern === 'snow' || b.pattern === 'hail') return d <= (b.pattern === 'hail' ? 152 : 120)
            if (t === 1) return r === 1 ? d <= 96 && (advanced(b.g) || d >= 48) : d <= (r === 3 ? 205 : 132)
            if (t === 2) return r === 3 || d <= (r === 1 ? 250 : 155)
            if (t === 4 && r === 2) return d <= 115
            return true
          }),
        )
      const list = targets()
      if (!list.length) return
      if (orbit) for (const e of list) e.counts['orbit' + slot] = this.time + this.interval(b)
      this.cool[slot] = this.time + this.interval(b)
      const round = ++this.rounds[slot]!
      // A repeated cast inherits the original volley, without paying travel twice.
      const volley = t === 4 && r === 3 && advanced(b.g) && this.travel >= 75
      if (volley) this.travel -= 75
      const c = { b, slot, n: b.base * (1 + b.damage), round, volley }
      this.noteCast(b)
      this.cast(c, list[0]!, list)
      const solo = !slot && !(round % 3) && legacyLit(this.run,0,13)
      const count = b.mode === 'echo' ? 2 : 1
      const extra = (this.copies(b, round) + Number(solo)) * count - 1
      for (let i = 0; i < extra; i++)
        this.later(0.08 * (i + 1), () => {
          // Orbit repeats the contact that just triggered it, not a new collision.
          const live = orbit ? list.filter((e) => e.hp > 0 && this.visible(e)) : targets()
          if (live.length) this.cast(solo && i < count && legacyLit(this.run,0,15) ? { ...c, n: c.n * 1.25 } : c, live[0]!, live)
        })
    })
  }
  advance(dx: number, dy: number, safe = false) {
    if (this.over) return
    this.time = Math.floor((++this.tick * 1e6) / 60) / 1e6
    const p = this.player,
      before = at(p),
      m = Math.hypot(dx, dy)
    if (m > 0.08) {
      const speed = (137 * (1 + (this.frenzy ? 0.25 : 0) + 0.1 * this.item('G2') + (lit(this.run,0,4) ? 0.1 : 0))) / 60 / Math.max(1, m)
      p.x += dx * speed
      p.y += dy * speed
      bound(p, witchHalfWidth, witchHalfHeight)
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
        Math.abs(diff) <= 0.08 * Math.max(Math.abs(x), Math.abs(y)) ? [1, 2].includes(this.face) : diff > 0
      this.face = horizontal ? (x > 0 ? 2 : 1) : y > 0 ? 0 : 3
    }
    this.cam = cameraAt(p)
    this.populate()
    this.strongest = this.incoming = 0
    this.visuals = this.visuals.filter((v) => v.end > this.time)
    this.queen?.advance(this, core => this.encounter.starVolley(this, core))
    for (const e of this.mobs) this.enemy(e)
    if (this.boss && !this.boss.warn && !this.boss.dash && !this.ritual && this.transformedAt === Infinity)
      this.transformedAt = this.time
    if (this.fields.length) resolveFields(this)
    if (this.wave >= 10) this.omens.advance(this)
    this.attack()
    const shots = this.shots
    const shotPhase = this.queen?.phase
    this.shots = []
    for (const a of shots) {
      // A player projectile can break a life bar midway through this array.
      if (a.t === 6 && this.queen?.phase !== shotPhase) continue
      if (this.advanceShot(a)) this.shots.push(a)
    }
    const due = this.events.filter((e) => e.time <= this.time + 0.000001)
    this.events = this.events.filter((e) => e.time > this.time + 0.000001)
    due.sort((a, b) => a.time - b.time).forEach((e) => e.fn())
    this.mobs = this.mobs.filter(e => {
      if (e.hp > 0) return true
      if (e.k < 10 && bloodRoll(this.run.seed, this.wave, e.id) < 0.01) this.blood.push(at(e))
      return false
    })
    this.pickup()
    let contact = 0, touching: Mob | undefined
    for (const e of this.mobs) {
      if (this.log) {
        if (e.marks[1]! > this.time) this.log.chillTicks++
        if (e.freeze > this.time) this.log.stunTicks++
      }
      if (e.k >= 10 || (e.k === 8 && this.queen && this.time < this.queen.lockedUntil) || e.freeze > this.time || (e.k === 9 && e.wait > this.time) ||
        (e.arrivingUntil ?? 0) > this.time) continue
      // First touch hurts immediately. Brief separation cannot reset the
      // 0.1 s interval, and another enemy can still hit on the same tick.
      if (this.tick - (e.lastContactTick ?? -Infinity) < 6) continue
      if (!touchesWitch(p, e, bodyRadius(e))) continue
      e.lastContactTick = this.tick
      touching = e
      const impact = e.k === 8 ? 20 : (e.k === 9 ? [6, 8, 8] : [12, 15, 16])[e.tier]!
      this.log?.incomingHit('接触·' + (e.k === 8 ? this.bossName : monsterName(e)), impact)
      contact += impact
    }
    const special = this.incoming
    if (contact + special > 0 && !safe) {
      this.cues?.add('harm')
      if (touching && this.tick - this.lastClawTick >= 18) {
        this.lastClawTick = this.tick
        this.fx(p, 6, 'claw', 22, 0.17, { theta: angle(touching, p), pulse: touching.k })
      }
      const beforeHp = this.hp
      const reduced = this.firstWound && legacyLit(this.run,0,3) ? 25 : 0
      this.firstWound = false
      const hit = Math.max(0, (contact + special) * this.received - reduced)
      const absorbed = Math.min(hit, this.barrier)
      this.barrier -= absorbed
      if (absorbed > 0 && !this.barrier && lit(this.run,0,8)) {
        // Only clear visible enemy projectiles. Telegraphs and our own spells persist.
        this.shots = this.shots.filter(a => a.t !== 6 || !this.visible(a))
        this.omens.shots = this.omens.shots.filter(a => a.start > this.time || !this.visible(a))
        this.fx(p,4,'block',95,0.32,{wind:'aegis',theta:0})
      }
      this.hp = Math.round((this.hp - hit + absorbed) * 1e6) / 1e6
      if (this.practice) this.hp = Math.max(1, this.hp)
      const taken = beforeHp - Math.max(0, this.hp)
      this.log?.hurt(contact+special,taken,absorbed,this.hp)
      if (taken > 0) {
        // Repeated contact still drains life every six ticks. Only replay the
        // flinch after it has settled, and never alter movement or immunity.
        if (this.time - this.flinchAt >= FLINCH_COOLDOWN - 1e-6) {
          const x = special ? this.incomingX : p.x - (touching?.x ?? p.x)
          this.flinchSide = Math.abs(x) > 0.01 ? Math.sign(x) : this.face === 1 ? 1 : -1
          this.flinchAt = this.time
        }
        this.hurt = this.time + 0.13
        this.suffered = {
          time: this.time,
          amount: taken + (this.suffered && this.time - this.suffered.time < 0.18 ? this.suffered.amount : 0),
        }
      }
    }
    this.win = this.boss ? this.boss.hp <= 0 : this.time >= this.duration
    this.over = this.win || this.hp <= 0
    if (this.over) this.ritual = undefined
    if (this.hp <= 0 && !this.win) {
      if (special) this.report.cause = this.source
      else if (touching) this.report.cause = touching.k === 8 ? this.bossName : monsterName(touching)
    }
    for (let i = this.blood.length - 1; i >= 0 && this.hp > 0 && this.hp <= this.maxHP * 0.8; i--) {
      const drop = this.blood[i]!
      if (dist(drop, p) > (lit(this.run,0,5) ? 100 : 80)) continue
      this.blood.splice(i, 1)
      const amount = this.maxHP * 0.2
      this.heal(amount,'恢复道具')
      this.siphon = { time: this.time, amount }
      this.cues?.add('coin')
    }
    if (this.tick % 12 === 0) this.heal(1, '自然恢复')
    if (this.log) this.log.frame(this.tick,this.hp,this.barrier,this.mobs.length,
      this.tick % 12 && !this.over ? 0 : this.shots.filter(a=>a.t===6).length + this.omens.shots.filter(a=>a.start<=this.time).length, this.over)
  }
  pickup() {
    if (!this.coins.length) return
    const s = this.run,
      r = this.report,
      before = this.income()
    this.coins = this.coins.filter((coin) => {
      const d = dist(coin, this.player)
      if (d > PICKUP_RADIUS * (lit(s,0,5) ? 1.25 : 1) && !coin.pulled) return true
      if (!coin.pull && d > 10) coin.pull = { ...at(coin), distance: d, time: this.time }
      coin.pulled = true
      if (d > 10 && this.time < this.duration) {
        step(coin, this.player, Math.min(d, 7))
        return true
      }
      if (coin.box) r.boxGold++
      else {
        r.mobGold++
        if (coin.elite) r.eliteGold = (r.eliteGold ?? 0) + 1
        // Count real monster pickups once. Chest gold, carry and equipment
        // rewards never feed back into the bag or consume a second carry.
        if (this.item('B8') && !this.boss && r.mobGold % 4 === 0) r.items.B8 = r.mobGold / 4
      }
      if (s.carry > 0) {
        s.carry--
        r.bonusGold++
      }
      return false
    })
    const gained = this.income() - before
    if (gained > 0) {
      this.cues?.add('coin')
      const stacks = crownStacks(s)
      s.gold += gained
      // A chest showers many coins onto the same few frames. Count them on one label.
      const popup = this.collection
      if (popup && this.time - popup.last < 0.54) {
        popup.amount += gained
        popup.last = this.time
        if (this.time - popup.pulse >= 0.25) popup.pulse = this.time
      } else this.collection = { amount: gained, last: this.time, pulse: this.time }
      if (stacks !== crownStacks(s)) this.builds = s.slots.map((g) => (g ? build(s, g) : null))
    }
  }
  income() {
    const r = this.report
    return r.mobGold + r.boxGold + r.bonusGold + (r.items.B8 ?? 0)
  }
  // This is a defeat, including the unfinished wave's kills and damage.
  surrender(profile: Profile) {
    if (this.over) return
    this.over = true
    this.win = false
    this.hp = 0
    this.report.cause = '主动结束'
    this.finish(profile)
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
    r.missed = this.coins.length
    // The departure grant was already credited before the wave save. Include it in
    // the report once, without reducing the coins that qualify for interest.
    r.income = this.income() + (r.departureGold ?? 0)
    delete s.departureGold
    s.waves.push(r)
    if (!this.win) {
      end(profile, abandon ? '放弃' : '阵亡', Date.now())
      return
    }
    s.done++
    // Clearing the objective and taking lethal damage on the same tick still wins.
    s.remainingHP = this.hp > 0 ? this.hp : 1
    const clearBonus = (lit(s,2,3) ? 10 : 0) + (this.boss && lit(s,2,6) ? 100 : 0)
    if (s.done === waveLimit(s)) {
      r.clearGold = clearBonus
      r.income += clearBonus
      s.gold += clearBonus
      end(profile, '胜利', Date.now())
      return
    }
    // Only the balance brought into a timed wave earns interest. The lesson grants
    // its own shopping money below, and only the intermediate boss leads to a shop.
    const carried = s.gold - this.income()
    r.interest = !this.boss && this.item('B3') ? interestGold(carried) : 0
    const contract = !this.boss && this.item('B9') ? lowBalanceReward(carried) : 0
    if (contract) r.items.B9 = contract
    r.clearGold = (this.practice ? 0 : this.boss ? MID_BOSS_REWARD : WAVE_REWARD) + clearBonus
    s.gold += r.interest + r.clearGold + contract
    r.income += r.interest + r.clearGold + contract
    const nextIsBoss = isBossWave(s.done + 1) || (this.practice && s.done === 2)
    s.carry = nextIsBoss ? 0 : r.missed
    if (s.guide) {
      finishGuidance(s)
      if (s.guide) return
      profile.tutorialSeen = true
    }
    offer(s)
  }
}
