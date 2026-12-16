import { active, elements, find, gears, label, rarities, seq, skill } from './state.ts'
import type { Gem, Run } from './state.ts'
import { left, price, refreshFee, spinCost } from './prep.ts'
import { canBreak, qualityOf, ready } from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import { btn } from './icons.ts'

export type Station = {
  bench: Bench
  breaking: boolean
  furnace: boolean
  spinIndex: number
  bias: number
  lock: number
}
const inventoryIcons = [
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
  'X1',
  'X2',
  'X3',
  'X4',
  'X5',
  'X6',
  'T1',
  'T2',
  'T3',
  'T4',
  'T5',
  'T6',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
  'B1',
  'B2',
  'B3',
  'B4',
  'H1',
  'H2',
  'H3',
]
export function gearArt(id: string) {
  const n = inventoryIcons.indexOf(id)
  return `<i class="gear-art" style="background-position:${(n % 6) * 20}% ${Math.floor(n / 6) * 20}%" aria-hidden="true"></i>`
}
export const icon = (i: number) =>
  `<i aria-hidden="true" class="insignia" style="background-position:${((i % 4) * 100) / 3}% ${i > 3 ? 100 : 0}%"></i>`
const coin = icon(4)
const lockMark = (locked: boolean) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${locked ? 'M7 10V7a5 5 0 1 1 10 0v3' : 'M7 10V7a5 5 0 0 1 10 0'}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="4" y="9" width="16" height="13" rx="3" fill="currentColor"/><path stroke="#fff8db" stroke-width="2.5" stroke-linecap="round" d="M12 14v3"/></svg>`
const arrow =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m4 4 8 8-8 8M13 4l8 8-8 8"/></svg>'
const refresh =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.4"><path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/></svg>'
const shred =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m3 8 7-5 4 3-6 4 3 4-5 2ZM21 16l-7 5-4-3 6-4-3-4 5-2ZM18 2v3m4 0-2 2M6 22v-3m-4 0 2-2"/></svg>'
function shelf(s: Run) {
  const cost = refreshFee(s)
  return `<section class="shelf parchment">
 <div class="trim">${icon(5)}装备商店</div>
 <div class="offers">${s.stock
   .slice(0, 3)
   .map((id, i) => {
     if (!id) return '<div class="offer gone">✦　已售罄　✦</div>'
     const o = gears[id]!,
       fee = price(s, id)
     return `<div class="offer rank${o.tier}">
 ${btn(gearArt(id) + '<strong>' + o.name + '</strong><span class="fee">' + coin + fee + '</span>', 'quote ' + i, 'product' + (s.gold < fee ? ' poor' : ''), false, o.name + '，' + fee + '金币，查看详情')}
 ${btn(lockMark(s.locks[i]!), 'hold ' + i, 'pin' + (s.locks[i] ? ' held' : ''), false, (s.locks[i] ? '解锁' : '锁定') + o.name)}
 </div>`
   })
   .join('')}</div>
 ${btn(refresh + '刷新 ' + coin + cost, 'refresh', 'sky', s.locks.slice(0, 3).every(Boolean) || s.gold < cost)}
 </section>`
}
const lamps = (n: number) =>
  '<div class="lamps">' +
  seq(n)
    .map(() => '<i></i>')
    .join('') +
  '</div>'
const marquee = `<svg class="marquee" aria-hidden="true" viewBox="0 0 360 90">
 <defs>
 <linearGradient id="brass" x2="0" y2="1"><stop stop-color="#fff3b2"/><stop offset=".35" stop-color="#ffbd43"/><stop offset=".72" stop-color="#bc581a"/><stop offset=".9" stop-color="#ffe07b"/><stop offset="1" stop-color="#ffb62c"/></linearGradient>
 <linearGradient id="ruby" x2=".2" y2="1"><stop stop-color="#ffac76"/><stop offset=".3" stop-color="#ff4a45"/><stop offset=".64" stop-color="#c20932"/><stop offset="1" stop-color="#ff4c2c"/></linearGradient>
 <g id="goldWing" stroke="#8d451f" stroke-width="2" stroke-linejoin="round">
 <path fill="url(#brass)" d="M136 75Q102 89 68 67L81 64Q53 64 31 37L49 39Q25 31 13 7Q65 27 128 25Z"/>
 <path fill="#fff3b7" stroke="none" d="M24 16Q64 30 103 29L108 43Q55 36 24 16M43 44L105 52L111 60Q65 55 43 44"/>
 <path fill="url(#brass)" d="m71 36 5 11 13 2-10 8 2 12-10-6-11 6 2-12-9-8 13-2z"/></g>
 <path id="lucky7" d="M-18-21H18V-10Q5 3 5 23H-12Q-11 4 5-9H-7L-9-4H-18Z" stroke-linejoin="round" stroke="url(#brass)" stroke-width="5" paint-order="stroke" fill="url(#ruby)"/>
 </defs>
 <use href="#goldWing"/><use href="#goldWing" transform="translate(360 0) scale(-1 1)"/>
 <path d="M86 72 92 25Q140 2 180 5Q224 2 268 25L274 72Z" stroke="#753024" stroke-width="8" fill="#501331"/>
 <path d="M86 72 92 25Q140 2 180 5Q224 2 268 25L274 72Z" stroke="url(#brass)" stroke-width="6" fill="#63132f"/>
 <use href="#lucky7" transform="translate(128 47) rotate(-11)"/><use href="#lucky7" transform="translate(232 47) rotate(11)"/><use href="#lucky7" transform="translate(180 39) scale(1.25)"/>
 <path d="M90 76Q180 66 270 76" fill="none" stroke="#ffda7b" stroke-width="4"/>
 </svg>`
function machine(s: Run, u: Station) {
  const busy = u.spinIndex >= 0,
    r = busy ? s.rounds[u.spinIndex] : s.rounds.at(-1)
  const board = r?.board ?? (s.board.length ? s.board : [0, 2, 3, 1, 0, 1, 3, 1, 2])
  const hit = r?.lines ?? [],
    fee = spinCost(s)
  const extra = (u.bias >= 0 ? '偏好' + elements[u.bias] : '') + (u.lock >= 0 ? ' 锁格' + (u.lock + 1) : '')
  const tip = busy
    ? '第 ' + (u.spinIndex + 1) + ' 盘 · ' + (r?.amount || 0) + ' 枚'
    : s.note || '横、竖、斜三连得元素'
  const pity = 5 - (s.total % 5)
  return `<section class="arcade ${busy ? 'rolling' : ''}" aria-label="幸运老虎机">
 <div class="cabinet">
 ${marquee}
 <div class="casing">
 ${lamps(11)}
 <div class="reel-area">${lamps(8)}
 <div class="window">
 ${seq(3)
   .map(
     (col) =>
       `<div class="reel"><div class="strip" style="--c:${col}">${seq(busy ? 12 : 3)
         .map((n) => {
           const i = (n % 3) * 3 + col
           return `<div class="symbol ${hit.some((l) => l.includes(i)) ? 'won' : ''}">${icon(board[i]!)}</div>`
         })
         .join('')}</div></div>`,
   )
   .join('')}
 <svg class="win-lines" viewBox="0 0 300 300" preserveAspectRatio="none">${hit
   .map((l) => {
     const a = l[0]!,
       b = l[2]!
     return `<line x1="${50 + 100 * (a % 3)}" y1="${50 + 100 * Math.floor(a / 3)}" x2="${50 + 100 * (b % 3)}" y2="${50 + 100 * Math.floor(b / 3)}"/>`
   })
   .join('')}</svg>
 </div>${lamps(8)}</div>
 ${btn('<span class="grip"></span>', 'pay', 'lever', s.gold < fee || busy, '拉动摇杆，花费' + fee + '金币')}
 ${btn(tip, 'records', 'readout' + (!busy && s.loss.some(Boolean) ? ' spilt' : ''), busy)}
 <div class="spin-buttons">${busy ? btn('跳过演出', 'skip', 'crimson') : btn('旋转 ' + coin + fee, 'pay', 'crimson', s.gold < fee) + btn('<i class="ticket">★</i> ×' + s.tickets, 'free', 'sky', !s.tickets, '使用免费券，剩余' + s.tickets + '张')}</div>
 </div></div>
 <div class="pity">${
   btn(
     (pity === 1 ? '下次付费必出' : '距保底 ' + pity + ' 抽') +
       '<i>' +
       seq(5)
         .map((n) => (n < 5 - pity ? '◆' : '◇'))
         .join('') +
       '</i>',
     'records',
     'counter',
   ) + (left(s, 'S1') + left(s, 'S2') > 0 ? btn(extra || '干预', 'intervene', 'sky') : '')
 }</div>
 </section>`
}

function tile(s: Run, u: Station, place: Place, i: number, g: Gem | null) {
  const bench = place === 'bench',
    slot = place === 'slots'
  const desc = bench ? (i === 1 ? '主体' : '材料') : (slot ? '出战位' : '仓位') + (i + 1)
  const name = g ? desc + ' ' + rarities[qualityOf(g)] + ' ' + label(g) + (g.lock ? ' 已锁定' : '') : desc
  const selected = g && !bench ? u.bench.indexOf(g.id) : -1
  const fresh = g && !bench && s.fresh.includes(g.id)
  const protect = u.breaking && g && !canBreak(s, g)
  const cl = [
    'socket',
    g ? 'q' + qualityOf(g) : 'vacant',
    fresh ? 'recent' : '',
    selected >= 0 ? 'selected' : '',
    protect ? 'protect' : '',
  ].join(' ')
  return `<button type="button" class="${cl}" data-do="${bench ? 'unset ' + i : g ? 'gem ' + g.id : 'blank ' + place + i}" data-zone="${place}" data-index="${i}" data-id="${g?.id || 0}" aria-label="${name}" ${!g && place === 'bag' ? 'tabindex="-1"' : ''}>
 ${g ? icon(g.t) + '<b>' + ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][g.l] + '</b>' + (g.lock ? lockMark(true) : '') + (fresh ? '<em>✦</em>' : '') + (selected >= 0 ? '<u>' + (selected === 1 ? '主' : '材') + '</u>' : '') : bench ? desc : slot ? '+' : ''}</button>`
}
function vault(s: Run, u: Station) {
  const [a, b, c] = u.bench,
    base = find(s, b),
    furnace = u.furnace
  const canUse = base && base.l < 3 && left(s, 'M' + base.l) > 0
  const mats = [find(s, a), find(s, c)]
  const inactive = base
    ? [base, ...mats].flatMap((g) => g?.aff || []).filter((t) => !active(t, base.t)).length
    : 0
  const ok = ready(s, u.bench, furnace)
  const tip = base
    ? inactive
      ? '未激活 ' + inactive + ' 条'
      : base.l === 2
        ? '三级进化'
        : '升至 Lv.' + (base.l + 1)
    : '同级三合一'
  return `<section class="vault">
 <div class="pack parchment">
 <div class="trim"><strong>元素仓库</strong><small>${s.bag.filter(Boolean).length}/36</small>
 ${u.breaking ? '<b class="warn">点选即分解 · 无返还</b>' : `<div class="sorters">${btn('按品质', 'sort quality', 'order') + btn('按类型', 'sort type', 'order')}</div>`}
 </div>
 <div class="pockets">${s.bag.map((g, i) => tile(s, u, 'bag', i, g)).join('')}</div></div>
 <div class="stations">
 <div class="forgebox parchment"><div class="trim">${icon(6)}工作台${canUse ? btn(furnace ? '二合一' : '熔炉', 'furnace', 'order') : ''}</div>
 <div class="sockets">${u.bench.map((id, i) => (furnace && i === 2 ? '<span class="heat">熔炉</span>' : tile(s, u, 'bench', i, find(s, id)))).join('')}</div>
 <div class="forge-actions">${base && !ok ? btn('填充', 'fill', 'sky') : ''}${btn('合成' + (ok ? '<small> · ' + tip + '</small>' : ''), 'merge', 'sun', !ok)}</div></div>
 <div class="team parchment"><div class="trim">${icon(7)}出战元素</div>
 <div class="sockets">${s.slots.map((g, i) => tile(s, u, 'slots', i, g)).join('')}</div>
 <div class="skill-names">${s.slots.map((g) => '<span>' + (g ? skill(g) : '待上阵') + '</span>').join('')}</div>
 </div></div></section>`
}
export function station(s: Run, u: Station) {
  return `<div class="station ${u.breaking ? 'breaking' : ''} ${u.spinIndex >= 0 ? 'spinning' : ''}">
 <div class="ribbon">
 ${btn('<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16"/></svg>', 'menu', 'round', false, '战备菜单')}
 <strong>战备大厅</strong><span class="wave-next">${s.done === 9 ? '最终挑战' : '第 ' + (s.done + 1) + ' / 10 波'}</span>
 <div class="purse">${coin}${s.gold}</div>
 ${btn(shred + (u.breaking ? '结束分解' : '分解'), 'break', u.breaking ? 'crimson' : 'cut')}
 ${btn((s.done === 9 ? '挑战首领' : '出发') + arrow, 'go', 'sun', u.breaking || u.spinIndex >= 0)}
 </div>
 <div class="columns">${shelf(s)}${machine(s, u)}${vault(s, u)}</div>
 </div>`
}
