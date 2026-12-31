import { rarityWeights, lit } from './talents.ts'
import { marquee, pull, back, downArrow, starCoin, crest, cardMark } from './eclipse-art.ts'
import { equipmentRack, gearArt } from './exchange.ts'
import { heart } from './battle-hud.ts'
import { waveTitle } from './waves.ts'
import { celebration } from './celebration.ts'
import { suppressedBy, traitNames } from './choice-art.ts'
import { traitGems } from './trait-marks.ts'
import { roman, MAX_LEVEL, costFor, traitText, progress } from './growth.ts'
import { feedProjection } from './feeding.ts'
import {
  elements,
  departureHealth,
  maxHealth,
  modeName,
  waveLimit,
  isBossWave,
  has,
  REFUNDED_NUDGES,
  GOLD_REWARD_COST,
  PARTNER_TARGET,
  reelNames,
  find,
  gears,
  label,
  rarities,
  seq,
  skill,
} from './state.ts'
import type { Gem, Mode, Run, WaveStats } from './state.ts'
import { price, refreshesLeft, spinCost, nudgeCost, departureBonus } from './prep.ts'
import { materials, qualityOf } from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import type { Lesson } from './tutorial.ts'
import { btn, gem } from './icons.ts'

export { gearArt, traitGems }

export type Station = {
  lesson?: Lesson | null
  options?: { protectFeed: boolean }
  bench: Bench
  locking: boolean
  selling?: string | null
  spinIndex: number
  nudging?: number
  upward?: boolean
  previousBoard?: number[]
}
export const icon = (i: number | Gem) => gem(i, 'insignia')
const coin = starCoin
const lockMark = (locked: boolean) =>
  `<svg class="gem-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="${locked ? 'M7 10V7a5 5 0 1 1 10 0v3' : 'M7 10V7a5 5 0 0 1 10 0'}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="4" y="9" width="16" height="13" rx="3" fill="currentColor"/><path stroke="#051113" stroke-width="2.5" stroke-linecap="round" d="M12 14v3"/></svg>`
const arrow =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m4 4 8 8-8 8M13 4l8 8-8 8"/></svg>'
const refresh =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.4"><path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/></svg>'
const trash =
  '<div data-zone="trash" class="trash-bin" role="img" aria-label="拖入元素，松手立即销毁，无返还"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M6 10H26L24 28Q24 30 22 30H10Q8 30 8 28Z"/><path stroke="#420c15" stroke-width="2" stroke-linecap="round" d="M12 14L13 25M16 14V25M20 14L19 25"/><path class="lid" fill="currentColor" d="M4 9V6H11L12 3H20L21 6H28V9Z"/></svg></div>'
