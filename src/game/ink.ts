// Only immutable silhouette strings are cached. Animated geometry is drawn directly.
export type Brush = CanvasRenderingContext2D
const paths = new Map<string, Path2D>()
export function fill(g: Brush, d: string, color: string) {
  let path = paths.get(d)
  if (!path) {
    path = new Path2D(d)
    paths.set(d, path)
  }
  g.fillStyle = color
  g.fill(path)
}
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
