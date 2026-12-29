import { ailments, damageText, hitSparks, royalHalo, shatterGold } from './impact-feedback.ts'
import { drawField, eliteSigns, eternalNight, fieldEdge, hostileShot } from './night-effects.ts'
import { drawCoin, collectLight, drawReceipt } from './coins.ts'
import { aura, enemyEffect, eclipseSky } from './night.ts'
import { arrow, danger, drawFoe, impact } from './actors.ts'
import { fill } from './ink.ts'
import { lean, recoil, splinters } from './witch-reaction.ts'
import { contactShade, greenhouse, scarf } from './greenhouse.ts'
import { drawSpellEffect, drawSpellShot } from './spell-effects.ts'
import { windShield } from './wind.ts'
import { familiar } from './shadow.ts'
import { canvasSize, ground, drawMap } from './ground.ts'
import { omitTrace, renderBudget, type RenderOptions } from './render-budget.ts'
import { burning } from './fire.ts'
import { paralysis, voltMark } from './volt.ts'
import { frostCage } from './ice.ts'
import { Battle } from './battle.ts'
import type { Mob, Point } from './battle.ts'
export const artNames = [
  'map',
  'garden',
  'hero',
  'down',
  'left',
  'right',
  'up',
  'boss',
  'foes',
  'gear',
  'boosts',
  'crest',
]
export type Atlas = Record<string, HTMLImageElement>
export async function loadArt() {
  const art: Atlas = {}
  await Promise.all(
    artNames.map(async (key) => {
      const img = new Image()
      img.src = new URL('./moon/' + key + '.webp', document.baseURI).href
      await img.decode()
      art[key] = img
    }),
  )
  return art
}
const bone = '#ffefd4'
const colors = ['#ff996f', '#a8e1df', '#f4e9d2', '#72bfa7', '#6ee9e3', '#cc92fe', '#ef142a', bone]
const tau = Math.PI * 2
const facing = ['down', 'left', 'right', 'up'] as const
// Eight columns. The first six rows hold the 48-frame idle, then two rows of walking.
export function witchFrame(face: number, moving: boolean, distance: number, time: number) {
  const n = moving ? 48 + (Math.floor((distance * 16) / (137 * 0.64)) % 16) : Math.floor(time / 0.04) % 48
  return { key: facing[face]!, x: (n % 8) * 148, y: Math.floor(n / 8) * 240 }
}

