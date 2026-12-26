import { canMerge, check, fill } from './prep.ts'
import { find } from './state.ts'
import type { Gem, Run } from './state.ts'

export type Place = 'bag' | 'slots' | 'bench'
export type Bench = [number, number, number, ...number[]]
export const qualityOf = (g: Gem) => g.quality
// The workbench references stable IDs. Items stay at their source until consumption commits.
export function benchWith(s: Run, current: Bench, index: number, id: number): Bench {
  const e = find(s, id)
  check(
    s.phase === 'prep' &&
      !s.evolution &&
      Number.isInteger(index) &&
      index >= 0 &&
      index <= current.length &&
      e,
    '无法放入此元素',
  )
  const next: Bench = [...current]
  const previous = next.indexOf(id)
  // Material cells double as drop targets even when both look occupied on touchscreens.
  if (index !== 1 && current[index] && previous < 0) {
    const free = current.findIndex((key, i) => i !== 1 && key === 0)
    index = free < 0 ? current.length : free
  }
  if (previous >= 0) next[previous] = next[index]!
  next[index] = id
  check(
    next.every((id, i) => {
      if (!id || i === 1) return true
      const g = find(s, id)
      return g && !g.lock && !s.slots.includes(g)
    }),
    '锁定或出战元素只能作主体',
  )
  // Closing a gap after a withdrawal must not bury a newly added material.
  if (current.length > 3 && index !== 1 && previous < 0) {
    const ids = [...materials(current), id]
    return [ids[0]!, current[1], ids[1] ?? 0, ...ids.slice(2)]
  }
  return next
}
export function autoFill(s: Run, current: Bench): Bench {
  const g = find(s, current[1])
  check(g, '请先放入主体')
  const selected = current.filter((id) => id && id !== g.id)
  const added = fill(s, g, selected).slice(selected.length)
  let next = current
  for (const id of added) next = stageGem(s, next, id)
  return next
}
export function materials(bench: Bench) {
  return bench.filter((id, i) => id && i !== 1)
}
// Keep the owner in the middle. Show the latest two ingredients in the outer cells.
// The full batch remains accessible via the list, including any hidden floor prizes.
export function visibleBench(bench: Bench): [number, number, number] {
  const indices = bench.map((_, i) => i).filter((i) => i !== 1 && bench[i])
  if (indices.length <= 2 && bench.slice(3).every((id) => !id)) return [0, 1, 2]
  const last = indices.at(-1)!
  const prior = indices.at(-2) ?? (last === 0 ? 2 : 0)
  return [prior, 1, last]
}
export function ready(s: Run, bench: Bench) {
  const base = find(s, bench[1])
  const parts = materials(bench).map((id) => find(s, id))
  return !!base && parts.every((g): g is Gem => !!g) && canMerge(s, base, parts)
}
export function moveGem(s: Run, id: number, place: 'slots' | 'bag', index: number) {
  const e = find(s, id)
  check(
    s.phase === 'prep' &&
      !s.evolution &&
      e &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < s[place].length,
  )
  const prize = s.tray.indexOf(e)
  if (prize >= 0) {
    check(!s[place][index], '请拖到空格，或撤下后从地面收取')
    s.tray.splice(prize, 1)
    s[place][index] = e
    return
  }
  const src = s.slots.includes(e) ? s.slots : s.bag
  const dest = s[place]
  src[src.indexOf(e)] = dest[index] ?? null
  dest[index] = e
}
export function collect(s: Run, id: number) {
  check(
    s.tray.some((g) => g.id === id),
    '奖励已领取',
  )
  const cell = s.bag.indexOf(null)
  check(cell >= 0, '仓库已满，奖励仍在地面，可直接送入吞噬台')
  moveGem(s, id, 'bag', cell)
}
export function stagePrize(s: Run, current: Bench, id: number): Bench {
  check(s.tray.some((g) => g.id === id) && !current.includes(id), '奖励已放置')
  return stageGem(s, current, id)
}
export function stageGem(s: Run, current: Bench, id: number) {
  const g = find(s, id)
  check(g && !current.includes(id))
  const index = !current[1] ? 1 : current.includes(0) ? current.indexOf(0) : current.length
  return benchWith(s, current, index, id)
}
export function canBreak(s: Run, e: Gem) {
  return (
    !e.lock &&
    (s.bag.includes(e) || s.tray.includes(e)) &&
    [...s.slots, ...s.bag, ...s.tray].filter(Boolean).length > 1
  )
}
export function dismantle(s: Run, id: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && !s.evolution && e && canBreak(s, e), '保留已锁定、出战和最后一枚元素')
  if (s.bag.includes(e)) s.bag[s.bag.indexOf(e)] = null
  else s.tray.splice(s.tray.indexOf(e), 1)
  s.fresh = s.fresh.filter((k) => k !== id)
}
export function arrange(s: Run, by: 'quality' | 'type') {
  check(s.phase === 'prep' && !s.evolution)
  s.bag.sort((a, b) => {
    if (!a || !b) return Number(!!b) - Number(!!a)
    const type = a.t - b.t,
      quality = qualityOf(b) - qualityOf(a)
    return (by === 'type' ? type || quality : quality || type) || b.l - a.l || a.id - b.id
  })
}
