import { height, mix, path, spine, width } from './bookbinding.ts'
import type { Brush } from './ink.ts'

export const turnMs = 590
// The target spread is already on the canvas. Leave the old receiving page
// in place until the new leaf reaches it, then curl the free edge over both.
export function curl(g: Brush, old: HTMLCanvasElement, t: number, direction: number, paintNew: () => void) {
  if (t >= 1) return
  const p = (1 - Math.cos(t * Math.PI)) * 0.5
  const bend = Math.sin(Math.PI * p)
  const edge = 582 * (1 - 2 * p),
    curl = 68 * bend,
    lift = 32 * bend
  const contour = `M${edge + curl * 0.65} ${42 - lift} Q${edge - curl} 336 ${edge - curl * 0.35} ${740 + lift}`
  const stationary = `${contour}L-582 740V42Z`
  const flap = `${contour}Q${(edge - curl) / 2} ${729 - lift} 0 759V57Q${edge * 0.52} ${26 - lift} ${edge + curl * 0.65} ${42 - lift}Z`
  g.save()
  g.translate(spine, 0)
  g.scale(direction, 1)
  g.save()
  // Hold the far half flat until it is hidden by the turning sheet.
  g.clip(new Path2D(stationary))
  g.scale(direction, 1)
  g.drawImage(old, -spine, 0, width, height)
  g.restore()
  const shadow = mix(g, edge - curl, 0, edge + 125 * bend + 0.1, 0, '#2c160100', '#23110577', '#2c160100')
  g.globalAlpha = bend
  g.fillStyle = shadow
  g.fillRect(edge - curl, 45, 190, 690)
  g.globalAlpha = 1
  const paper = mix(g, edge - 100, 0, edge + 90, 0, '#966b3e', '#dcb886', '#fff1c9', '#cb9d61')
  g.shadowColor = '#16070899'
  g.shadowBlur = 24 * bend
  g.shadowOffsetX = direction * bend * 10
  path(g, flap, paper, '#784b24', 1.4)
  g.shadowColor = 'transparent'
  g.save()
  g.clip(new Path2D(flap))
  // Foreshorten the old printing on the outward face. The reverse side
  // picks up the new page as it settles against the binding.
  g.save()
  g.transform(
    direction * Math.max(0.001, Math.abs(edge) / 582),
    (-direction * Math.sign(edge) * lift) / 582,
    0,
    1 + (lift * 2) / 700,
    0,
    -lift,
  )
  g.translate(-spine, 0)
  g.globalAlpha = 1 - bend * 0.55
  if (edge > 0) g.drawImage(old, 0, 0, width, height)
  else paintNew()
  g.restore()
  g.globalAlpha = bend
  g.fillStyle = mix(g, edge - 95, 0, edge + 80, 0, '#8c5b2d00', '#84551e68', '#fff3c4aa', '#361b05a9', '#361b0500')
  g.fillRect(edge - 95, 0, 175, height)
  g.restore()
  path(g, contour, null, '#ffeac0', 2.3)
  g.restore()
}
