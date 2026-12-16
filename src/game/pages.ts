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
  reelNames,
  routes,
  seq,
  crystals,
} from './state.ts'
import type { Gem, Profile, Run, Report } from './state.ts'
import { left, matches, changeBoard } from './prep.ts'
import { gem, btn, boostArt, phases } from './icons.ts'
export const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const title = (name: string, back = 'home', side = '') =>
  `<header>${btn('‹ 返回', back)}<h2>${name}</h2>${side}</header>`
export const stats = (g: Gem) =>
  `攻击 ${g.stats[0]} · 间隔 ${g.stats[1].toFixed(1)}s · 暴击 ${g.stats[2]}% · 暴伤 ${g.stats[3]}%`
export const terms = (g: Gem, t = g.t) => g.aff.map((a) => describe(a, t)).join('　/　')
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
  base = 0
  bench: Bench = [0, 0, 0]
  breaking = false
  bias = -1
  lock = -1
  spinIndex = -1
  trayPage = 0
  landing = false
  rescue = ''
  a = -1
  b = -1
  bossOnly = false
  report = 0
  reset() {
    this.trayPage = 0
    this.landing = false
    this.bench = [0, 0, 0]
    this.breaking = false
  }
  home(p: Profile) {
    const s = p.active
    return `<section class="home">
  <div class="menu"><div class="kicker">DARKNESS</div>
  <h1>月影庭园</h1>${phases}<small>✦ 水晶 ${p.crystal}　·　${s ? '已守住 ' + s.done + ' 波' : '第一关　炼金温室'}</small>
  ${btn(s ? '继续' + { prep: '战备', choose: '强化', evolve: '进化', rescue: '补救', fight: '第 ' + (s.done + 1) + ' 波' }[s.phase] + '　›' : '进入庭园　›', s ? 'resume' : 'start', 'big gold')}
  ${s ? btn('放弃并开新局', 'replace', 'span') : ''}
  ${btn('历次战报', 'history') + btn('玩法说明', 'help') + btn('偏好设置', 'settings', 'span')}</div></section>`
  }
  choose(s: Run) {
    const w = s.waves.at(-1)!
    return (
      title('第 ' + s.done + ' 波守住了', 'menu', btn('收入 +' + w.income, 'income', 'gold')) +
      `<section class="blessings">
   <h1>老虎机强化</h1>
   <p>${s.reselect ? '旧局重选' : '本局强化'} ${s.cards.length + 1} / 5　·　持续至本局结束</p>
   <div class="cards">${s.options
     .map(
       (
         id,
       ) => `<article class="${boosts[id]!.gold ? 'gilded' : 'ivory'}"><div class="rune">${boostArt(id)}</div><small class="boost-tag">${boosts[id]!.gold ? '金' : '白'} · ${boosts[id]!.family}</small><h2>${boosts[id]!.name}</h2>
   <p>${boosts[id]!.desc}</p>${btn('确认选择', 'choose ' + id, 'blue')}</article>`,
     )
     .join('')}</div>
   <small>击杀 ${w.kills}　·　宝箱 ${w.boxes}　·　金币 ${s.gold} ${w.free.map((id) => '获得 ' + gears[id]!.name).join(' ')}</small></section>`
    )
  }
  board(values: number[], lit: number[][], select = false) {
    return `<div class="dial"><div class="board">${values
      .map((t, i) => {
        const cl =
          'jewel ' +
          (lit.some((l) => l.includes(i)) ? 'hit ' : '') +
          (([this.a, this.b].includes(i) && this.rescue === 'S4') || this.a === i ? 'chosen' : '')
        return select
          ? btn(gem(t), 'cell ' + i, cl, false, '格 ' + (i + 1) + reelNames[t])
          : `<div style="--col:${i % 3}" class="${cl}">${gem(t)}</div>`
      })
      .join('')}
  <svg class="line" viewBox="0 0 300 300" aria-hidden="true">${lit
    .map((l, i) => {
      const a = l[0]!,
        b = l[2]!
      return `<line x1="${50 + 100 * (a % 3)}" y1="${50 + 100 * Math.floor(a / 3)}" x2="${50 + 100 * (b % 3)}" y2="${50 + 100 * Math.floor(b / 3)}" style="--n:${Math.min(i, 2)}" pathLength="1"/>`
    })
    .join('')}</svg></div></div>`
  }
  prep(s: Run) {
    return station(s, this)
  }
  rescuePage(s: Run) {
    const p = s.pending!,
      id = this.rescue
    const ok =
      id === 'S3' ||
      (this.a >= 0 && this.b >= 0 && (id === 'S4' ? this.a !== this.b : p.board[this.a] !== this.b))
    const board = id === 'S3' || !ok ? p.board : changeBoard(p, id, this.a, this.b)
    return (
      title('首盘未中 · 选择一次补救', 'menu') +
      `<section class="work"><div class="machine paper">${this.board(board, matches(board), id === 'S4' || id === 'S5')}</div>
  <div class="paper scroll">${['S3', 'S4', 'S5'].map((k) => btn(gears[k]!.name + ' ' + left(s, k), 'res ' + k, k === id ? 'blue' : '', !left(s, k))).join('')}
  <p>${id ? gears[id]!.desc : '可直接结束本抽，保留装备次数。'}</p>
  ${id === 'S5' ? row(...elements.map((v, i) => btn(v, 'convert ' + i, this.b === i ? 'blue' : ''))) : ''}
  ${row(btn('接受空盘', 'accept'), btn('确认补救', 'rescue', 'gold', !ok))}</div></section>`
    )
  }
  evolve(s: Run) {
    const e = find(s, s.product)!
    const hints = [
      '追踪爆破 · 清理近敌',
      '密集落点 · 5 颗火雨',
      '身边三焰 · 贴身有盲区',
      '直线穿透 · 减速',
      '密集区域 · 持续减速',
      '环形击退 · 解围',
      '跳跃电弧 · 攻击多敌',
      '三段落雷 · 优先高血',
      '双炮齐射 · 分散锁定',
      '持续毒池 · 封锁密集区',
      '连续三发 · 叠加毒伤',
      '三颗孢子 · 分散锁定',
      '连续三发 · 击退近敌',
      '持续气旋 · 覆盖密集区',
      '风刃贯穿 · 直线压制',
      '正面三刺 · 施加侵蚀',
      '向前挥斩 · 扇形覆盖',
      '贯穿暗箭 · 沿朝向射击',
    ]
    return (
      title('三级进化 · 选择形态', 'menu') +
      `<section class="paper"><h2>${elements[e.t]}元素已合成</h2>
   <div class="cards">${seq(3)
     .map((j) => {
       const index = e.t * 3 + j,
         path = routes[index]!
       return `<article>${gem(e.t)}<h2>${path[0]}</h2><p>${hints[index]}</p><small>四级 · ${path[1]}</small>${btn('选择此形态', 'evolve ' + j, 'gold')}</article>`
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
          return `<div class="between">${gem(g.t)}<b>${label(g)}</b>基准 ${(b.base * (1 + b.damage)).toFixed(1)} · ${b.interval.toFixed(2)}s · 暴击 ${Math.round(b.crit * 100)}% ${btn('详情', 'gem ' + g.id)}</div>`
        })
        .join(
          '',
        )}<h2>已持装备 · ${s.owned.length}</h2>${s.owned.map(({ id, paid, wave }, i) => `<p>${btn(paid ? '出售 ' + Math.floor(paid / 2) : '移除', 'sell ' + i)} ${gearArt(id)}${gears[id]!.name} · 第 ${wave} 波 · 实付 ${paid} · ${gears[id]!.desc}</p>`).join('') || '可从战备商店购买。'}</section>`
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
