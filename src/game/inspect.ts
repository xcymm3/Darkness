import { rarityWeights } from './talents.ts'
import { progress, yieldXP, qualityRates, schools, traitText } from './growth.ts'
import { moved, HOLD_MS, viewport } from './viewport.ts'
import { combatPreview } from './practice-stats.ts'
import { type Build, elements, find, gears, skill, rarities, reelNames } from './state.ts'
import { gearStatus, statusLine } from './gear-status.ts'
import { slideTarget } from './sale.ts'
import type { Gem, Run } from './state.ts'
import { gearArt, icon } from './station.ts'
import { description } from './pages.ts'
import { starCoin } from './coins.ts'
import { traitMark } from './trait-marks.ts'
import { suppressedBy, traitNames } from './choice-art.ts'
import { btn } from './icons.ts'
import { qualityOf } from './inventory.ts'
import { cashback, refund, price, needsReview } from './prep.ts'

const descriptions = [
  '火弹直线飞行，命中第一个敌人。',
  '两枚冰球环绕，攻击靠近的敌人。',
  '激光瞬间击中射程内最近的敌人。',
  '毒瓶出手时预判落点，留下持续伤害毒池。',
  '风刃追踪目标，目标消失时重新索敌。',
  '召唤黑猫发射暗影弹。',
  '可代替任意元素，三枚万能不能独立中奖。',
  '污染符号，无法中奖。',
  '污染符号，无法中奖。',
]

function feedAction(s: Run, g: Gem, protect: boolean) {
  const base = s.feeding?.base ?? s.guide?.bench[1]
  const owner = base === g.id
  const blocked = !!base && !owner && (g.lock || s.slots.includes(g))
  const review = protect && needsReview(g)
  const action = owner
    ? '撤下主体'
    : blocked
      ? '仅可作主体'
      : !base
        ? '放为主体'
        : review
          ? '预览吞噬'
          : '立即吞噬'
  return { action, blocked }
}

// These silhouettes deliberately differ from trait marks. They identify
// measurements and controls, never a passive effect on the item.
const cuts = {
  power: 'M3 19L13 9 12 6 23 1 18 12 15 11 5 22ZM1 9 10 13 15 22 10 19 5 13Z',
  time: 'M3 1H21L19 4H18Q18 10 14 12Q18 15 18 20H20L21 23H3L4 20H6Q6 15 10 12Q6 9 6 4H4ZM8 4Q8 9 12 11Q16 8 16 4ZM8 20Q12 14 16 20Q16 16 12 13Q8 16 8 20',
  crit: 'M10 0H14V3A9 9 0 0 1 21 10H24V14H21A9 9 0 0 1 14 21V24H10V21A9 9 0 0 1 3 14H0V10H3A9 9 0 0 1 10 3ZM12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6M12 8 15 12 12 16 9 12Z',
  fatal: 'M1 13 8 9 6 2 12 8 20 0 17 10 24 12 17 15 19 22 12 17 6 24 8 16ZM13 8 9 14 12 13 11 17 16 10 13 11Z',
  spark: 'M12 0 15 8 23 12 15 15 12 24 9 15 1 12 9 8Z',
  feed: 'M13 1Q7 13 22 12Q20 22 11 23A11 11 0 0 1 13 1M18 0 20 5 24 6 20 8 18 12 16 8 12 6 16 5Z',
  left: 'M11 1C5 1 3 5 3 11H11ZM13 1C19 1 21 5 21 11H19Q19 5 13 4ZM3 13H5Q5 21 12 21Q19 21 19 13H21Q21 24 12 24Q3 24 3 13',
  right: 'M13 1C19 1 21 5 21 11H13ZM11 1C5 1 3 5 3 11H5Q5 5 11 4ZM3 13H5Q5 21 12 21Q19 21 19 13H21Q21 24 12 24Q3 24 3 13',
} as const
const glyph = (name: keyof typeof cuts) =>
  `<svg class="read-icon" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="${cuts[name]}"/></svg>`

