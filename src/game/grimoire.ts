import { chapters, leaf, leafCount, selected, turn, visibleEntries, type Reading } from './codex-data.ts'
import { woodcut, type Prints } from './codex-art.ts'
import { binding, height, width } from './bookbinding.ts'
import { controls, plates, typeset } from './codex-pages.ts'
import { curl, turnMs } from './page-turn.ts'
import { viewport } from './viewport.ts'

export function openGrimoire(host: HTMLElement, still: boolean, rustle: () => void) {
  host.innerHTML = `<div class="book-space"><section class="garden-book" aria-label="庭园图鉴">
 <canvas aria-hidden="true"></canvas><div class="book-links"></div>
 <span class="book-description" role="status" aria-live="polite" aria-atomic="true"></span></section></div>`
  const stage = host.querySelector<HTMLElement>('.garden-book')!
  const canvas = stage.querySelector('canvas')!
  const links = stage.querySelector<HTMLElement>('.book-links')!
  const description = stage.querySelector<HTMLElement>('.book-description')!
  const paper = document.createElement('canvas'),
    fixed = document.createElement('canvas'),
    old = document.createElement('canvas')
  const surface = canvas.getContext('2d', { alpha: false })!
  const sheet = fixed.getContext('2d', { alpha: false })!
  const stop = new AbortController(),
    opts = { signal: stop.signal }
  const quiet = still || matchMedia('(prefers-reduced-motion: reduce)').matches
  const images: Prints = new Map()
  const bookmarks = chapters.map(() => 0)
  let read: Reading = { chapter: 0, index: 0 }
  let flipping = 0,
    started = 0,
    frame = 0,
    painted = -Infinity,
    dirty = true
  function request() {
    if (!stop.signal.aborted && !frame && !document.hidden) frame = requestAnimationFrame(render)
  }
  function render(now: number) {
    frame = 0
    if (stop.signal.aborted || document.hidden) return
    if (dirty || flipping || now - painted >= 38) {
      painted = now
      dirty = false
      const paintNew = () => {
        surface.drawImage(fixed, 0, 0, width, height)
        plates(surface, read, images, quiet ? 0 : now / 1000)
      }
      paintNew()
      if (flipping) {
        const progress = (now - started) / turnMs
        curl(surface, old, progress, flipping, paintNew)
        if (progress >= 1) flipping = 0
      }
    }
    if (flipping || (!quiet && read.chapter < 2)) request()
  }
  function redraw() {
    sheet.drawImage(paper, 0, 0, width, height)
    typeset(sheet, read)
    dirty = true
    request()
  }
  function layout() {
    const ratio = Math.min(1.6, Math.max(1, (stage.clientWidth * window.devicePixelRatio) / width))
    if (canvas.width === Math.round(width * ratio) && canvas.height === Math.round(height * ratio)) return
    for (const c of [paper, canvas, fixed, old]) {
      c.width = Math.round(width * ratio)
      c.height = Math.round(height * ratio)
      if (c !== old) c.getContext('2d')!.setTransform(c.width / width, 0, 0, c.height / height, 0, 0)
    }
    flipping = 0
    binding(paper.getContext('2d')!)
    redraw()
  }
  function populate() {
    const target = (document.activeElement as HTMLElement | null)?.dataset.book
    const buttons = controls(read).map((c) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', c.label)
      if (c.action === 'home') button.dataset.do = 'home'
      else button.dataset.book = c.action
      if (c.active !== undefined) button.setAttribute('aria-pressed', String(c.active))
      button.disabled = !!c.disabled
      button.style.cssText = `left:${(100 * c.x) / width}%;top:${(100 * c.y) / height}%;width:${(100 * c.w) / width}%;height:${(100 * c.h) / height}%`
      return button
    })
    links.replaceChildren(...buttons)
    if (target) {
      const focus =
        buttons.find((b) => b.dataset.book === target && !b.disabled) ??
        buttons.find((b) => b.dataset.book === 'i' + read.index)
      focus?.focus({ preventScroll: true })
    }
    const f = selected(read)
    description.textContent = [
      chapters[read.chapter] + '图鉴',
      `第 ${leaf(read) + 1} 页，共 ${leafCount(read)} 页`,
      f.name,
      f.tag,
      ...f.facts,
      f.caption,
      f.text,
      f.note,
    ].join('，')
    // A flipped page is already captured in old. Retain only the visible SVGs.
    const entries = visibleEntries(read)
    for (const entry of images.keys()) if (!entries.includes(entry)) images.delete(entry)
    for (const entry of entries) {
      if (images.has(entry)) continue
      const source = woodcut(entry)
      if (!source) continue
      const img = new Image()
      img.onload = () => {
        if (stop.signal.aborted || !visibleEntries(read).includes(entry)) return
        images.set(entry, img)
        dirty = true
        request()
      }
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source)
    }
  }
  function browse(next: Reading) {
    if (read.chapter === next.chapter && read.index === next.index) return
    const change = next.chapter - read.chapter || leaf(next) - leaf(read)
    if (change) {
      rustle()
      if (!quiet) {
        old.getContext('2d')!.drawImage(canvas, 0, 0)
        flipping = Math.sign(change)
        started = performance.now()
      }
    } else flipping = 0
    read = next
    bookmarks[next.chapter] = next.index
    populate()
    redraw()
  }
  let swallow = false
  links.addEventListener(
    'click',
    (e) => {
      if (swallow && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      const action = (e.target as HTMLElement).dataset.book
      if (!action) return
      if (action === 'prev' || action === 'next') return browse(turn(read, action === 'prev' ? -1 : 1))
      const id = Number(action.slice(1))
      browse(action[0] === 'c' ? { chapter: id, index: bookmarks[id]! } : { chapter: read.chapter, index: id })
    },
    opts,
  )
  let down: { x: number; y: number; pointer: number } | undefined
  stage.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      swallow = false
      down = { ...viewport().point(e.clientX, e.clientY), pointer: e.pointerId }
    },
    opts,
  )
  stage.addEventListener(
    'pointercancel',
    () => {
      down = undefined
    },
    opts,
  )
  stage.addEventListener(
    'pointerup',
    (e) => {
      if (!down || e.pointerId !== down.pointer) return
      const p = viewport().point(e.clientX, e.clientY),
        dx = p.x - down.x,
        dy = p.y - down.y
      down = undefined
      if (Math.abs(dx) < Math.max(32, stage.clientWidth * 0.065) || Math.abs(dx) < Math.abs(dy) * 1.6) return
      swallow = true
      browse(turn(read, dx < 0 ? 1 : -1))
    },
    opts,
  )
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        browse(turn(read, ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 1))
      }
    },
    opts,
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      dirty = true
      request()
    },
    opts,
  )
  const resize = new ResizeObserver(layout)
  resize.observe(stage)
  populate()
  layout()
  void document.fonts.ready.then(() => {
    if (!stop.signal.aborted) redraw()
  })
  return () => {
    stop.abort()
    cancelAnimationFrame(frame)
    resize.disconnect()
    images.clear()
    for (const c of [paper, canvas, fixed, old]) c.width = c.height = 0
  }
}
