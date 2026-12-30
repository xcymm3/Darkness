// node scripts/status-balance.mjs [opening|target|traits|status|pressure|teams|all]
// Uses the same 60 Hz combat loop as both clients. No browser or recorded player input.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Battle, MAX_HP } from '../src/game/battle.ts'
import { center } from '../src/game/arena.ts'
import { traitNames } from '../src/game/choice-art.ts'
import { elements, make, skill, start } from '../src/game/state.ts'
import * as growth from '../src/game/growth.ts'
import { steer } from './evade.ts'

const suite = process.argv[2] ?? 'all'
assert(['opening', 'target', 'traits', 'status', 'pressure', 'teams', 'all'].includes(suite))
assert(!process.argv[3] || suite === 'opening')
const out = new URL('../design/balance/status-v034/', import.meta.url)
const fixed = (n) => {
  assert(Number.isFinite(n))
  return Number(n.toFixed(3))
}
const repeat = (count, test) => Array.from({ length: count }, (_, i) => test(i))
const avg = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length
function save(name, rows) {
  const data = [Object.keys(rows[0]), ...rows.map(Object.values)]
  const csv = data.map((row) => row.map((v) => typeof v === 'number' ? fixed(v) : v).join(',')).join('\n')
  console.log(csv)
  if (process.argv[3] && name === 'opening') return // On-the-fly attack overrides never overwrite release measurements.
  mkdirSync(out, { recursive: true })
  writeFileSync(new URL(name + '.csv', out), '\ufeff' + csv + '\n')
}

// Each loadout is an array of [school, rarity, path, level, affixes, optional attack].
function fixture(index, lineup, wave = 1, difficulty = 0) {
  const s = start(Math.imul(index + 73521, 0x45d9f3b) >>> 0, 'status', 'campaign', difficulty)
  s.done = wave - 1
  s.phase = 'fight'
  lineup.forEach(([t, quality = 0, evolution = -1, l = 1, aff = [], attack], slot) => {
    const g = make(s, t, { quality })
    Object.assign(g, { aff, evolution, l })
    growth.syncForm(g)
    if (attack != null) g.stats[0] = attack
    s.slots[slot] = g
  })
  return new Battle(s)
}

function fight(index, lineup, wave = 1, difficulty = 0, seconds = 60) {
  const b = fixture(index, lineup, wave, difficulty)
  const direction = index % 2 ? 1 : -1
  let loss = 0
  while (!b.over && b.tick < seconds * 60) {
    const theta = index * 2.399 + direction * b.time * 137 / 110
    const move = b.boss ? steer(b, 12) : {
      x: center.x + 110 * Math.cos(theta) - b.player.x,
      y: center.y + 110 * Math.sin(theta) - b.player.y,
    }
    // Clear only the floating text accumulator so simultaneous healing
    // doesn't cancel out damage and consecutive hits aren't counted twice.
    b.suffered = undefined
    b.advance(move.x, move.y)
    loss += b.suffered?.amount ?? 0
  }
  return {
    time: b.time, win: Number(b.win), alive: Number(b.hp > 0), kills: b.report.kills,
    coins: b.income(), loss, hp: Math.max(0, b.hp),
    boss: b.boss ? 100 * (1 - b.boss.hp / b.boss.max) : 0,
  }
}

if (suite === 'opening' || suite === 'all') {
  const override = process.argv[3]?.split(',').map(Number)
  if (override) assert(override.length === 6 && override.every((n) => n > 0))
  save('opening', elements.map((element, t) => {
    const lineup = [[t, 0, -1, 1, [], override?.[t]]]
    const rows = repeat(48, (i) => fight(i, lineup))
    return {
      元素: element, 攻击力: fixture(0, lineup).builds[0].base, 样本: rows.length,
      平均击杀: avg(rows, 'kills'), 拾取金币: avg(rows, 'coins'), 累计受伤: avg(rows, 'loss'),
      平均剩血: avg(rows, 'hp'), '过关率%': 100 * avg(rows, 'win'),
    }
  }))
}

