// node scripts/campaign-curve.mjs [seeds per policy] [optional v0.35.0 source tree]
// node scripts/campaign-curve.mjs simulate-growth [resilience]
// node scripts/campaign-curve.mjs holdout
// Identical seeds enter both policies. Never refill gold, redraw equipment or revive a defeated run.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

const growth = process.argv[2] === 'simulate-growth'
const holdout = process.argv[2] === 'holdout'
const resilience = growth && process.argv[3] === 'resilience'
const count = growth || holdout ? 48 : Number(process.argv[2] ?? 48)
assert(!(growth || holdout) || process.argv.length === (resilience ? 4 : 3), 'Use the current build and all 48 seeds for this mode')
assert(Number.isInteger(count) && count > 0)
const snapshot = growth ? undefined : process.argv[3]
const root = snapshot ? pathToFileURL(resolve(snapshot) + sep) : new URL('../', import.meta.url)
const load = file => import(new URL(file, root))
if (snapshot) assert.equal((await load('src/game/version.ts')).VERSION, 'v0.35.0+4554335e')
const { play } = await load('scripts/play.ts')
const { prepare } = await load('scripts/shopping.ts')
const { WAVE_LIMIT } = await load('src/game/state.ts')

// Apply only to the fixture's live attack values. Crown stacks may replace the
// builds array during coin pickup. Scale each new build without touching gems.
function simulateGrowth(b, multiplier) {
  function scale(builds) {
    for (const build of builds) if (build) build.base *= multiplier
    return builds
  }
  let current = scale(b.builds)
  Object.defineProperty(b, 'builds', {
    get: () => current,
    set: builds => { current = scale(builds) },
  })
}

function run(i, economy, multiplier) {
  const seed = Math.imul(i + (holdout ? 376501 : 73521), 0x45d9f3b) >>> 0
  const battles = []
  const report = play(seed, false, 'campaign', 0, {
    reactionFrames: 8,
    prepare: state => prepare(state, economy, 45),
    beforeWave(b) {
      if (multiplier !== 1) simulateGrowth(b, multiplier)
      if (resilience) b.received *= 0.5
      const party = b.run.slots.filter(Boolean)
      battles.push({
        b, levels: party.reduce((sum, gem) => sum + gem.l, 0),
        gear: b.run.owned.length, rare: party.filter(gem => gem.quality >= 2).length,
      })
    },
  })
  assert.equal(battles.length, report.waves.length)
  assert.equal(battles.filter(({ b }) => b.win).length, report.done)
  if (process.env.CURVE_TRACE && report.end === '胜利')
    console.error(seed, economy ? '经济' : '中奖', report.waves.at(-1).slots.join('/'), report.gear.map(g => g.id).join('/'))
  return battles.map(({ b, levels, gear, rare }) => ({
    seed, wave: b.wave, win: b.win, economy, gear, levels, rare, kills: b.report.kills,
    hp: Math.max(0, b.hp), income: b.report.income, time: b.time,
    boss: b.boss ? 100 * (1 - b.boss.hp / b.boss.max) : null,
  }))
}

function summarize(trials, multiplier) {
  trials.sort((a, b) => a.seed - b.seed)
  const table = []
  const pct = (part, total) => total ? Number((100 * part / total).toFixed(2)) : ''
  const mean = (rows, key) => rows.length ?
    Number((rows.reduce((sum, row) => sum + row[key], 0) / rows.length).toFixed(2)) : ''
  for (let wave = 1; wave <= WAVE_LIMIT; wave++) {
    const rows = trials.filter(row => row.wave === wave)
    const wins = rows.filter(row => row.win)
    table.push({
      波次: wave, 抵达: rows.length, 过关: wins.length, '抵达后过关率%': pct(wins.length, rows.length),
      '从开局累计过关率%': pct(wins.length, count * 2),
      中奖流过关: wins.filter(r => !r.economy).length, 经济流过关: wins.filter(r => r.economy).length,
      上阵总等级: mean(rows, 'levels'), 史诗以上元素数: mean(rows, 'rare'), 装备数: mean(rows, 'gear'),
      平均击杀: mean(rows, 'kills'), '首领削血%': mean(rows.filter(r => r.boss !== null), 'boss'),
      过关剩余生命: mean(wins, 'hp'), 过关总收入: mean(wins, 'income'), 过关秒数: mean(wins, 'time'),
    })
  }
  const csv = [Object.keys(table[0]), ...table.map(Object.values)].map(row => row.join(',')).join('\n')
  const name = resilience ? 'campaign-resilience' : growth ? 'campaign-growth-' + multiplier * 100
    : holdout ? 'campaign-holdout' : snapshot ? 'campaign-before' : 'campaign-after'
  if (growth) console.log(name)
  console.log(csv)
  if (count === 48) {
    const out = new URL('../design/balance/difficulty-v036/', import.meta.url)
    mkdirSync(out, { recursive: true })
    writeFileSync(new URL(name + '.csv', out), '\ufeff' + csv + '\n')
  }
}

async function batch(multiplier) {
  const width = Math.min(4, availableParallelism(), count)
  const workers = Array.from({ length: width }, (_, first) => new Promise((done, fail) => {
    const job = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { first, width, multiplier } })
    job.once('error', fail)
    job.once('message', done)
    job.once('exit', code => { if (code) fail(Error('Worker exited ' + code)) })
  }))
  summarize((await Promise.all(workers)).flat(), multiplier)
}

if (isMainThread) {
  for (const multiplier of resilience ? [2] : growth ? [1.5, 2] : [1]) await batch(multiplier)
} else {
  const trials = []
  for (let i = workerData.first; i < count; i += workerData.width)
    for (const economy of [false, true]) trials.push(...run(i, economy, workerData.multiplier))
  parentPort.postMessage(trials)
}
