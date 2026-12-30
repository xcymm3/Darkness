import { starCoin } from './coins.ts'
import { viewport } from './viewport.ts'

// Capture the origin before committing. A failed write must never play the reward.
export function saleFlight(app: HTMLElement, id: string, credit: number) {
  const at = (selector: string) => {
    const el = app.querySelector(selector)
    if (!el) return
    const r = viewport().rect(el.getBoundingClientRect())
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  const from = at(`.gear-cell [data-gear="${id}"]`)
  return () => {
    const to = at('.purse .insignia')
    if (!from || !to) return
    const burst = document.createElement('div')
    burst.className = 'sale-burst'
    burst.ariaHidden = 'true'
    burst.style.cssText = `left:${from.x}px;top:${from.y}px;--dx:${to.x - from.x}px;--dy:${to.y - from.y}px`
    burst.innerHTML = `<b>+${credit}</b>` +
      Array.from({ length: 8 }, (_, i) => `<i style="--angle:${i * 45 + 12}deg"></i>`).join('') +
      (credit ? [0, 1, 2].map(i => `<span style="--trail:${i}">${starCoin}</span>`).join('') : '')
    app.append(burst)
    window.setTimeout(() => burst.remove(), 1000)
  }
}

// The target lives above the held item in landscape space, even on a rotated phone.
export function slideTarget(root: HTMLElement, source: HTMLElement, credit: number) {
  const r = viewport().rect(source.getBoundingClientRect())
  const target = document.createElement('div')
  target.className = 'sale-slide'
  target.style.left = r.left + r.width / 2 + 'px'
  target.style.top = r.top - 16 + 'px'
  target.innerHTML = `<b>上滑出售</b>${starCoin}+${credit}`
  root.append(target)
  return {
    remove: () => target.remove(),
    inside(e: PointerEvent) {
      const box = target.getBoundingClientRect()
      const inside = source.isConnected && e.clientX >= box.left && e.clientX <= box.right &&
        e.clientY >= box.top && e.clientY <= box.bottom
      target.classList.toggle('armed', inside)
      target.firstElementChild!.textContent = inside ? '松手出售' : '上滑出售'
      return inside
    },
  }
}
