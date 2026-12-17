import { build, find, gears, label, rarities, routes, types, reelNames, statsFor } from './state.ts'
import type { Run } from './state.ts'
import { gearArt, icon } from './station.ts'
import { terms, stats } from './pages.ts'
import { qualityOf } from './inventory.ts'
import { refund } from './prep.ts'

const descriptions = [
  '直线火球，命中第一个敌人并点燃。',
  '双冰球环绕，两次命中可冻结。',
  '近程瞬发激光，有概率麻痹。',
  '毒瓶出手时预判落点，留下持续伤害毒池。',
  '风刃自动追踪、减速并击退小怪。',
  '朝正面扇区穿刺，侵蚀使目标易伤。',
  '可代替任意元素，三枚万能不能独立中奖。',
  '污染符号，无法中奖。',
  '污染符号，无法中奖。',
]

export function facts(s: Run | undefined, data: DOMStringMap) {
  const id = data.gear
  if (id && gears[id]) {
    const item = gears[id]!,
      owned = s?.owned.find((o) => o.id === id)
    return `<strong>${gearArt(id)}${item.name}</strong><p>${item.desc}</p><small>唯一 · ${owned ? '已装备 · 售出返 ' + refund(owned.paid) + ' 券' : '售价 ' + item.price + ' 券'}</small>`
  }
  if (data.type !== undefined) {
    const t = Number(data.type)
    return `<strong>${icon(t)}${types[t] ?? reelNames[t]}</strong><p>${descriptions[t]}</p>${t < 6 ? '<small>初始攻击 ' + statsFor(t)[0] + ' · 间隔 ' + statsFor(t)[1] + 's</small>' : ''}`
  }
  if (!s) return ''
  const g = find(s, Number(data.prize ?? data.id))
  if (!g) return ''
  const q = qualityOf(g),
    b = build(s, g),
    on = s.slots.includes(g)
  const action = data.prize
    ? '左键入库 · 右键合成'
    : data.zone === 'bench'
      ? '点击撤回'
      : data.zone
        ? (on ? '左键卸下' : '左键上阵') + (g.l < 4 ? ' · 右键合成' : '')
        : ''
  const desc = g.route >= 0 ? routes[g.t * 4 + g.route]![g.l === 4 ? 3 : 2] : descriptions[g.t]
  return `<strong class="q${q}">${icon(g.t)}${label(g)} <span>${rarities[q]}${q && g.l < 4 ? ' · 抵两份' : ''}${g.lock ? ' · 锁' : ''}</span></strong>
 <p>${desc}</p><small>基础 · ${stats(g)}</small>
 ${on ? `<p>实战 · ${(b.base * (1 + b.damage)).toFixed(1)} 伤害 / ${b.interval.toFixed(2)}s · 暴击 ${Math.min(100, Math.round(b.crit * 100))}%</p>` : ''}
 <p class="affixes">${terms(g)}</p>${action ? '<small class="mouse-only">' + action + '</small>' : ''}`
}

export function attachInspect(
  root: HTMLElement,
  signal: AbortSignal,
  current: () => Run | undefined,
  stage: (id: number) => void,
  stageTouch = () => false,
) {
  const tip = document.createElement('aside')
  tip.className = 'inspect'
  tip.role = 'tooltip'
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
  function hide() {
    window.clearTimeout(timer)
    tip.remove()
    source = null
  }
  function show(el: HTMLElement) {
    if (!el.isConnected || source === el) return
    hide()
    const html = facts(current(), el.dataset)
    if (!html) return
    source = el
    tip.innerHTML = html
    ;(el.closest('dialog') ?? root).append(tip)
    const r = el.getBoundingClientRect(),
      w = tip.offsetWidth,
      h = tip.offsetHeight
    const right = r.right + 10 + w < innerWidth
    const left = r.left - w - 10 > 0
    tip.style.left =
      Math.max(6, Math.min(innerWidth - w - 6, right ? r.right + 10 : left ? r.left - w - 10 : r.left)) +
      'px'
    const y =
      left || right ? (r.top + r.bottom - h) / 2 : r.top > h + 10 ? r.top - h - 10 : r.bottom + 10
    tip.style.top = Math.max(6, Math.min(innerHeight - h - 6, y)) + 'px'
  }
  // Suppress the native menu across the entire game, including the letterbox and modals.
  window.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
  root.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse' || e.buttons) return
      const el = target(e)
      if (el) show(el)
    },
    opts,
  )
  root.addEventListener(
    'pointerout',
    (e) => {
      if (source && !(e.relatedTarget instanceof Node && source.contains(e.relatedTarget))) hide()
    },
    opts,
  )
  root.addEventListener(
    'focusin',
    (e) => {
      const el = target(e)
      if (el && el.matches(':focus-visible')) show(el)
    },
    opts,
  )
  root.addEventListener('focusout', hide, opts)
  let startX = 0,
    startY = 0
  root.addEventListener(
    'pointerdown',
    (e) => {
      hide()
      if (!e.isPrimary) return
      suppress = false
      const el = target(e)
      if (!el) return
      const quick = el.matches('[data-prize],[data-zone="bag"],[data-zone="slots"]')
      if (e.button === 2 && quick) {
        e.preventDefault()
        stage(Number(el.dataset.prize ?? el.dataset.id))
        return
      }
      if (e.pointerType === 'mouse' || el.closest('.field')) return
      startX = e.clientX
      startY = e.clientY
      timer = window.setTimeout(() => {
        if (!el.isConnected) return
        suppress = true
        if (
          el.dataset.prize ||
          (stageTouch() && ['bag', 'slots'].includes(el.dataset.zone ?? ''))
        )
          stage(Number(el.dataset.prize ?? el.dataset.id))
        else show(el)
      }, 480)
    },
    opts,
  )
  root.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) hide()
    },
    opts,
  )
  root.addEventListener(
    'click',
    (e) => {
      hide()
      if (suppress && e.detail) {
        suppress = false
        e.preventDefault()
        e.stopPropagation()
      }
    },
    opts,
  )
  window.addEventListener('pointerup', hide, opts)
  window.addEventListener('pointercancel', hide, opts)
  window.addEventListener('blur', hide, opts)
  window.addEventListener('resize', hide, opts)
  window.addEventListener('scroll', hide, opts)
  signal.addEventListener('abort', hide)
  return hide
}

// Capture the source before the transaction; start flight only after the destination exists.
export function flight(app: HTMLElement, id: number, zone: 'bench' | 'bag', speed: number) {
  const source = app.querySelector<HTMLElement>(
    `[data-prize="${id}"],[data-zone="bag"][data-id="${id}"],[data-zone="slots"][data-id="${id}"]`,
  )
  if (!source || speed === 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const from = source.getBoundingClientRect()
  const ghost = source.cloneNode(true) as HTMLElement
  return () => {
    const dest = app.querySelector<HTMLElement>(`[data-zone="${zone}"][data-id="${id}"]`)
    if (!dest || !ghost.animate) return
    const to = dest.getBoundingClientRect(),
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
    document.body.append(ghost)
    const duration = speed === 1 ? 190 : 360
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