function heading(art: string, name: string, meta: string, level = '') {
  return `<div class="read-heading">
    <div class="read-seal">${art}</div>
    <div><strong>${name}${level ? '<small>' + level + '</small>' : ''}</strong>
    <div class="read-meta">${meta}</div></div>
    <svg class="read-ribbon" viewBox="0 0 34 52" aria-hidden="true">
      <path fill="currentColor" d="M1 0H33L32 51 17 42 2 52Z"/>
      <path fill="#14131e" d="M22 10C1 6 1 37 22 33Q28 31 29 24C16 30 10 15 22 10M23 11 24.5 16 29 18 24.6 19 23 25 21 19 17 18 21 16Z"/>
      <path fill="none" stroke="#17111c" d="M4 0 5 46 17 38 29 46 30 0"/>
    </svg>
  </div>`
}

function measures(active: Build) {
  const icons = ['power', 'time', 'crit', 'fatal'] as const
  const labels = ['攻击', '间隔', '暴击', '暴伤']
  const combat = [
    Number((active.base * (1 + active.damage)).toFixed(2)),
    active.interval.toFixed(2) + 's',
    Math.min(100, Math.round(active.crit * 100)) + '%',
    Math.round(active.mult * 100) + '%',
  ]
  return `<div class="read-stats" aria-label="实战数值">
    ${icons.map((key, i) => `<span>${glyph(key)}${labels[i]}</span>`).join('')}
    ${combat.map(n => `<b class="read-live">${n}</b>`).join('')}
  </div>`
}

// Use the same status values as combat, including gear and rolled power.
function ailment(b: Build) {
  const { strength, duration, cooldown, cap } = b.status
  const t = b.g.t
  const show = (n: number) => String(Number(n.toFixed(3)))
  const percent = show(strength * 100) + '%'
  const name = ['燃烧', '寒冷', '麻痹', '中毒', '击退', '侵蚀'][t]
  const detail = [
    `每秒扣最大生命的 ${percent}，首领 ${show(strength * 10)}%，上限为攻击的 ${show(cap)} 倍`,
    `移速降低 ${percent}，首领减半`,
    '无法移动或攻击，首领免疫控制',
    `每层每秒造成攻击的 ${percent}，最多 10 层，叠加刷新全部层数`,
    `推开敌人 ${show(strength)} 个单位，首领免疫击退`,
    `受到伤害 +${percent}`,
  ][t]!
  const timing = duration ? ` · ${show(duration)} 秒` : ''
  const cd = t === 1 || t === 2 ? '结束后' : ''
  return `<p class="read-ailment"><strong>${show(b.statusChance * 100)}% 触发${name}</strong>${timing} · ${cd}冷却 ${cooldown} 秒<br>${highlight(detail)}</p>`
}

// Keep wording and values in the gameplay catalogue. Only mark up the numbers.
function highlight(line: string) {
  return line.replace(/[+×−]?\d+(?:\.\d+)?%?|减半|必定暴击|翻倍/g, '<b>$&</b>')
}

// Let a comma end a line before splitting a stat name from its value.
function gearEffects(desc: string) {
  return desc.split(/(?<=。)/).map(sentence => {
    const parts = sentence.split(/(?<=，)/).map(part => `<span>${highlight(part)}</span>`)
    return `<p>${parts.join('')}</p>`
  }).join('')
}

function passives(g: Gem) {
  const rows = new Map<string, { a: Gem['aff'][number]; copies: number }>()
  for (const a of g.aff) {
    const key = [a.kind, a.v, a.p].join('/')
    const entry = rows.get(key)
    if (entry) entry.copies++
    else rows.set(key, { a, copies: 1 })
  }
  return [...rows.values()].map(({ a, copies }) => {
    const override = suppressedBy(a.kind, g.aff)
    const effect = highlight(traitText(a))
    const note = override ? `<small>已因${override}失效</small>` : ''
    const count = copies > 1 ? `<strong class="read-count">×${copies}</strong>` : ''
    return `<div class="read-trait q${a.q}">${traitMark(a)}<span><small>${rarities[a.q]}</small>${traitNames[a.kind]}</span><p>${effect}${note}</p>${count}</div>`
  }).join('')
}

