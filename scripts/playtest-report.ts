import type { Session, Study } from '../src/game/playtest.ts'
import { boosts, elements, gears } from '../src/game/state.ts'

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const total = (a: Record<string, number>) => sum(Object.values(a))
const ratio = (n: number, d: number) => (d ? Math.round((n / d) * 100) / 100 : null)
const percent = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null)
const groups = <T>(list: T[], key: (v: T) => string) => {
  const map = new Map<string, T[]>()
  for (const entry of list) {
    const k = key(entry)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(entry)
  }
  return [...map]
}
const clean = (s: string) => s.replace(/[^\p{Script=Han}a-z0-9· +.]/giu, '').slice(0, 42)
const top = (list: string[]) =>
  groups(list, (x) => x)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .map(([s, v]) => clean(s) + ' × ' + v.length)
    .join('、') || '—'
type Entry = { participant: string; s: Session }
function cohort(label: string, rows: Entry[]) {
  const runs = rows.map((x) => x.s)
  const notes = runs.flatMap((s) => s.waves)
  const wins = runs.filter((s) => s.result === '胜利').length
  const deaths = runs.filter((s) => s.result === '阵亡')
  const totalDamage = sum(notes.map((w) => sum(w.stats?.damage ?? [])))
  const waves = Array.from({ length: 20 }, (_, i) => {
    const attempts = notes.filter((w) => w.wave === i + 1)
    const battles = attempts.filter((w) => w.stats)
    const completed = runs.filter((s) => s.done > i).length
    const died = deaths.filter((s) => s.done === i)
    const exited = runs.filter((s) => s.done === i && ['放弃', '主动结束'].includes(s.result)).length
    const ongoing = runs.filter((s) => s.done === i && s.result === '未完成').length
    const logged = battles.flatMap((w) => (w.combat ? [w.combat] : []))
    const avg = (a: number[]) => ratio(sum(a), a.length)
    const draws = attempts.flatMap((w) => w.draws)
    return {
      wave: i + 1,
      reached: attempts.length,
      battles: battles.length,
      completed,
      deaths: died.length,
      exited,
      ongoing,
      deathPct: percent(died.length, died.length + completed),
      cause: top(died.map((s) => s.waves.at(-1)?.stats?.cause || '未知')),
      avgKills: avg(battles.map((w) => w.stats!.kills + w.stats!.children)),
      avgTime: avg(battles.map((w) => w.stats!.time)),
      hpMinPct: avg(logged.map((c) => (100 * c.minimum) / c.max)),
      low: avg(logged.map((c) => c.lowSeconds)),
      chill: avg(logged.map((c) => c.chillSeconds)),
      stun: avg(logged.map((c) => c.stunSeconds)),
      harm: avg(logged.map((c) => total(c.lost))),
      heal: avg(logged.map((c) => total(c.recovered))),
      shield: avg(logged.map((c) => c.absorbed)),
      overheal: avg(logged.map((c) => total(c.excess))),
      gold: avg(battles.map((w) => w.stats!.income)),
      missed: avg(battles.map((w) => w.stats!.missed)),
      departure: avg(attempts.flatMap((w) => (w.departure === undefined ? [] : [w.departure]))),
      spin: ratio(draws.filter((d) => d.action === 'spin').length, attempts.length),
      nudge: ratio(draws.filter((d) => d.action === 'nudge').length, attempts.length),
      prep: avg(attempts.map((w) => (w.prepMs + w.decisionsMs) / 1000)),
      feeds: avg(attempts.map((w) => w.feeds)),
      consumed: avg(attempts.map((w) => w.consumed)),
      destroyed: avg(attempts.map((w) => w.trashed)),
      bagPeak: avg(attempts.map((w) => w.bagPeak)),
      refresh: avg(attempts.map((w) => w.refreshes)),
      bought: avg(attempts.map((w) => sum(w.trades.filter((t) => t.action === 'buy').map((t) => t.coins)))),
      sold: avg(attempts.map((w) => sum(w.trades.filter((t) => t.action === 'sell').map((t) => t.coins)))),
      drawSpend: ratio(sum(draws.map((d) => d.cost - d.coins)), attempts.length),
    }
  }).filter((w) => w.reached)
  const schools = elements.map((name, t) => {
    const users = runs.filter((s) => s.waves.some((w) => w.stats && w.slots.some((g) => g?.t === t)))
    const uses = notes.flatMap((w) =>
      w.slots.flatMap((g, i) =>
        w.stats && g?.t === t
          ? [{ g, damage: w.stats.damage[i]!, boss: w.stats.boss[i]!, meter: w.combat?.slots[i] }]
          : [],
      ),
    )
    const damage = sum(uses.map((u) => u.damage))
    const success = users.filter((s) => s.result === '胜利').length
    return {
      name,
      uses: users.length,
      winPct: percent(success, success + users.filter((s) => s.result === '阵亡').length),
      damage: Math.round(damage),
      damagePct: percent(damage, totalDamage),
      boss: Math.round(sum(uses.map((u) => u.boss))),
      level: ratio(sum(uses.map((u) => u.g.l)), uses.length),
      hits: sum(uses.map((u) => u.meter?.hits ?? 0)),
      crits: sum(uses.map((u) => u.meter?.crits ?? 0)),
      procs: sum(uses.map((u) => u.meter?.status ?? 0)),
      effectDamage: Math.round(sum(uses.map((u) => u.meter?.effects ?? 0))),
      overkill: Math.round(sum(uses.map((u) => u.meter?.overkill ?? 0))),
    }
  })
  const shop = Object.entries(gears)
    .map(([id, g]) => {
      const offers = notes.flatMap((w) => w.offers.filter((o) => o.id === id))
      const trades = notes.flatMap((w) => w.trades.filter((o) => o.id === id))
      const held = notes.filter((w) => w.stats && w.gear.some((o) => o.id === id))
      return {
        id,
        name: g.name,
        offers: offers.length,
        affordable: offers.filter((o) => o.affordable).length,
        buys: trades.filter((t) => t.action === 'buy').length,
        sales: trades.filter((t) => t.action === 'sell').length,
        waves: held.length,
        seconds: Math.round(sum(held.map((w) => w.stats!.time))),
        gold: sum(held.map((w) => (w.stats!.items[id] ?? 0) + (id === 'B3' ? w.stats!.interest : 0))),
      }
    })
    .filter((g) => g.offers || g.waves || g.buys)
  const cards = Object.entries(boosts)
    .map(([id, b]) => {
      const shown = notes.flatMap((w) => w.choices.filter((c) => c.options.includes(id)))
      const chosen = shown.filter((c) => c.choice === id).length
      return { id, name: b.name, shown: shown.length, chosen, rate: percent(chosen, shown.length) }
    })
    .filter((c) => c.shown)
  const tarot = ['spin', 'nudge'].map((action) => {
    const draws = notes.flatMap((w) => w.draws.filter((d) => d.action === action))
    const hits = draws.filter((d) => d.lines > 0).length
    return {
      action,
      count: draws.length,
      hits,
      rate: percent(hits, draws.length),
      cost: sum(draws.map((d) => d.cost)),
      coins: sum(draws.map((d) => d.coins)),
      drops: sum(draws.map((d) => d.rewards.length)),
    }
  })
  const breakdown = (key: 'lost' | 'recovered' | 'excess') =>
    groups(
      notes.flatMap((w) => Object.entries(w.combat?.[key] ?? {})),
      (e) => clean(e[0]),
    )
      .map(([name, a]) => ({ name, amount: Math.round(sum(a.map((x) => x[1]))) }))
      .sort((a, b) => b.amount - a.amount)
  const outcomes = runs.map((s) => ({
    done: s.done,
    phase: s.phase,
    result: s.result,
    guide: s.waves.at(-1)?.tutorial,
    talents: s.talents,
    details: s.waves.map((w) => ({
      wave: w.wave,
      soldOrBought: w.trades,
      offers: w.offers,
      choices: w.choices,
      entryGold: w.startGold,
      departure: w.departure,
      feedCount: w.feeds,
      consumed: w.consumed,
      peakBag: w.bagPeak,
      prepMs: w.prepMs,
      choiceMs: w.decisionsMs,
      cause: clean(w.stats?.cause ?? ''),
      seconds: w.stats?.time,
      kills: w.stats ? w.stats.kills + w.stats.children : null,
      income: w.stats?.income,
      slots: w.slots,
      upgrades: w.upgrades,
      cards: w.cards,
      gear: w.gear,
      draws: w.draws,
      combat: w.combat,
      damage: w.stats?.damage,
      boss: w.stats?.boss,
    })),
  }))
  return {
    label,
    participants: new Set(rows.map((x) => x.participant)).size,
    runs: runs.length,
    wins,
    deaths: deaths.length,
    winPct: percent(wins, wins + deaths.length),
    unfinished: runs.filter((s) => s.result === '未完成').length,
    exits: runs.filter((s) => ['放弃', '主动结束'].includes(s.result)).length,
    waves,
    schools,
    shop,
    cards,
    tarot,
    lost: breakdown('lost'),
    healing: breakdown('recovered'),
    overheal: breakdown('excess'),
    outcomes,
  }
}

