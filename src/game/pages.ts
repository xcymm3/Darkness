import type { Bench } from './inventory.ts'
import { station, gearArt } from './station.ts'
import {
  build,
  describe,
  elements,
  find,
  gears,
  boosts,
  label,
  traitName,
  value,
  routes,
  seq,
  crystals,
} from './state.ts'
import type { Gem, Profile, Run, Report } from './state.ts'
import { refund } from './prep.ts'
import { gem, btn, boostArt, phases } from './icons.ts'
export const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const title = (name: string, back = 'home', side = '') =>
  `<header>${btn('‹ 返回', back)}<h2>${name}</h2>${side}</header>`
export const stats = (g: Gem) =>
  `攻击 ${g.stats[0]} · 间隔 ${g.stats[1].toFixed(2)}s · 暴击 ${g.stats[2]}% · 暴伤 ${g.stats[3]}%`
export const terms = (g: Gem, t = g.t) => {
  const totals = new Map<string, number>()
  for (const a of g.aff)
    if (a.q !== 4) totals.set(traitName(a), (totals.get(traitName(a)) ?? 0) + value(a))
  return [
    ...Array.from(totals, ([k, v]) => k + ' +' + v + '%'),
    ...g.aff.filter((a) => a.q === 4).map((a) => describe(a, t)),
  ].join('　/　')
}
export const cards = (s: Run) =>
  s.cards
    .map(
      (id) =>
        '<p class="owned-boost ' +
        (boosts[id]!.gold ? 'gilded' : '') +
        '">' +
        boostArt(id) +
        '<b>' +
        boosts[id]!.name +
        ' · ' +
        boosts[id]!.family +
        (boosts[id]!.gold ? ' · 金' : ' · 白') +
        '</b>　' +
        boosts[id]!.desc +
        '</p>',
    )
    .join('')
export class Panel {
  page = 'home'
  locking = false
  bench: Bench = [0, 0, 0]
  breaking = false
  spinIndex = -1
  landing = false
  bossOnly = false
  report = 0
  reset() {
    this.locking = false
    this.landing = false
    this.bench = [0, 0, 0]
    this.breaking = false
  }
  home(p: Profile) {
    const s = p.active
    return `<section class="home">
  <div class="menu"><div class="kicker">DARKNESS</div>
  <h1>月影庭园</h1>${phases}<small>✦ 水晶 ${p.crystal}　·　${s ? '已守住 ' + s.done + ' 波' : '第一关　炼金温室'}</small>
  ${btn(s ? '继续' + { prep: '战备', choose: '强化', evolve: '进化', fight: '第 ' + (s.done + 1) + ' 波' }[s.phase] + '　›' : '进入庭园　›', s ? 'resume' : 'start', 'big gold')}
  ${s ? btn('放弃并开新局', 'replace', 'span') : ''}
  ${btn('历次战报', 'history') + btn('玩法说明', 'help') + btn('偏好设置', 'settings', 'span')}</div></section>`
  }
  choose(s: Run) {
    const w = s.waves.at(-1)!
    return (
      title('第 ' + s.done + ' 波守住了', 'menu', btn('收入 +' + w.income, 'income', 'gold')) +
      `<section class="blessings">
   <h1>老虎机强化</h1>
   <p>本局强化 ${s.cards.length + 1} / 5　·　持续至本局结束</p>
   <div class="cards">${s.options
     .map(
       (
         id,
       ) => `<article class="${boosts[id]!.gold ? 'gilded' : 'ivory'}"><div class="rune">${boostArt(id)}</div><small class="boost-tag">${boosts[id]!.gold ? '金' : '白'} · ${boosts[id]!.family}</small><h2>${boosts[id]!.name}</h2>
   <p>${boosts[id]!.desc}</p>${btn('确认选择', 'choose ' + id, 'blue')}</article>`,
     )
     .join('')}</div>
   <small>击杀 ${w.kills}　·　宝箱 ${w.boxes}　·　金币 ${s.gold} · 兑换券 +${w.vouchers}</small></section>`
    )
  }
  prep(s: Run) {
    return station(s, this)
  }
  evolve(s: Run) {
    const e = find(s, s.product)!
    return (
      title('Lv.' + e.l + ' 进化 · 选择形态', 'menu') +
      `<section class="blessings"><h1>${elements[e.t]}元素</h1>
 <div class="cards paths" style="grid-template-columns:repeat(${s.choices.length},1fr)">${s.choices
   .map((j) => {
     const path = routes[e.t * 4 + j]!
     return `<article><div class="path-art" data-id="${e.id}">${gem(e.t)}<b>${['✦', '◈', '✧', '☽'][j]}</b></div><h2>${path[e.l - 3]}</h2><p>${path[e.l - 1]}</p><small>${e.l === 3 ? '四级 · ' + path[1] : '最终形态'}</small>${btn('选择此形态', 'evolve ' + j, 'gold')}</article>`
   })
   .join('')}</div></section>`
    )
  }
  party(s: Run) {
    return (
      title('上阵与装备', 'prep') +
      `<section class="paper scroll">${s.slots
        .map((g, i) => {
          if (!g) return '<p>空槽 ' + (i + 1) + '</p>'
          const b = build(s, g)
          return `<div class="between" data-id="${g.id}">${gem(g.t)}<b>${label(g)}</b>基准 ${(b.base * (1 + b.damage)).toFixed(1)} · ${b.interval.toFixed(2)}s · 暴击 ${Math.round(b.crit * 100)}% ${btn('卸下', 'gem ' + g.id)}</div>`
        })
        .join(
          '',
        )}<h2>已持装备 · ${s.owned.length}/6</h2>${s.owned.map(({ id, paid, wave }, i) => `<p data-gear="${id}">${btn(paid ? '出售 ' + refund(paid) + '券' : '移除', 'sell ' + i)} ${gearArt(id)}${gears[id]!.name} · 第 ${wave} 波 · 实付 ${paid} · ${gears[id]!.desc}</p>`).join('') || '可从战备商店购买。'}</section>`
    )
  }
  results(r: Report) {
    const v = seq(3).map((i) =>
        r.waves.reduce((n, w) => n + (this.bossOnly ? w.boss : w.damage)[i]!, 0),
      ),
      total = v.reduce((a, b) => a + b)
    return (
      title('对局战报', 'back', btn(this.bossOnly ? '全局伤害' : '首领伤害', 'toggle')) +
      `<section class="paper scroll"><div class="kicker">✦　月 影 庭 园　✦</div><h1>${r.end}</h1>
    ${r.end === '阵亡' ? '第 ' + (r.done + 1) + ' 波 · ' + r.waves.at(-1)?.cause : ''}
    <h3>守住 ${r.done} / 10 波　水晶 +${crystals(r.done)} ${r.first ? '　首次通关 +50' : ''}</h3>
    <p>${this.bossOnly ? '仅首领本体' : '全局三槽贡献'} · 总计 ${Math.round(total)}</p>
    ${v.map((n, i) => btn('第 ' + (i + 1) + ' 槽 <meter min="0" max="' + (Math.max(...v) || 1) + '" value="' + n + '"></meter> ' + Math.round(n) + ' · ' + Math.round((100 * n) / (total || 1)) + '%', 'slotReport ' + i, 'bar')).join('')}
    ${row(btn('波次明细', 'waves'), btn('最终构筑', 'loadout'), btn('回到庭园', 'back', 'gold'))}</section>`
    )
  }
}
