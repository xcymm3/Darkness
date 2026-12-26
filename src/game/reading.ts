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

// Only count time on screen. Pause CSS on the same visibility boundary as the sound cues.
export function playReading(
  app: HTMLElement,
  nudge: boolean,
  handle: (step: ReturnType<typeof readingSteps>[number]) => void,
) {
  const steps = readingSteps(nudge)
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
