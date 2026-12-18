// Only immutable silhouette strings are cached. Animated geometry is drawn directly.
export type Brush = CanvasRenderingContext2D
const paths = new Map<string, Path2D>()
function cached(d: string) {
  let path = paths.get(d)
  if (!path) {
    path = new Path2D(d)
    paths.set(d, path)
  }
  return path
}
export function fill(g: Brush, d: string, color: string) {
  g.fillStyle = color
  g.fill(cached(d))
}
export function outline(g: Brush, d: string, color: string, edge: string, width = 1) {
  fill(g, d, color)
  g.lineJoin = 'round'
  g.strokeStyle = edge
  g.lineWidth = width
  g.stroke(cached(d))
}
export function burst(g: Brush, t: number, r: number, color: string, n = 7) {
  g.save()
  for (let i = 0; i < n; i++) {
    g.rotate(2.39996)
    glint(g, (0.35 + 0.65 * t) * r * (0.72 + 0.14 * (i % 3)), 0, (1 - t) * 5, i % 3 ? color : '#fff0db')
  }
  g.restore()
}
export const tau = 2 * Math.PI
export function arc(g: Brush, r: number, start: number, end: number, color: string, width: number) {
  g.beginPath()
  g.arc(0, 0, r, start, end)
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke()
}
export function glint(g: Brush, x: number, y: number, r: number, color = '#ffefd1') {
  g.save()
  g.translate(x, y)
  g.scale(r, r)
  fill(g, 'M-0.8 0L-.16 -.15L0 -1.2L.16 -.15L.8 0L.16 .15L0 1.2L-.16 .15Z', color)
  g.restore()
}
