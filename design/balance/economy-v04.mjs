// Node 22.18+. Run from the repo root. No DOM, live saves or player input.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { availableParallelism, tmpdir } from 'node:os'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { start, make, gears, empty, units } from '../../src/game/state.ts'
import { Battle, dist, MAX_HP } from '../../src/game/battle.ts'
import {
  spin,
  nudge,
  lines,
  lineType,
  buy,
  sell,
  beginPrep,
  price,
  spinCost,
  nudgeCost,
} from '../../src/game/prep.ts'
import { VERSION } from '../../src/game/version.ts'

const dir = process.argv[2] || join(tmpdir(), 'darkness-economy-v04')
const count = Number(process.argv[3] || 48)
if (isMainThread) console.log('Economy benchmark', VERSION, dir)
const mode = process.argv[4] || 'all'
const seed = (i) => Math.imul(2654435761, i) >>> 0
const sum = (a) => a.reduce((x, y) => x + y, 0)
const avg = (a) => sum(a) / a.length
const range = (n) => Array.from({ length: n }, (_, i) => i)
const round = (v) => Math.round(v * 100) / 100
const mean = (a) => round(avg(a))
const loadout = (ids) => ids.map((id) => ({ id, paid: gears[id].price, wave: 1 }))
const groups = ['-', 'B1', 'B2', 'B4', 'B5', 'E2', 'B1E2', 'B2B4', 'B4B5']
const styles = [0, 0.4, 1]

// The same fixed progression for all arms. Count lethal waves before
// continuing the trajectory so dropped coins remain comparable on wave 9.
function waves(i, style, id, from = 2) {
  const run = []
  let carry = 0,
    handCount = 0
  for (let w = 1; w <= 9; w++) {
    const s = start(seed(i * 100 + w))
    s.phase = 'fight'
    s.done = w - 1
    s.gold = 0
    s.carry = carry
    s.handCount = handCount
    if (w >= from) {
      s.owned = loadout(id.match(/B\d/g) || [])
      if (id.includes('E2')) s.cards = ['E2']
    }
    s.slots = [0, 2, 1].map((t, j) =>
      w <= j
        ? null
        : {
            ...make(s, t, { route: w >= [4, 6, 8][j] ? 0 : -1 }),
            aff: [],
            l: 1 + Number(w >= [3, 4, 5][j]) + Number(w >= [6, 7, 8][j]) + Number(w === 9 && j === 0),
          },
    )
    const b = new Battle(s)
    b.fx = () => {}
    let dx = 0,
      dy = 0,
      dead = 0,
      fast = 0
    while (!b.over) {
      if (b.tick % 12 === 0) {
        let g,
          nearest = 300
        if (b.tick % 300 < 300 * style) {
          for (const coin of b.coins) {
            const d = dist(b.player, coin)
            if (d < nearest) {
              nearest = d
              g = coin
            }
          }
        }
        dx = g ? g.x - b.player.x : Math.cos(b.tick / 105)
        dy = g ? g.y - b.player.y : Math.sin(b.tick / 105)
      }
      b.advance(dx, dy)
      if (b.fastUntil > b.time) fast++
      if (b.over && !b.win) {
        dead = 1
        b.hp = MAX_HP
        b.over = false
      }
    }
    b.finish({ ...empty(), active: s })
    const r = b.report
    carry = b.run.carry
    handCount = b.run.handCount
    run.push({
      w,
      dead,
      fast,
      ticks: b.tick,
      kills: r.kills + r.children,
      boxes: r.boxes,
      box: r.boxGold,
      mob: r.mobGold,
      bonus: r.bonusGold,
      miss: r.missed,
      hand: r.handGold,
      gold: r.income,
    })
  }
  return { i, style, id, from, run }
}

async function simulate(late = false) {
  const jobs = []
  for (const i of range(count))
    for (const style of styles) for (const id of groups) jobs.push([i + 1, style, id])
  if (late) {
    jobs.length = 0
    for (const i of range(count)) for (const w of [4, 6, 8, 9]) jobs.push([i + 1, 0.4, 'B2', w])
  }
  const n = Math.min(6, availableParallelism(), jobs.length)
  const data = await Promise.all(
    range(n).map(
      (j) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: jobs.filter((_, idx) => idx % n === j),
          })
          worker.once('message', resolve)
          worker.once('error', reject)
        }),
    ),
  )
  writeFileSync(
    join(dir, late ? 'late.json' : 'waves.json'),
    JSON.stringify(data.flat().sort((a, b) => a.i - b.i)),
  )
}
if (!isMainThread) parentPort.postMessage(workerData.map((args) => waves(...args)))
else {
  mkdirSync(dir, { recursive: true })
  if (mode === 'all' || mode === 'waves') await simulate()
  if (mode === 'all' || mode === 'late') await simulate(true)
}

