import { moved, viewport } from './viewport.ts'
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
  drop: (id: number, zone: Place | 'trash', index: number, fromBench: boolean) => void,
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
      const el = (e.target as Element).closest<HTMLElement>('[data-zone],[data-prize]')
      if (!allowed() || e.button !== 0 || !el || !Number(el.dataset.id)) return
      drag = { pointer: e.pointerId, source: el, startX: e.clientX, startY: e.clientY }
      el.setPointerCapture(e.pointerId)
    },
    opts,
  )
  const under = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)
    return (
      el?.closest<HTMLElement>('[data-zone]') ??
      el?.closest('.forgebox')?.querySelector<HTMLElement>('[data-zone="bench"]') ??
      undefined
    )
  }
  app.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.pointer) return
      if (!drag.ghost) {
        if (!moved(e.pointerType, e.clientX - drag.startX, e.clientY - drag.startY)) return
        const ghost = (drag.ghost = drag.source.cloneNode(true) as HTMLElement)
        ghost.classList.add('ghost')
        if (e.pointerType === 'touch') ghost.classList.add('lift')
        ghost.classList.remove('fall')
        ghost.inert = true
        ghost.removeAttribute('data-zone')
        const w = drag.source.offsetWidth
        ghost.style.width = ghost.style.height = w + 'px'
        app.querySelector('.station')!.append(ghost)
        drag.source.classList.add('held-gem')
        suppress = true
      }
      const point = viewport().point(e.clientX, e.clientY)
      drag.ghost.style.left = point.x + 'px'
      drag.ghost.style.top =
        point.y + (drag.ghost.classList.contains('lift') ? (point.y < 66 ? 52 : -28) : 0) + 'px'
      const hit = under(e)
      if (drag.target !== hit) {
        drag.target?.classList.remove('drop-here')
        drag.target = hit
        hit?.classList.add('drop-here')
      }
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
          target.dataset.zone as Place | 'trash',
          Number(target.dataset.index),
          src.dataset.zone === 'bench',
        )
    },
    opts,
  )
  app.addEventListener(
    'click',
    (e) => {
      if (suppress && (e.detail || ('pointerType' in e && e.pointerType))) {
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