// Hold one difficulty 0 boss on the inner orbit and refresh HP each frame.
// Missiles, repeated hits, status cooldowns and ticks run on the combat clock.
function target(index, lineup, { health = 0.5, player = 0.5 } = {}) {
  const b = fixture(index, lineup, 20)
  b.omens.advance = () => {}
  b.enemy = () => {}
  const mob = b.boss
  mob.speed = 0
  const t = lineup[0][0]
  let covered = 0, stacks = 0, full = 0, healed = 0
  for (let tick = 0; tick < 1200; tick++) {
    b.hp = MAX_HP * player
    mob.x = center.x + 76
    mob.y = center.y
    mob.hp = mob.max * health
    b.advance(0, 0, true)
    assert(mob.hp > 0 && !b.over)
    if (mob.marks[t] > b.time) covered++
    const count = mob.marks[3] > b.time ? mob.poison?.layers.length ?? 0 : 0
    assert(count <= growth.poisonLimit)
    stacks += count
    if (count === growth.poisonLimit) full++
    if (player < 1) healed += b.hp - MAX_HP * player - Number(b.tick % 60 === 0)
  }
  return {
    dps: b.report.damage[0] / b.time, team: b.report.damage.reduce((a, x) => a + x) / b.time,
    uptime: 100 * covered / b.tick, stacks: stacks / b.tick, full: 100 * full / b.tick, healed: healed / b.time,
  }
}

if (suite === 'target' || suite === 'all') {
  const table = []
  for (const [t, element] of elements.entries())
    for (const [quality, rarity] of growth.rarities.entries())
      for (const path of [-1, 0, 1]) {
        const level = path < 0 ? 1 : 4
        const lineup = [[t, quality, path, level]]
        const rows = repeat(24, (i) => target(i, lineup))
        table.push({
          元素: element, 品质: rarity, 等级: level, 名称: skill(fixture(0, lineup).run.slots[0]),
          样本: rows.length, 每秒伤害: avg(rows, 'dps'), '异常标记覆盖率%': avg(rows, 'uptime'),
          平均毒层: t === 3 ? avg(rows, 'stacks') : '', '满毒时间占比%': t === 3 ? avg(rows, 'full') : '',
        })
      }
  save('target', table)
}

// A positive attribute and its penalty are rolled independently. Test the
// weakest and strongest legal pair, and a central roll for both attributes.
function roll(kind, tier = 1) {
  let slot = 0
  const aff = growth.rolledTrait(kind, (n) => {
    const negative = slot++ > 0 || kind === 11
    return Math.round((n - 1) * (negative ? 2 - tier : tier) / 2)
  })
  assert(growth.validTrait(aff))
  return aff
}

if (suite === 'traits' || suite === 'all') {
  const table = []
  const kinds = growth.traitPool.flat()
  assert.equal(new Set(kinds).size, 23)
  for (const kind of kinds) {
    // Choose a fixture in which this trait can actually work.
    const t = [4, 15, 19, 20].includes(kind) ? 3 : 2
    const team = kind === 8 || kind === 22 ? [[2], [2]] : kind === 9 ? [[4], [1]] : []
    const setup = (aff) => [[t, 0, 0, 4, aff], ...team]
    const vitals = { health: kind === 16 ? 0.85 : kind === 7 ? 0.15 : 0.5, player: kind === 6 ? 1 : 0.5 }
    const sample = (aff) => repeat(24, (i) => target(i, setup(aff), vitals))
    const control = sample([])
    for (const tier of roll(kind).v === undefined ? [1] : [0, 1, 2]) {
      const a = roll(kind, tier)
      const rows = sample([a])
      const gain = (key) => 100 * (avg(rows, key) / avg(control, key) - 1)
      if (kind === 5) assert(Math.abs(gain('dps') - a.v * 50) < 1e-6)
      const g = fixture(0, [[t, 0, -1, 1, [a]]]).run.slots[0]
      table.push({
        品质: growth.rarities[a.q], 词条: traitNames[kind], 档位: a.v === undefined ? '固定' : ['弱', '中', '强'][tier],
        效果: growth.traitText(a), 样本: rows.length, 条件: kind === 6 ? '玩家满血' :
          kind === 7 ? '目标剩15%' : kind === 16 ? '目标剩85%' : team.length ? (kind === 9 ? '三系' : '三电') :
          t === 3 ? '多重毒瓶' : '三重激光',
        无词条每秒伤害: avg(control, 'dps'), 词条每秒伤害: avg(rows, 'dps'),
        '首槽增幅%': gain('dps'), '全队增幅%': gain('team'),
        '首槽异常标记覆盖率%': avg(rows, 'uptime'), 平均毒层: t === 3 ? avg(rows, 'stacks') : '',
        吸血每秒: avg(rows, 'healed'), 一级被吞噬经验: growth.yieldXP(g),
      })
    }
  }
  save('traits', table)
}