export function analyze(studies: Study[]) {
  const sessions = new Map<string, Entry>()
  const totals = new Map<string, Study['totals']>()
  let duplicate = 0
  for (const a of studies) {
    const prev = totals.get(a.key)
    if (
      !prev ||
      a.totals.started > prev.started ||
      (a.totals.started === prev.started && a.totals.finished + a.totals.cleared >= prev.finished + prev.cleared)
    )
      totals.set(a.key, a.totals)
    for (const s of [...a.history, ...(a.live ? [a.live] : [])]) {
      const key = a.key + '/' + s.id
      const old = sessions.get(key)?.s
      if (old) {
        duplicate++
        if (
          old.result !== '未完成' ||
          (s.result === '未完成' &&
            (old.done > s.done || (old.done === s.done && old.waves.at(-1)!.prepMs > s.waves.at(-1)!.prepMs)))
        )
          continue
      }
      sessions.set(key, { participant: a.key, s })
    }
  }
  const history = [...totals.values()]
  return {
    participants: totals.size,
    runs: sessions.size,
    duplicate,
    lifetime: {
      started: sum(history.map((h) => h.started)),
      finished: sum(history.map((h) => h.finished)),
      waves: sum(history.map((h) => h.cleared)),
      wins: sum(history.map((h) => h.wins)),
      kills: sum(history.map((h) => h.kills)),
    },
    cohorts: groups([...sessions.values()], ({ s }) =>
      [
        s.build === s.latest ? s.build : s.build + ' → ' + s.latest,
        s.mode === 'campaign' ? '战役' : s.mode === 'prologue' ? '序章' : '经典',
        '难度 ' + s.difficulty,
        s.talents ? '有天赋' : '无天赋',
      ].join(' · '),
    ).map(([label, entries]) => cohort(label, entries)),
  }
}

