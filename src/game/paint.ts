import { arrivalFrame } from './arrival.ts'
import { ailments, damageText, hitSparks, royalHalo, shatterGold } from './impact-feedback.ts'
import { drawField, eliteSigns, nightDust, fieldEdge, hostileShot } from './night-effects.ts'
import { omenFloor, omenFront } from './omen-ink.ts'
import { ritualFloor, ritualEdge } from './ritual-ink.ts'
import { drawCoin, collectLight, drawReceipt } from './coins.ts'
import { aura, enemyEffect, eclipseSky } from './night.ts'
import { arrow, danger, drawFoe, impact } from './actors.ts'
import { bootOffset, witchScale } from './witch-body.ts'
import { bloodDrop, statusMarks } from './battle-marks.ts'
import { drawChest } from './treasure-ink.ts'
import { lean, recoil, splinters } from './witch-reaction.ts'
import { contactShade, pendants, scarf } from './greenhouse.ts'
import { drawSpellEffect, drawSpellShot } from './spell-effects.ts'
import { windShield } from './wind.ts'
import { familiar } from './shadow.ts'
import { canvasSize, drawMap } from './ground.ts'
import { omitTrace, renderBudget, type RenderOptions } from './render-budget.ts'
import { paralysis } from './volt.ts'
import { frostCage } from './ice.ts'
import { Battle } from './battle.ts'
import type { Mob } from './battle.ts'
export const artNames = [
  'map',
  'garden',
  'hero',
  'down',
  'left',
  'right',
  'up',
  'boss',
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
  options?: RenderOptions & { entering?: number },
) {
  const budget = renderBudget(b, options)
  const { tier, enemyShots, crowded, opacity } = budget
  const quiet = reduced || budget.quiet
  const sharePoses = !!options?.mobile && tier > 0 && b.mobs.length >= 32
  const now = b.time,
    cam = b.cam,
    p = b.player
  // Keep the CSS field and its backing store in sync, including on rotation or monitor changes.
  const { clientWidth, clientHeight } = g.canvas
  if (clientWidth && clientHeight) {
    const [w, h] = canvasSize(clientWidth, clientHeight, window.devicePixelRatio, budget.scale, budget.maxWidth)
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
  drawMap(g, art.map!, cam.x, cam.y, night, art.glasshouse)
  if (night && !quiet) nightDust(g, now)
  pendants(g, now, quiet)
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
  function mob(e: Mob) {
    if (e === b.boss && options?.entering !== undefined) {
      const t = options.entering
      const { body } = arrivalFrame(t)
      if (!reduced && t > .48) {
        g.save()
        g.translate(e.x, e.y)
        g.globalAlpha = Math.sin(Math.PI * (t - .48) / .52)
        g.fillStyle = b.wave === 20 ? '#e5c4ff' : '#f85260'
        for (let i = 0; i < 32; i++) {
          const y = ((i * 43 + t * 155) % 116) - 36
          const x = Math.sin(17 * i + t * 3) * (18 + i)
          g.fillRect(x, 26-y, .7 + i%3*.45, 2 + i%4)
        }
        g.restore()
      }
      if (!body) return
      g.save()
      if (!reduced) g.translate(0, -13 * (1-body))
      g.globalAlpha = body
      contactShade(g, e.x, e.y + 34, 38)
      drawFoe(g, e, b, reduced, 0, reduced ? 1 : (t - .63) / .37)
      g.restore()
      return
    }
    const w = [34, 39, 42, 42, 38, 35, 36, 41, 101, 22, 34, 44][e.k]!
    contactShade(g, e.x, e.y + w * 0.34, w * (e.elite ? 0.57 : 0.38))
    if (e.k === 10) drawChest(g, e, b, quiet)
    else drawFoe(g, e, b, reduced, 0, 1, sharePoses)
    statusMarks(g, e, w, now, quiet)
    if (opacity) {
      g.globalAlpha = opacity
      ailments(g, e, w, now, quiet)
      g.globalAlpha = 1
    }
    if (e.marks[1]! > now) frostCage(g, e.x, e.y, w)
    if (e.freeze > now && e.marks[2]! > now) paralysis(g, e.x, e.y, w, now, reduced)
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
    if (e.k !== 8 && (e.core !== undefined || e.hp < e.max)) {
      g.fillStyle = '#1c3031'
      const top = e.y - w * (e.elite ? .73 : .49)
      g.fillRect(e.x - 12, top, 24, 2.4)
      g.fillStyle = e.elite ? '#ffcc42' : '#e11124'
      g.fillRect(e.x - 11, top + 0.45, (22 * e.hp) / e.max, 1.5)
    }
  }
  if (b.boss) {
    eclipseSky(g, b.second, reduced ? 0 : now)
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
      if (b.queen?.phase === 3 && v.field?.shape === 'fan') continue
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
  for (const drop of b.blood) if (b.visible(drop)) bloodDrop(g, drop, reduced ? 0 : now)
  for (const coin of b.coins) {
    if (!b.visible(coin)) continue
    drawCoin(g, coin, p, now, reduced, quiet)
  }
  if (b.collection && !reduced && !quiet) collectLight(g, p, (now - b.collection.pulse) / .32)
  // Threats must survive a screen full of friendly spells. Place the floor below
  // actors. Draw the missiles above the witch so they stay visible as they cross her silhouette.
  if (b.boss) ritualFloor(g, b, quiet)
  for (const e of b.mobs) if (e.warn || e.follow) danger(g, e, now)
  // Overlapping wheels share one origin. Only the next release shows its
  // spokes so the safe lanes stay visible between shots.
  let wheel = false
  for (const field of b.fields) {
    if (b.queen?.phase === 3 && field.shape === 'fan') {
      if (wheel) continue
      wheel = true
    }
    drawField(g, field, now, reduced)
  }
  omenFloor(g, b, quiet)
  for (const e of b.mobs)
    if (e.x > cam.x - 60 && e.x < cam.x + 700 && e.y > cam.y - 60 && e.y < cam.y + 404) {
      if (e.core !== undefined || (e === b.boss && b.queen?.phase === 3)) continue
      mob(e)
      if (e.elite || e.k === 4 || (e.surgeUntil ?? 0) > now) eliteSigns(g, e, now)
    }
  if (b.queen?.phase === 2) {
    for (const core of b.queen.cores) if (core.hp > 0) mob(core)
  } else if (b.queen?.phase === 3 && !b.win && b.boss) mob(b.boss)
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
  if (b.ritual) ritualEdge(g, b, quiet)
  for (const e of b.mobs) if (e.warn || e.follow) danger(g, e, now, true)
  for (const field of b.fields) fieldEdge(g, field, now)
  const zoom = witchScale
  const bootY = p.y + bootOffset
  const age = now - b.flinchAt
  const pose = reduced ? undefined : recoil(age, b.flinchSide)
  if (pose) {
    if (!quiet) splinters(g, p, age, b.flinchSide)
    lean(g, p, pose)
  }
  g.save()
  g.translate(p.x, bootY)
  g.scale(zoom, zoom)
  scarf(g, 0, 0, b.face, b.moving, quiet ? 0 : now, pose?.scarf)
  g.restore()
  if (pose) g.restore()
  const sprite = witchFrame(b.face, b.moving, b.stride, now)
  if (pose?.blink) {
    sprite.x = (pose.blink % 8) * 148
    sprite.y = Math.floor(pose.blink / 8) * 240
  }
  contactShade(g, p.x, bootY, 16 * zoom)
  const cropX = { down: 22, up: 22, left: 60, right: 18 }[sprite.key]
  const pixel = (pos: number, origin: number, scale: number) =>
    origin + Math.round((pos - origin) * scale) / scale
  if (pose) lean(g, p, pose)
  g.imageSmoothingQuality = 'high'
  g.drawImage(
    art[sprite.key]!,
    sprite.x,
    sprite.y,
    148,
    240,
    pixel(p.x + (-28 + cropX / 4) * zoom, cam.x, g.canvas.width / 640),
    pixel(bootY - 57.5 * zoom, cam.y, g.canvas.height / 344),
    37 * zoom,
    60 * zoom,
  )
  if (pose) g.restore()
  omenFront(g, b, quiet)
  for (const a of enemyShots) {
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    if (a.hostile === 'star' && b.queen?.phase === 3) g.scale(5/7,5/7)
    if (a.hostile === 'moon' || a.hostile === 'star') hostileShot(g, a.hostile, now, reduced)
    else arrow(g, now + 3 - a.until)
    g.restore()
  }
  if (b.win && b.boss) {
    if (!reduced) drawFoe(g, b.boss, b, false, ending)
    return
  }
  for (const v of b.visuals) if (v.style === 'claw') enemyEffect(g, v, now, reduced)
  if (b.collection) drawReceipt(g, p, cam, b.collection, now, reduced)
  if (budget.damageNumbers) {
    const hazards = b.omens.shots.length ? [...enemyShots, ...b.omens.shots] : enemyShots
    damageText(g, b, budget.numberLimit, hazards, text, reduced)
  }
}