export function facts(s: Run | undefined, data: DOMStringMap, protect = false) {
  const id = data.gear
  if (id && gears[id]) {
    const item = gears[id]!,
      owned = s?.owned.find((o) => o.id === id)
    const effect = s ? statusLine(gearStatus(s, id), owned ? '' : '购入后 · ') : ''
    const cost = s ? price(s, id) : item.price
    const rebate = s && !owned ? cashback(s, cost) : 0
    const offer = rebate
      ? `首购需 ${cost} 金 · 立即返 ${rebate} 金 · 实付 ${cost - rebate} 金`
      : '售价 ' + cost + ' 金'
    const school = id.startsWith('F') ? elements[Number(id.slice(1)) - 1] + '系 · ' : ''
    const cash = owned ? '实付 ' + owned.paid + ' 金 · 售出返 ' + refund(owned.paid, s) + ' 金' : offer
    return `<div class="read-card read-gear">
      ${heading(gearArt(id), item.name, school + '唯一' + (owned ? ' · 已装备' : ''))}
      <div class="read-effect">${gearEffects(item.desc)}</div>
      ${effect}
      <div class="read-coins${owned ? ' sale-price' : ''}">${starCoin}${cash}</div>
    </div>`
  }
  if (data.type !== undefined) {
    const t = Number(data.type)
    const rates = s ? rarityWeights(s, false) : qualityRates
    const variants = schools[t]
    const details = variants
      ? variants.map(({ base }, i) =>
          `<div class="read-odds q${i}">${glyph('spark')}<span>${rarities[i]}</span>${base.name}<b>${rates[i]}%</b></div>`
        ).join('')
      : `<p class="read-effect">${descriptions[t]}</p>`
    return `<div class="read-card read-deck">${heading(icon(t), reelNames[t]! + (variants ? '系' : ''), variants ? '中奖形态' : '特殊牌面')}${details}</div>`
  }
  if (!s) return ''
  const g = find(s, Number(data.prize ?? data.id))
  if (!g) return ''
  const q = qualityOf(g)
  const { stats, position, equipped: on } = combatPreview(s, g)
  const action = () => {
    if (data.zone === 'bench') return glyph('left') + '点击撤回'
    if (!data.prize && !data.zone) return ''
    const click = data.prize ? '左键入库' : on ? '左键卸下' : '左键上阵'
    const feed = feedAction(s, g, protect)
    const second = feed.blocked ? `<span>${feed.action}</span>` : glyph('right') + '右键' + feed.action
    return glyph('left') + click + second
  }
  const meta = [elements[g.t] + '系', rarities[q], on ? '出战中' : '试放 ' + position + ' 号位', g.lock && '已锁定'].filter(Boolean).join(' · ')
  const controls = action()
  return `<div class="read-card read-gem q${q}">
    ${heading(icon(g), skill(g), meta, 'Lv.' + g.l)}
    <p class="read-effect">${highlight(description(g, descriptions[g.t]!))}</p>
    ${measures(stats)}
    ${ailment(stats)}
    <div class="read-passives">${passives(g)}</div>
    <div class="read-growth"><span>${glyph('spark')}${progress(g)}</span><span>${glyph('feed')}作材料 +${yieldXP(g)} 经验</span></div>
    ${controls ? `<div class="read-input mouse-only">${controls}</div>` : ''}
  </div>`
}

