import { btn } from './icons.ts'
import { terms } from './pages.ts'
import { waveLimit } from './state.ts'
import { guidance, type Lesson } from './tutorial.ts'
import { viewport } from './viewport.ts'

type Box = { left: number; top: number; width: number; height: number }
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))

// All measurements are in landscape coordinates, even when CSS rotates the host.
export function placeGuide(target: Box, tip: { width: number; height: number }, frame: Box) {
  const gap = 15
  const left = target.left - frame.left,
    top = target.top - frame.top
  const room = [
    { side: 'right', space: frame.width - left - target.width - tip.width },
    { side: 'left', space: left - tip.width },
    { side: 'below', space: frame.height - top - target.height - tip.height },
    { side: 'above', space: top - tip.height },
  ]
  const { side } = room.find((r) => r.space >= gap) ?? room.sort((a, b) => b.space - a.space)[0]!
  const x = target.left + target.width / 2,
    y = target.top + target.height / 2
  const tx = clamp(
    side === 'left'
      ? target.left - tip.width - gap
      : side === 'right'
        ? target.left + target.width + gap
        : x - tip.width / 2,
    frame.left,
    frame.left + frame.width - tip.width,
  )
  const ty = clamp(
    side === 'above'
      ? target.top - tip.height - gap
      : side === 'below'
        ? target.top + target.height + gap
        : y - tip.height / 2,
    frame.top,
    frame.top + frame.height - tip.height,
  )
  return {
    side,
    tx,
    ty,
    arrowX: clamp(x - tx, 16, tip.width - 16),
    arrowY: clamp(y - ty, 14, tip.height - 14),
  }
}

export function spotlight(app: HTMLElement, lesson: Lesson, spinning: boolean) {
  const target = spinning ? null : app.querySelector<HTMLButtonElement>(lesson.selector)
  for (const b of app.querySelectorAll<HTMLButtonElement>('button[data-do]')) {
    if (b !== target) b.disabled = true
  }
  if (!target) return
  target.classList.add('lesson-target')
  target.setAttribute('aria-describedby', 'lesson-tip')
  if (lesson.step === 'nudge') {
    for (const [i, el] of app.querySelectorAll('.reel').entries())
      el.querySelectorAll('.symbol')[i === 1 ? 0 : 1]?.classList.add('lesson-ice')
  }
  const destination = lesson.staging
    ? app.querySelector<HTMLElement>('[data-zone="bench"][data-index="' + lesson.benchIndex + '"]')
    : null
  destination?.classList.add('lesson-drop')
  const [title, body] = guidance(lesson)
  const note = document.createElement('div')
  note.className = 'lesson-layer'
  const aff =
    lesson.target && ['read', 'fire', 'ice', 'result'].includes(lesson.step) ? terms(lesson.target) : ''
  const acknowledge = lesson.command === 'lessonNext'
  const label =
    lesson.step === 'sale'
      ? '知道了，保留装备'
      : lesson.step === 'legacyConfirm'
        ? '确认吞噬已选材料'
        : '下一步'
  const next = acknowledge ? btn(label, 'lessonNext', 'gold') : ''
  note.innerHTML =
    '<div class="lesson-halo"></div><aside role="status" id="lesson-tip"><small>✦ 序章 · 第 ' +
    (lesson.run.done + 1) +
    ' / ' + waveLimit(lesson.run) + ' 波</small>' +
    btn('Ⅱ', 'menu', 'guide-menu', false, '序章菜单') +
    '<strong>' +
    title +
    '</strong>' +
    (aff ? '<div class="lesson-traits">' + aff + '</div>' : '') +
    '<p>' +
    body +
    '</p>' +
    next +
    '</aside>'
  app.append(note)
  const halo = note.firstElementChild as HTMLElement,
    tip = note.lastElementChild as HTMLElement
  function position() {
    if (!target?.isConnected || !note.isConnected) return
    const view = viewport(),
      r = view.rect(target.getBoundingClientRect())
    const pad = getComputedStyle(note)
    const left = parseFloat(pad.paddingLeft),
      top = parseFloat(pad.paddingTop)
    const frame = {
      left,
      top,
      width: view.width - left - parseFloat(pad.paddingRight),
      height: view.height - top - parseFloat(pad.paddingBottom),
    }
    tip.style.maxWidth = Math.min(frame.width, Math.max(186, frame.width * 0.45)) + 'px'
    tip.style.maxHeight = frame.height + 'px'
    tip.style.overflowY = tip.scrollHeight > frame.height ? 'auto' : 'visible'
    const p = placeGuide(r, { width: tip.offsetWidth, height: tip.offsetHeight }, frame)
    Object.assign(halo.style, {
      left: r.left - 4 + 'px',
      top: r.top - 4 + 'px',
      width: r.width + 8 + 'px',
      height: r.height + 8 + 'px',
    })
    if (destination) {
      const d = view.rect(destination.getBoundingClientRect())
      halo.style.setProperty('--drop-x', d.left - 4 + 'px')
      halo.style.setProperty('--drop-y', d.top - 4 + 'px')
      halo.style.setProperty('--drop-w', d.width + 8 + 'px')
      halo.style.setProperty('--drop-h', d.height + 8 + 'px')
    }
    tip.dataset.side = p.side
    tip.style.left = p.tx + 'px'
    tip.style.top = p.ty + 'px'
    tip.style.setProperty('--arrow-x', p.arrowX + 'px')
    tip.style.setProperty('--arrow-y', p.arrowY + 'px')
  }
  // Hidden spans reserve the final line breaks from frame one.
  const paragraph = tip.querySelector('p')!
  let timer = 0
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const chars = Array.from(paragraph.textContent ?? '', char => {
      const span = document.createElement('span')
      span.textContent = char
      span.style.visibility = 'hidden'
      return span
    })
    paragraph.setAttribute('aria-label', body)
    paragraph.replaceChildren(...chars)
    let index = 0
    const reveal = () => {
      const char = chars[index++]
      if (!char) return
      char.style.visibility = 'visible'
      if (index < chars.length) timer = window.setTimeout(reveal, /[，。！？]/.test(char.textContent!) ? 125 : 37)
    }
    tip.addEventListener('click', event => {
      if ((event.target as Element).closest('button')) return
      clearTimeout(timer)
      for (const char of chars) char.style.visibility = 'visible'
    })
    reveal()
  }
  target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  position()
  const resize = new ResizeObserver(position)
  resize.observe(app)
  resize.observe(target)
  if (destination) resize.observe(destination)
  resize.observe(tip)
  app.addEventListener('scroll', position, true)
  return () => {
    clearTimeout(timer)
    resize.disconnect()
    app.removeEventListener('scroll', position, true)
    note.remove()
  }
}
