// Each model faces right and uses a common floor at y = 0. The caller draws
// onto an isolated transparent cell before mirroring or adding elite outlines.
import { arrowAngles, splitOffsets } from '../elites.ts'
import { clips } from '../duskSprout.js'
import { drawSprout, skeleton, trails, effects } from './sprout.js'
import { animate as bat } from './bat.js'
import { animate as guard } from './guard.js'
import { animate as horn } from './horn.js'
import { animate as archer } from './archer.js'
import { animate as ember } from './ember.js'
import { animate as bell } from './bell.js'
import { pod, bud } from './seedlings.js'

function sprout(g, tier, action, t) {
  const loop = action === 'idle' || action === 'run'
  const p = skeleton(action, loop ? t * clips[action] : Math.round(t * (clips[action] - 1)))
  g.save()
  // Most of the lunge comes from approach movement in the simulation. Only
  // carry the shoulders forward a short way beyond the contact point.
  if (p.bite) g.translate(-0.74 * p.x, 0)
  trails(g, p)
  drawSprout(g, tier, p)
  effects(g, p, tier)
  g.restore()
}

const models = [sprout, bat, guard, horn, archer, ember, pod, bell, null, bud]

export function drawTier(g, k, tier, action, t, elite = false) {
  if (k === 4) archer(g, tier, action, t, arrowAngles(0, elite, tier))
  else if (k === 6) pod(g, tier, action, t, 1, splitOffsets(elite, tier).length)
  else models[k](g, tier, action, t)
}
