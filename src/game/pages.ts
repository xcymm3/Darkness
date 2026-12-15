import {
  build,
  describe,
  elements,
  find,
  gears,
  boosts,
  label,
  own,
  routes,
  seq,
  skill,
  active,
  crystals,
  has,
} from './state.ts'
import type { Gem, Profile, Run, Report } from './state.ts'
import { price, spinCost, refreshFee, left, eligible, matches, changeBoard, jackpot } from './prep.ts'
import { gem, btn } from './icons.ts'
export const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const title = (name: string, back = 'home', side = '') =>
  `<header>${btn('‹ 返回', back)}<h2>${name}</h2>${side}</header>`
export const stats = (g: Gem) =>
  `攻击 ${g.stats[0]} · 间隔 ${g.stats[1].toFixed(1)}s · 暴击 ${g.stats[2]}% · 暴伤 ${g.stats[3]}%`
export const terms = (g: Gem, t = g.t) => g.aff.map((a) => describe(a, t)).join('　/　')
export const cards = (s: Run) =>
  s.cards.map((id) => '<p><b>' + boosts[id]!.name + '</b>　' + boosts[id]!.desc + '</p>').join('')
export class Panel {
  page = 'home'
  base = 0
  filter = -1
  materials: number[] = []
  forge = false
  furnace = false
  bias = -1
  lock = -1
  spinIndex = -1
  rescue = ''
  a = -1
  b = -1
  bossOnly = false
  report = 0
  emptyEquip = false
  filterLevel = 0
  lockMode = 0
  constructor() {}
  reset() {
    this.forge = false
    this.materials = []
    this.furnace = false
    this.emptyEquip = false
  }
  home(p: Profile) {
    const s = p.active
    return `<section class="home"><div class="portrait"><div class="hero"></div></div>
  <div class="menu paper"><div class="kicker">✧　D A R K N E S S　✧</div>
  <h1>月影庭园</h1><small>✦ 水晶 ${p.crystal}　·　${s ? '已守住 ' + s.done + ' 波' : '第一关　炼金温室'}</small>
  ${btn(s ? '继续' + { prep: '战备', choose: '强化', evolve: '进化', rescue: '补救', fight: '第 ' + (s.done + 1) + ' 波' }[s.phase] + '　›' : '进入庭园　›', s ? 'resume' : 'start', 'big gold')}
  ${s ? btn('放弃并开新局', 'replace', 'span') : ''}
  ${btn('历次战报', 'history') + btn('玩法说明', 'help') + btn('偏好设置', 'settings', 'span')}</div></section>`
  }
  head(s: Run) {
    return `<header class="wallet"><b class="money">金币 ${s.gold}</b><b>下抽 ${spinCost(s)}</b><b>${s.total % 5 === 4 ? '付费必出' : '距保底 ' + (5 - (s.total % 5))}</b><b>仓库 ${s.bag.filter(Boolean).length}/36</b><b>${s.done === 9 ? '已过 9/10' : '下波 ' + (s.done + 1)}</b></header>`
  }
  choose(s: Run) {
    const w = s.waves.at(-1)!
    return (
      title('第 ' + s.done + ' 波守住了', 'menu', btn('收入 +' + w.income, 'income', 'gold')) +
      `<section class="paper">
   <h2>选择一项强化 · 持续至本局结束</h2>
   <small>击杀 ${w.kills}　宝箱 ${w.boxes}　金币 ${s.gold} ${w.free.map((id) => '获得 ' + gears[id]!.name).join(' ')}</small>
   <div class="cards">${s.options
     .map(
       (
         id,
       ) => `<article><div class="rune">${({ L: '✥', C: '∞', Q: '✦', E: '◉', M: '⚗', R: '✷' } as Record<string, string>)[id[0]!]}</div><h2>${boosts[id]!.name}</h2>
   <p>${boosts[id]!.desc}</p>${btn('确认选择', 'choose ' + id, 'blue')}</article>`,
     )
     .join('')}</div></section>`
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
          ? btn(gem(t), 'cell ' + i, cl, false, '格 ' + (i + 1) + elements[t])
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
  filtered(e: Gem) {
    return (
      (this.filter < 0 || this.filter === e.t) &&
      (!this.filterLevel || this.filterLevel === e.l) &&
      (!this.lockMode || e.lock === (this.lockMode === 1))
    )
  }
  cell(s: Run, g: Gem | null, slot = false) {
    if (!g) return btn(slot ? '空' : '', 'empty', 'cell', true)
    const fresh = s.fresh.includes(g.id),
      m = this.materials.indexOf(g.id),
      base = find(s, this.base)
    const dim =
      this.page === 'work' &&
      g !== base &&
      (!this.filtered(g) || (this.forge && base && !eligible(s, base, g)))
    const cl = [
      'cell',
      't' + g.t,
      fresh ? 'fresh' : '',
      dim ? 'dim' : '',
      this.page === 'work' && (g === base || m >= 0) ? 'chosen' : '',
    ].join(' ')
    return btn(
      gem(g.t) +
        `<b>${['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][g.l]}</b>${g.lock ? '<i>锁</i>' : ''}${fresh ? '<em>★</em>' : ''}${m >= 0 ? '<u>' + (m + 1) + '</u>' : ''}`,
      'gem ' + g.id,
      cl,
      this.spinIndex >= 0,
      label(g) + (g.lock ? ' 已锁' : '') + (fresh ? ' 新获得' : ''),
    )
  }
  bag(s: Run) {
    return '<div class="bag"><div class="grid">' + s.bag.map((g) => this.cell(s, g)).join('') + '</div></div>'
  }
  slots(s: Run) {
    return '<div class="slots">上阵 ' + s.slots.map((g) => this.cell(s, g, true)).join('') + '</div>'
  }
  prep(s: Run) {
    const busy = this.spinIndex >= 0,
      r = busy ? s.rounds[this.spinIndex] : s.rounds.at(-1)
    const can = left(s, 'S1') + left(s, 'S2') > 0
    const history = busy
      ? '第 ' + (this.spinIndex + 1) + ' 盘 · ' + (r?.amount || 0) + ' 枚'
      : s.note || '横、竖、斜三连得元素'
    const extra =
      (this.bias >= 0 ? '偏好' + elements[this.bias] : '') + (this.lock >= 0 ? ' 锁格' + (this.lock + 1) : '')
    return (
      this.head(s) +
      `<section class="prep ${busy ? 'busy' : ''}">
  <div class="machine paper"><h2>✦ 月相阵盘 ✦</h2>${this.board(r?.board ?? (s.board.length ? s.board : [0, 2, 3, 1, 0, 1, 3, 1, 2]), r?.lines ?? [])}
  <strong class="reward ${!busy && s.loss.some(Boolean) ? 'loss' : ''}" role="status">${history}</strong>
  <div class="draw">${busy ? btn('跳过演出', 'skip', 'gold') : btn('抽取 ' + spinCost(s), 'pay', 'gold', s.gold < spinCost(s)) + btn('用券 ' + s.tickets, 'free', 'blue', !s.tickets)}</div></div>
  <div class="storage paper"><div class="between"><h2>元素仓库</h2><small>空 ${s.bag.filter((g) => !g).length} 格</small></div>${this.bag(s)}</div>
  <nav>${[
    ['更多', 'menu'],
    ['商店', 'shop'],
    ['工作台', 'work'],
    ['角色', 'party'],
    [can ? extra || '干预' : '记录', can ? 'intervene' : 'records'],
    [s.done === 9 ? '挑战 Boss' : '出发', 'go'],
  ]
    .map(([t, d]) => btn(t!, d!, d === 'go' ? 'gold' : can && d === 'intervene' ? 'blue' : '', busy))
    .join('')}</nav></section>`
    )
  }
  rescuePage(s: Run) {
    const p = s.pending!,
      id = this.rescue
    const ok =
      id === 'S3' ||
      (this.a >= 0 && this.b >= 0 && (id === 'S4' ? this.a !== this.b : p.board[this.a] !== this.b))
    const board = id === 'S3' || !ok ? p.board : jackpot(s, changeBoard(p, id, this.a, this.b))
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
  work(s: Run) {
    const g = find(s, this.base) ?? [...s.slots, ...s.bag].find((e) => !!e)!
    this.base = g.id
    const equipped = s.slots.includes(g),
      pos = equipped ? '上阵 ' + (s.slots.indexOf(g) + 1) : '仓位 ' + (s.bag.indexOf(g) + 1)
    const detail = `<h2>${label(g)} · ${pos} ${g.lock ? '锁定' : ''}</h2><p>${stats(g)}</p><p>${terms(g)}</p>`
    const mats = this.materials.map((id) => find(s, id)!),
      need = this.furnace ? 1 : 2
    const aff = [g, ...mats].flatMap((x) => x.aff),
      bad = aff.filter((a) => !active(a, g.t)).length
    const slot = left(s, 'M' + g.l)
    const content = this.emptyEquip
      ? '<h2>至少上阵一枚元素</h2><p>点左侧元素放入首槽，再回战备点出发。</p>'
      : this.forge
        ? `<div class="scroll"><h3>${label(g)} → ${g.l === 2 ? '三级三选一' : label({ ...g, l: g.l + 1 })}</h3>
    <p>保留 ${pos}与锁　释放 ${mats.length} 格 · 生效 ${aff.length - bad} / 未激活 ${bad}</p>
    ${slot ? btn(this.furnace ? '切回三合一' : '使用熔炉 · 余 ' + slot, 'furnace') : ''}
    <p>${this.furnace ? '二合一，不触发纯粹力量' : '普通三合一'}　${['M4', 'M5', 'M3']
      .filter((id) => has(s, id))
      .map((id) => boosts[id]!.name)
      .join(' ')}</p>
    ${detail}${mats.map((x, i) => `<p>${btn('移除 ' + (i + 1), 'remove ' + i)} ${x.aff.some((a) => a.q >= 3) ? '★ 高品质 ' : ''}将舍弃 ${label(x)} · ${stats(x)}<br>继承 ${terms(x, g.t)}</p>`).join('')}
    <p>填充跳过高品质、上阵、锁定和不适配的异种材料。</p></div>
    ${row(btn('换主体', 'change'), btn('一键填充', 'fill', 'blue', mats.length >= need), btn('确认合成 ' + mats.length + '/' + need, 'merge', 'gold', mats.length !== need))}`
        : `<div class="scroll">${detail}
    ${row(
      btn(g.lock ? '解锁' : '锁定', 'lock'),
      btn(equipped ? '换位' : '上阵', 'equip', 'blue'),
      equipped
        ? btn('卸下', 'unequip', '', !s.bag.includes(null))
        : btn('销毁', 'discard', 'danger', g.lock || [...s.slots, ...s.bag].filter(Boolean).length <= 1),
    )}
    <p>同级可跨元素合成。只保留主体胚子和路线，词条合并。上阵和锁定可作主体。</p></div>
    ${btn(g.l < 4 ? '以此为主体 · 合成' : '已满级', 'forge', 'gold', g.l === 4)}`
    return (
      title('工作台', 'prep', this.slots(s)) +
      `<section class="work"><div class="paper storage">
    ${row(btn('筛选 · ' + (elements[this.filter] || '全部') + (this.filterLevel || '') + ['', '锁', '未锁'][this.lockMode], 'filter'), btn('整理', 'sort', '', this.forge))}${this.bag(s)}</div>
    <div class="paper info">${content}</div></section>`
    )
  }
  shop(s: Run) {
    return (
      this.head(s) +
      title(
        '装备商店',
        'prep',
        btn('刷新 ' + refreshFee(s), 'refresh', 'blue', s.locks.every(Boolean) || s.gold < refreshFee(s)) +
          btn('已持 ' + s.owned.length, 'party'),
      ) +
      `<section class="wares">${s.stock
        .map((id, i) =>
          !id
            ? '<article>售罄 · 刷新补货</article>'
            : `<article><div class="between"><i class="itemSymbol">${['✧', '❅', 'ϟ', '❧'][i]}</i>${btn(s.locks[i] ? '解锁' : '锁定', 'hold ' + i, s.locks[i] ? 'blue' : '')}</div>
   <h2>${gears[id]!.name}</h2><b>${['普通', '稀有', '史诗', '传说'][gears[id]!.tier]} · ${gears[id]!.unique ? '唯一' : '可叠'}</b>
   <p>${gears[id]!.desc}</p>${btn('<span>查看 · </span>' + price(s, id), 'quote ' + i, 'gold')}</article>`,
        )
        .join('')}</section>`
    )
  }
  party(s: Run) {
    return (
      title('上阵与装备', 'prep') +
      `<section class="paper scroll">${s.slots
        .map((g, i) => {
          if (!g) return '<p>空槽 ' + (i + 1) + '</p>'
          const b = build(s, g)
          return `<div class="between">${this.cell(s, g, true)}<b>${label(g)}</b>基准 ${(b.base * (1 + b.damage)).toFixed(1)} · ${b.interval.toFixed(2)}s · 暴击 ${Math.round(b.crit * 100)}% ${btn('详情', 'gem ' + g.id)}</div>`
        })
        .join(
          '',
        )}<h2>已持装备 · ${s.owned.length}</h2>${s.owned.map(({ id, paid, wave }, i) => `<p>${btn(paid ? '出售 ' + Math.floor(paid / 2) : '移除', 'sell ' + i)} ${gears[id]!.name} · 第 ${wave} 波 · 实付 ${paid} · ${gears[id]!.desc}</p>`).join('') || '可从战备商店购买。'}</section>`
    )
  }
  results(r: Report) {
    const v = seq(3).map((i) => r.waves.reduce((n, w) => n + (this.bossOnly ? w.boss : w.damage)[i]!, 0)),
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
