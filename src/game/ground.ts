// World-space ink, drawn at the physical canvas resolution instead of scaling a second bitmap.
type Patch = { x: number; y: number; edge: Path2D; shade: Path2D; mint: Path2D }
let patches: Patch[] | undefined
function engrave() {
  const out: Patch[] = []
  let seed = 71
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < 688; y += 128)
    for (let x = 0; x < 1280; x += 128) {
      const edge = new Path2D(),
        shade = new Path2D(),
        mint = new Path2D()
      out.push({ x, y, edge, shade, mint })
      for (let i = 0; i < 9; i++) {
        const a = x + 128 * random(),
          b = y + 128 * random()
        if (i < 2) {
          // Splintered paving and seams.
          const d = random() * 17 + 9
          edge.moveTo(a - d, b)
          edge.lineTo(a - d + 5, b - 3)
          edge.lineTo(a + 4, b - 3)
          edge.lineTo(a + 10, b - 6)
          shade.moveTo(a + 4, b - 3)
          shade.lineTo(a - 2, b + 1)
          shade.lineTo(a + 1, b + 3)
          shade.lineTo(a - 7, b + 7)
        } else if (i === 2) {
          for (let j = -2; j <= 2; j++) {
            const h = 4 + random() * 8
            const blade = j === -1 ? mint : edge
            blade.moveTo(a + j * 2, b)
            blade.quadraticCurveTo(a + j * 2, b - h * 0.65, a + j * 6 - 1, b - h)
            blade.lineTo(a + j * 3 + 1, b - h * 0.52)
          }
        } else {
          const size = random() * 2 + 0.3
          edge.moveTo(a, b)
          edge.lineTo(a + size, b - size * 0.44)
          edge.lineTo(a + size * 2, b)
        }
      }
    }
  return out
}
let compass: Path2D | undefined
function seal() {
  const p = new Path2D()
  for (const r of [38, 42, 64, 66, 78]) {
    p.moveTo(r, 0)
    p.arc(0, 0, r, 0, Math.PI * 2)
  }
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16
    const line = (r: number, da: number) => p.lineTo(Math.cos(a + da) * r, Math.sin(a + da) * r)
    p.moveTo(Math.cos(a) * 78, Math.sin(a) * 78)
    line(j % 4 ? 72 : 66, 0)
    if (j % 4 === 0) {
      line(53, 0.12)
      line(38, 0)
      line(53, -0.12)
      line(66, 0)
    }
  }
  return p
}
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
  const tint = night ? '#18091d99' : '#02111255'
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
    (x / 1280) * map.width,
    (y / 688) * map.height,
    map.width / 2,
    map.height / 2,
    x,
    y,
    640,
    344,
  )
  if (source === map) {
    g.fillStyle = tint
    g.fillRect(x, y, 640, 344)
  }
}

export function ground(g: CanvasRenderingContext2D, x: number, y: number, night = false) {
  patches ??= engrave()
  g.save()
  g.lineWidth = 0.72
  for (const p of patches) {
    if (p.x + 156 < x || p.x > x + 670 || p.y + 156 < y || p.y > y + 370) continue
    g.strokeStyle = night ? '#292036' : '#193032'
    g.stroke(p.edge)
    g.strokeStyle = '#00070a'
    g.stroke(p.shade)
    g.strokeStyle = night ? '#554254' : '#315350'
    g.stroke(p.mint)
  }
  g.translate(640, 344)
  g.scale(1, 0.74)
  g.strokeStyle = night ? '#542138' : '#204041'
  g.stroke((compass ??= seal()))
  g.restore()
}
export function canvasSize(width: number, height: number, ratio: number, budget = 1) {
  const native = Math.min(2560 / width, Math.max(1, ratio))
  // The low tier still gives the 640-unit world at least two pixels per unit.
  const scale = Math.max(1280 / width, native * budget)
  return [Math.round(width * scale), Math.round(height * scale)] as const
}
