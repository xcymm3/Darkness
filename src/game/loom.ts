import { moved, viewport } from './viewport.ts'

// The pulley, cord and counterweight share the same travel in the 80 × 320 viewBox.
export const loomFrame = `<svg class="loom-frame" viewBox="0 0 400 320" preserveAspectRatio="none" aria-hidden="true">
<defs>
  <linearGradient id="brass"><stop stop-color="#603421"/><stop offset=".32" stop-color="#ffebae"/><stop offset=".58" stop-color="#c38b48"/><stop offset=".8" stop-color="#794026"/><stop offset="1" stop-color="#ecc27a"/></linearGradient>
  <linearGradient id="barGold" x2="0" y2="1"><stop stop-color="#703522"/><stop offset=".3" stop-color="#ffe6a6"/><stop offset=".6" stop-color="#c47c3d"/><stop offset="1" stop-color="#52201d"/></linearGradient>
  <g id="loomJewel" stroke="#f1bf71" stroke-width="1.7"><path d="M0 -13L9 0L0 13L-9 0Z" fill="#8d0d2b"/><path d="M0 -10L0 6L-6 0Z" fill="#ff4350" stroke="none"/><path d="M-2 -7v6m-3 -3h6" stroke="#ffefd1"/></g>
  <g id="loomPillar">
    <rect x="-10" y="27" width="20" height="269" rx="6" fill="url(#brass)" stroke="#d2a168"/>
    <path d="M-6 62H6V264H-6Z" fill="#36101f" stroke="#6b3d26"/>
    <path d="M0 3L7 16L0 29L-7 16Z" fill="#a46533" stroke="#f9dc9a"/>
    <path d="M-15 25H15V60H-15ZM-15 267H15V302H-15Z" fill="#571328" stroke="#eebc74"/>
    <path d="M-17 27H17M-17 58H17M-17 269H17M-17 300H17" stroke="#e5b067" stroke-width="5"/>
    <use href="#loomJewel" y="43"/><use href="#loomJewel" y="284"/>
    ${[84, 124, 164, 204, 244].map((y) => `<path transform="translate(0 ${y})" d="M0 -14L6 0L0 14L-6 0Z" fill="#190f19" stroke="#e4a560"/><circle cy="${y}" r="2" fill="#fff0bd"/>`).join('')}
  </g>
</defs>
<path d="M16 41H369" stroke="#f2ce8c" stroke-width="12"/><path d="M16 41H369" stroke="#6f3b26" stroke-width="8"/>
<rect x="20" y="42" width="296" height="242" fill="#140a13" stroke="#a3714c"/>
<rect x="19" y="30" width="302" height="24" fill="url(#barGold)" stroke="#fdc57e" rx="5"/>
<rect x="19" y="270" width="302" height="24" rx="4" fill="url(#barGold)" stroke="#ffc788"/>
<use href="#loomPillar" x="17"/><use href="#loomPillar" x="319"/>
<g fill="#4e1022" stroke="#ecbd76" stroke-width="2">
<path d="M32 36Q76 33 109 10H227Q259 33 304 36L236 52H100Z"/>
<path d="M37 291Q134 290 168 316Q202 290 299 291L185 276H151Z"/>
</g>
<path d="M55 37L106 22L90 37ZM281 37L230 22L246 37ZM110 292H153L147 298ZM226 292H183L189 298Z" fill="#e8b873"/>
<use href="#loomJewel" x="168" y="296"/><use href="#loomJewel" x="98" y="32"/><use href="#loomJewel" x="238" y="32"/>
</svg><strong class="loom-title">命运织机</strong>`

