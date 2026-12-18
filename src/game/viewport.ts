// CSS rotates the game clockwise when the host stays portrait. Hit tests still use client coordinates.
export function landscape(width: number, height: number) {
  const rotated = width <= height
  const point = (x: number, y: number) => (rotated ? { x: y, y: width - x } : { x, y })
  return {
    width: Math.max(width, height),
    height: Math.min(width, height),
    point,
    rect(r: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>) {
      const { x: left, y: top } = point(r.left + (rotated ? r.width : 0), r.top)
      const w = rotated ? r.height : r.width,
        h = rotated ? r.width : r.height
      return { left, top, width: w, height: h, right: left + w, bottom: top + h }
    },
  }
}

export const viewport = () => landscape(window.innerWidth, window.innerHeight)

export const HOLD_MS = 480
export function moved(type: string, dx: number, dy: number) {
  return Math.hypot(dx, dy) >= (type === 'mouse' ? 6 : 10)
}

export function holdAction(prize: boolean, tutorialMain: boolean, zone?: string) {
  return prize || (tutorialMain && (zone === 'bag' || zone === 'slots')) ? 'stage' : 'inspect'
}

type WebKitDocument = Document & {
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element
  webkitExitFullscreen?: () => void
}
function active(d: WebKitDocument) {
  return d.fullscreenElement || d.webkitFullscreenElement
}
export function fullscreenButton(cls = '') {
  if (typeof document === 'undefined') return ''
  const d: WebKitDocument = document
  if (!d.fullscreenEnabled && !d.webkitFullscreenEnabled) return ''
  return `<button class="${cls}" data-do="fullscreen">${active(d) ? '退出全屏' : '全屏'}</button>`
}
export function watchFullscreen(root: HTMLElement, signal: AbortSignal) {
  const update = () => {
    const full = active(document)
    if (!full) {
      try {
        screen.orientation?.unlock?.()
      } catch {
        /* sandboxed host */
      }
    }
    for (const el of root.querySelectorAll('[data-do="fullscreen"]'))
      el.textContent = full ? '退出全屏' : '全屏'
  }
  document.addEventListener('fullscreenchange', update, { signal })
  document.addEventListener('webkitfullscreenchange', update, { signal })
}
export async function toggleFullscreen() {
  const d: WebKitDocument = document
  if (active(d)) {
    if (d.exitFullscreen) await d.exitFullscreen()
    else d.webkitExitFullscreen?.()
    return
  }
  const el = d.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }
  if (el.requestFullscreen) await el.requestFullscreen()
  else el.webkitRequestFullscreen?.()
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (mode: 'landscape') => Promise<void>
  }
  // Fullscreen and orientation permissions are independent in embedded browsers.
  try {
    await orientation?.lock?.('landscape')
  } catch {
    /* keep the CSS fallback */
  }
}