export function placeTip(root: HTMLElement, el: HTMLElement, tip: HTMLElement) {
  const dialog = el.closest('dialog')
  const host = dialog ?? root
  if (tip.parentElement !== host) host.append(tip)
  const view = viewport()
  const { width: innerWidth, height: innerHeight } = view
  const r = view.rect(el.getBoundingClientRect())
  const slide = root.querySelector<HTMLElement>('.sale-slide')
  const gap = slide ? slide.offsetWidth / 2 + 10 : 10
  // On compact screens the fallback above the source would cover the slide target.
  tip.style.maxWidth = slide ? Math.floor(Math.max(r.left, innerWidth - r.right) - gap - 8) + 'px' : ''
  const w = tip.offsetWidth, h = tip.offsetHeight
  const right = r.right + gap + w <= innerWidth - 6
  const left = r.left - w - gap >= 6
  const side = right ? 'right' : left ? 'left' : r.top >= innerHeight - r.bottom ? 'above' : 'below'
  const x = right ? r.right + gap : left ? r.left - w - gap : (r.left + r.right - w) / 2
  const y = right || left ? (r.top + r.bottom - h) / 2 : side === 'above' ? r.top - h - gap : r.bottom + gap
  const top = Math.max(6, Math.min(innerHeight - h - 6, y))
  tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px'
  tip.style.top = top + 'px'
  if (tip.dataset) {
    if (tip.scrollHeight > tip.clientHeight) tip.dataset.scroll = ''
    else delete tip.dataset.scroll
    tip.dataset.side = side
    tip.style.setProperty('--aim', Math.min(h - 18, Math.max(18, (r.top + r.bottom) / 2 - top)) + 'px')
  }
  if (dialog && window.innerHeight >= window.innerWidth) {
    // In portrait the transformed native dialog is the containing block for fixed children.
    const box = view.rect(dialog.getBoundingClientRect())
    tip.style.left =
      Math.max(
        0,
        Math.min(dialog.clientWidth - w, parseFloat(tip.style.left) - box.left - dialog.clientLeft),
      ) + 'px'
    tip.style.top =
      dialog.scrollTop +
      Math.max(0, Math.min(dialog.clientHeight - h, parseFloat(tip.style.top) - box.top - dialog.clientTop)) +
      'px'
  }
}
// The long press is read-only. Only an explicit tap on one of these buttons moves a gem.
export function gemShortcuts(s: Run | undefined, data: DOMStringMap, staging = false, protect = false) {
  if (
    !s ||
    s.phase !== 'prep' ||
    s.evolution ||
    (!data.prize && !['bag', 'slots', 'bench'].includes(data.zone ?? ''))
  )
    return ''
  const g = find(s, Number(data.prize ?? data.id))
  if (!g || (s.guide && !staging)) return ''
  const { action, blocked } = feedAction(s, g, protect)
  return `<div class="gem-commands">${btn(action, 'stagePrize ' + g.id, 'gold', blocked)}${s.guide ? '' : btn(g.lock ? '解锁' : '锁定', 'lockGem ' + g.id)}</div>`
}

