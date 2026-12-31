import { worldW, worldH, viewW, viewH } from './arena.ts'
import { glass, ground } from './greenhouse.ts'
import { nightPaving } from './night-effects.ts'
export { ground }

// One world-space backing store at the source texture size. Never allocate
// another screen-density canvas for the transparent glass or on a resize.
const backgrounds = new WeakMap<HTMLImageElement, {
  canvas: HTMLCanvasElement; night: boolean; windows: HTMLImageElement | undefined
}>()

function decorate(g: CanvasRenderingContext2D, night: boolean, windows?: HTMLImageElement) {
  ground(g, 0, 0, night, worldW, worldH)
  if (night) nightPaving(g)
  if (windows) glass(g, windows, night)
}

export function drawMap(
  g: CanvasRenderingContext2D,
  map: HTMLImageElement,
  x: number,
  y: number,
  night: boolean,
  windows?: HTMLImageElement,
) {
  const tint = night ? '#120a1bef' : '#0b0a13ef'
  let cached = backgrounds.get(map)
  if ((cached?.night !== night || cached.windows !== windows) && typeof document !== 'undefined') {
    const canvas = cached?.canvas ?? document.createElement('canvas')
    if (!cached) {
      canvas.width = map.width
      canvas.height = map.height
    }
    const ctx = canvas.getContext('2d', { alpha: false })
    if (ctx) {
      ctx.drawImage(map, 0, 0)
      ctx.fillStyle = tint
      ctx.fillRect(0, 0, map.width, map.height)
      ctx.save()
      ctx.scale(map.width / worldW, map.height / worldH)
      decorate(ctx, night, windows)
      ctx.restore()
      cached = { canvas, night, windows }
      backgrounds.set(map, cached)
    }
  }
  const source = cached?.night === night && cached.windows === windows ? cached.canvas : map
  g.drawImage(
    source,
    (x / worldW) * map.width,
    (y / worldH) * map.height,
    (viewW / worldW) * map.width,
    (viewH / worldH) * map.height,
    x,
    y,
    viewW,
    viewH,
  )
  if (source === map) {
    g.fillStyle = tint
    g.fillRect(x, y, viewW, viewH)
    decorate(g, night, windows)
  }
}

export function canvasSize(width: number, height: number, ratio: number, budget = 1, maxWidth = 2560) {
  const native = Math.min(2560 / width, Math.max(1, ratio))
  // The low tier still gives the 640-unit world at least two pixels per unit.
  const scale = Math.max(1280 / width, Math.min(maxWidth / width, native * budget))
  return [Math.round(width * scale), Math.round(height * scale)] as const
}
