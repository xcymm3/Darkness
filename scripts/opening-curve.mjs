// node scripts/opening-curve.mjs [path to 1371426 snapshot]
// Independent fights. A fixed, common-quality loadout isolates enemy changes from shop and draw luck.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const snapshot = process.argv[2]
const root = snapshot ? pathToFileURL(resolve(snapshot) + sep) : new URL('../', import.meta.url)
const load = (file) => import(new URL('src/game/' + file + '.ts', root))
if (snapshot) assert.equal((await load('version')).VERSION, 'v0.35.0+4554335e')
const { Battle, dist } = await load('battle')
const { make, start, elements, skill } = await load('state')
const { syncForm } = await load('growth')

function fight(i, wave, lineup, movement) {
  const s = start(Math.imul(i + 73521, 0x45d9f3b) >>> 0, 'opening', 'campaign', 0)
  s.done = wave - 1
  s.phase = 'fight'
  lineup.forEach(([school, level = 1], slot) => {
    const g = s.slots[slot] = make(s, school, { quality: 0 })
    g.l = level
    g.evolution = level === 1 ? -1 : 0
    g.aff = []
    syncForm(g)
  })
  const b = new Battle(s)
  let x = 0, y = 0, damage = 0
  while (!b.over) {
    // Face a new side each second. Pause for the last 0.2 s or chase a coin every 12 frames.
    if (b.tick % 12 === 0 && movement !== '站桩') {
      const angle = i * 2.399 + (i % 2 ? 1 : -1) * Math.floor(b.tick / 60) * Math.PI / 2
      const pause = movement === '走停' && b.tick % 60 >= 48
      x = pause ? 0 : Math.cos(angle)
      y = pause ? 0 : Math.sin(angle)
      if (movement === '追金币') {
        let range = 210
        for (const coin of b.coins) {
          const d = dist(coin, b.player)
          if (d >= range) continue
          range = d
          x = coin.x - b.player.x
          y = coin.y - b.player.y
        }
      }
    }
    b.suffered = undefined // Clear the floating number so damage is counted once before regeneration.
    b.advance(x, y)
    damage += b.suffered?.amount ?? 0
  }
  return {
    team: s.slots.filter(Boolean).map(skill).join('+'), win: Number(b.win),
    hp: Math.max(0, b.hp), damage, gold: b.income(), kills: b.report.kills,
  }
}

const table = [['波次', '普通元素', '走位', '样本', '过关', '过关率%', '剩余生命', '累计受伤', '拾取金币', '击杀']]
function sample(wave, lineup, movement, count) {
  const rows = Array.from({ length: count }, (_, i) => fight(i, wave, lineup, movement))
  const wins = rows.filter(row => row.win).length
  const means = ['hp', 'damage', 'gold', 'kills'].map(key => rows.reduce((n, row) => n + row[key], 0) / count)
  assert(means.every(Number.isFinite))
  table.push([wave, rows[0].team, movement, count, wins, ...[100 * wins / count, ...means].map(n => Number(n.toFixed(3)))])
}

for (const movement of ['走停', '追金币', '站桩']) {
  for (const t of elements.keys()) sample(1, [[t]], movement, 48)
  if (movement === '站桩') continue
  sample(2, [[0], [2]], movement, 24)
  sample(3, [[0], [2], [3]], movement, 24)
  sample(4, [[0, 2], [2], [3]], movement, 24)
  sample(5, [[0, 2], [2, 2], [3]], movement, 24)
}
const out = new URL('../design/balance/difficulty-v036/', import.meta.url)
mkdirSync(out, { recursive: true })
const csv = table.map(row => row.join(',')).join('\n')
writeFileSync(new URL(snapshot ? 'opening-before.csv' : 'opening-after.csv', out), '\ufeff' + csv + '\n')
console.log(csv)
