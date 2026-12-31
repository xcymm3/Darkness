import type { Battle, Fx, Mob } from './battle.ts'
import { threats } from './threats.ts'
import type { Brush } from './ink.ts'
import { antler, mushroomRadius, secondArrowDelay, type Tier } from './monster-tiers.ts'
import { antlerWarning, antlerStrike } from './antler-ink.ts'
import { drawTier } from './tiers/draw.js'
import * as lord from './moonLord.js'
import * as queen from './starEmpress.js'
import { bind } from './finale/ink.js'
import { drawCore } from './finale/cores.js'
import { pose as finalPose } from './finale/queen.js'
import { body as drawFinalBody } from './finale/body.js'
import { phaseTime as transitionDuration } from './empress.ts'
import { brace, hornlight, wake, brake } from './charge.js'
import { ward, spark, arrow, contour } from './wards.js'

const { min, max, floor, cos, PI } = Math
const sat = (n: number) => min(1, max(0, n))
const direction = (a: number) => (cos(a) < 0 ? -1 : 1)
// Timings are tick counts from the approved 25 fps loops. Slots 8 and 10 are
// bosses and chests, which never use the small-enemy rigs.
export const skills = ['bite', 'dive', 'ram', 'charge', 'shoot', 'detonate', 'contact', 'haste', '', 'contact']
export const rests = [50, 40, 44, 44, 46, 42, 42, 46, 0, 36]
const moves = [14, 14, 30, 14, 27, 18, 26, 34, 0, 15]
const sharedClips = new Set(['idle', 'move', 'run', 'bite', 'contact', 'ram', 'dive'])
const sizes = [0.13, 0.144, 0.165, 0.175, 0.177, 0.183, 0.174, 0.16, 0, 0.128]
type Pose = { name: string; frame: number; flip: number; phase: number }
function pose(name: string, frame: number, flip: number, phase = 1): Pose {
  return { name, frame: max(0, floor(frame)), flip, phase }
}
function distance(e: Mob, b: Battle) {
  return Math.hypot(e.x - b.player.x, e.y - b.player.y)
}
// Only small-enemy poses use percent frames. Keep the exact release beats
// at 36% / 51% for arrows, 35% / 65% for the charge, and 55% for detonation.
function rigPose(name: string, progress: number, flip: number) {
  return pose(name, sat(progress) * 100 + 1e-6, flip)
}
export function mobPose(e: Mob, b: Battle): Pose {
  const now = b.time,
    k = e.k,
    w = e.warn,
    dash = e.dash,
    prev = e.release,
    next = e.follow
  const facing = e.facing
  if (w) {
    const t = sat((now - w.start) / (w.end - w.start))
    const release = k === 3 ? 0.35 : k === 4 ? 0.36 : 0.55
    return rigPose(skills[k]!, min(release - 0.001, t * release), direction(w.theta))
  }
  if (dash) {
    const end = e.tier ? 0.62 : 0.65
    return rigPose('charge', end - (end - 0.35) * (dash.remaining / dash.length), direction(dash.theta))
  }
  if (next) {
    const t = min(0.999, sat((now - next.start) / (next.end - next.start)))
    return next.kind === '连射'
      ? rigPose('shoot', 0.36 + 0.15 * t, direction(next.theta))
      : rigPose('charge', 0.62 + 0.03 * t, direction(next.theta))
  }
  if (prev) {
    const elapsed = now - prev.time
    if (k === 3 && elapsed < 0.6) {
      const hold = e.tier ? antler.delay : 0
      return rigPose('charge', 0.65 + 0.35 * sat((elapsed - hold) / (0.6 - hold)), direction(prev.theta))
    }
    if (k === 4 && elapsed < 0.75) {
      const twice = e.tier === 1 && !e.elite
      const start = twice ? 0.51 : 0.36
      const hold = twice ? secondArrowDelay : 0
      return rigPose('shoot', start + (1 - start) * sat((elapsed - hold) / (0.75 - hold)), direction(prev.theta))
    }
  }
  if (k === 9 && e.wait > now) return rigPose('emerge', (now - e.born) / (e.wait - e.born), facing)
  const duration = k === 7 ? 1.65 : 0.63
  if (now - e.attackAt < duration && e.freeze <= now)
    return rigPose(skills[k]!, (now - e.attackAt) / duration, facing)
  const d = distance(e, b)
  const idle = e.freeze > now || e.wait > now || d < 1 || (k === 4 && d <= threats.archerRange && b.visible(e))
  const name = idle ? 'idle' : k === 0 ? 'run' : 'move'
  const period = (idle ? rests : moves)[k]!
  // Two staggered groups per skin, so mixed waves do not double the draw work.
  const tick = e.freeze > now ? 0 : floor(now * 25) + floor(((e.id % 2) * period) / 2)
  return rigPose(name, (tick % period) / period, facing)
}

