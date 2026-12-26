import { pathToFileURL } from 'node:url'
import { Lesson } from '../src/game/tutorial.ts'
import { validate } from '../src/game/save.ts'
import { syncForm } from '../src/game/growth.ts'
import { empty, start, waveLimit, skill, make, type Mode, type Run } from '../src/game/state.ts'
import { Battle, starHit } from '../src/game/battle.ts'
import { collect } from '../src/game/inventory.ts'
import { depart, choose, spin, spinCost, evolve, merge, buy, price, equip, matches, nudge, nudgeCost } from '../src/game/prep.ts'
function prepareLesson(s: Run) {
  const l = new Lesson(s)
  while (l.step !== 'move') if (!l.act(l.command)) throw Error(l.step)
}
export function spendFreeNudges(s: Run) {
  // Spend free nudges last. Only use visible symbols, counting newly aligned rows/diagonals.
  while (s.spins && !nudgeCost(s)) {
    const scores = [0, 1, 2].map((col) => {
      const board = [...s.board]
      board[col + 6] = board[col + 3]!
      board[col + 3] = board[col]!
      board[col] = -1
      return matches(board).filter((line) => line.some((i) => i % 3 === col)).length
    })
    nudge(s, scores.indexOf(Math.max(...scores)))
  }
}

export type PlayPolicy = {
  // Balance sweeps can use a real shopping strategy instead of the regression fixture's four-spin cap.
  prepare: (s: Run) => void
  beforeWave?: (battle: Battle) => void
}
export function play(seed: number, log = false, mode: Mode = 'classic', difficulty = 0, policy?: PlayPolicy) {
  const p = empty()
  const opening = (p.active = start(seed, String(seed), mode, difficulty))
  if (opening.guide) prepareLesson(opening)
  else {
    spin(opening)
    for (const g of [...opening.tray]) collect(opening, g.id)
    for (let i = 0; i < 3; i++) {
      const g = opening.bag.find(Boolean)
      if (g) equip(opening, g.id, i)
    }
    depart(opening)
  }
  const summary: string[] = []
  for (let wave = 1; wave <= waveLimit(opening); wave++) {
    const b = new Battle(validate(p).active!)
    policy?.beforeWave?.(b)
    while (!b.over && b.tick < 60 * 300) {
      const closest = b.coins.reduce<(typeof b.coins)[number] | undefined>((best, c) => {
        const d = (a: typeof c) => Math.hypot(a.x - b.player.x, a.y - b.player.y)
        return d(c) < (best ? d(best) : 210) ? c : best
      }, undefined)
      // A constant wide circle can keep a short-range build outside the boss indefinitely.
      if (b.wave === 20 && b.boss) {
        // Move toward a safe point in range. Only use threats already visible to the player.
        const boss = b.boss
        let best = Infinity, dx = 0, dy = 0
        const reach = boss.warn ? Math.max(0, (boss.warn.end - b.time) * 130) : 60
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8
          for (const d of [0, 30, 65, 100, 150, reach]) {
            if (d > reach) continue
            const x = d * Math.cos(a), y = d * Math.sin(a)
            const p = { x: b.player.x + x, y: b.player.y + y }
            if (p.x < 20 || p.y < 20 || p.x > 1260 || p.y > 668) continue
            const dist = Math.hypot(p.x - boss.x, p.y - boss.y)
            const score = (boss.warn && starHit(boss.warn, p) ? 500 : 0) +
              Math.abs(dist - 106) + 0.06 * d + 0.03 * Math.hypot(p.x - 640, p.y - 344)
            if (score < best) { best = score; dx = x; dy = y }
          }
        }
        b.advance(dx, dy)
      } else if (b.boss?.warn?.kind === '缺月') {
        // Walk through the telegraphed opening instead of turning toward the boss mid-cast.
        const { theta } = b.boss.warn
        b.advance(Math.cos(theta), Math.sin(theta))
      } else if (b.boss && b.time > 30 && Math.hypot(b.player.x - b.boss.x, b.player.y - b.boss.y) > 70)
        b.advance(b.boss.x - b.player.x, b.boss.y - b.player.y)
      else if (closest && b.tick % 300 < 150) b.advance(closest.x - b.player.x, closest.y - b.player.y)
      else b.advance(Math.cos(b.tick / 105), Math.sin(b.tick / 105))
    }
    if (!b.over) throw Error('timeout ' + wave)
    b.finish(p)
    const s = b.run
    summary.push(
      [
        wave,
        b.report.kills,
        b.report.income,
        b.hp.toFixed(0),
        b.time.toFixed(2),
        s.slots.map((g) => (g ? skill(g) + g.l : '-')).join('/'),
      ].join(' '),
    )
    if (!p.active) break
    if (s.guide) {
      prepareLesson(s)
      continue
    }
    if (policy) policy.prepare(s)
    else {
      if (s.phase === 'choose')
        choose(
          s,
          ['W3', 'W4', 'E5', 'W5', 'W8', 'E3', 'W1', 'E4', 'W2'].find((id) => s.options.includes(id)) ??
            s.options[0]!,
        )
      for (let n = 0; n < 4 && spinCost(s) <= s.gold; n++) spin(s)
      spendFreeNudges(s)
    }
    s.waves.at(-1)!.spins = s.spins
    while (s.tray.length && s.bag.includes(null)) collect(s, s.tray[0]!.id)
    // 先把高品质元素放上阵，避免后续被当作普通元素的副材。
    for (const g of s.bag.filter((g) => g && g.quality > 0)) {
      if (!g) continue
      const slot = s.slots.includes(null)
        ? s.slots.indexOf(null)
        : s.slots.findIndex((x) => x && x.l <= g.l && x.quality < g.quality)
      if (slot >= 0) equip(s, g.id, slot)
    }
    for (let i = 0; i < 3; i++)
      if (!s.slots[i]) {
        const g = s.bag.find(Boolean)
        if (g) equip(s, g.id, i)
      }
    const targets = s.slots.filter((g) => g !== null).sort((a, b) => b.quality - a.quality || b.l - a.l)
    for (const g of s.bag) {
      if (!g || !targets.length) continue
      const base = targets.find((x) => x.l === 1) ?? targets.find((x) => x.l < 4) ?? targets[0]!
      merge(s, base.id, [g.id])
      if (s.evolution) evolve(s, 0)
    }
    for (let i = 0; !policy && i < s.stock.length; i++) {
      const id = s.stock[i]
      if (
        id &&
        s.owned.length < 6 &&
        (!id.startsWith('F') || s.slots.some((g) => g && id === 'F' + (1 + g.t))) &&
        s.gold >= price(s, id)
      )
        buy(s, i)
    }
    depart(s)
  }
  if (log) console.log(seed, summary, p.reports[0]?.end)
  return p.reports[0]!
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const mode = process.argv[2] ?? 'campaign'
  if (mode !== 'campaign' && mode !== 'classic' && mode !== 'prologue')
    throw Error('请选择 prologue、campaign 或 classic')
  const difficulty = Number(process.argv[3] ?? 0)
  for (let i = 1; i <= 10; i++) play(i, true, mode, difficulty)

  // Isolate the final wave from shop luck. Use the starter stat line in all slots.
  for (let seed = 1; seed <= 6; seed++) {
    const s = start(seed, String(seed), mode === 'campaign' ? 'campaign' : 'classic', difficulty)
    s.done = waveLimit(s) - 1
    s.phase = 'fight'
    s.slots = [0, 1, 2].map((t) => {
      const g = make(s, t, { quality: 0 })
      g.l = 3
      g.evolution = 0
      g.aff = [0, 1].map((kind) => ({ kind, q: 0, bind: -1 }))
      syncForm(g)
      return g
    })
    const boss = new Battle(s)
    let second = 0
    while (!boss.over && boss.time < 300) {
      boss.advance(Math.cos(boss.tick / 65), Math.sin(boss.tick / 65))
      if (boss.second && !second) second = boss.time
    }
    console.log(
      'Lv3',
      seed,
      'phase2',
      second.toFixed(1),
      'end',
      boss.time.toFixed(1),
      'won',
      boss.win,
      'hp',
      Math.round(boss.hp),
    )
  }
}