export function attachInspect(
  root: HTMLElement,
  signal: AbortSignal,
  current: () => Run | undefined,
  stage: (id: number) => void,
  stageTouch = () => false,
  cancelDrag: () => void = () => {},
  guideInspect?: (el: HTMLElement) => boolean,
  protectFeed = () => false,
  sellHeld?: (id: string) => void,
) {
  const tip = document.createElement('aside')
  tip.className = 'inspect'
  tip.role = 'tooltip'
  tip.id = 'item-inspection'
  let source: HTMLElement | null = null,
    timer = 0,
    suppress = false
  const opts = { signal, capture: true }
  const target = (e: Event) => {
    if (!(e.target instanceof Element)) return null
    const el = e.target.closest<HTMLElement>(
      '[data-id]:not([data-id="0"]),[data-prize],[data-type],[data-gear],.gear-cell',
    )
    if (!el || el.closest('.rolling .reel,.ghost,.flight')) return null
    return el.matches('.gear-cell') ? el.querySelector<HTMLElement>('[data-gear]') : el
  }
  let described: HTMLElement | null = null
  let tracking = -1
  let pinned = false
  let slide: ReturnType<typeof slideTarget> | undefined
  function hide() {
    slide?.remove()
    slide = undefined
    tracking = -1
    pinned = false
    window.clearTimeout(timer)
    if (source) delete source.dataset.inspecting
    if (described?.getAttribute('aria-describedby') === tip.id) described.removeAttribute('aria-describedby')
    described = null
    tip.remove()
    source = null
  }
  function show(el: HTMLElement, touch = false, trigger = el) {
    if (!el.isConnected || source === el || guideInspect?.(el)) return
    hide()
    const run = current()
    const protect = protectFeed()
    const html = facts(run, el.dataset, protect)
    if (!html) return
    const actions = touch ? gemShortcuts(run, el.dataset, stageTouch(), protect) : ''
    pinned = touch
    source = el
    el.dataset.inspecting = ''
    if (!touch && !trigger.hasAttribute('aria-describedby')) {
      described = trigger
      trigger.setAttribute('aria-describedby', tip.id)
    }
    tip.className = touch ? 'inspect pinned' : 'inspect'
    if (
      touch && sellHeld && run?.phase === 'prep' && !run.guide && !run.evolution &&
      el.closest('.gear-cell:enabled') && el.dataset.gear
    ) {
      const owned = run.owned.find(o => o.id === el.dataset.gear)
      if (owned) {
        slide = slideTarget(root, el, refund(owned.paid, run))
      }
    }
    tip.role = actions ? 'group' : 'tooltip'
    tip.innerHTML = html + actions
    placeTip(root, el, tip)
    tip.scrollTop = 0
    if (document.fonts?.status === 'loading') {
      document.fonts.ready.then(() => {
        if (source === el && el.isConnected) placeTip(root, el, tip)
      })
    }
  }
  // Suppress the native menu across the entire game, including the letterbox and modals.
  window.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
  root.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse' || e.buttons || tracking !== -1 || pinned) return
      const el = target(e)
      if (el) show(el)
    },
    opts,
  )
  root.addEventListener(
    'pointerout',
    (e) => {
      if (e.pointerType !== 'mouse' || pinned) return
      if (source && !(e.relatedTarget instanceof Node && source.contains(e.relatedTarget))) hide()
    },
    opts,
  )
  root.addEventListener(
    'focusin',
    (e) => {
      if (tracking !== -1 || pinned) return
      const el = target(e)
      if (el && e.target instanceof HTMLElement && e.target.matches(':focus-visible')) show(el, false, e.target)
    },
    opts,
  )
  root.addEventListener(
    'focusout',
    () => {
      if (source && !pinned) hide()
    },
    opts,
  )
  let startX = 0,
    startY = 0
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      suppress = false
      if (pinned && e.target instanceof Element && tip.contains(e.target)) return
      hide()
      const el = target(e)
      if (!el) return
      const quick = el.matches('[data-prize],[data-zone="bag"],[data-zone="slots"]')
      if (e.button === 2 && quick) {
        e.preventDefault()
        stage(Number(el.dataset.prize ?? el.dataset.id))
        return
      }
      if (e.pointerType === 'mouse' || el.closest('.field')) return
      tracking = e.pointerId
      startX = e.clientX
      startY = e.clientY
      timer = window.setTimeout(() => {
        if (!el.isConnected) return
        suppress = true
        cancelDrag()
        show(el, true)
        if (slide) tracking = e.pointerId
      }, HOLD_MS)
    },
    opts,
  )
  root.addEventListener(
    'pointermove',
    (e) => {
      if (slide && tracking === e.pointerId) {
        slide.inside(e)
        return
      }
      if (
        tracking === e.pointerId &&
        !suppress &&
        moved(e.pointerType, e.clientX - startX, e.clientY - startY)
      ) {
        suppress = true
        hide()
      }
    },
    opts,
  )
  root.addEventListener(
    'click',
    (e) => {
      if (suppress) {
        suppress = false
        e.preventDefault()
        e.stopPropagation()
        return
      }
      // The delegated command handler runs during bubbling and needs a live button.
      if (pinned && e.target instanceof Element && tip.contains(e.target)) return
      hide()
    },
    opts,
  )
  root.addEventListener(
    'keydown',
    (e) => {
      suppress = false
      if (pinned || e.key === 'Escape') hide()
    },
    opts,
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      if (slide && e.pointerId === tracking) {
        const sell = slide.inside(e)
        const id = source?.dataset.gear
        slide.remove()
        slide = undefined
        tracking = -1
        if (sell && id) {
          hide()
          sellHeld?.(id)
        }
        return
      }
      if (e.isPrimary && !pinned) hide()
    },
    opts,
  )
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (e.isPrimary && !(pinned && e.target instanceof Node && tip.contains(e.target))) hide()
    },
    opts,
  )
  // Mouse cards stay click-through so a scrollable tooltip never blocks
  // pressing its source gem. Forward the wheel while over that source.
  root.addEventListener(
    'wheel',
    (e) => {
      if (!source || pinned || !tip.hasAttribute('data-scroll') || e.ctrlKey) return
      if (!(e.target instanceof Node) || !source.contains(e.target)) return
      e.preventDefault()
      const scale = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? tip.clientHeight : 1
      tip.scrollTop += e.deltaY * scale
    },
    { ...opts, passive: false },
  )
  // Capturing blur here also catches a previously focused button losing focus
  // on the first touch, which would clear the newly scheduled hold timer.
  window.addEventListener('blur', hide, { signal })
  document.addEventListener('visibilitychange', hide, { signal })
  window.addEventListener('resize', hide, opts)
  window.addEventListener(
    'scroll',
    (e) => {
      if (e.target !== tip) hide()
    },
    opts,
  )
  signal.addEventListener('abort', hide)
  return hide
}

