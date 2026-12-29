import { fill, outline, tau, type Brush } from './ink.ts'
import { threats } from './threats.ts'

const thorn = 'M-10 0L-1-6L-3-1H1L5-5L4-1L9 0L4 1L5 5L1 1H-3L-1 6Z'
const eye = 'M-9 0L-2-2L1-6L4-2L9 0L4 2L1 6L-2 2ZM-2 0L1 2L4 0L1-2Z'
const split = 'M-10 0L1-6L-2-1L6-2L9-6L8 0L9 6L6 2L-2 1L1 6Z'
const trail = 'M0 0Q7-4 23-1L12 0L16 2Q6 1 0 0Z'

// Draw inside the caller's actual damage mask. The rim stays still while
// the tips run down to the centre, or stop at the lip of the safe hollow.
export function runicFuse(
  g: Brush,
  shape: 'disk' | 'ring' | 'cross' | 'crescent',
  outer: number,
  inner: number,
  progress: number,
) {
  const cross = shape === 'cross'
  const count = cross ? 4 : outer >= 100 ? 12 : outer >= 60 ? 8 : 6
  const stop = inner ? inner + 10 : Math.min(outer / 3, 22)
  const x = outer - 10 - (outer - 10 - stop) * progress
  const size = cross ? 1.25 : Math.min(1, outer / 58)
  const color = progress > 0.8 ? '#fff3d3' : '#ffc685'
  for (let i = 0; i < count; i++) {
    const angle = (i * tau) / count
    if (shape === 'crescent' && Math.min(angle, tau - angle) < threats.arc) continue
    g.save()
    g.rotate(angle)
    g.translate(x, 0)
    g.scale(size, size)
    fill(g, trail, '#fc2644')
    outline(g, cross ? split : i % 2 ? eye : thorn, color, '#1c0816', 0.95)
    g.restore()
  }
}