function openingTip(s: Run, u: Station) {
  if (u.spinIndex >= 0) return '等待翻牌'
  if (!s.total) return '点击铜环，首抽必中'
  if (s.slots.some(Boolean)) return '准备就绪，点击出发'
  if (s.bag.some(Boolean)) return '点击或拖动元素上阵'
  if (u.bench.some(Boolean)) return '拖至出战位或点格撤下'
  return '<i class="mouse-only">点击入库 · 右键放入吞噬台</i><i class="touch-only">轻触入库 · 长按查看</i>'
}
function shelf(s: Run, u: Station) {
  if (!s.done)
    return `<section class="shelf parchment sealed">
 <div class="trim">${icon(10)}装备商店</div>
 <div class="seal"><div>${lockMark(true)}</div><strong>尚未开放</strong><small>守住第 1 波后解锁</small></div>
 <div class="first-guide"><b>初始战备</b><span>${openingTip(s, u)}</span></div></section>`

  const left = refreshesLeft(s)
  return `<section class="shelf parchment">
 <div class="trim">${icon(10)}装备商店</div>
 <div class="offers">${s.stock
   .slice(0, 3)
   .map((id, i) => {
     if (!id) return '<div class="offer gone">✦　已售罄　✦</div>'
     const o = gears[id]!,
       fee = price(s, id)
     return `<div class="offer rank${o.tier}" data-gear="${id}">
 ${btn(gearArt(id) + '<strong>' + o.name + '</strong><span class="fee">' + coin + fee + '</span>', 'buy ' + i, 'product' + (s.gold < fee ? ' poor' : ''), false, o.name + '，' + fee + (s.owned.length === 6 ? '金币，装备栏已满，请先出售' : '金币，点击购买'))}
 ${btn(lockMark(s.locks[i]!), 'hold ' + i, 'pin' + (s.locks[i] ? ' held' : ''), false, (s.locks[i] ? '解锁' : '锁定') + o.name)}
 </div>`
   })
   .join('')}</div>
 ${btn(refresh + (left ? '免费刷新 ×' + left : '刷新已用完'), 'refresh', 'sky', !left || s.locks.slice(0, 3).every(Boolean))}
 </section>`
}
function tarotCard(t: number, n: number, count: number, won: boolean) {
  // Full spins start at the bottom and finish at the top. Nudges only slide four open cards.
  const turn = count <= 4 ? '' : n < 3 ? 'reveal' : n >= count - 3 ? 'conceal' : 'passing'
  const face = turn === 'passing' ? '' : `<span class="card-face"><i></i>${cardMark(t) || icon(t)}</span>`
  return `<div data-type="${t}" aria-label="${reelNames[t]}" class="symbol ${won ? 'won' : turn}">${face}${back}</div>`
}
export function boostProgress(s: Run) {
  return [
    !s.spins ? '首抽必中' : '',
    has(s, 'E5') ? '净消费 ' + s.netSpent + '/' + GOLD_REWARD_COST : '',
    has(s, 'P6') ? (s.partnerProgress === PARTNER_TARGET ? '下次升级保底传奇' : '最佳搭档 ' + (s.partnerProgress ?? 0) + '/' + PARTNER_TARGET) : '',
    s.fortunes?.length ? '转运 ' + elements[s.fortunes[0]!] + '×3' : '',
    has(s,'W10') && !s.blessings?.winner ? '首赢翻倍' : '',
    '稀有及以上 ' + Number((100 - rarityWeights(s, false)[0]!).toFixed(1)) + '%',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function waveIncome(w: WaveStats, mode?: Mode) {
  const tutorial = mode === 'prologue' && w.wave <= 2
  const oldGear = 'handGold' in w ? Number(w.handGold) || 0 : 0
  const mob = w.mobGold ?? 0,
    elite = Math.min(mob, w.eliteGold ?? 0),
    box = w.boxGold ?? 0,
    bonus = w.bonusGold ?? 0,
    bag = w.items?.B8 ?? 0,
    contract = w.items?.B9 ?? 0,
    interest = w.interest ?? 0
  // Earlier prologue reports folded the grant into total income without a separate field.
  const unassigned = Math.max(0, w.income - (w.departureGold ?? 0) - mob - box - bonus - interest - oldGear - bag - contract)
  const clear = w.clearGold ?? (tutorial ? unassigned : 0)
  const reason = tutorial ? '教学补助' : isBossWave(w.wave) ? (w.wave===20 ? '击败女皇' : '击败庭主') : '守波奖励'
  const reward = clear ? reason + ' +' + clear + ' 金' : ''
  const details = [
    reward,
    w.departureGold && '愚者 +' + w.departureGold,
    mob > elite && '怪物 +' + (mob - elite),
    elite && '精英奖励 +' + elite,
    box && '宝箱 +' + box,
    bonus && '遗落加倍 +' + bonus,
    bag && gears.B8!.name + ' +' + bag,
    contract && gears.B9!.name + ' +' + contract,
    oldGear && '旧装备 +' + oldGear,
    interest && '利息 +' + interest,
    unassigned > clear && '其他 +' + (unassigned - clear),
  ]
    .filter(Boolean)
    .join('　')
  return { reward, details }
}
const idleBoard = [0, 2, 3, 1, 0, 1, 3, 1, 2]
export function unclaimed(s: Run, u: Station) {
  return s.tray.filter((g) => !u.bench.includes(g.id) && (u.spinIndex < 0 || !s.fresh.includes(g.id)))
}
// Scatter by stable ID so collecting one drop never moves the others.
export function landingSpot(id: number) {
  return {
    x: 12 + 76 * ((id * 0.61803398875) % 1),
    h: 5 + ((id * 17) % 27),
    tilt: ((id * 23) % 33) - 16,
  }
}
function gemName(g: Gem) {
  const traits = g.aff.map((a) => {
    const override = suppressedBy(a.kind, g.aff)
    return `${rarities[a.q]}${traitNames[a.kind]} ${traitText(a)}${override ? '（已因' + override + '失效）' : ''}`
  })
  return rarities[qualityOf(g)] + ' ' + label(g) + '，词条 ' + traits.join('、')
}

function prizes(s: Run, u: Station, reveal: boolean) {
  const list = unclaimed(s, u)
  // Draw back to front without mutating the tray, the landing points or reveal timing.
  const drops = list
    .map((g, i) => ({ g, i }))
    .sort((a, b) => qualityOf(a.g) - qualityOf(b.g) || b.i - a.i)
    .map(({ g, i }) => {
      const { x, h, tilt } = landingSpot(g.id)
      const q = qualityOf(g)
      return `<button type="button" data-do="collect ${g.id}" data-prize="${g.id}" data-id="${g.id}" aria-label="${gemName(g)}${g.lock ? ' 已锁定' : ''}，点击入库，可拖入吞噬台" class="prize q${q} ${reveal && s.fresh.includes(g.id) ? 'fall' : ''}" style="--x:${x}%;--h:${h}%;--tilt:${tilt}deg;--n:${Math.min(i, 15)}">${icon(g)}${traitGems(g)}${g.lock ? lockMark(true) : ''}${g.l > 1 ? levelMark(g.l) : ''}</button>`
    })
    .join('')
  return `<div class="floor" aria-label="掉落元素">${drops}${list.length ? '<small>× ' + list.length + '</small>' : ''}</div>`
}
function machine(s: Run, u: Station, reveal: boolean) {
  const busy = u.spinIndex >= 0,
    r = busy ? s.rounds[u.spinIndex] : s.rounds.at(-1)
  const board = r?.board ?? (s.board.length ? s.board : idleBoard)
  const previous = u.previousBoard?.length ? u.previousBoard : idleBoard
  const hit = r?.lines ?? [],
    fee = spinCost(s),
    shiftCost = nudgeCost(s)
  const both = lit(s,2,7)
  const nudging = busy && (u.nudging ?? -1) >= 0
  const last = s.waves.at(-1)
  const reward = last && !s.spins ? waveIncome(last, s.mode).reward : ''
  const tip = busy
    ? nudging
      ? '微调牌列…'
      : '洗牌中…'
    : s.note || reward || '横、竖、斜三连得元素'
  const selling = u.lesson ? u.lesson.selling : u.selling ?? null
  const progress = busy ? '✦　✦　✦' : boostProgress(s)
  return `<section class="arcade tarot ${busy ? 'rolling' : ''} ${nudging ? 'nudging' : ''}" aria-label="魔女塔罗 · 月蚀牌匣">
 <div class="cabinet">
 ${marquee}
 <div class="casing">
 <div class="reel-area" data-result="${s.done}:${s.total}:${board.join(',')}:${hit.join('-')}">
 <div class="window${both ? ' reversible' : ''}">
 ${seq(3)
   .map((column) => {
     const turns = 8 + column * 3
     // Scroll down from the previous board to the first three cells.
     const settled = seq(3).map((row) => board[row * 3 + column]!)
     const old = seq(3).map((row) => previous[row * 3 + column]!)
     const shift = nudging && column === u.nudging
     const symbols = shift
       ? u.upward ? [...old, settled[2]!] : [settled[0]!, ...old]
       : busy && !nudging
         ? [...settled, ...seq(2 * turns).map((n) => (n + column * 2 + s.total) % elements.length), ...old]
         : settled
     const cards = symbols.map((t, n) =>
       tarotCard(t, n, symbols.length, !busy && hit.some((l) => l.includes(n * 3 + column))),
     )
     return `<div class="reel"><div class="strip${shift ? u.upward ? ' shift rise' : ' shift' : ''}" style="--turns:${turns}">${cards.join('')}</div></div>`
   })
   .join('')}
 ${seq(3)
   .map((col) =>
     btn(
       downArrow,
       'nudge ' + col,
       'nudge',
       busy || !s.spins || s.gold < shiftCost,
       '微调第' + (col + 1) + '列，向下移动一格，' + (shiftCost ? shiftCost + ' 金币' : '全额返还'),
     ),
   )
   .join('')}
 ${both ? seq(3).map(col => btn(downArrow,'nudge '+col+' up','nudge upward', busy || !s.spins || s.gold < shiftCost, '向上微调第'+(col+1)+'列，'+(shiftCost ? shiftCost+' 金币' : '全额返还'))).join('') : ''}
 <svg class="win-lines${reveal ? ' reveal' : ''}" aria-hidden="true" viewBox="0 0 300 300" preserveAspectRatio="none">${
   busy
     ? ''
     : hit
         .map((l) => {
           const a = l[0]!,
             b = l[2]!
           return `<line x1="${50 + 100 * (a % 3)}" y1="${50 + 100 * Math.floor(a / 3)}" x2="${50 + 100 * (b % 3)}" y2="${50 + 100 * Math.floor(b / 3)}"/>`
         })
         .join('')
 }</svg>
 </div></div>
 ${btn(pull, 'pay', 'lever', s.gold < fee || busy, '点击铜环抽奖，花费' + fee + '金币')}
 ${btn(tip, 'records', 'readout', busy, tip + '，查看收入与抽奖记录')}
 <div class="spin-buttons">${busy ? '' : '<span class="spin-cost">' + coin + fee + '</span>'}</div>
 </div></div>
 ${crest}
 <div class="pity${s.done ? ' equipped' : ''}${selling !== null ? ' selling' : ''}">${
   s.done ? equipmentRack(s, selling, busy) : btn(progress, 'records', 'counter')
 }</div>
 ${prizes(s, u, reveal)}
 ${reveal && !busy ? celebration(s) : ''}
 </section>`
}

// Preserve the first four ranks' old marks. Decimal numerals fit higher levels in small sockets.
function levelMark(level: number) {
  return '<b>' + roman(level) + '</b>'
}
function tile(s: Run, u: Station, place: Place, i: number, g: Gem | null) {
  const bench = place === 'bench',
    slot = place === 'slots'
  const desc = bench ? '吞噬主体' : (slot ? '出战位' : '仓位') + (i + 1)
  const name = g ? desc + ' ' + gemName(g) + (g.lock ? ' 已锁定' : '') : desc
  const selected = g && !bench ? u.bench.indexOf(g.id) : -1
  const fresh = g && !bench && s.fresh.includes(g.id)
  const cl = [
    'socket',
    g ? 'q' + qualityOf(g) : 'vacant',
    fresh ? 'recent' : '',
    selected >= 0 ? 'selected' : '',
  ].join(' ')
  const action = bench ? 'unset ' + i : g ? 'gem ' + g.id : 'blank ' + place + i
  const face = g
    ? [
        icon(g),
        traitGems(g),
        levelMark(g.l),
        g.lock ? lockMark(true) : '',
        fresh ? '<em>✦</em>' : '',
        selected >= 0 ? '<u>' + (selected === 1 ? '主' : '材') + '</u>' : '',
        slot ? '<span class="skill-name">' + skill(g) + '</span>' : '',
      ].join('')
    : bench
      ? '主体'
      : slot
        ? '+'
        : ''
  return `<button type="button" class="${cl}" data-do="${action}" data-zone="${place}" data-index="${i}" data-id="${g?.id || 0}" aria-label="${name}" ${!g && place === 'bag' ? 'tabindex="-1"' : ''}>${face}</button>`
}
export function offerHint(onFloor: boolean, protect = false) {
  return (protect ? '高价值需确认' : '拖入即吞噬') + (onFloor ? ' · 点主体放回地面' : ' · 点主体撤下')
}
function altar(s: Run, u: Station) {
  const base = find(s, u.bench[1])
  const target = tile(s, u, 'bench', 1, base)
  if (!base)
    return `<div class="forgebox parchment waiting" aria-label="吞噬台 · 先放主体">${target}
      <div class="offering"><strong>吞噬台</strong><small>将要培养的元素拖到这里</small></div></div>`

  const parts = materials(u.bench).flatMap((id) => find(s, id) ?? [])
  const { gain, bonus, extra, loss, result, progress: projection } = feedProjection(base, parts, s)
  const full = base.l === MAX_LEVEL
  const needed = full ? 1 : costFor(base.l)
  const current = full ? 1 : base.xp
  const summary = '+' + gain + ' 经验' + (bonus ? '（含饲料 +' + bonus + '）' : '') + (extra ? ' · 汲取 +' + extra : '') + (loss ? ' · 损失 ' + loss : '')
  const level = roman(base.l) + (result.l > base.l ? ' → ' + roman(result.l) : '')
  const hint = full ? '已达等级上限，可更换主体' : offerHint(s.tray.includes(base), u.options?.protectFeed)
  const review = parts.length
    ? btn('材料 ×' + parts.length, 'ingredients', 'ingredients', false, '查看待确认材料')
    : btn('填充', 'fill', 'sky', full, '自动填充或手选多枚材料')
  return `<div class="forgebox parchment">${target}
    <div class="offering">
      <strong><b>${skill(base)}</b><i>${level}</i> <span>${projection}</span></strong>
      <div role="meter" aria-label="当前进度" aria-valuenow="${current}" aria-valuemin="0" aria-valuemax="${needed}" aria-valuetext="${progress(base)}" style="--held:${(100 * current) / needed}%;--projected:${Math.min(100, (100 * (current + gain)) / needed)}%"></div>
      <small${parts.length ? '' : ' data-feed-hint'}>${parts.length ? '待确认 · ' + summary : hint}</small>
    </div>
    ${review}
  </div>`
}
function vault(s: Run, u: Station) {
  return `<section class="vault">
 <div class="pack parchment">
 <div class="trim${u.locking ? ' lock-mode' : ''}"><strong>${u.locking ? '点击元素锁定或解锁' : '元素仓库'}</strong><small>${s.bag.filter(Boolean).length}/36</small>
 <div class="sorters">${btn(lockMark(u.locking), 'toggleLock', u.locking ? 'lock-on' : 'order', false, u.locking ? '结束锁定' : '锁定元素') + btn('品质', 'sort quality', 'order', false, '按品质排序') + btn('类型', 'sort type', 'order', false, '按类型排序')}</div>
 </div>
 <div class="pockets">${s.bag.map((g, i) => tile(s, u, 'bag', i, g)).join('')}</div></div>
 <div class="team parchment"><div class="trim"><span>出战</span><span>元素</span></div>
 <div class="sockets${s.slots.length > 3 ? ' expanded' : ''}">${s.slots.map((g, i) => tile(s, u, 'slots', i, g)).join('')}</div></div>
 ${altar(s, u)}</section>`
}
export const stationMenu = btn(
  '<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16"/></svg>',
  'menu', 'round', false, '战备菜单',
)
export function station(s: Run, u: Station, reveal = false) {
  const guide = u.lesson
  const next = s.done + 1
  const limit = waveLimit(s)
  const name = waveTitle(next, !!s.guide)
  const hp = departureHealth(s)
  const max = maxHealth(s)
  return `<div class="station ${u.spinIndex >= 0 ? 'spinning' : ''}">
 <div class="ribbon">
 ${stationMenu}
 <strong>战备大厅<small class="departure-hp${hp < max * 0.3 ? ' low' : ''}" title="下波出战生命">${heart}${Math.ceil(hp)} / ${max}</small></strong>
 <span class="wave-next"><small>${next === limit ? '最终挑战' : '第 ' + next + ' / ' + limit + ' 波'}</small><b>${s.mode === 'campaign' ? '难度 ' + s.difficulty : modeName(s.mode)} · ${name}</b></span>
 <span class="balance">${!nudgeCost(s) ? '微调全返 ×' + (REFUNDED_NUDGES - s.nudges) : s.carry ? '遗落 ×' + s.carry : departureBonus(s) ? '出发 +' + departureBonus(s) : ''}</span><div class="purse">${coin}${s.gold - (u.spinIndex >= 0 ? (s.rounds[0]?.coins ?? 0) : 0)}</div>
 ${trash}
 ${!s.done && !s.slots.some(Boolean) && s.bag.some(Boolean) ? btn('上阵' + arrow, 'deploy', 'sun', u.spinIndex >= 0) : btn((isBossWave(s.done + 1) || (guide && s.done === 2) ? '挑战首领' : '出发') + arrow, 'go', 'sun', u.spinIndex >= 0 || !s.slots.some(Boolean))}
 </div>
 <div class="columns">${shelf(s, u)}${machine(s, u, reveal)}${vault(s, u)}</div>
 </div>`
}

// Keep the actual reels and their SVG mounted while only inventory, gear or funds change.
// Replacing their ancestor restarts SVG/CSS animations, even for a result already paid out.
export function renderStation(root: HTMLElement, html: string, keepResult: boolean) {
  const old = keepResult && root.querySelector<HTMLElement>('.station:not(.spinning) .reel-area')
  if (old) {
    const next = document.createElement('template')
    next.innerHTML = html
    const reels = next.content.querySelector<HTMLElement>('.reel-area')
    if (reels && reels.dataset.result === old.dataset.result) {
      const parts = '.ribbon,.shelf,.vault,.pity,.floor,.spin-buttons,.readout,.nudge,.lever'
      const before = root.querySelectorAll(parts)
      const after = next.content.querySelectorAll(parts)
      if (before.length === after.length) {
        before.forEach((node, i) => node.replaceWith(after[i]!))
        return
      }
    }
  }
  root.innerHTML = html
}
