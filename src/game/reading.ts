// The reel faces, sounds and input gate share one clock. Motion preferences only
// change the presentation. A nudge moves a single open column instead of shuffling.
export const ROLL_MS = 2500
export const REWARD_MS = 600
export const LEAD_MS = 200
export const BRAKE_MS = 320
export const CRUISE_MS = [1000, 1180, 1360] as const

export function readingSteps(nudge: boolean) {
  const reveal = nudge ? 460 : ROLL_MS - REWARD_MS
  return [
    ...(nudge
      ? []
      : [
          { at: LEAD_MS, kind: 'shuffle' as const },
          ...CRUISE_MS.map((ms, col) => ({ at: LEAD_MS + ms + BRAKE_MS, kind: 'stop' as const, col })),
        ]),
    { at: reveal, kind: 'reveal' as const },
    { at: reveal + REWARD_MS, kind: 'ready' as const },
  ]
}

const unit = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => (1 - Math.cos(Math.PI * unit(v))) / 2

// Distance is in card pitches. The integral of the linear brake adds half a
// brake interval of travel. A short spring returns to the exact stop index.
export function drumPose(elapsed: number, cruise: number, distance: number, quiet = false) {
  const stop = LEAD_MS + cruise + BRAKE_MS
  const time = elapsed - LEAD_MS
  if (elapsed >= stop) return { center: 1, bend: 0, turn: 0 }
  if (quiet) return { center: distance + 1, bend: 0, turn: 0 }

  const brake = unit((time - cruise) / BRAKE_MS)
  const advance = Math.min(cruise, Math.max(0, time)) + BRAKE_MS * brake * (1 - brake / 2)
  const spring = Math.sin(Math.PI * unit((brake - 0.64) / 0.36)) * 0.14
  const remaining = distance * (1 - advance / (cruise + BRAKE_MS / 2))
  return {
    center: 1 + remaining - spring,
    bend: smooth(time / 120) * smooth((stop - elapsed) / 185),
    turn: smooth((elapsed - 75) / 158) * smooth((stop - elapsed - 22) / 190),
  }
}

// Project only the visible arc. Distances, tilt and shading use the same
// angle so a far edge recedes into the housing on both sides of the drum.
export function projectCard(q: number, bend: number) {
  const angle = q * 0.63
  const depth = 1 - Math.cos(angle)
  const magnification = 1 / (1 + 0.22 * depth)
  const arc = Math.sin(angle) * magnification
  return {
    y: q + (1.64 * arc - q) * bend,
    width: 1 + (magnification - 1) * bend,
    height: 1 - bend * Math.min(0.9, 1 - Math.cos(angle) * magnification + 0.2 * arc * arc),
    angle: -Math.min(1.85, Math.max(-1.85, q)) * (11 + 7 * bend),
    // Fade away at the tangent, before the next off-screen card is recycled.
    shade: unit(depth * 1.5) * bend,
  }
}

export function prepareDrums(app: HTMLElement, nudge: boolean) {
  const quiet = !!app.closest('.still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (nudge) return () => {}
  const drums = Array.from(app.querySelectorAll<HTMLElement>('.rolling .strip'), (strip, col) => {
    const cards = Array.from(strip.querySelectorAll<HTMLElement>('.symbol'))
    strip.classList.add('drum')
    const cruise = CRUISE_MS[col]!
    let previous = -10
    let stopped = false
    return (time: number) => {
      if (stopped) return
      stopped = time >= LEAD_MS + cruise + BRAKE_MS
      const { center, turn, bend } = drumPose(time, cruise, cards.length - 3, quiet)
      const index = Math.round(center)
      if (index !== previous) {
        for (let i = previous - 2; i <= previous + 2; i++)
          if (Math.abs(index - i) > 2) cards[i]?.style.removeProperty('display')
        previous = index
      }
      for (let i = index - 2; i <= index + 2; i++) {
        const card = cards[i]
        if (!card) continue
        const { y, width, height, shade, angle } = projectCard(i - center, bend)
        const open = i < 3 || i >= cards.length - 3
        const style = card.style
        style.display = 'block'
        style.transform = `translateY(${y * 100}%) scale(${width},${height})`
        style.setProperty('--slope', angle + 'deg')
        style.opacity = String(1 - shade)
        if (open) style.setProperty('--flip', turn * 180 + 'deg')
      }
    }
  })
  return (time: number) => drums.forEach((draw) => draw(time))
}

// Only count time on screen. Pause CSS on the same visibility boundary as the sound cues.
export function playReading(
  app: HTMLElement,
  nudge: boolean,
  handle: (step: ReturnType<typeof readingSteps>[number]) => void,
) {
  const steps = readingSteps(nudge)
  const draw = prepareDrums(app, nudge)
  draw(0)
  let start = performance.now()
  let hiddenAt = document.hidden ? start : null
  let frame = 0
  function visibility() {
    const now = performance.now()
    if (document.hidden) hiddenAt ??= now
    else if (hiddenAt !== null) {
      start += now - hiddenAt
      hiddenAt = null
    }
    app.classList.toggle('reading-paused', document.hidden)
  }
  function clear() {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', visibility)
    app.classList.remove('reading-paused')
  }
  function tick(now: number) {
    if (hiddenAt === null) {
      if (steps[0]?.kind !== 'ready') draw(now - start)
      while (steps.length && now - start >= steps[0]!.at) {
        const step = steps.shift()!
        handle(step)
        // Even after a long frame, leave the reward visible for its whole duration.
        if (step.kind === 'reveal') start = now - step.at
      }
    }
    if (!steps.length) return clear()
    frame = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', visibility)
  visibility()
  frame = requestAnimationFrame(tick)
  return clear
}
