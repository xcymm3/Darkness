import { progress, yieldXP, qualityRates, schools } from './growth.ts'
import { moved, holdAction, HOLD_MS, viewport } from './viewport.ts'
import { build, crownStacks, familiarBonus, find, gears, label, rarities, reelNames } from './state.ts'
import type { Run } from './state.ts'
import { gearArt, icon } from './station.ts'
import { description, terms, stats } from './pages.ts'
import { qualityOf } from './inventory.ts'
import { cashback, refund, price } from './prep.ts'

const descriptions = [
  '直线火球，命中第一个敌人并点燃。',
  '双冰球环绕，两次命中可冻结。',
  '近程瞬发激光，有概率麻痹。',
  '毒瓶出手时预判落点，留下持续伤害毒池。',
  '风刃自动追踪、减速并击退小怪。',
  '召唤黑猫发射暗影弹，侵蚀使目标易伤。',
  '可代替任意元素，三枚万能不能独立中奖。',
  '污染符号，无法中奖。',
  '污染符号，无法中奖。',
]

export function facts(s: Run | undefined, data: DOMStringMap) {
  const id = data.gear
  if (id && gears[id]) {
    const item = gears[id]!,
      owned = s?.owned.find((o) => o.id === id)
    const stacks = s && owned && id === 'B7' ? crownStacks(s) : undefined
    let effect =
      stacks === undefined ? '' : '<p>当前伤害 +' + stacks * 2 + '%　暴伤 +' + stacks * 10 + '%</p>'
    if (s && id === 'F6') {
      const { count, percent } = familiarBonus(s)
      effect = `<p>上阵召唤物 ${count} 只 · ${owned ? '当前' : '购入后'}伤害 +${percent}%</p>`
    }
    const cost = s ? price(s, id) : item.price
    const rebate = s && !owned ? cashback(s, cost) : 0
    const offer = rebate
      ? `首购需 ${cost} 金 · 立即返 ${rebate} 金 · 实付 ${cost - rebate} 金`
      : '售价 ' + cost + ' 金'
    return `<strong>${gearArt(id)}${item.name}</strong><p>${item.desc}</p>${effect}<small>唯一 · ${owned ? '实付 ' + owned.paid + ' 金 · 售出返 ' + refund(owned.paid, s) + ' 金' : offer}</small>`
  }
  if (data.type !== undefined) {
    const t = Number(data.type)
    const variants = schools[t]
    const details = variants
      ? variants
          .map(
            ({ base }, i) =>
              `<span class="trait q${i}">${rarities[i]} · ${base.name}　${qualityRates[i]}%</span>`,
          )
          .join('<br>')
      : descriptions[t]
    return `<strong>${icon(t)}${reelNames[t]}${variants ? '系 · 中奖形态' : ''}</strong><p>${details}</p>`
  }
  if (!s) return ''
  const g = find(s, Number(data.prize ?? data.id))
  if (!g) return ''
  const q = qualityOf(g),
    b = build(s, g),
    on = s.slots.includes(g)
  const action = data.prize
    ? '左键入库 · 右键吞噬'
    : data.zone === 'bench'
      ? '点击撤回'
      : data.zone
        ? (on ? '左键卸下' : '左键上阵') + ' · 右键吞噬'
        : ''
  const desc = description(g, descriptions[g.t]!)
  return `<strong class="q${q}">${icon(g)}${label(g)} <span>${rarities[q]}${g.lock ? ' · 锁' : ''}</span></strong>
 <p>${desc}</p><small>${progress(g)} · 作材料 +${yieldXP(g)} 经验</small><small>基础 · ${stats(g)}</small>
 ${on ? `<p>实战 · ${(b.base * (1 + b.damage)).toFixed(1)} 伤害 / ${b.interval.toFixed(2)}s · 暴击 ${Math.min(100, Math.round(b.crit * 100))}%</p>` : ''}
 <p class="affixes">${terms(g)}</p>${action ? '<small class="mouse-only">' + action + '</small>' : ''}`
}