// All enemies with the same clip and frame share a small surface, including mirrored actors.
// Recycle a fixed number of surfaces instead of allocating a bitmap per monster per tick.
const frames = new Map<string, HTMLCanvasElement>()
// Use extra samples on high-DPI displays without growing the cache budget.
// Reserve a small gutter around the complete action envelope, including
// raised petals and the falling armour. Keep the pool under 16 MiB.
const W = 76, H = 56, baseline = 32
const pixels = 4 * 1024 * 1024
let density = 2
function surface(key: string) {
  let tile: HTMLCanvasElement
  if (frames.size >= floor(pixels / (W * H * density * density))) {
    const first = frames.keys().next().value!
    tile = frames.get(first)!
    frames.delete(first)
    tile.getContext('2d')!.clearRect(0, 0, tile.width, tile.height)
  } else {
    tile = document.createElement('canvas')
    tile.width = W * density
    tile.height = H * density
  }
  frames.set(key, tile)
  return tile
}
function body(g: Brush, k: number, tier: Tier, p: Pose, eliteVariant: boolean) {
  const scale = sizes[k]!
  g.save()
  g.translate(0, k === 9 ? 8 : k === 1 ? 19 : 14)
  g.scale(scale, scale)
  drawTier(g, k, tier, p.name, p.frame / 100, eliteVariant)
  g.restore()
}
function small(g: Brush, k: number, tier: Tier, p: Pose, elite = false, flash = 0) {
  const eliteVariant = (k === 4 || k === 6) && elite
  g.save()
  // Enlarge the silhouette about the feet, preserving the attack origin.
  const scale = (elite ? 1.23 : 1) * (k === 1 ? 1.25 : k === 3 ? 1.12 : 1)
  g.translate(0, (1 - scale) * 12)
  g.scale(p.flip * scale, scale)
  if (typeof document === 'undefined') {
    body(g, k, tier, p, eliteVariant)
  } else {
    const desired = g.canvas.width > 1280 ? 3 : 2
    if (desired !== density) {
      frames.clear()
      density = desired
    }
    const key = `${k}/${tier}/${p.name}/${p.frame}${eliteVariant ? '/elite' : ''}`
    let tile = frames.get(key)
    if (tile) {
      frames.delete(key)
      frames.set(key, tile)
    } else {
      tile = surface(key)
      const c = tile.getContext('2d')!
      c.save()
      c.scale(density, density)
      c.translate(W / 2, baseline)
      body(c, k, tier, p, eliteVariant)
      c.restore()
    }
    if (elite) {
      const border = 'gold/' + key
      let mask = frames.get(border)
      if (!mask) {
        mask = surface(border)
        const c = mask.getContext('2d')!
        c.save()
        for (let i = 0; i < 10; i++) c.drawImage(tile, density * .82 * cos((i * PI) / 5), density * .82 * Math.sin((i * PI) / 5))
        c.globalCompositeOperation = 'source-in'
        c.fillStyle = '#ffd675'
        c.fillRect(0, 0, mask.width, mask.height)
        c.restore()
      }
      g.drawImage(mask, -W / 2, -baseline, W, H)
    }
    g.drawImage(tile, -W / 2, -baseline, W, H)
    if (flash > 0) {
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha *= flash * 0.7
      g.drawImage(tile, -W / 2, -baseline, W, H)
    }
  }
  g.restore()
}

