import type { Mob, Point } from './battle.ts'
import { burning } from './fire.ts'
import { fill, glint, outline, type Brush } from './ink.ts'
import { voltMark } from './volt.ts'

const ink = '#040911'
const northStar = 'M0-5.4 Q.7-1.1 4.8 0 Q.9.6 0 5.1 Q-.8.8-4.8 0 Q-.7-.9 0-5.4Z'

// Keep the centre fixed to the collision point, including during a flinch.
export function footStar(g: Brush, p: Point, hurt: boolean) {
  g.save()
  g.translate(p.x, p.y)
  outline(g, northStar, ink, ink, 1.9)
  fill(g, northStar, hurt ? '#ff3742' : '#fff0cf')
  if (hurt) glint(g, 0, 0, 1.65, '#fff0cf')
  g.restore()
}

function frostMark(g: Brush, phase: number) {
  outline(g, 'M0-7 L3-2 5-3 4 1 0 6-4 2-5-3-3-2Z', '#92e5ff', ink, 1.25)
  fill(g, 'M0-6 0 4-2-1ZM-4-2-1 1-1 3Z', '#f2fff6')
  fill(g, 'M0-6 2-1 0 4ZM4-2 3 1 0 5Z', '#348dbc')
  glint(g, 1.8, -2.3, 1.25 + .55 * Math.sin(phase), '#efffff')
}

// The vial marks poisoning even when the spell has no stacking effect.
function venomMark(g: Brush) {
  outline(g, 'M-2.8-5H2.8V-3H1.7L1.8-1.6Q7 4 2 5H-2Q-7 4-1.8-1.6L-1.7-3H-2.8Z', '#dbff83', ink, 1.1)
  fill(g, 'M-1-3H1V-1L2 0Q0-1-2 1L-1-1Z', '#132a20')
  fill(g, 'M-3 2Q0 0 3 1Q4 4 1 4H-1Q-3 4-3 2', '#96d42f')
  fill(g, 'M-2 2L0 1-1 3Z', '#fcffba')
}

function venomDrops(g: Brush, x: number, y: number, count: number, now: number, quiet: boolean) {
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 5)
    const offset = i % 5 - (Math.min(5, count - row * 5) - 1) / 2
    const lift = quiet ? 0 : Math.sin(now * 6 + i * 1.2) * .75
    g.save()
    g.translate(x + offset * 7, y + row * 8 - offset ** 2 * .85 + lift)
    outline(g, 'M0-4Q.5-2 2 0C5 4-4.6 5-2.3 0Z', '#cafa44', '#0a1c13', 1.2)
    fill(g, 'M-1.3 0Q-2 2-.5 2L0-1Z', '#ffffc9')
    g.restore()
  }
}

export function statusMarks(g: Brush, e: Mob, width: number, now: number, quiet: boolean) {
  const marks = Object.keys(e.marks).filter((k) => e.marks[+k]! > now)
  if (!marks.length) return
  const radius = width * (e.elite ? .73 : .49)
  const y = e.y - Math.max(32, radius + 11)
  for (let i = 0; i < marks.length; i++) {
    const k = marks[i]
    const x = e.x + 10.5 * (i - (marks.length - 1) / 2)
    if (k === '0') burning(g, x, y, quiet ? 0 : now * 17 + e.id)
    else if (k === '2') voltMark(g, x, y)
    else {
      g.save()
      g.translate(x, y)
      if (k === '1') frostMark(g, quiet ? 0 : now * 9 + e.id)
      else if (k === '3') venomMark(g)
      else if (k === '4') fill(g, 'M-4 -4Q8 -4 1 4Q4 -2 -4 -4Z', '#74ffda')
      else fill(g, 'M2 -5Q-2 2 5 2Q-3 8 -4 -1Q-3 -5 2 -5Z', '#d2a2fc')
      g.restore()
    }
  }
  if (e.marks[3]! > now && e.poison?.layers.length) {
    const count = e.poison.layers.length
    venomDrops(g, e.x, e.y + Math.max(20, radius + 3), count, now, quiet)
  }
}