export function placeTip(root: HTMLElement, el: HTMLElement, tip: HTMLElement) {
  ;(el.closest('dialog') ?? root).append(tip)
  const view = viewport(),
    { width: innerWidth, height: innerHeight } = view,
    r = view.rect(el.getBoundingClientRect()),
    w = tip.offsetWidth,
    h = tip.offsetHeight
  const right = r.right + 10 + w < innerWidth
  const left = r.left - w - 10 > 0
  tip.style.left =
    Math.max(6, Math.min(innerWidth - w - 6, right ? r.right + 10 : left ? r.left - w - 10 : r.left)) + 'px'
  const y = left || right ? (r.top + r.bottom - h) / 2 : r.top > h + 10 ? r.top - h - 10 : r.bottom + 10
  tip.style.top = Math.max(6, Math.min(innerHeight - h - 6, y)) + 'px'
  const dialog = el.closest('dialog')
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
export function attachInspect(
  root: HTMLElement,
  signal: AbortSignal,
  current: () => Run | undefined,
  stage: (id: number) => void,
  stageTouch = () => false,
  cancelDrag: () => void = () => {},
  guideInspect?: (el: HTMLElement) => boolean,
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
  let tracking = -1
  let pinnedGear = false
  function hide() {
    tracking = -1
    pinnedGear = false
    window.clearTimeout(timer)
    tip.remove()
    source = null
  }
  function show(el: HTMLElement) {
    if (!el.isConnected || source === el || guideInspect?.(el)) return
    hide()
    const html = facts(current(), el.dataset)
    if (!html) return
    source = el
    tip.innerHTML = html
    placeTip(root, el, tip)
  }
  // Suppress the native menu across the entire game, including the letterbox and modals.
  window.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
  root.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse' || e.buttons || tracking !== -1 || pinnedGear) return
      const el = target(e)
      if (el) show(el)
    },
    opts,
  )
  root.addEventListener(
    'pointerout',
    (e) => {
      if (e.pointerType !== 'mouse' || pinnedGear) return
      if (source && !(e.relatedTarget instanceof Node && source.contains(e.relatedTarget))) hide()
    },
    opts,
  )
  root.addEventListener(
    'focusin',
    (e) => {
      if (tracking !== -1 || pinnedGear) return
      const el = target(e)
      if (el && el.matches(':focus-visible')) show(el)
    },
    opts,
  )
  root.addEventListener(
    'focusout',
    () => {
      if (source && !pinnedGear) hide()
    },
    opts,
  )
  let startX = 0,
    startY = 0
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      hide()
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
      tracking = e.pointerId
      startX = e.clientX
      startY = e.clientY
      timer = window.setTimeout(() => {
        if (!el.isConnected) return
        suppress = true
        cancelDrag()
        if (holdAction(!!el.dataset.prize, stageTouch(), el.dataset.zone) === 'stage')
          stage(Number(el.dataset.prize ?? el.dataset.id))
        else {
          show(el)
          // Touch release produces pointerout and often a synthetic click.
          // Leave the price readable until the next press, even in a rotated webview.
          pinnedGear = source === el && !!el.dataset.gear
        }
      }, HOLD_MS)
    },
    opts,
  )
  root.addEventListener(
    'pointermove',
    (e) => {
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
      hide()
    },
    opts,
  )
  root.addEventListener(
    'keydown',
    () => {
      suppress = false
      if (pinnedGear) hide()
    },
    opts,
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      if (e.isPrimary && !pinnedGear) hide()
    },
    opts,
  )
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (e.isPrimary) hide()
    },
    opts,
  )
  // Capturing blur here also catches a previously focused button losing focus
  // on the first touch, which would clear the newly scheduled hold timer.
  window.addEventListener('blur', hide, { signal })
  window.addEventListener('resize', hide, opts)
  window.addEventListener('scroll', hide, opts)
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
    const dest = app.querySelector<HTMLElement>(`[data-zone="${zone}"][data-id="${id}"]`)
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