// The court keeper has one casting animation per phase. Multi-part skills can
// reuse the other phase's targeting shape, never the other phase's costume.
function spell(kind: string, theta: number, phase: number) {
  if (kind === '星裁') return theta === 0 ? 'star' : 'diagonal'
  if (kind === '空冕') return 'ring'
  return phase === 1 ? 'moon' : 'cut'
}
function strike(name: string, phase: number) {
  return name === 'moon' ? 30 : name === 'cut' ? 35 : phase === 2 ? 25 : 34
}
export function bossPose(e: Mob, b: Battle, ending = 0, entrance = 1): Pose {
  const now = b.time,
    empress = b.wave === 20,
    stage = b.second ? 2 : 1,
    rig = empress ? queen : lord
  const { warn: w, dash, release: last } = e
  const phaseTime = now - b.transformedAt
  const clip = (name: string, progress: number, phase = stage, flip = 1) => {
    const row = rig.actions.find((a) => a[0] === phase && a[1] === name)!
    return pose(name, min(0.999999, sat(progress)) * Number(row[3]), flip, phase)
  }
  if (b.queen?.phase === 3) {
    const finale = (name:string, frame:number, flip=1) => pose(name,frame,flip,3)
    if (b.win) return finale('death', min(92, 93*ending))
    if (phaseTime < transitionDuration) return finale('ascend', 115 * phaseTime / transitionDuration)
    if (phaseTime < transitionDuration+0.45) return finale('enter', 35+19*(phaseTime-transitionDuration)/0.45)
    const cast = b.queen.cast
    if (cast && (now-cast.start)*25 < cast.frames)
      return finale(cast.action, (now-cast.start)*25)
    if (now-e.recoilAt < 0.28) return finale('hurt', (now-e.recoilAt)*75)
    const move = distance(e,b)>1 && e.wait <= now
    return finale(move?'move':'idle', (now*25)%(move?48:80),move?e.facing:1)
  }
  if (b.win) return clip('death', ending)
  // A new cast may begin during the reveal. Keep its ground mark and reserve
  // at least the final 40% of its windup for the matching attack pose.
  const reveal = w ? min(0.96, w.start + 0.6 * (w.end - w.start) - b.transformedAt) : 0.96
  if (phaseTime >= 0 && phaseTime < reveal) return clip(empress ? 'ascend' : 'bloom', phaseTime / reveal, 0)
  if (w) {
    const t = sat((now - w.start) / (w.end - w.start))
    if (w.kind === '折返') return pose('return', 45 + 23 * t, -direction(w.theta), 2)
    if (w.length)
      return pose(
        w.kind === '穿庭' ? 'charge' : 'return',
        25 * t,
        direction(w.theta),
        w.kind === '穿庭' ? 1 : 2,
      )
    const phase = w.phase ?? stage,
      name = spell(w.kind, w.theta, phase)
    return pose(name, strike(name, phase) * t, 1, phase)
  }
  if (dash) {
    const back = dash.kind === '折返',
      single = dash.kind === '穿庭'
    return pose(
      single ? 'charge' : 'return',
      (back ? 68 : 25) + (dash.length - dash.remaining) / 12,
      direction(dash.theta) * (back ? -1 : 1),
      single ? 1 : 2,
    )
  }
  // The grip opens as the gates resolve, then the arms settle. Phase one
  // uses its own costume's casting gesture without the spell's floor effects.
  const rite = b.ritual ?? b.lastRitual
  if (rite && rite.phase !== 3 && !(entrance < 1 && empress) && now >= rite.start && now < rite.end + 0.38 && (b.ritual || rite.phase === stage)) {
    // Crossing half HP while channeling queues the reveal until release.
    const action = rite.phase === 2 ? 'summon' : empress ? 'ring' : 'moon'
    const impact = rite.phase === 2 ? (empress ? 34 / 76 : 24 / 59) : (empress ? 34 / 60 : 31 / 53)
    const t = sat((now - rite.start) / (rite.end - rite.start))
    return clip(action, impact * t + (1 - impact) * sat((now - rite.end) / 0.38), rite.phase)
  }
  if (phaseTime >= 0.96 && phaseTime < 1.25)
    return clip('enter', 0.58 + (0.42 * (phaseTime - 0.96)) / 0.29, 2)
  // The title sequence holds combat at tick zero. Never replay it once combat starts.
  if (!b.second && entrance < 1) return clip('enter', entrance, 1)
  if (last && now - last.time < 0.46) {
    const t = (now - last.time) / 0.46
    if (last.kind === '穿庭') return pose('charge', 45 + 14 * t, direction(last.theta))
    if (last.kind === '折返') return pose('return', 88 + 14 * t, -direction(last.theta), 2)
    const name = spell(last.kind, last.theta, last.phase)
    return pose(name, strike(name, last.phase) + t * 24, 1, last.phase)
  }
  if (now - e.recoilAt < 0.24) return clip('hurt', (now - e.recoilAt) / 0.24)
  const move = distance(e, b) > 1 && e.wait <= now
  const period = move ? (empress ? 1.92 : 1.6) : empress ? 3.2 : 3
  return clip(move ? 'move' : 'idle', (now % period) / period, stage, move ? e.facing : 1)
}
function royal(g: Brush, b: Battle, p: Pose) {
  const rig = b.wave === 20 ? queen : lord
  g.save()
  g.scale(0.222 * p.flip, 0.222)
  if (p.phase === 3) {
    bind(g)
    g.translate(0,-15)
    const frames:Record<string,number> = {death:93,enter:55,ascend:115,idle:80,move:48,hurt:21,dance:100,fall:94,nova:95}
    const q = finalPose(p.name,p.frame,frames[p.name])
    // The two outer arms issue the command while the skill continues.
    const r = b.ritual ?? b.lastRitual
    if (r?.phase === 3 && r.end-r.start < transitionDuration && !b.win && b.time < r.end + 0.9) {
      const command = finalPose('summon',floor((b.time-r.start)*37.5),90)
      q.raise = max(q.raise,command.raise)
      q.cross = max(q.cross,command.cross)
      q.cast = max(q.cast,command.cast)
      q.dive = max(q.dive,command.dive)
      q.orbit += command.orbit
    }
    const age = b.time - b.boss!.recoilAt
    if (age < 0.28 && ['dance','fall','nova'].includes(p.name)) {
      const recoil = finalPose('hurt',floor(age*75),21)
      q.hit = recoil.hit
      q.tilt += recoil.tilt * 0.45
      q.x += recoil.x * 0.45
    }
    drawFinalBody(q)
  } else if (p.name === 'charge' || p.name === 'return') lord.drawDashBody(g, p.name === 'return', p.frame)
  else {
    const row = rig.actions.find((a) => a[0] === p.phase && a[1] === p.name)!
    g.translate(-340, -263)
    rig.draw(
      g,
      row,
      min(p.frame, Number(row[3]) - 1),
      ['moon', 'cut', 'star', 'ring', 'diagonal', 'summon'].includes(p.name),
    )
  }
  g.restore()
}
export function drawFoe(g: Brush, e: Mob, b: Battle, reduced: boolean, ending = 0, entrance = 1, sharePoses = false) {
  const boss = e.k === 8,
    w = e.warn,
    d = e.dash
  g.save()
  g.translate(e.x, e.y)
  if (d && !reduced) {
    const speed = boss ? 300 : 320
    g.save()
    g.rotate(d.theta)
    wake(g, (d.length - d.remaining) / speed, d.length / speed, speed, boss)
    g.restore()
  }
  if (e.core !== undefined) {
    bind(g)
    g.scale(.19,.19)
    const attack = floor((b.time-e.attackAt)*25)
    if (attack < 64) drawCore(e.core,'attack',attack,64)
    else drawCore(e.core,'idle',floor(b.time*25)%64,64)
  } else if (boss) royal(g, b, bossPose(e, b, ending, entrance))
  else {
    if (e.arrivingUntil && e.arrivingUntil > b.time && !reduced) {
      const t = sat((b.time - e.born) / (e.arrivingUntil - e.born))
      g.globalAlpha *= 0.46 + 0.54 * sat(t * 3)
      g.translate(0, 8 * (1 - t) ** 2 - 3 * Math.sin(t * PI))
    }
    const p = mobPose(e, b)
    // Reuse neighbouring poses under load. Keep precise attack timing for
    // every telegraph, dash, follow-up and release. Never snap positions.
    if (sharePoses && !w && !d && !e.follow && sharedClips.has(p.name)) {
      p.frame = floor(p.frame / 8) * 8
    }
    const light = reduced ? 0 : sat((e.flash - b.time) / 0.065)
    if (e.k === 4 && p.name === 'shoot') {
      // Keep the bow at the muzzle while aiming above and below the player.
      const angle = w?.theta ?? e.follow?.theta ?? e.release?.theta ?? 0
      const draw = sat(min(p.frame / 22, (94 - p.frame) / 30))
      const size = e.elite ? 1.23 : 1
      g.save()
      // Reduce the turn to ±90° on either side, including a target above-left.
      g.rotate(Math.atan2(Math.sin(angle) * p.flip, cos(angle) * p.flip) * draw)
      g.translate(-9 * p.flip * size * draw, (20 * size - 12) * draw)
      small(g, e.k, e.tier, p, e.elite, light)
      g.restore()
    } else small(g, e.k, e.tier, p, e.elite, light)
  }
  if (w) {
    const t = sat((b.time - w.start) / (w.end - w.start))
    if (w.length) {
      if (!boss) {
        g.save()
        g.scale(direction(w.theta), 1)
        hornlight(g, 0, 0, t)
        g.restore()
      }
      g.rotate(w.theta)
      brace(g, t, boss, w.kind === '折返')
    } else if (e.k === 4) spark(g, min(0.999, t), false)
  } else if (e.follow?.kind === '连射') {
    const { start, end } = e.follow
    spark(g, min(0.999, sat((b.time - start) / (end - start))), false)
  }
  g.restore()
}

