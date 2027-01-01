import { chapters, leaf, leafCount, library, selected, turn, visibleEntries, type Reading } from './codex-data.ts'
import { controls } from './codex-pages.ts'
import { viewport } from './viewport.ts'

// Match the URLs in grimoire.css. Keep only the opening spread warm while
// the player is in the menu. Later chapters still load on demand.
export function preloadBookCover() {
  if (typeof Image === 'undefined') return []
  const urls = [
    new URL('./codex-paper.webp', import.meta.url),
    new URL('./codex-cuts.webp', import.meta.url),
    new URL('./codex-life-0.webp', import.meta.url),
  ]
  return urls.map((url) => {
    const image = new Image()
    image.decoding = 'async'
    image.fetchPriority = 'low'
    image.src = url.href
    // A slow or offline WebView must still enter the menu and the book.
    image.decode?.().catch(() => {})
    return image
  })
}

// Coordinates match the printed frame. No browser canvas, text measurement,
// GPU readback or decoded image is required to enter, navigate or leave the book.
const symbolOffsets = library.map((_, i) => library.slice(1, i).reduce((sum, group) => sum + group.length, 0))
export function bookPanel(read: Reading) {
  const f = selected(read)
  const count = visibleEntries(read).length
  const title = chapters[read.chapter] + '图鉴'
  const number = String(read.index + 1).padStart(3, '0')
  const selectedArt = artwork(read, read.index)
  const tabs: string[] = []
  const grid: string[] = []
  const related: string[] = []
  for (const c of controls(read)) {
    const id = Number(c.action.slice(1))
    let contents = c.label
    const pos = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`
    let style = ''
    let group = grid
    if (c.action === 'home') {
      group = tabs
      contents = '返回'
    } else if (c.action.startsWith('c')) {
      group = tabs
      style = `;--tab:${-id * 200}px`
    } else if (c.action.startsWith('i')) {
      const pic = artwork(read, id)
      const cut = ((pic.dark ? 2 : 0) + Number(c.active)) * 168
      style = `;--frame:${-cut}px`
      contents = pic.figure + `<b>${c.label}</b>`
    } else if (c.action === 'next' || c.action === 'prev') {
      contents = c.action === 'next' ? '下页 ❯' : '❮ 上页'
    } else if (c.action.startsWith('r')) {
      group = related
      contents = `<b>${c.label}</b>`
    }
    const data = c.action === 'home' ? 'data-do="home"' : `data-book="${c.action}"`
    group.push(
      `<button type="button" ${data} aria-label="${c.label}" style="${pos}${style}" ${c.disabled ? 'disabled' : ''} ${c.active === undefined ? '' : 'aria-pressed="' + c.active + '"'}>${contents}</button>`,
    )
  }
  return `<div class="book-tabs">${tabs.join('')}</div>
    <div class="book-index-page"><div class="book-ink">
    <div class="book-title">${title}</div>
    <div class="book-number">${leaf(read) + 1}　/　${leafCount(read)}</div>
    ${count > 6 ? '' : `<div class="book-end" style="top:${count <= 3 ? 396 : 498}px">${chapters[read.chapter]}卷终　·　共 ${library[read.chapter]!.length} 项</div>`}
    ${grid.join('')}</div></div>
    <div class="book-detail-page"><div class="book-ink">
    <div class="book-description" aria-live="polite" aria-atomic="true">
      <div class="book-serial">Nº ${number}　${f.tag}</div>
      <div class="book-plate ${selectedArt.dark ? 'seal' : ''}">${selectedArt.figure}</div>
      <div class="book-subject">${f.name}</div>
      <div class="book-facts"><span>${f.facts[0]}</span>✦<span>${f.facts[1]}</span></div>
      <div class="book-caption">${f.caption}</div>
      <div class="book-body" style="font-size:${f.text.length > 48 ? 24 : 27}px">${f.text}</div>
      ${f.related ? '' : `<div class="book-note">${f.note}</div>`}
    </div>${related.join('')}</div></div>`
}

function artwork(read: Reading, id: number) {
  const item = library[read.chapter]![id]!
  const dark = read.chapter !== 0 || item.art.kind === 'core'
  const mark = item.quality === undefined ? '' : `<i class="book-rank book-rank-${item.quality}"></i>`
  const slot = symbolOffsets[read.chapter]! + id
  const figure =
    read.chapter === 0
      ? `<i class="book-creature life-${leaf(read)}" style="background-position-y:${(id % 9) * 12.5}%;animation-delay:-${(id % 9) * 0.19}s"></i>`
      : `<i class="book-icon${read.chapter === 1 ? ' book-living' : ''}" style="background-position:${(100 * (slot % 12)) / 11}% ${(100 * Math.floor(slot / 12)) / 12}%;animation-delay:-${(id % 9) * 0.3}s"></i>`
  return { dark, figure: `<span aria-hidden="true" class="book-print">${figure}${mark}</span>` }
}

export function openGrimoire(host: HTMLElement, still: boolean, rustle: () => void) {
  host.innerHTML = `<div class="book-space"><section class="garden-book" aria-label="庭园图鉴">
    <div class="book-links"></div></section></div>`
  const stage = host.querySelector<HTMLElement>('.garden-book')!
  const box = stage.parentElement!
  let links = stage.querySelector<HTMLElement>('.book-links')!
  const stop = new AbortController(),
    opts = { signal: stop.signal }
  const quiet = still || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  stage.classList.toggle('book-quiet', quiet)
  const bookmarks = chapters.map(() => 0)
  let read: Reading = { chapter: 0, index: 0 }
  let turning = false
  let queued: Reading | undefined
  let scale = 1
  function layout() {
    scale =
      Math.min((box.clientWidth || host.clientWidth) / 1440, (box.clientHeight || host.clientHeight) / 800) || 1
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`
  }
  function restoreFocus(target: string | undefined) {
    if (target) {
      const buttons = Array.from(links.querySelectorAll<HTMLButtonElement>('button[data-book]'))
      const focus =
        buttons.find((b) => b.dataset.book === target && !b.disabled) ??
        buttons.find((b) => b.dataset.book === 'i' + read.index)
      focus?.focus({ preventScroll: true })
    }
  }
  function step(delta: number) {
    browse(turn(queued ?? read, delta))
  }
  function browse(next: Reading) {
    if (turning) {
      queued = next
      return
    }
    if (next.chapter === read.chapter && next.index === read.index) return
    const direction = next.chapter - read.chapter || leaf(next) - leaf(read)
    read = next
    bookmarks[read.chapter] = read.index
    const focused = document.activeElement as HTMLElement | null
    if (direction) rustle()
    if (!direction || quiet) {
      links.innerHTML = bookPanel(read)
      restoreFocus(focused?.dataset.book)
      return
    }

    // Forward: lift the old detail page, then lay its reverse (the new
    // index) over the old index. The two flat pages stay underneath.
    turning = true
    const incoming = document.createElement('div')
    incoming.className = 'book-links book-incoming'
    incoming.setAttribute('aria-hidden', 'true')
    incoming.setAttribute('inert', '')
    incoming.innerHTML = bookPanel(read)
    const front = links.querySelector<HTMLElement>(direction > 0 ? '.book-detail-page' : '.book-index-page')!
    const back = incoming.querySelector<HTMLElement>(direction > 0 ? '.book-index-page' : '.book-detail-page')!
    // Hiding the focused face at the spine would otherwise send keys to the document.
    if (front.contains(focused) || focused === document.body) host.focus({ preventScroll: true })
    front.classList.add('turning-leaf')
    back.classList.add('turning-leaf')
    stage.append(incoming)

    function settle() {
      if (stop.signal.aborted) return
      const active = document.activeElement === host ? focused : (document.activeElement as HTMLElement | null)
      links.remove()
      links = incoming
      back.classList.remove('turning-leaf')
      links.classList.remove('book-incoming')
      links.removeAttribute('inert')
      links.removeAttribute('aria-hidden')
      restoreFocus(active?.dataset.book)
      turning = false
      const pending = queued
      queued = undefined
      if (pending) {
        // On immediate reversal this exact face lifts again. Finish its
        // resting style before starting the next CSS animation.
        void back.offsetWidth
        browse(pending)
      }
    }
    // A turn cancelled before its first frame can skip both CSS events.
    // The browser's animation promise also settles in that case.
    const motion = back.getAnimations?.().find(a => 'animationName' in a && a.animationName === 'book-turn')
    if (motion?.finished) {
      void motion.finished.then(settle, settle)
    } else if (getComputedStyle(back).animationName === 'none') {
      settle()
    } else {
      const complete = (event: AnimationEvent) => {
        if (event.target !== back || event.animationName !== 'book-turn') return
        back.removeEventListener('animationend', complete)
        back.removeEventListener('animationcancel', complete)
        settle()
      }
      back.addEventListener('animationend', complete, opts)
      back.addEventListener('animationcancel', complete, opts)
    }
  }
  function activate(action: string) {
    if (action === 'prev' || action === 'next') return step(action === 'prev' ? -1 : 1)
    if (turning && !action.startsWith('c')) return
    const id = Number(action.slice(1))
    browse(action[0] === 'c' ? { chapter: id, index: bookmarks[id]! } : { chapter: read.chapter, index: id })
  }
  function actionAt(e: Event) {
    return (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-book]:enabled')?.dataset.book
  }
  let swallow = false
  stage.addEventListener(
    'click',
    (e) => {
      if (swallow && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      const action = actionAt(e)
      if (action) activate(action)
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
      // Chromium may suppress the first synthesized click after a fast swipe.
      // Handle a short touch here and consume its click if one does arrive.
      if (e.pointerType === 'touch' && Math.hypot(dx, dy) <= 9) {
        const action = actionAt(e)
        if (action) {
          swallow = true
          activate(action)
        }
        return
      }
      if (Math.abs(dx) < Math.max(32, stage.clientWidth * scale * 0.065) || Math.abs(dx) < Math.abs(dy) * 1.6)
        return
      swallow = true
      step(dx < 0 ? 1 : -1)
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
        step(['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 1)
      }
    },
    opts,
  )
  links.innerHTML = bookPanel(read)
  layout()
  window.addEventListener('resize', layout, opts)
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null
  resize?.observe(box)
  return () => {
    stop.abort()
    resize?.disconnect()
  }
}
