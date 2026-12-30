import { cfg, enemies } from './state.ts'
import { threats } from './threats.ts'

export type Tier = 0 | 1 | 2
type Form = { name: string; hp: number; speed: number }
type Family = readonly [Form, Form, Form]

// HP is set once per form. Wave composition, campaign difficulty and elite
// modifiers are applied separately and never change an existing creature.
export const tierHealth = [1, 9, 130] as const
function family(k: number, middle: string, middleSpeed: number, high: string, highSpeed: number): Family {
  const base = k === 9 ? { hp: 4, speed: 70 } : cfg.enemies[k]!
  return [
    { name: enemies[k]!, hp: base.hp, speed: base.speed },
    { name: middle, hp: base.hp * tierHealth[1], speed: middleSpeed },
    { name: high, hp: base.hp * tierHealth[2], speed: highSpeed },
  ]
}

export const families: Readonly<Record<number, Family>> = {
  0: family(0, '棘芽灵', 60, '噬月花兽', 69),
  1: family(1, '镰翼蝠', 107, '蚀月蝠', 110),
  2: family(2, '铁苔卫', 36, '荆冠甲卫', 39),
  3: family(3, '镰角兽', 64, '灾角兽', 68),
  4: family(4, '双弦弩偶', 48, '星弦弩偶', 52),
  5: family(5, '裂烬菇', 81, '日蚀菇', 84),
  6: family(6, '三生荚', 50, '四相荚', 54),
  7: family(7, '双铃使', 45, '星铃祭司', 48),
  9: family(9, '棘芽', 85, '绯花芽', 91),
}
export const monsterName = (e: { k: number; tier: Tier }) => families[e.k]?.[e.tier].name ?? enemies[e.k]!

// Replace base forms over waves 6–10. A few high forms enter after the
// first boss. Spread the second transition across the entire second act.
const highPercent = [5, 8, 12, 18, 28, 50, 68, 84, 100] as const // waves 11–19
export function tierCounts(wave: number, count: number): [number, number, number] {
  const advanced = Math.round(count * Math.max(0, Math.min(5, wave - 5)) / 5)
  const percent = wave <= 10 ? 0 : highPercent[wave - 11] ?? 100
  const high = Math.round(count * percent / 100)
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
export function antlerHit(origin: Point & { theta: number }, tier: Tier, target: Point, margin = 0) {
  if (!tier) return false
  const x = target.x - origin.x,
    y = target.y - origin.y
  const cos = Math.cos(origin.theta),
    sin = Math.sin(origin.theta)
  const forward = x * cos + y * sin,
    side = y * cos - x * sin
  if (tier === 2 && Math.hypot(Math.max(0, Math.abs(forward) - antler.halfWidth),
    Math.max(0, Math.abs(side) - antler.side)) <= margin) return true
  const d = Math.hypot(x, y)
  const c = Math.cos(antler.halfAngle), s = Math.sin(antler.halfAngle)
  if (forward + 1e-8 >= d * c) return d <= antler.reach + margin
  const along = Math.max(0, Math.min(antler.reach, forward * c + Math.abs(side) * s))
  return Math.hypot(forward - along * c, Math.abs(side) - along * s) <= margin
}