export const pullCord = `<svg viewBox="0 0 80 320" preserveAspectRatio="none" aria-hidden="true">
<defs>
  <pattern id="braid" width="8" height="11" patternUnits="userSpaceOnUse"><rect width="8" height="11" fill="#b91832"/><path d="M0 9L8 2" stroke="#f1c674" stroke-width="2"/></pattern>
  <clipPath id="rope-track"><rect x="0" y="42" width="80" height="278"/></clipPath>
</defs>
<g clip-path="url(#rope-track)">
  <g class="loom-weight">
    <rect x="15" y="-16" width="7" height="235" fill="url(#braid)"/>
    <path d="M18 210L28 231L18 252L8 231Z" fill="#9d542e" stroke="#fce2a1" stroke-width="2"/>
    <path d="M18 220L21 229L25 231L21 233L18 242L15 233L11 231L15 229Z" fill="#fff1bf"/>
  </g>
  <g class="loom-ring">
    <rect x="49" y="-96" width="7" height="208" fill="url(#braid)"/>
    <circle cx="52" cy="127" r="21" fill="#200f16" stroke="#e69f54" stroke-width="7"/>
    <circle cx="52" cy="127" r="23" fill="none" stroke="#ffe6a6" stroke-width="2"/>
    <use href="#loomJewel" x="52" y="106"/>
    <path d="M45 155L37 197Q52 201 67 197L59 155Z" fill="#cc1029"/>
    <path d="M49 158L44 196M55 158L60 196" stroke="#ff5260" stroke-width="3"/>
    <rect x="42" y="149" width="20" height="10" fill="url(#brass)" rx="2"/>
    <path class="pull-hint" d="M42 124L52 132L62 124M40 216L52 224L64 216M40 229L52 237L64 229" fill="none" stroke="#ffedb5" stroke-width="4"/>
  </g>
</g>
<g class="pulley" stroke="#efbe72" stroke-width="2">
 <circle cx="35" cy="41" r="23" fill="#100f17"/><circle cx="35" cy="41" r="18" fill="#2c1621"/>
 <path d="M35 23V59M17 41H53M22 28L48 54M22 54L48 28"/>
 <use href="#loomJewel" x="35" y="41"/>
</g></svg>`

// Coordinates are in the same grid as the payline, including vertical and diagonal wins.
export function thread(a: number, b: number, animate: boolean) {
  const x = 50 + 100 * (a % 3),
    y = 50 + 100 * Math.floor(a / 3)
  const dx = 100 * ((b % 3) - (a % 3)),
    dy = 100 * (Math.floor(b / 3) - Math.floor(a / 3))
  const line = `<line pathLength="1" x1="${x}" y1="${y}" x2="${x + dx}" y2="${y + dy}"/>`
  if (!animate) return line
  return (
    line +
    `<g transform="translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})"><g class="shuttle" style="--across:${Math.hypot(dx, dy)}px"><path d="M-41 0Q0 -32 41 0Q0 32 -41 0Z" fill="#b47a42" stroke="#ffe9bc" stroke-width="2"/><ellipse rx="26" ry="9" fill="#301021"/><path d="M-14 -5L-17 5M-7 -6L-10 6M0 -7L-3 7M7 -6L4 6M14 -5L11 5" stroke="#ff3447" stroke-width="5"/></g></g>`
  )
}

export function pullDistance(delta: number, height: number) {
  return height > 0 ? Math.min(1, Math.max(0, delta / (height * 0.35))) : 0
}

// Click and keyboard activation use the regular pay button path. A short drag only rewinds.
export function bindCord(button: HTMLButtonElement, pay: () => void) {
  let pointer: number | undefined,
    startX = 0,
    startY = 0,
    dragged = false
  const update = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return 0
    const view = viewport()
    dragged ||= moved(e.pointerType, e.clientX - startX, e.clientY - startY)
    const delta = view.point(e.clientX, e.clientY).y - view.point(startX, startY).y
    const p = pullDistance(delta, view.rect(button.getBoundingClientRect()).height)
    if (dragged) button.style.setProperty('--pull', String(p))
    return p
  }
  function reset() {
    pointer = undefined
    button.classList.remove('pulling')
    button.style.removeProperty('--pull')
  }
  button.onpointerdown = (e) => {
    if (button.disabled || !e.isPrimary || e.button !== 0) return
    pointer = e.pointerId
    startX = e.clientX
    startY = e.clientY
    dragged = false
    button.setPointerCapture(pointer)
    button.classList.add('pulling')
  }
  button.onpointermove = update
  button.onpointerup = (e) => {
    if (e.pointerId !== pointer) return
    const p = update(e)
    reset()
    if (dragged && p >= 1) pay()
  }
  button.onlostpointercapture = button.onpointercancel = (e) => {
    if (pointer === e.pointerId) reset()
  }
  button.onclick = (e) => {
    if (dragged && (e.detail > 0 || ('pointerType' in e && e.pointerType))) {
      e.preventDefault()
      e.stopPropagation()
    }
  }
}
