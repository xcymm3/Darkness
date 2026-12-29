import { cfg, enemies } from './state.ts'
import { threats } from './threats.ts'

export type Tier = 0 | 1 | 2
type Form = { name: string; hp: number; speed: number }
type Family = readonly [Form, Form, Form]

// Kinds follow the existing battle IDs. Boss (8) and treasure (10) never draw a tier.
// Only base forms depend on the garden catalog. There is no wave input to these stats.
function family(k: number, middle: Form, high: Form): Family {
  const base = k === 9 ? { hp: 8, speed: 80 } : cfg.enemies[k]!
  return [{ name: enemies[k]!, hp: base.hp, speed: base.speed }, middle, high]
}

export const families: Readonly<Record<number, Family>> = {
  0: family(0, { name: '棘芽灵', hp: 32, speed: 60 }, { name: '噬月花兽', hp: 104, speed: 69 }),
  1: family(1, { name: '镰翼蝠', hp: 26, speed: 107 }, { name: '蚀月蝠', hp: 76, speed: 110 }),
  2: family(2, { name: '铁苔卫', hp: 180, speed: 36 }, { name: '荆冠甲卫', hp: 540, speed: 39 }),
  3: family(3, { name: '镰角兽', hp: 108, speed: 64 }, { name: '灾角兽', hp: 320, speed: 68 }),
  4: family(4, { name: '双弦弩偶', hp: 82, speed: 48 }, { name: '星弦弩偶', hp: 238, speed: 52 }),
  5: family(5, { name: '裂烬菇', hp: 54, speed: 81 }, { name: '日蚀菇', hp: 156, speed: 84 }),
  6: family(6, { name: '三生荚', hp: 104, speed: 50 }, { name: '四相荚', hp: 290, speed: 54 }),
  7: family(7, { name: '双铃使', hp: 120, speed: 45 }, { name: '星铃祭司', hp: 355, speed: 48 }),
  9: family(9, { name: '棘芽', hp: 19, speed: 85 }, { name: '绯花芽', hp: 48, speed: 91 }),
}
export const monsterName = (e: { k: number; tier: Tier }) => families[e.k]?.[e.tier].name ?? enemies[e.k]!

// The spawn quota is apportioned before the usual shuffle. Small families cannot
// randomly skip an entire tier. An edge retry carries its original ticket.
export function tierCounts(wave: number, count: number): [number, number, number] {
  const next = (start: number) => Math.round((count * Math.max(0, Math.min(5, wave - start))) / 5)
  const advanced = next(5)
  const high = next(12)
  return [count - advanced, advanced - high, high]
}

export function familyPool(k: number, wave: number, count: number) {
  return tierCounts(wave, count).flatMap((n, tier) =>
    Array.from({ length: n }, () => ({ k, tier: tier as Tier })),
  )
}

// Unscheduled arrivals (including boss reinforcements) use the dominant rank.
// Split children always receive their parent's rank explicitly.
export const dominantTier = (wave: number): Tier => tierCounts(wave, 1).indexOf(1) as Tier
export const secondArrowDelay = 0.32
export const mushroomRadius = (tier: Tier) => threats.mushroom + 10 * tier
export const antler = { reach: 44, halfAngle: Math.PI / 3, halfWidth: 10, side: 62, delay: 0.36 }

type Point = { x: number; y: number }
export function antlerHit(origin: Point & { theta: number }, tier: Tier, target: Point) {
  if (!tier) return false
  const x = target.x - origin.x,
    y = target.y - origin.y
  const cos = Math.cos(origin.theta),
    sin = Math.sin(origin.theta)
  const forward = x * cos + y * sin,
    side = y * cos - x * sin
  if (tier === 2 && Math.abs(forward) <= antler.halfWidth && Math.abs(side) <= antler.side) return true
  const d = Math.hypot(x, y)
  return d <= antler.reach && forward + 1e-8 >= d * Math.cos(antler.halfAngle)
}