function boss() {
  const out = []
  for (const style of ['direct', 'zone'])
    for (const crit of [false, true])
      for (const [id, gold] of [
        ['-', 0],
        ['T1', 0],
        ['G1', 0],
        ['B7', 0],
        ['B7', 50],
        ['B7', 100],
        ['B7', 150],
        ['B7', 200],
        ['B7', 250],
      ]) {
        const times = []
        for (let i = 1; i <= 64; i++) {
          const s = start(seed(i))
          s.phase = 'fight'
          s.done = 9
          s.gold = gold
          s.owned = loadout([...(id === '-' ? [] : [id]), ...(crit ? ['G3'] : [])])
          s.slots = (style === 'direct' ? [0, 2, 4] : [0, 3, 1]).map((t) => ({
            ...make(s, t, { route: style === 'direct' ? 0 : 1 }),
            l: 3,
            aff: [],
          }))
          const b = new Battle(s)
          b.fx = () => {}
          while (!b.over && b.time < 180) b.advance(Math.cos(b.tick / 65), Math.sin(b.tick / 65), true)
          if (!b.win) throw Error('Boss timeout')
          times.push(b.time)
        }
        const time = avg(times),
          base = out.find((r) => r.style === style && r.crit === crit)
        out.push({
          style,
          crit,
          id,
          gold,
          time: time,
          faster: base ? round(100 * (1 - time / base.time)) : 0,
        })
      }
  return out.map((row) => ({ ...row, time: round(row.time) }))
}
function save(name, rows) {
  writeFileSync(
    join(dir, name + '.csv'),
    [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.join(',')).join('\n') + '\n',
  )
}
if (isMainThread && (mode === 'boss' || mode === 'all')) save('boss', boss())

// Counterfactual start w: keep the paired baseline's carry from w-1.
// B6 changes the payout, not movement, attack, drop count or carry consumption.
function compensation(id) {
  const s = start(1)
  s.carry = 1
  if (id === 'B6') s.owned = loadout([id])
  const b = new Battle(s)
  b.coins.push({ ...b.player, box: false, pulled: false })
  b.pickup()
  return b.report.bonusGold
}
function compare(data, late) {
  const out = []
  for (const st of styles) {
    const pick = (id) => data.filter((a) => a.style === st && a.id === id)
    const base = pick('-')
    for (const id of [...groups, 'B6'])
      for (const w of id.includes('B2') && (id !== 'B2' || st !== 0.4) ? [2] : [2, 4, 6, 8, 9]) {
        const other =
          id === 'B2' && w > 2 ? late.filter((r) => r.from === w) : pick(id === 'B6' ? '-' : id)
        const keys = id.match(/B\d/g) || []
        const price = sum(keys.map((k) => gears[k].price))
        const rate = compensation(id)
        const rows = other.map((arm, j) => {
          if (arm.i !== base[j].i) throw Error('unpaired seeds')
          const a = arm.run.slice(w - 1),
            b = base[j].run.slice(w - 1)
          const total = (k) => sum(a.map((x) => x[k]))
          const bonus =
            total('bonus') - a[0].bonus + Math.min(base[j].run[w - 2].miss, a[0].mob + a[0].box)
          const income =
            total('mob') +
            total('box') +
            rate * bonus +
            (id.includes('B2') ? Math.floor((total('mob') + total('box')) / 5) : 0)
          const delta = income - sum(b.map((x) => x.gold))
          return {
            income,
            delta,
            net: delta - price,
            positive: Number(delta >= price) * 100,
            mob: total('mob'),
            box: total('box'),
            bonus,
            miss: total('miss'),
            boxes: total('boxes'),
            hand: total('hand'),
            fast: (100 * total('fast')) / total('ticks'),
            kills: total('kills'),
            dead: (100 * total('dead')) / a.length,
          }
        })
        const dif = rows.map((r) => r.delta).sort((a, b) => a - b)
        out.push({
          st,
          id,
          w,
          price,
          ...Object.fromEntries(Object.keys(rows[0]).map((k) => [k, mean(rows.map((r) => r[k]))])),
          p10: dif[Math.floor(dif.length * 0.1)],
          p90: dif[Math.floor(dif.length * 0.9)],
        })
      }
  }
  return out
}
if (isMainThread && (mode === 'all' || mode === 'compare'))
  save(
    'gear',
    compare(
      JSON.parse(readFileSync(join(dir, 'waves.json'))),
      JSON.parse(readFileSync(join(dir, 'late.json'))),
    ),
  )

