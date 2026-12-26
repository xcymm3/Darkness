import { elements, type Run } from './state.ts'
import type { Cue } from './sound.ts'

// A nudge only pays the lines touching its column. Never rescore the displayed board.
function rank(s: Run) {
  const round = s.rounds[0]
  if (!round) return
  const { board, lines } = round
  const n = lines.length
  const fresh = new Set(s.fresh)
  let quality = -1
  for (const g of s.tray) {
    if (fresh.has(g.id)) quality = Math.max(quality, g.quality)
    if (quality === 3) break
  }
  if (!n && quality < 0) return
  const first = board[0] ?? -1
  const full =
    n > 0 && board.length === 9 && first >= 0 && first < elements.length && board.every((v) => v === first)
  const tier = full ? 'full' : n >= 4 ? 'burst' : n === 3 ? 'triple' : n === 2 ? 'double' : 'single'
  return { tier, quality } as const
}

const cues = {
  single: 'win',
  double: 'winDouble',
  triple: 'winTriple',
  burst: 'winBurst',
  full: 'winFull',
} as const

export function rewardCue(s: Run): Cue | undefined {
  const result = rank(s)
  if (!result) return
  const { tier, quality } = result
  // One sound per reveal even when the same draw contains several high-tier drops.
  if (tier === 'full') return cues.full
  if (quality === 3) return 'winLegendary'
  if (quality === 2) return 'winEpic'
  return cues[tier]
}

// The seal echoes the red pupil on the card backs. Its centre opens only for nine natural matches.
const seal = `<svg class="tarot-seal" viewBox="-100 -100 200 200" fill="none" stroke="currentColor" stroke-width="2">
  <circle r="92" stroke-dasharray="2 6" stroke-width="5"/>
  <circle r="84"/><circle r="62"/>
  <path d="M0-84 84 0 0 84-84 0ZM-59-59H59V59H-59Z"/>
  <path fill="currentColor" stroke="none" d="M0-98 4-85 12-82 4-79 0-66-4-79-12-82-4-85ZM0 98 4 85 12 82 4 79 0 66-4 79-12 82-4 85Z"/>
</svg>`
const eye = `<svg class="tarot-omen" viewBox="-100 -100 200 200">
  <path fill="#31071b" stroke="currentColor" stroke-width="3" d="M-61 0Q0-65 61 0Q0 65-61 0Z"/>
  <path fill="#fff0cd" d="M-48 0Q0-47 48 0Q0 47-48 0Z"/>
  <circle r="21" fill="#190d1b"/><path fill="#ff382d" d="M0-19 7 0 0 19-7 0Z"/>
</svg>`

export function celebration(s: Run): string {
  const result = rank(s)
  if (!result) return ''
  const { tier, quality } = result
  const magic = quality === 3 || tier === 'triple' || tier === 'burst' || tier === 'full'
  const accent = quality === 3 ? ' legendary' : quality === 2 ? ' epic' : ''
  return `<div class="tarot-award ${tier}${accent}" aria-hidden="true">${magic ? seal : ''}${tier === 'full' ? eye : ''}</div>`
}
