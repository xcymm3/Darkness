// node scripts/venom-balance.mjs [all|target|waves] [path to f06818e snapshot]
// The optional snapshot runs this same protocol against the previous engine.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const [suite = 'all', snapshot] = process.argv.slice(2)
assert(['all', 'target', 'waves'].includes(suite))
const root = snapshot ? pathToFileURL(resolve(snapshot) + sep) : new URL('../', import.meta.url)
const load = (path) => import(new URL(path + '.ts', root))
if (snapshot) assert.equal((await load('src/game/version')).VERSION, 'v0.34.0+3a2773e6')
const { Battle, MAX_HP } = await load('src/game/battle')
const { center } = await load('src/game/arena')
const { make, skill, start } = await load('src/game/state')
const { rolledTrait, syncForm, poisonLimit = 10 } = await load('src/game/growth')
const { steer } = await load('scripts/evade')
const out = new URL('../design/balance/venom-v035/', import.meta.url)
const conditions = { 无: [], 附魔催化: [4, 19], 天灾: [20] }
const repeat = (n, run) => Array.from({ length: n }, (_, i) => run(i))
const mean = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length

function save(name, rows) {
  const data = [Object.keys(rows[0]), ...rows.map(Object.values)]
  const csv = data.map((row) => row.map((v) => {
    if (typeof v !== 'number') return v
    assert(Number.isFinite(v))
    return Number(v.toFixed(3))
  }).join(',')).join('\n')
  mkdirSync(out, { recursive: true })
  writeFileSync(new URL(`${name}-${snapshot ? 'before' : 'after'}.csv`, out), '\ufeff' + csv + '\n')
  console.log(csv)
}

// Same seeds, middle rolls and 60 Hz clock as the v0.34.0 balance report.
// Only slot one has traits. A lineup is [school, evolution, quality] per slot.
function fixture(i, lineup, condition, wave = 20) {
  const s = start(Math.imul(i + 73521, 0x45d9f3b) >>> 0, 'status', 'campaign', 0)
  s.phase = 'fight'
  s.done = wave - 1
  lineup.forEach(([t, evolution = 0, quality = 0], slot) => {
    const g = s.slots[slot] = make(s, t, { quality })
    g.evolution = evolution
    g.l = wave <= 4 ? 2 : wave === 8 ? 3 : 4
    g.aff = slot ? [] : conditions[condition].map((id) => rolledTrait(id, (n) => Math.floor(n / 2)))
    syncForm(g)
  })
  return new Battle(s)
}

function fixed(i, spec, condition) {
  const b = fixture(i, [spec], condition)
  const mob = b.boss
  b.enemy = () => {}
  b.omens.advance = () => {}
  mob.speed = 0
  let uptime = 0, poison = 0, full = 0
  for (let frame = 0; frame < 1200; frame++) {
    b.hp = MAX_HP / 2
    mob.x = center.x + 76
    mob.y = center.y
    mob.hp = mob.max / 2
    b.advance(0, 0, true)
    assert(!b.over && mob.hp > 0)
    if (mob.marks[spec[0]] > b.time) uptime++
    const stacks = mob.marks[3] > b.time ? mob.poison.layers.length : 0
    assert(stacks <= poisonLimit)
    poison += stacks
    if (stacks === poisonLimit) full++
  }
  return { dps: b.report.damage[0] / b.time, uptime: 100 * uptime / b.tick, poison: poison / b.tick, full: 100 * full / b.tick }
}

if (suite !== 'waves') {
  const table = []
  // Ordinary left branches, the second poison branch, and two multi-hit stress cases.
  for (const spec of [[0], [1], [2], [3], [3, 1], [4], [5], [0, 0, 2], [2, 0, 3]]) {
    const name = skill(fixture(0, [spec], '无').run.slots[0])
    for (const condition of Object.keys(conditions)) {
      const rows = repeat(24, (i) => fixed(i, spec, condition))
      table.push({
        技能: name, 词条: condition, 样本: rows.length, 每秒伤害: mean(rows, 'dps'),
        '异常标记覆盖%': mean(rows, 'uptime'), 平均毒层: spec[0] === 3 ? mean(rows, 'poison') : '',
        '满毒时间%': spec[0] === 3 ? mean(rows, 'full') : '',
      })
    }
  }
  save('target', table)
}

function fight(i, line, condition, wave) {
  const b = fixture(i, line, condition, wave)
  let loss = 0
  while (!b.over && b.tick < 3600) {
    const theta = i * 2.399 + (i % 2 ? 1 : -1) * b.time * 137 / 110
    const move = b.boss ? steer(b, 12) : {
      x: center.x + 110 * Math.cos(theta) - b.player.x,
      y: center.y + 110 * Math.sin(theta) - b.player.y,
    }
    b.suffered = undefined // Clear just the floating text accumulator before summing this frame's damage.
    b.advance(move.x, move.y)
    loss += b.suffered?.amount ?? 0
  }
  return {
    clear: Number(b.win), time: b.time, loss, kills: b.report.kills, damage: b.report.damage[0],
    boss: b.report.boss[0] / b.time, progress: b.boss ? (1 - b.boss.hp / b.boss.max) * 100 : 0,
  }
}

if (suite !== 'target') {
  const table = []
  for (const wave of [2, 4, 8, 10, 17, 20]) {
    const boss = wave === 10 || wave === 20
    for (const path of [0, 1]) {
      const lineup = [[3, path]]
      if (wave === 17) lineup.push([2, 1, 2], [1, 1, 2])
      else if (wave >= 8) lineup.push([2], [boss ? 5 : 1])
      for (const condition of Object.keys(conditions)) {
        const rows = repeat(12, (i) => fight(i, lineup, condition, wave))
        table.push({
          波次: wave, 首槽: skill(fixture(0, lineup, condition, wave).run.slots[0]), 词条: condition,
          样本: rows.length, 过关: rows.filter((r) => r.clear).length, 平均秒: mean(rows, 'time'),
          平均承伤: mean(rows, 'loss'), 平均击杀: boss ? '' : mean(rows, 'kills'),
          毒系场均总伤害: mean(rows, 'damage'), 毒系对首领每秒伤害: boss ? mean(rows, 'boss') : '',
          '首领生命削减%': boss ? mean(rows, 'progress') : '',
        })
      }
    }
  }
  save('waves', table)
}