// A player can see the existing reel but not the next symbol. Enumerate
// six equiprobable tops, scoring only lines that cross the moved column.
function best(board) {
  let col = 0,
    max = -1
  for (let c = 0; c < 3; c++) {
    const b = board.slice()
    b[c + 6] = b[c + 3]
    b[c + 3] = b[c]
    let wins = 0
    for (let k = 0; k < 6; k++) {
      b[c] = k
      for (const l of lines) if (l.some((a) => a % 3 === c) && lineType(b, l) >= 0) wins++
    }
    if (wins > max) {
      max = wins
      col = c
    }
  }
  return { col, max }
}
function spins() {
  const table = []
  for (const [budget, limit] of [
    [100, 4],
    [50, 99],
    [100, 99],
    [200, 99],
  ]) {
    for (const [method, cards] of [
      ['spin', '-'],
      ['smart', '-'],
      ['smart', 'E1'],
      ['smart', 'E3'],
      ['smart', 'E1E3'],
      ['smart', 'E5'],
      ['smart', 'E1E5'],
      ['spin', 'E1'],
      ['spin', 'W3'],
      ['spin', 'Q2'],
      ['random', 'E3'],
    ]) {
      const n = 4096
      let gold = 0,
        total = 0,
        special = 0,
        prizes = 0,
        misses = 0,
        actions = 0,
        free = 0,
        rebate = 0
      for (let i = 1; i <= n; i++) {
        const s = start(seed(i))
        s.done = 1
        s.gold = budget
        s.cards = cards.match(/[EWQ]\d/g) || []
        while (s.spins < limit) {
          const freeMove = s.spins > 0 && nudgeCost(s) === 0
          if (s.gold < spinCost(s) && !freeMove) break
          const target = s.spins && method === 'smart' ? best(s.board) : null
          // E[lines on a normal roll] = 8/36; compare expected lines.
          const move = freeMove || (target && target.max / 6 > 8 / 36)
          const cost = move ? nudgeCost(s) : spinCost(s)
          if (move) nudge(s, target?.col ?? (seed(i + s.spins) >>> 4) % 3)
          else spin(s)
          if (freeMove) free++
          const r = s.rounds[0]
          prizes += s.fresh.length - r.amount
          if (!r.lines.length) {
            misses++
            rebate += r.coins
          }
          if (cost < 0) throw Error('negative price')
        }
        actions += s.spins
        total += s.tray.length
        special += sum(s.tray.map((g) => units(g) - 1))
        gold += budget - s.gold
      }
      const row = { budget, limit, method, cards }
      for (const [key, val] of Object.entries({
        actions,
        total,
        special,
        prizes,
        misses,
        free,
        rebate,
        spent: gold,
      }))
        row[key] = round(val / n)
      table.push(row)
    }
  }
  return table
}

