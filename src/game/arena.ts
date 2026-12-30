import { cfg } from './state.ts'
import type { Point } from './battle.ts'

export const [worldW, worldH] = cfg.map
export const [viewW, viewH] = cfg.view
export const center = { x: worldW / 2, y: worldH / 2 } as const

export function cameraAt(p: Point) {
  return {
    x: Math.min(worldW - viewW, Math.max(0, p.x - viewW / 2)),
    y: Math.min(worldH - viewH, Math.max(0, p.y - viewH / 2)),
  }
}

export function onMap(p: Point, inset: number, insetY = inset) {
  return p.x >= inset && p.x <= worldW - inset && p.y >= insetY && p.y <= worldH - insetY
}
