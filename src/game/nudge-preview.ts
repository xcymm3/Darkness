import { cardMark } from './eclipse-art.ts'
import { gem } from './icons.ts'
import { nudgeCost, nudgePreview, nudgeRefund } from './prep.ts'
import type { Run } from './state.ts'

function segment(line: number[], kind: 'possible' | 'certain') {
  const from = line[0]!,
    to = line[2]!
  return `<line class="${kind}" x1="${50 + (from % 3) * 100}" y1="${50 + Math.floor(from / 3) * 100}" x2="${50 + (to % 3) * 100}" y2="${50 + Math.floor(to / 3) * 100}"/>`
}

// The outgoing card slides out of view. Keep the actual strip and last-win animation intact.
export function nudgeArtwork(s: Run, column: number, touch: boolean, up = false) {
  const { board, certain, possible } = nudgePreview(s, column, up)
  const shifted = [board[column]!, board[column + 3]!, board[column + 6]!]
  const faces = (up ? [s.board[column]!, ...shifted] : [...shifted,s.board[column + 6]!])
    .map((t) =>
      t < 0
        ? '<div class="symbol"><span class="card-face mystery"><i></i><b>?</b></span></div>'
        : `<div class="symbol" data-type="${t}"><span class="card-face"><i></i>${cardMark(t) || gem(t, 'insignia')}</span></div>`,
    )
    .join('')
  const lines =
    possible.map((l) => segment(l, 'possible')).join('') + certain.map((l) => segment(l, 'certain')).join('')
  const legend = lines
    ? `<span class="certain">确定 ${certain.length}</span><span class="possible">可能 ${possible.length}</span>`
    : '本列无中奖线'
  const fee = nudgeCost(s)
  return {
    strip: `<div class="nudge-forecast${up?' rising':''}" aria-hidden="true"><div>${faces}</div></div>`,
    paths: `<svg class="win-lines nudge-lines" aria-hidden="true" viewBox="0 0 300 300" preserveAspectRatio="none">${lines}</svg>`,
    hint: `<div class="nudge-hint" role="status"><div>${legend}</div><div>${fee ? fee + ' 金' : '全返 ' + nudgeRefund(s) + ' 金'} · ${touch ? '松手微调，移开取消' : up ? '向上微调一格' : '向下微调一格'}</div></div>`,
  }
}

export function installNudgePreview(
  app: HTMLElement,
  getRun: () => Run | null,
  activate: (column: number, up: boolean) => void,
  signal: AbortSignal,
) {
  let active: { button: HTMLButtonElement; run: Run; column: number; pointer: number | null } | undefined
  let suppressClick = false
  const clear = () => {
    if (!active) return
    active.button.classList.remove('previewing')
    app.querySelectorAll('.nudge-forecast,.nudge-lines,.nudge-hint').forEach((node) => node.remove())
    active = undefined
  }
  const buttonAt = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLButtonElement>('button.nudge[data-do]') : null

  function show(button: HTMLButtonElement, pointer: number | null) {
    if (active?.button === button && active.pointer === pointer) return
    clear()
    const run = getRun()
    const column = Number(button.dataset.do?.split(' ')[1])
    const grid = button.closest('.window')
    const casing = grid?.closest('.casing')
    const reel = grid?.querySelectorAll('.reel')[column]
    if (!grid || !casing || !reel || button.disabled || button.closest('.rolling')) return
    if (!run || run.phase !== 'prep' || !run.spins || run.board.length !== 9) return
    const art = nudgeArtwork(run, column, pointer !== null, button.classList.contains('upward'))
    reel.insertAdjacentHTML('beforeend', art.strip)
    grid.insertAdjacentHTML('beforeend', art.paths)
    casing.insertAdjacentHTML('beforeend', art.hint)
    button.classList.add('previewing')
    active = { button, run, column, pointer }
  }

  const capture = { signal, capture: true }
  app.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse' || e.buttons || active?.pointer != null) return
      const button = buttonAt(e.target)
      if (button) show(button, null)
    },
    { signal },
  )
  app.addEventListener(
    'pointerout',
    (e) => {
      if (
        active?.pointer === null &&
        buttonAt(e.target) === active.button &&
        buttonAt(e.relatedTarget) !== active.button
      )
        clear()
    },
    { signal },
  )
  app.addEventListener(
    'focusin',
    (e) => {
      const button = buttonAt(e.target)
      if (active?.pointer == null && button?.matches(':focus-visible')) show(button, null)
    },
    { signal },
  )
  app.addEventListener(
    'focusout',
    (e) => {
      if (active?.pointer === null && e.target === active.button) clear()
    },
    { signal },
  )

  // Keep native scrolling and implicit touch capture. Hit-test the actual viewport,
  // including the CSS rotation used by portrait browsers.
  const inside = (e: PointerEvent) =>
    buttonAt(document.elementFromPoint(e.clientX, e.clientY)) === active?.button
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return clear()
      suppressClick = false
      if (e.pointerType === 'mouse' || e.button !== 0) return
      const button = buttonAt(e.target)
      if (!button || !app.contains(button)) return clear()
      show(button, e.pointerId)
      suppressClick = active?.pointer === e.pointerId
    },
    capture,
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (active?.pointer === e.pointerId && !inside(e)) clear()
    },
    capture,
  )
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!active || active.pointer !== e.pointerId) return
      const { button, column, run } = active
      const valid = !button.disabled && app.contains(button) && getRun() === run && inside(e)
      clear()
      if (valid) activate(column, button.classList.contains('upward'))
    },
    capture,
  )
  const cancel = (e: PointerEvent) => {
    if (active?.pointer === e.pointerId) clear()
  }
  window.addEventListener('pointercancel', cancel, capture)
  window.addEventListener('lostpointercapture', cancel, capture)
  // The synthetic click can land on a different control after a redraw.
  // Keyboard activation has no pointer and must keep its normal click path.
  app.addEventListener(
    'click',
    (e) => {
      if (!suppressClick || (!e.detail && !('pointerType' in e && e.pointerType))) return
      suppressClick = false
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    capture,
  )
  window.addEventListener('scroll', clear, capture)
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('resize', clear, { signal })
  window.addEventListener('pagehide', clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })
  signal.addEventListener('abort', clear, { once: true })
  return clear
}