function trading() {
  const table = []
  for (const cards of ['-', 'E4', 'E5', 'E4E5']) {
    for (const turns of [0, 3, 6]) {
      const s = start(200)
      s.done = 6
      s.gold = 2000
      s.cards = cards.match(/[EQ]\d/g) || []
      const shop = ['B4', 'B1', 'B2', 'B3', 'B6', 'B7', 'G1', 'G3', 'F1', 'T2', 'G5', 'T1']
      for (let j = 0; j < 6 + turns; j++) {
        if (j >= 6) sell(s, 0)
        s.stock[0] = shop[j]
        buy(s, 0)
      }
      table.push({ cards, turns, cost: 2000 - s.gold, prizes: s.tray.length, progress: s.netSpent })
    }
  }
  return table
}
// Feed each real battle income stream to the same shopping policy.
// Isolate spending. Bought gear does not change replayed income except B3.
// B3 targets a cash reserve after the guaranteed roll until the boss prep.
function ledger(data, smart) {
  const rows = []
  const pick = (id) => data.filter((x) => x.style === 0.4 && x.id === id)
  const sample = pick('-')
  for (const cards of [
    '-',
    'E1',
    'E2',
    'E3',
    'E4',
    'E5',
    'E3x2',
    'E3late',
    'Q2',
    'Q5',
    'B3',
    'B3-100',
    'B3-250',
  ]) {
    for (const after of [1, 5, 9]) {
      if ((smart && cards === 'E3late') || (!smart && cards === 'E3x2')) continue
      const results = []
      for (let i = 1; i <= 480; i++) {
        const s = start(seed(i))
        s.gold = 0
        const inc = sample[(i - 1) % sample.length].run.map((x) => ({ ...x }))
        if (cards === 'E2' && after < 9) {
          const alt = pick('E2')[(i - 1) % sample.length].run
          for (let j = after; j < 9; j++) inc[j] = alt[j]
          const x = inc[after]
          inc[after] = { ...x, gold: x.gold - x.bonus + Math.min(inc[after - 1].miss, x.mob + x.box) }
        }
        let interest = 0,
          paid = 0,
          prizes = 0,
          purchases = 0,
          began = 0,
          spent = 0,
          rebates = 0,
          draws = 0,
          discount = 0,
          early = 0
        for (let j = 1; j <= 9; j++) {
          s.done = j
          s.gold += inc[j - 1].gold
          if (j === after) s.cards = cards.match(/[EQ]\d/g) || []
          beginPrep(s)
          // Count one free nudge as used for the two-free-nudge proposal.
          if (cards === 'E3x2' && j >= after) s.nudges = 1

          const want = cards.startsWith('B3') && j >= after
          if (want && !began && j < 9 && s.gold >= 90 && s.owned.length < 6) {
            s.stock[0] = 'B3'
            buy(s, 0)
            began = j
          }
          const reserve = began && j < 9 ? Number(cards.split('-')[1] || 0) : 0
          const take = () => {
            const n = s.tray.length
            const t = smart && s.spins && cards !== 'E3late' ? best(s.board) : null
            if (t && t.max / 6 > 8 / 36) nudge(s, t.col)
            else spin(s)
            draws++
            const r = s.rounds[0]
            if (!r.lines.length) rebates += r.coins
            prizes += s.tray.length - n - r.amount
          }
          if (s.gold >= spinCost(s)) take()
          // One affordable purchase per visit. Use the most expensive
          // eligible item with cash left for at least one more spin.
          if (s.owned.length < 6) {
            const id = s.stock
              .filter((k) => k && k !== 'B3' && price(s, k) + 15 + reserve <= s.gold)
              .sort((a, b) => price(s, b) - price(s, a))[0]
            if (id) {
              const n = s.tray.length
              paid += price(s, id)
              discount += gears[id].price - price(s, id)
              purchases++
              buy(s, s.stock.indexOf(id))
              prizes += s.tray.length - n
            }
          }
          for (;;) {
            const n = s.tray.length
            if (s.spins && nudgeCost(s) === 0 && (cards !== 'E3late' || s.gold < spinCost(s))) {
              nudge(s, best(s.board).col)
              draws++
              prizes += s.tray.length - n - s.rounds[0].amount
            } else if (s.gold >= spinCost(s) + reserve) take()
            else break
          }

          if (j === 3) early = s.tray.length
          if (began && j < 9) {
            const b = new Battle({ ...s, phase: 'fight' })
            b.win = b.over = true
            b.finish({ ...empty(), active: b.run })
            s.gold += b.report.interest
            interest += b.report.interest
          }
        }
        spent = sum(inc.map((r) => r.gold)) + interest - s.gold
        const eligible = prizes * 150 + s.netSpent
        results.push({
          early,
          draws,
          purchases,
          paid,
          spent,
          rebates,
          discount,
          interest,
          bought: 100 * Number(!!began),
          prizes,
          got: 100 * Number(prizes > 0),
          total: s.tray.length,
          special: s.tray.filter((g) => g.route >= 0).length,
          left: s.gold,
          bonus200: Math.floor(eligible / 200),
          bonus250: Math.floor(eligible / 250),
        })
      }
      rows.push({
        cards,
        after,
        ...Object.fromEntries(Object.keys(results[0]).map((k) => [k, mean(results.map((r) => r[k]))])),
      })
    }
  }
  return rows
}
if (isMainThread && (mode === 'all' || mode === 'slot')) save('spins', spins())
if (isMainThread && (mode === 'all' || mode === 'slot' || mode === 'ledger')) {
  save('trade', trading())
  const all = JSON.parse(readFileSync(join(dir, 'waves.json')))
  save('ledger', ledger(all, true))
  save('regular', ledger(all, false))
}