function mark(kind: string) {
  switch (kind) {
    case '自爆':
    case 'bloom':
      return 'mushroom'
    case '落月':
    case 'moon':
      return 'moon'
    case '缺月':
    case 'crescent':
      return 'cut'
    case '星裁':
      return 'star'
    case '空冕':
      return 'ring'
  }
}
export function danger(g: Brush, e: Mob, now: number, edgeOnly = false) {
  if (e.follow?.kind === '挑击') {
    const { x, y, theta, start, end } = e.follow
    g.save()
    g.translate(x, y)
    g.rotate(theta)
    antlerWarning(g, e.tier, sat((now - start) / (end - start)), edgeOnly)
    g.restore()
    return
  }
  const w = e.warn
  if (!w || w.cast) return
  const kind = mark(w.kind)
  if (!kind) return
  g.save()
  g.translate(w.x, w.y)
  if (kind === 'cut' || kind === 'star') g.rotate(w.theta)
  const geometry = kind === 'mushroom' ? { ...threats, mushroom: mushroomRadius(e.tier) } : threats
  if (edgeOnly) {
    g.lineWidth = 1
    g.strokeStyle = '#ff8076ad'
    g.stroke(contour(kind, geometry))
  } else {
    const delay = w.end - w.start
    // Freeze can delay detonation beyond its original deadline.
    ward(g, kind, geometry, min(now - w.start, delay - 0.00001), delay, w.phase)
  }
  g.restore()
}
export function impact(g: Brush, v: Fx, now: number, reduced: boolean) {
  const age = now - v.start,
    kind = mark(v.style)
  g.save()
  g.translate(v.x, v.y)
  if (kind) {
    if (kind === 'cut' || kind === 'star') g.rotate(v.theta ?? 0)
    const geometry = kind === 'mushroom' ? { ...threats, mushroom: v.r } : threats
    ward(g, kind, geometry, 1 + age, 1, v.pulse)
    if (kind === 'mushroom' && !reduced) spark(g, age / 0.42, true)
  } else if (v.style === 'coreBreak') {
    bind(g)
    g.scale(.19,.19)
    drawCore(v.pulse,'break',min(50,floor(age*25)),51)
  } else if (v.style === 'death' && v.pulse !== 10) {
    if (!reduced || v.pulse === 6) {
      const k = v.pulse!,
        name = k === 6 ? 'split' : 'death'
      const t = sat(age / (v.end - v.start))
      g.globalAlpha *= min(1, (1 - t) * 4)
      small(g, k, v.tier ?? 0, rigPose(name, t, v.theta ?? 1), v.gilded)
    }
  } else if (v.style === 'antler') {
    g.rotate(v.theta ?? 0)
    antlerStrike(g, v.tier ?? 1, sat(age / (v.end - v.start)), reduced)
  } else if (v.style === 'brake') {
    g.rotate(v.theta ?? 0)
    if (!reduced) brake(g, age / 0.3, v.pulse === 8)
  } else if (v.style === 'shards') spark(g, age / 0.32, true)
  else if (v.style === 'loose') spark(g, age / 0.22, true)
  else {
    g.restore()
    return false
  }
  g.restore()
  return true
}
export { arrow }
