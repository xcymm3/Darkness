import { worldW, worldH, viewW, viewH } from './arena.ts'
export { ground } from './greenhouse.ts'

// Tint once at the source's native resolution. Keep a single surface per
// loaded map, reusing it on entry to night and on return to a new campaign.
// Paths and the witch remain on the full-resolution gameplay surface.
const backgrounds = new WeakMap<HTMLImageElement, { canvas: HTMLCanvasElement; night: boolean }>()

export function drawMap(
  g: CanvasRenderingContext2D,
  map: HTMLImageElement,
  x: number,
  y: number,
  night: boolean,
) {
  const tint = night ? '#120a1bef' : '#0b0a13ef'
  let cached = backgrounds.get(map)
  if (cached?.night !== night && typeof document !== 'undefined') {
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
      cached = { canvas, night }
      backgrounds.set(map, cached)
    }
  }
  const source = cached?.night === night ? cached.canvas : map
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
  }
}

export function canvasSize(width: number, height: number, ratio: number, budget = 1) {
  const native = Math.min(2560 / width, Math.max(1, ratio))
  // The low tier still gives the 640-unit world at least two pixels per unit.
  const scale = Math.max(1280 / width, native * budget)
  return [Math.round(width * scale), Math.round(height * scale)] as const
}
