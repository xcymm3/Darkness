import { active, elements, has, reelNames, find, gears, label, rarities, seq, skill } from './state.ts'
import type { Gem, Run } from './state.ts'
import { left, price, refreshFee, spinCost } from './prep.ts'
import { canBreak, qualityOf, ready } from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import { btn, gem } from './icons.ts'

export type Station = {
  bench: Bench
  breaking: boolean
  spinIndex: number
  trayPage: number
  landing: boolean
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
export const icon = (i: number) => gem(i, 'insignia')
const coin = icon(9)
const lockMark = (locked: boolean) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${locked ? 'M7 10V7a5 5 0 1 1 10 0v3' : 'M7 10V7a5 5 0 0 1 10 0'}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="4" y="9" width="16" height="13" rx="3" fill="currentColor"/><path stroke="#051113" stroke-width="2.5" stroke-linecap="round" d="M12 14v3"/></svg>`
const arrow =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m4 4 8 8-8 8M13 4l8 8-8 8"/></svg>'
const refresh =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.4"><path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/></svg>'
const shred =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m3 8 7-5 4 3-6 4 3 4-5 2ZM21 16l-7 5-4-3 6-4-3-4 5-2ZM18 2v3m4 0-2 2M6 22v-3m-4 0 2-2"/></svg>'
function openingTip(s: Run, u: Station) {
  if (u.spinIndex >= 0) return '等待转轮停下'
  if (!s.total) return '拉动摇杆，首抽必中'
  if (s.slots.some(Boolean)) return '准备就绪，点击出发'
  if (s.bag.some(Boolean)) return '拖入出战位或点上阵'
  if (u.bench.some(Boolean)) return '拖至出战位或点格撤下'
  return '点击领奖槽中的元素'
}
function shelf(s: Run, u: Station) {
  if (!s.done)
    return `<section class="shelf parchment sealed">
 <div class="trim">${icon(10)}装备商店</div>
 <div class="seal"><div>${lockMark(true)}</div><strong>尚未开放</strong><small>守住第 1 波后解锁</small></div>
 <div class="first-guide"><b>初始战备</b><span>${openingTip(s, u)}</span></div></section>`

  const cost = refreshFee(s)
  return `<section class="shelf parchment">
 <div class="trim">${icon(10)}装备商店</div>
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
const marquee = '<div class="marquee" aria-hidden="true"></div>'
export function boostProgress(s: Run) {
  return (
    [
      !s.spins ? '首抽必中' : '',
      has(s, 'E5') ? '三级 ' + s.bonusSpins + '/10' : '',
      has(s, 'Q4') ? (s.wins === 3 ? '下次史诗' : '史诗 ' + s.wins + '/3') : '',
    ]
      .filter(Boolean)
      .join(' · ') || '强化记录 · ' + s.cards.length + '/5'
  )
}
export const ROLL_MS = 2850
export const TRAY_SIZE = 5
export function unclaimed(s: Run, u: Station) {
  return s.tray.filter(
    (g) => !u.bench.includes(g.id) && (u.spinIndex < 0 || s.pending || !s.fresh.includes(g.id)),
  )
}
function prizes(s: Run, u: Station) {
  const list = unclaimed(s, u)
  const pages = Math.ceil(list.length / TRAY_SIZE)
  const page = Math.max(0, Math.min(pages - 1, u.trayPage))
  const visible = list.slice(page * TRAY_SIZE, (page + 1) * TRAY_SIZE)
  const items = visible
    .map((g, i) => {
      const title = label(g) + ' · ' + rarities[qualityOf(g)] + ' · 左键入库，右键合成'
      return `<button type="button" data-do="collect ${g.id}" data-prize="${g.id}" title="${title}" aria-label="${title}" class="socket prize q${qualityOf(g)} ${u.landing && s.fresh.includes(g.id) ? 'fall' : ''}" style="--n:${i};--from:${(visible.length - 1) / 2 - i}">${icon(g.t)}<b>${['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][g.l]}</b></button>`
    })
    .join('')
  // Extra drops land by the next-page arrow. Only the five visible prizes are interactive.
  const overflow =
    u.landing && !page
      ? list
          .slice(TRAY_SIZE, s.fresh.length)
          .map((g, i) => `<i aria-hidden="true" class="spill-drop" style="--n:${i}">${icon(g.t)}</i>`)
          .join('')
      : ''
  return `<div class="prizes ${pages > 1 ? 'many' : ''}" aria-label="领奖槽">
 <div class="chute">${overflow}${pages > 1 ? btn('‹', 'prizes ' + (page - 1), 'flip', !page, '上一页') : ''}
 <div class="loot">${items || `<span class="empty-chute">${s.tray.length && u.spinIndex < 0 ? '已放入工作台' : '✦　领奖槽　✦'}</span>`}</div>
 ${pages > 1 ? btn('›', 'prizes ' + (page + 1), 'flip', page + 1 >= pages, '下一页') : ''}</div>
 <small>${pages > 1 ? page + 1 + '/' + pages + ' · ' : ''}<span class="mouse-help">左键入库 · 右键合成</span><span class="touch-help">轻触入库 · 长按合成</span></small></div>`
}
function machine(s: Run, u: Station) {
  const busy = u.spinIndex >= 0,
    r = busy ? s.rounds[u.spinIndex] : s.rounds.at(-1)
  const board = s.pending?.board ?? r?.board ?? (s.board.length ? s.board : [0, 2, 3, 1, 0, 1, 3, 1, 2])
  const hit = s.pending ? [] : (r?.lines ?? []),
    fee = spinCost(s)
  const extra =
    (u.bias >= 0 ? '偏好' + elements[u.bias] : '') + (u.lock >= 0 ? ' 锁格' + (u.lock + 1) : '')
  const tip = busy
    ? '转轮旋转中…'
    : s.note || (!s.done ? '首抽必中 · 获得初始元素' : '横、竖、斜三连得元素')
  const progress = busy ? '✦　✦　✦' : boostProgress(s)
  return `<section class="arcade ${busy ? 'rolling' : ''}" aria-label="幸运老虎机">
 <div class="cabinet">
 ${marquee}
 <div class="casing">
 ${lamps(11)}
 <div class="reel-area">${lamps(8)}
 <div class="window">
 ${seq(3)
   .map((row) => {
     const turns = 8 + row * 3
     // A six-symbol loop feeds the brake strip. The last three symbols are the settled row.
     const cycle = seq(6).map((n) => (n + row * 2 + s.total) % elements.length)
     const symbols = busy
       ? [...cycle, ...cycle, ...board.slice(row * 3, row * 3 + 3)]
       : board.slice(row * 3, row * 3 + 3)
     return `<div class="reel"><div class="strip" style="--turns:${turns}">${symbols.map((t, n) => `<div title="${reelNames[t]}" class="symbol ${!busy && hit.some((l) => l.includes(row * 3 + n)) ? 'won' : ''}">${icon(t)}</div>`).join('')}</div></div>`
   })
   .join('')}
 <svg class="win-lines" viewBox="0 0 300 300" preserveAspectRatio="none">${hit
   .map((l) => {
     const a = l[0]!,
       b = l[2]!
     return `<line x1="${50 + 100 * (a % 3)}" y1="${50 + 100 * Math.floor(a / 3)}" x2="${50 + 100 * (b % 3)}" y2="${50 + 100 * Math.floor(b / 3)}"/>`
   })
   .join('')}</svg>
 </div>${lamps(8)}</div>
 ${btn('<span class="grip"></span>', 'pay', 'lever', s.gold < fee || busy, s.freeNext ? '拉动摇杆，免费旋转' : '拉动摇杆，花费' + fee + '金币')}
 ${btn(tip, 'records', 'readout', busy)}
 <div class="spin-buttons">${busy ? btn('跳过演出', 'skip', 'crimson') : btn(s.freeNext ? '免费旋转' : '旋转 ' + coin + fee, 'pay', 'crimson', s.gold < fee) + (s.tickets && !s.freeNext ? btn('<i class="ticket">★</i> ×' + s.tickets, 'free', 'sky', false, '使用旧版免费券') : '')}</div>
 </div></div>
 ${prizes(s, u)}
 <div class="pity">${
   btn(progress, 'records', 'counter') +
   (left(s, 'S1') + left(s, 'S2') > 0 ? btn(extra || '干预', 'intervene', 'sky') : '')
 }</div>
 </section>`
}

function tile(s: Run, u: Station, place: Place, i: number, g: Gem | null) {
  const bench = place === 'bench',
    slot = place === 'slots'
  const desc = bench ? (i === 1 ? '主体' : '材料') : (slot ? '出战位' : '仓位') + (i + 1)
  const name = g
    ? desc + ' ' + rarities[qualityOf(g)] + ' ' + label(g) + (g.lock ? ' 已锁定' : '')
    : desc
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
    base = find(s, b)
  const mats = [find(s, a), find(s, c)]
  const inactive = base
    ? [base, ...mats].flatMap((g) => g?.aff || []).filter((t) => !active(t, base.t)).length
    : 0
  const ok = ready(s, u.bench)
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
 <div class="forgebox parchment"><div class="trim">${icon(11)}工作台</div>
 <div class="sockets">${u.bench.map((id, i) => tile(s, u, 'bench', i, find(s, id))).join('')}</div>
 <div class="forge-actions">${base && !ok ? btn('填充', 'fill', 'sky') : ''}${btn('合成' + (ok ? '<small> · ' + tip + '</small>' : ''), 'merge', 'sun', !ok)}</div></div>
 <div class="team parchment"><div class="trim">${icon(12)}出战元素</div>
 <div class="sockets">${s.slots.map((g, i) => tile(s, u, 'slots', i, g)).join('')}</div>
 <div class="skill-names">${s.slots.map((g) => '<span>' + (g ? skill(g) : '待上阵') + '</span>').join('')}</div>
 </div></div></section>`
}
export function station(s: Run, u: Station) {
  return `<div class="station ${u.breaking ? 'breaking' : ''} ${u.spinIndex >= 0 ? 'spinning' : ''}">
 <div class="ribbon">
 ${btn('<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16"/></svg>', 'menu', 'round', false, '战备菜单')}
 <strong>战备大厅</strong><span class="wave-next">${s.done === 9 ? '最终挑战' : '第 ' + (s.done + 1) + ' / 10 波'}</span>
 <div class="purse">${coin}${s.gold - (u.spinIndex >= 0 && !s.pending ? (s.rounds[0]?.coins ?? 0) : 0)}</div>
 ${btn(shred + (u.breaking ? '结束分解' : '分解'), 'break', u.breaking ? 'crimson' : 'cut', !u.breaking && !s.bag.some(Boolean))}
 ${!s.done && !s.slots.some(Boolean) && s.bag.some(Boolean) ? btn('上阵' + arrow, 'deploy', 'sun', u.breaking || u.spinIndex >= 0) : btn((s.done === 9 ? '挑战首领' : '出发') + arrow, 'go', 'sun', u.breaking || u.spinIndex >= 0 || !s.slots.some(Boolean))}
 </div>
 <div class="columns">${shelf(s, u)}${machine(s, u)}${vault(s, u)}</div>
 </div>`
}