export function paint(
  g: CanvasRenderingContext2D,
  b: Battle,
  art: Atlas,
  reduced = false,
  ending = 0,
  options?: RenderOptions,
) {
  const budget = renderBudget(b, options)
  const { tier, enemyShots, crowded, opacity } = budget
  const quiet = reduced || budget.quiet
  const now = b.time,
    cam = b.cam,
    p = b.player
  // Keep the CSS field and its backing store in sync, including on rotation or monitor changes.
  const { clientWidth, clientHeight } = g.canvas
  if (clientWidth && clientHeight) {
    const [w, h] = canvasSize(clientWidth, clientHeight, window.devicePixelRatio, budget.scale)
    if (g.canvas.width !== w || g.canvas.height !== h) {
      g.canvas.width = w
      g.canvas.height = h
    }
  }
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'low'
  g.setTransform(g.canvas.width / 640, 0, 0, g.canvas.height / 344, 0, 0)
  g.translate(-cam.x, -cam.y)
  const night = b.wave >= 11
  drawMap(g, art.map!, cam.x, cam.y, night)
  ground(g, cam.x, cam.y, night)
  if (night) eternalNight(g, cam, now, quiet)
  greenhouse(g, art.glasshouse, cam.x, cam.y, now, quiet, night)
  function dot(a: Point, r: number, fill: string, line = '', width = 1) {
    g.beginPath()
    g.arc(a.x, a.y, r, 0, tau)
    if (fill) {
      g.fillStyle = fill
      g.fill()
    }
    if (line) {
      g.lineWidth = width
      g.strokeStyle = line
      g.stroke()
    }
  }
  function text(x: number, y: number, s: string, color = '#fff', size = 11) {
    g.font = 'bold ' + size + 'px "Moon Type", "Microsoft YaHei", sans-serif'
    g.textAlign = 'center'
    g.lineWidth = 2.5
    g.strokeStyle = '#03090c'
    g.lineJoin = 'round'
    g.strokeText(s, x, y)
    g.fillStyle = color
    g.fillText(s, x, y)
  }
  function foe(k: number, x: number, y: number, w: number) {
    const img = art.foes!,
      u = img.width / 4,
      v = img.height / 3
    g.drawImage(img, (k % 4) * u, Math.floor(k / 4) * v, u, v, x - w / 2, y - w / 2, w, w)
  }
  function mob(e: Mob) {
    const w = [34, 39, 42, 42, 38, 35, 36, 41, 101, 22, 34][e.k]!
    contactShade(g, e.x, e.y + w * 0.34, w * (e.elite ? 0.57 : 0.38))
    if (e.k === 10) foe(e.chest === 3 ? 10 : 9, e.x, e.y, w)
    else drawFoe(g, e, b, reduced)
    if (e.k === 10 && b.visible(e))
      text(
        e.x,
        e.y - cam.y < 54 ? e.y + 23 : e.y - 15,
        ['木', '银', '金', '秘'][e.chest]! + ' ' + Math.ceil(e.expire - now),
        [bone, '#c4e3df', bone, '#ff7479'][e.chest],
        9,
      )
    const marks = Object.keys(e.marks).filter((k) => e.marks[+k]! > now)
    marks.forEach((k, i) => {
      const x = e.x + 8 * (i - (marks.length - 1) / 2),
        y = e.y - (e.k === 8 ? 56 : 32)
      if (k === '0') burning(g, x, y, reduced ? 0 : now * 17 + e.id)
      else if (k === '2') voltMark(g, x, y)
      else if (+k >= 3) {
        g.save()
        g.translate(x, y)
        if (k === '3') fill(g, 'M0 -5Q8 4 0 5Q-8 4 0 -5Z', '#cbf950')
        else if (k === '4') fill(g, 'M-4 -4Q8 -4 1 4Q4 -2 -4 -4Z', '#74ffda')
        else fill(g, 'M2 -5Q-2 2 5 2Q-3 8 -4 -1Q-3 -5 2 -5Z', '#d2a2fc')
        g.restore()
      } else dot({ x, y }, 2.5, colors[+k]!, '#000')
    })
    if (e.marks[3]! > now && e.venomUntil) {
      const live = e.venomUntil.reduce((n, end) => n + Number(end > now), 0)
      for (let j = 0; j < live; j++) {
        const a = Math.PI * 0.5 + (j - (live - 1) * 0.5) * 0.38
        dot({ x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20 }, 2.6, '#e4fa65', '#24441a')
      }
    }
    if (opacity) {
      g.globalAlpha = opacity
      ailments(g, e, w, now, quiet)
      g.globalAlpha = 1
    }
    if (e.freeze > now && e.marks[1]! > now) frostCage(g, e.x, e.y, w)
    else if (e.freeze > now && e.marks[2]! > now) paralysis(g, e.x, e.y, w, now, reduced)
    else if (e.until > now || e.freeze > now) {
      g.save()
      g.translate(e.x, e.y + w * 0.32)
      g.fillStyle = '#13373b'
      g.strokeStyle = bone
      g.lineWidth = 0.75
      for (const d of [-1, 1]) {
        g.save()
        g.scale(d, 1)
        g.beginPath()
        g.moveTo(1, 0)
        g.lineTo(4, -6)
        g.lineTo(7, -1)
        g.lineTo(9, -10)
        g.lineTo(11, -3)
        g.lineTo(17, -8)
        g.lineTo(13, 0)
        g.closePath()
        g.fill()
        g.stroke()
        g.restore()
      }
      g.restore()
    }
    if (e.k !== 8 && e.hp < e.max) {
      g.fillStyle = '#1c3031'
      const top = e.y - w * (e.elite ? .73 : .49)
      g.fillRect(e.x - 12, top, 24, 2.4)
      g.fillStyle = e.elite ? '#ffcc42' : '#e11124'
      g.fillRect(e.x - 11, top + 0.45, (22 * e.hp) / e.max, 1.5)
    }
  }
  function warning(e: Mob) {
    const a = e.warn
    if (!a || a.cast || a.length || a.kind === '瞄准') return
    text(
      Math.max(cam.x + 48, Math.min(cam.x + 592, a.x)),
      Math.max(cam.y + 51, a.y - (a.kind === '缺月' ? 76 : e.k === 8 ? 68 : 36)),
      a.kind + ' ' + Math.max(0, a.end - now).toFixed(1),
      '#fff2ca',
      11,
    )
  }
  if (b.boss) {
    eclipseSky(g, b.second, reduced ? 0 : now)
  }
  if (b.item('B1'))
    for (const e of b.mobs) {
      if (e.k !== 10 || b.visible(e)) continue
      const x = e.x - cam.x - 320,
        y = e.y - cam.y - 172,
        k = Math.min(301 / Math.abs(x), 141 / Math.abs(y))
      g.save()
      g.translate(cam.x + 320 + x * k, cam.y + 172 + y * k)
      g.rotate(Math.atan2(y, x))
      g.fillStyle = '#ffdd84'
      g.strokeStyle = '#352005'
      const arrow = new Path2D('M10 0L-6 7L-2 0L-6 -7Z')
      g.fill(arrow)
      g.stroke(arrow)
      g.restore()
    }
  for (const e of b.mobs) if (e.k === 7) aura(g, e, now, reduced)
  // Render load changes cosmetics only. Keep all active attacks and telegraphs.
  if (b.shield > now && opacity) {
    g.globalAlpha = opacity
    windShield(g, p.x, p.y, now, quiet)
    g.globalAlpha = 1
  }
  for (const v of b.visuals) {
    if (v.style === 'number' || v.style === 'claw') continue
    if (v.type === 6) {
      if (v.gilded && !reduced) shatterGold(g, v, now, quiet)
      if (v.field && v.style === 'sealBreak') drawField(g, v.field, now, reduced, true)
      else if (!impact(g, v, now, quiet)) enemyEffect(g, v, now, quiet)
      continue
    }
    if (!opacity || omitTrace(v, tier, now, p)) continue
    if (crowded && (v.style === 'spark' || v.style === 'burst')) continue
    g.globalAlpha = opacity
    drawSpellEffect(g, v, now, quiet)
    g.globalAlpha = 1
  }
  if (opacity) {
    g.globalAlpha = opacity
    for (const a of b.shots) if (a.t !== 6) drawSpellShot(g, a, now, quiet)
    g.globalAlpha = 1
  }
  royalHalo(g, b, ending, reduced)
  for (const coin of b.coins) {
    if (!b.visible(coin)) continue
    drawCoin(g, coin, p, now, reduced, quiet)
  }
  if (b.collection && !reduced && !quiet) collectLight(g, p, (now - b.collection.pulse) / .32)
  // Threats must survive a screen full of friendly spells. Place the floor below
  // actors, then the thin contours and incoming missiles directly below the witch.
  for (const e of b.mobs) if (e.warn) danger(g, e, now)
  for (const field of b.fields) drawField(g, field, now, reduced)
  for (const e of b.mobs)
    if (e.x > cam.x - 60 && e.x < cam.x + 700 && e.y > cam.y - 60 && e.y < cam.y + 404) {
      mob(e)
      if (e.elite || e.k === 4) eliteSigns(g, e, now)
    }
  if (!reduced && opacity) {
    g.globalAlpha = opacity
    for (const v of b.visuals) if (v.popup) hitSparks(g, v, now, quiet)
    g.globalAlpha = 1
  }
  // Close-range familiars can cross the enemy's face. Keep its tell legible.
  if (b.companions.length && opacity) {
    g.save()
    g.globalAlpha *= Math.min(opacity, 0.9)
    for (const pet of b.companions) familiar(g, pet, now, quiet)
    g.restore()
  }
  for (const e of b.mobs)
    if (e.warn) {
      danger(g, e, now, true)
      warning(e)
    }
  for (const field of b.fields) fieldEdge(g, field, now)
  const age = now - b.flinchAt
  const pose = reduced ? undefined : recoil(age, b.flinchSide)
  if (pose) {
    if (!quiet) splinters(g, p, age, b.flinchSide)
    lean(g, p, pose)
  }
  scarf(g, p.x, p.y, b.face, b.moving, quiet ? 0 : now, pose?.scarf)
  if (pose) g.restore()
  for (const a of enemyShots) {
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    if (a.hostile === 'moon' || a.hostile === 'star') hostileShot(g, a.hostile, now, reduced)
    else arrow(g, now + 3 - a.until)
    g.restore()
  }
  const sprite = witchFrame(b.face, b.moving, b.stride, now)
  if (pose?.blink) {
    sprite.x = (pose.blink % 8) * 148
    sprite.y = Math.floor(pose.blink / 8) * 240
  }
  contactShade(g, p.x, p.y, 19)
  if (b.guard > now) dot({ x: p.x, y: p.y - 21 }, 29, '#8ac8c02f', bone, 1.6)
  const cropX = { down: 22, up: 22, left: 60, right: 18 }[sprite.key]
  const pixel = (pos: number, origin: number, scale: number) =>
    origin + Math.round((pos - origin) * scale) / scale
  // Keep the boots registered to the collision point across all four atlases.
  const zoom = 1.18
  if (pose) lean(g, p, pose)
  g.imageSmoothingQuality = 'high'
  g.drawImage(
    art[sprite.key]!,
    sprite.x,
    sprite.y,
    148,
    240,
    pixel(p.x + (-28 + cropX / 4) * zoom, cam.x, g.canvas.width / 640),
    pixel(p.y - 57.5 * zoom, cam.y, g.canvas.height / 344),
    37 * zoom,
    60 * zoom,
  )
  if (pose) g.restore()
  if (b.win && b.boss) {
    if (!reduced) drawFoe(g, b.boss, b, false, ending)
    return
  }
  for (const v of b.visuals) if (v.style === 'claw') enemyEffect(g, v, now, reduced)
  if (b.collection) drawReceipt(g, p, cam, b.collection, now, reduced)
  dot(p, 2, b.hurt > now ? '#fe1722' : bone, '#070911', .8)
  if (budget.damageNumbers) damageText(g, b, budget.numberLimit, enemyShots, text, reduced)
}
