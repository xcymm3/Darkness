import { rests, skills } from './actors.ts'
import type { Brush } from './ink.ts'
import type { Folio } from './codex-data.ts'
import { drawTier } from './tiers/draw.js'
import * as lord from './moonLord.js'
import * as queen from './starEmpress.js'
import { bind } from './finale/ink.js'
import { drawCore } from './finale/cores.js'
import { pose } from './finale/queen.js'
import { body } from './finale/body.js'
import { tarotInk } from './ink-tarot.ts'
import { inkGear } from './ink-gear.ts'
import { traitMark } from './trait-marks.ts'
import { spellArt } from './spell-art.ts'
import { rolledTrait } from './growth.ts'

export type Prints = Map<Folio, CanvasImageSource>
export const qualityInk = ['#f3e3bf', '#70cafa', '#d497ff', '#ffaf4e']
const sparkInk = ['#ff533d', '#a5e6ff', '#eee3ff', '#b8ec8e', '#6affcb', '#f7a6ff']
const { PI, sin, cos, floor } = Math

// Canvas images live outside the SVG document. Resolve the game's ink and paper
// variables here so the same woodcuts work in both the grid and the large plate.
export function woodcut(entry: Folio) {
  const a = entry.art
  let svg: string
  switch (a.kind) {
    case 'spell':
      svg = `<svg viewBox="0 0 64 64">${spellArt(a.id)}</svg>`
      break
    case 'gear':
      svg = inkGear(a.id).replaceAll('url(#paper-gear) #0b0a13', '#0b1016')
      break
    case 'boost':
      svg = tarotInk(a.id)
        .replaceAll('var(--engrave,#faecd2)', '#f9e5bf')
        .replaceAll('var(--card-stock,url(#paper-night) #0b0911)', '#0b1016')
      break
    case 'trait':
      svg = traitMark(rolledTrait(a.id, () => 0)).replaceAll('currentColor', qualityInk[entry.quality!]!)
      break
    default:
      return
  }
  return svg.replace(
    '<svg ',
    `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="${a.kind === 'boost' ? 480 : 384}" `,
  )
}
export function star(g: Brush, x: number, y: number, r: number, ink: string) {
  g.fillStyle = ink
  g.beginPath()
  g.moveTo(x, y - r)
  for (const d of [1, -1]) {
    g.quadraticCurveTo(x + 1 * d, y - 1 * d, x + r * 0.73 * d, y)
    g.quadraticCurveTo(x + 1 * d, y + 1 * d, x, y + r * d)
  }
  g.fill()
}
const mobScale = [0.43, 0.45, 0.48, 0.5, 0.49, 0.52, 0.5, 0.46, 0, 0.49]
export function portrait(
  g: Brush,
  entry: Folio,
  prints: Prints,
  x: number,
  y: number,
  big: boolean,
  seconds: number,
) {
  const a = entry.art
  g.save()
  g.translate(x, y)
  if (big) g.scale(2, 2)
  const tick = floor(seconds * 25)
  switch (a.kind) {
    case 'mob': {
      const k = a.family,
        size = mobScale[k]!
      g.translate(k === 0 ? 8 : 0, k === 1 ? 58 : 43)
      g.scale(size, size)
      const clock = seconds % 5
      const skill = big && clock > 3.6 && k !== 5
      const phase = skill ? (clock - 3.6) / 1.4 : (tick / rests[k]!) % 1
      drawTier(g, k, a.tier, skill ? skills[k]! : 'idle', phase, false)
      break
    }
    case 'core':
      bind(g)
      g.scale(0.42, 0.42)
      drawCore(a.id, big && tick % 192 >= 128 ? 'attack' : 'idle', tick % 64, 64)
      break
    case 'lord':
    case 'queen': {
      const rig = a.kind === 'lord' ? lord : queen
      g.scale(0.255, 0.255)
      if (a.phase === 3) {
        bind(g)
        g.translate(0, -15)
        body(pose('idle', tick % 80, 80))
      } else {
        const row = rig.actions.find((v) => v[0] === a.phase && v[1] === 'idle')!
        g.translate(-340, -263)
        rig.draw(g, row, tick % Number(row[3]), false)
      }
      break
    }
    default: {
      const img = prints.get(entry)
      if (!img) break
      if (a.kind === 'spell') {
        const t = seconds * 2.8 + a.id * 1.07
        const ink = sparkInk[floor(a.id / 12)]!
        for (let i = 0; i < 7; i++) {
          const angle = (2 * PI * i) / 7 + t * 0.3
          const radius = 40 + 3 * sin(t + 2 * i)
          star(g, cos(angle) * radius, sin(angle) * radius, 2.8 + 1.4 * sin(t * 2 + i * 5), ink)
        }
        g.translate(0, 2.5 * sin(t))
        const scale = 1 + 0.045 * sin(1.4 * t)
        g.scale(scale, scale)
        g.rotate(0.07 * sin(t * 0.75))
      }
      const w = a.kind === 'trait' ? 68 : a.kind === 'boost' ? 74 : a.kind === 'spell' ? 87 : 91
      const h = a.kind === 'boost' ? w * 1.25 : w
      g.drawImage(img, -w / 2, -h / 2, w, h)
    }
  }
  g.restore()
}