export function markdown(report: ReturnType<typeof analyze>) {
  const lines = [
    '# 月影庭园 · 试玩分析',
    '',
    '参与标识 ' +
      report.participants +
      ' 个，去重后 ' +
      report.runs +
      ' 局，合并重复快照 ' +
      report.duplicate +
      ' 份。',
    '分享以来累计开始 ' +
      report.lifetime.started +
      ' 局，结算 ' +
      report.lifetime.finished +
      ' 局，守住 ' +
      report.lifetime.waves +
      ' 波。',
    '',
    '仅统计已开启详细分享的对局。通关率和阵亡率只计已决出的胜负。未完成可能仍在续玩。横向比较应考虑波次、版本、难度和幸存者偏差。',
    '',
  ]
  function table(header: string, rows: unknown[][]) {
    if (!rows.length) return
    lines.push(
      '| ' + header + ' |',
      '|' +
        header
          .split('|')
          .map(() => '---|')
          .join(''),
      ...rows.map((row) => '| ' + row.map((v) => v ?? '—').join(' | ') + ' |'),
      '',
    )
  }
  for (const c of report.cohorts) {
    lines.push(
      '## ' + c.label,
      '',
      c.participants +
        ' 个参与标识 · ' +
        c.runs +
        ' 局 · 胜 ' +
        c.wins +
        ' · 阵亡 ' +
        c.deaths +
        ' · 主动退出 ' +
        c.exits +
        ' · 未完成 ' +
        c.unfinished +
        ' · 通关率 ' +
        (c.winPct === null ? '—' : c.winPct + '%'),
      '',
    )
    table(
      '波次 | 到达 | 守住 | 阵亡 | 退出 | 未完成 | 阵亡率 % | 常见致命来源',
      c.waves.map((w) => [w.wave, w.reached, w.completed, w.deaths, w.exited, w.ongoing, w.deathPct, w.cause]),
    )
    table(
      '波次 | 平均击杀 | 作战秒 | 最低生命 % | 低血秒 | 扣血 | 吸收 | 有效回复 | 溢出',
      c.waves.map((w) => [w.wave, w.avgKills, w.avgTime, w.hpMinPct, w.low, w.harm, w.shield, w.heal, w.overheal]),
    )
    table(
      '波次 | 寒冷目标秒 | 麻痹目标秒 | 平均吞噬材料 | 销毁 | 仓库峰值 | 商店刷新',
      c.waves.map((w) => [w.wave, w.chill, w.stun, w.consumed, w.destroyed, w.bagPeak, w.refresh]),
    )
    table(
      '波次 | 平均收入 | 漏捡 | 抽取 | 微调 | 抽奖净支出 | 购入 | 卖出 | 出战金币 | 战备秒 | 吞噬次数',
      c.waves.map((w) => [
        w.wave,
        w.gold,
        w.missed,
        w.spin,
        w.nudge,
        w.drawSpend,
        w.bought,
        w.sold,
        w.departure,
        w.prep,
        w.feeds,
      ]),
    )
    table(
      '元素 | 上阵局 | 通关率 % | 平均等级 | 伤害占比 % | 首领伤害 | 异常触发 | 附加伤害 | 过量伤害',
      c.schools.map((s) => [
        s.name,
        s.uses,
        s.winPct,
        s.level,
        s.damagePct,
        s.boss,
        s.procs,
        s.effectDamage,
        s.overkill,
      ]),
    )
    table(
      '方式 | 次数 | 中奖 | 命中 % | 花费 | 返金 | 掉落',
      c.tarot.map((t) => [
        t.action === 'spin' ? '整盘' : '微调',
        t.count,
        t.hits,
        t.rate,
        t.cost,
        t.coins,
        t.drops,
      ]),
    )
    table(
      '强化 | 展示 | 选择 | 选择率 %',
      c.cards.map((t) => [t.name, t.shown, t.chosen, t.rate]),
    )
    table(
      '装备 | 上架 | 当时金币足够 | 买入 | 卖出 | 携带波数 | 作战秒 | 已归因金币',
      c.shop.map((g) => [g.name, g.offers, g.affordable, g.buys, g.sales, g.waves, g.seconds, g.gold]),
    )
    table(
      '受伤来源 | 实扣生命',
      c.lost.map((v) => [v.name, v.amount]),
    )
    table(
      '回复来源 | 有效回复',
      c.healing.map((v) => [v.name, v.amount]),
    )
  }
  return lines.join('\n')
}
