import type { Fx, Missile } from './battle.ts'
import type { Brush } from './ink.ts'
import { poisonEffect, vial } from './poison.ts'
import { windEffect, windShot } from './wind.ts'
import { shadowEffect, shadowShot } from './shadow.ts'
import { fireEffect, fireShot } from './fire.ts'
import { voltEffect } from './volt.ts'
import { iceEffect, iceShard } from './ice.ts'

// Input positions come directly from the simulation. All drawings are local
// to their effect, with the caller's opacity preserved for crowded screens.
export function drawSpellEffect(g: Brush, v: Fx, now: number, quiet = false) {
  if (now < v.start || now >= v.end) return
  if (v.type === 2 && (v.volt || v.style === 'burst')) voltEffect(g, v, now, quiet)
  else if (v.type === 1) iceEffect(g, v, now, quiet)
  else if (v.type === 0) fireEffect(g, v, now, quiet)
  else if (v.type === 3) poisonEffect(g, v, now, quiet)
  else if (v.type === 4) windEffect(g, v, now, quiet)
  else if (v.type === 5) shadowEffect(g, v, now, quiet)
}

export function drawSpellShot(g: Brush, a: Missile, now: number, quiet = false) {
  g.save()
  g.translate(a.x, a.y)
  if (a.t === 3 && (a.landing || a.poison === 'venom')) vial(g, a, quiet)
  else if (a.t === 4) windShot(g, a, quiet)
  else if (a.t === 5) shadowShot(g, a, quiet)
  else {
    g.rotate(a.theta)
    if (a.t === 1) iceShard(g, quiet)
    else if (a.t === 0) fireShot(g, a.form ?? 'ember', now, quiet, a.spell)
  }
  g.restore()
}
