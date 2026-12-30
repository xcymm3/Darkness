import type { Point } from './battle.ts'

// All four 148 × 240 frames share a boot line. Keep the solid silhouette
// stable through turns, walking and recoil. Loose hair, scarf and FX are safe.
export const witchScale = 0.72
export const bootOffset = 27 * witchScale
const parts = [
  [0, -19, 8], // crown
  [-8, -14, 5.5], [8, -14, 5.5], // brim
  [0, -8, 10], // head
  [0, 2, 8.5], [0, 10, 7.5], // sleeves and dress
  [0, 20.5, 6], // legs and boots
] as const
const body = parts.map(([x, y, r]) => ({ x: x * witchScale, y: y * witchScale, r: r * witchScale }))
export const witchHalfWidth = Math.ceil(Math.max(...body.map(b => Math.abs(b.x) + b.r)))
export const witchHalfHeight = Math.ceil(Math.max(...body.map(b => Math.abs(b.y) + b.r)))

// One boolean per attacker, even where the parts overlap. For moving threats
// test the entire path from the previous position to the new one.
export function touchesWitch(p: Point, target: Point, radius: number, from = target) {
  const x = from.x - p.x, y = from.y - p.y
  const dx = target.x - from.x, dy = target.y - from.y
  if (Math.abs(x) > witchHalfWidth + radius + Math.abs(dx) ||
      Math.abs(y) > witchHalfHeight + radius + Math.abs(dy)) return false
  const length2 = dx * dx + dy * dy
  for (const part of body) {
    const px = part.x - x, py = part.y - y
    const t = length2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / length2)) : 0
    const ax = px - t * dx, ay = py - t * dy, r = radius + part.r
    if (ax * ax + ay * ay <= r * r) return true
  }
  return false
}

// Area attacks can have holes or narrow safe lanes.
export function overlapsWitch(p: Point, hit: (center: Point, radius: number) => boolean) {
  return body.some(part => hit({ x: p.x + part.x, y: p.y + part.y }, part.r))
}