// Capture the source before the transaction; start flight only after the destination exists.
export function flight(app: HTMLElement, id: number, zone: 'bench' | 'bag' | 'slots', speed: number) {
  const source = app.querySelector<HTMLElement>(
    `[data-prize="${id}"],[data-zone="bag"][data-id="${id}"],[data-zone="slots"][data-id="${id}"]`,
  )
  if (!source || speed === 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const from = viewport().rect(source.getBoundingClientRect())
  const ghost = source.cloneNode(true) as HTMLElement
  return () => {
    const dest = app.querySelector<HTMLElement>(
      zone === 'bench' ? '[data-zone="bench"]' : `[data-zone="${zone}"][data-id="${id}"]`,
    )
    if (!dest || !ghost.animate) return
    const to = viewport().rect(dest.getBoundingClientRect()),
      dx = to.left + to.width / 2 - from.left - from.width / 2,
      dy = to.top + to.height / 2 - from.top - from.height / 2
    ghost.className = 'flight ' + Array.from(ghost.classList).find((c) => /^q\d$/.test(c))
    ghost.inert = true
    ghost.removeAttribute('data-do')
    Object.assign(ghost.style, {
      left: from.left + 'px',
      top: from.top + 'px',
      width: from.width + 'px',
      height: from.height + 'px',
    })
    app.closest('.garden')?.append(ghost)
    const duration = 360
    const animation = ghost.animate(
      [
        { transform: 'translate(0,0)' },
        { transform: `translate(${dx * 0.48}px,${dy * 0.5 - 47}px) scale(1.14)`, offset: 0.45 },
        { transform: `translate(${dx}px,${dy}px) scale(.72)` },
      ],
      { duration, easing: 'cubic-bezier(.25,.65,.4,1)' },
    )
    animation.finished.then(
      () => ghost.remove(),
      () => ghost.remove(),
    )
    if (zone === 'bench' && dest.dataset.id !== String(id)) {
      dest.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }],
        { duration: 200, delay: duration - 80 },
      )
      return
    }
    dest.animate(
      [
        { opacity: 0.22 },
        { opacity: 0.22, offset: 0.7 },
        { opacity: 1, filter: 'brightness(1.9)', offset: 0.9 },
        { opacity: 1, filter: 'brightness(1)' },
      ],
      duration + 110,
    )
  }
}
