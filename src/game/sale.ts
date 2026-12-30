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