if (suite === 'pressure' || suite === 'all') {
  // Isolate the effect of a single middle roll under actual incoming damage.
  // All three slots are normal-quality and the other two stay unmodified.
  const rows = [-1, ...growth.traitPool.flat()].map((kind) => {
    const lineup = [[2, 0, 0, 3, kind < 0 ? [] : [roll(kind)]], [1, 0, 0, 3], [3, 0, 0, 3]]
    const fights = repeat(12, (i) => fight(i, lineup, 8))
    return {
      首槽中档词条: kind < 0 ? '无' : traitNames[kind], 样本: fights.length,
      过关数: fights.filter((f) => f.win).length, 平均击杀: avg(fights, 'kills'), 拾取金币: avg(fights, 'coins'),
      平均战斗秒: avg(fights, 'time'), 累计受伤: avg(fights, 'loss'), 平均剩血: avg(fights, 'hp'),
    }
  })
  save('pressure', rows)
}

if (suite === 'teams' || suite === 'all') {
  const spell = (type, quality, path, ...kinds) => [type, quality, path, 4, kinds.map((kind) => roll(kind))]
  const simple = [spell(0, 0, 0), spell(2, 0, 0), spell(5, 0, 0)]
  const spark = [spell(0, 2, 0), spell(2, 3, 0), spell(5, 0, 0)]
  const builds = [
    ['三系普通', simple],
    ['火电暗进阶', spark],
    ['火电暗暴击', spark.map(([t, q, path]) => spell(t, q, path, 0, 2, 3, 3))],
    ['火电暗宿命', spark.map(([t, q, path]) => spell(t, q, path, 0, 11, 3, 3))],
    ['冰电毒基础', [spell(1, 2, 1), spell(2, 2, 1), spell(3, 1, 1)]],
    ['冰电毒异常', [spell(1, 2, 1, 4, 15, 9, 19), spell(2, 2, 1, 4, 15, 9, 19), spell(3, 1, 1, 4, 15, 9, 19)]],
    ['风毒暗基础', [spell(4, 3, 1), spell(3, 1, 1), spell(5, 1, 1)]],
    ['风毒暗回响', [spell(4, 3, 1, 21), spell(3, 1, 1, 21), spell(5, 1, 1, 21)]],
    ['三电基础', repeat(3, () => spell(2, 2, 1))],
    ['三电君主', repeat(3, () => spell(2, 2, 1, 22))],
  ]
  const results = []
  for (const [wave, diff] of [[10, 0], [17, 0], [20, 0], [20, 5]]) {
    for (const [group, lineup] of builds) {
      const b = fixture(0, lineup, wave, diff)
      const rows = repeat(12, (i) => fight(i, lineup, wave, diff))
      results.push({
        波次: wave, 难度: diff, 组合: group, 技能: b.run.slots.map(skill).join(' / '),
        各槽相同词条: lineup[0][4].map((a) => traitNames[a.kind]).join(' / ') || '无',
        样本: rows.length, 过关数: rows.filter((r) => r.win).length,
        生还数: rows.filter((r) => r.alive).length, 平均战斗秒: avg(rows, 'time'),
        平均击杀: avg(rows, 'kills'), 累计受伤: avg(rows, 'loss'),
        '首领总血量扣除%': b.boss ? avg(rows, 'boss') : '',
      })
    }
  }
  save('teams', results)
}

if (suite === 'status' || suite === 'all') {
  // Compare the same six ordinary left branches at equal level, including
  // high-frequency and slow attacks. A guaranteed proc still needs a ready target.
  const results = []
  for (const [t, element] of elements.entries()) {
    for (const kinds of [[], [4], [15], [19], [4, 19], [20]]) {
      const lineup = [[t, 0, 0, 4, kinds.map((kind) => roll(kind))]]
      const b = fixture(0, lineup)
      const rows = repeat(24, (i) => target(i, lineup))
      results.push({
        元素: element, 名称: skill(b.run.slots[0]), 词条: kinds.map((k) => traitNames[k]).join(' / ') || '无',
        样本: rows.length, '单次概率%': b.builds[0].statusChance * 100, 每秒伤害: avg(rows, 'dps'),
        '异常标记覆盖率%': avg(rows, 'uptime'), 平均毒层: t === 3 ? avg(rows, 'stacks') : '',
      })
    }
  }
  save('status', results)
}
