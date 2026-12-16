import type { Place } from './inventory.ts'

type Pending = {
  pointer: number
  startX: number
  startY: number
  source: HTMLElement
  ghost?: HTMLElement
  target?: HTMLElement | undefined
}

// Capture keeps the pointer stream alive when a touch leaves the small grid.
export function attachDrag(
  app: HTMLElement,
  signal: AbortSignal,
  allowed: () => boolean,
  drop: (id: number, zone: Place, index: number, fromBench: boolean) => void,
) {
  let drag: Pending | undefined
  const opts = { signal }
  let suppress = false
  function cancel() {
    drag?.ghost?.remove()
    drag?.source.classList.remove('held-gem')
    drag?.target?.classList.remove('drop-here')
    drag = undefined
  }
  app.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      cancel()
      suppress = false
      const el = (e.target as Element).closest<HTMLElement>('[data-zone]')
      if (!allowed() || e.button !== 0 || !el || !Number(el.dataset.id)) return
      drag = { pointer: e.pointerId, source: el, startX: e.clientX, startY: e.clientY }
      el.setPointerCapture(e.pointerId)
    },
    opts,
  )
  const under = (e: PointerEvent) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-zone]') ?? undefined
  app.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.pointer) return
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return
        const ghost = (drag.ghost = drag.source.cloneNode(true) as HTMLElement)
        ghost.classList.add('ghost')
        ghost.inert = true
        ghost.removeAttribute('data-zone')
        const w = drag.source.offsetWidth
        ghost.style.width = ghost.style.height = w + 'px'
        app.querySelector('.station')!.append(ghost)
        drag.source.classList.add('held-gem')
        suppress = true
      }
      drag.ghost.style.left = e.clientX + 'px'
      drag.ghost.style.top = e.clientY + 'px'
      drag.target?.classList.remove('drop-here')
      drag.target = under(e)
      drag.target?.classList.add('drop-here')
    },
    opts,
  )
  app.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || e.pointerId !== drag.pointer) return
      const target = drag.ghost && under(e),
        src = drag.source
      cancel()
      if (target && target !== src && allowed())
        drop(
          Number(src.dataset.id),
          target.dataset.zone as Place,
          Number(target.dataset.index),
          src.dataset.zone === 'bench',
        )
    },
    opts,
  )
  app.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        suppress = false
      }
    },
    { ...opts, capture: true },
  )
  const abort = (e: PointerEvent) => {
    if (drag?.pointer === e.pointerId) cancel()
  }
  app.addEventListener('pointercancel', abort, opts)
  app.addEventListener('lostpointercapture', abort, opts)
  window.addEventListener('blur', cancel, opts)
  signal.addEventListener('abort', cancel)
  return cancel
}

// Keep the long press separate from dragging items already on the bench.
export function attachPrizes(app: HTMLElement, signal: AbortSignal, stage: (id: number) => void) {
  const opts = { signal }
  let timer = 0,
    suppress = false
  const target = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-prize]')
  const cancel = () => clearTimeout(timer)
  app.addEventListener(
    'pointerdown',
    (e) => {
      cancel()
      suppress = false
      const el = target(e)
      if (!el || !e.isPrimary || e.pointerType === 'mouse') return
      timer = window.setTimeout(() => {
        if (!el.isConnected) return
        suppress = true
        stage(Number(el.dataset.prize))
      }, 450)
    },
    opts,
  )
  app.addEventListener(
    'contextmenu',
    (e) => {
      const el = target(e)
      if (!el) return
      e.preventDefault()
      if (suppress) return
      cancel()
      suppress = true
      stage(Number(el.dataset.prize))
    },
    opts,
  )
  app.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        suppress = false
        e.preventDefault()
        e.stopPropagation()
      }
    },
    { ...opts, capture: true },
  )
  window.addEventListener('pointerup', cancel, opts)
  window.addEventListener('pointercancel', cancel, opts)
  window.addEventListener('blur', cancel, opts)
  signal.addEventListener('abort', cancel)
}
