import { check, eligible, fill } from './prep.ts'
import { find } from './state.ts'
import type { Gem, Run } from './state.ts'

export type Place = 'bag' | 'slots' | 'bench'
export type Bench = [number, number, number]
export const qualityOf = (g: Gem) => Math.max(...g.aff.map((a) => a.q))

// The workbench references stable IDs. Items remain in their original cells until fusion commits.
export function benchWith(s: Run, current: Bench, index: number, id: number): Bench {
  const e = find(s, id)
  check(s.phase === 'prep' && index >= 0 && index < 3 && e && e.l < 4, '满级元素无法合成')
  const next: Bench = [...current]
  const previous = next.indexOf(id)
  if (previous >= 0) next[previous] = next[index]!
  next[index] = id
  const gems = next.map((n) => find(s, n))
  check(
    gems.every((g) => !g || g.l === e.l),
    '请使用同等级元素',
  )
  check(gems.filter((g) => g?.lock).length <= 1, '一次合成只能保留一枚锁定元素')
  return next
}
export function autoFill(s: Run, current: Bench): Bench {
  const g = find(s, current.find(Boolean) ?? 0)
  check(g, '请先放入一枚元素')
  const selected = current.filter((id) => id && id !== g.id)
  const added = fill(s, g, selected).slice(selected.length)
  return current.map((id) => id || added.shift() || 0) as Bench
}
export function ready(s: Run, bench: Bench) {
  const [a, b, c] = bench,
    g = find(s, a)
  return (
    !!g &&
    b !== c &&
    eligible(s, g, find(s, b)) &&
    eligible(s, g, find(s, c)) &&
    bench.filter((id) => find(s, id)?.lock).length <= 1
  )
}
export function moveGem(s: Run, id: number, place: 'slots' | 'bag', index: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && e && Number.isInteger(index) && index >= 0 && index < s[place].length)
  const prize = s.tray.indexOf(e)
  if (prize >= 0) {
    check(!s[place][index], '请拖到空格，或撤下后从领奖槽收取')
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
  check(cell >= 0, '仓库已满，奖励仍在领奖槽，可直接送入工作台')
  moveGem(s, id, 'bag', cell)
}
export function stagePrize(s: Run, current: Bench, id: number): Bench {
  check(s.tray.some((g) => g.id === id) && !current.includes(id), '奖励已放置')
  const index = [1, 0, 2].find((i) => !current[i])
  check(index !== undefined, '工作台已满，奖励仍在领奖槽')
  return benchWith(s, current, index, id)
}
export function canBreak(s: Run, e: Gem) {
  return !e.lock && s.bag.includes(e) && [...s.slots, ...s.bag].filter(Boolean).length > 1
}
export function dismantle(s: Run, id: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && e && canBreak(s, e), '保留已锁定、出战和最后一枚元素')
  s.bag[s.bag.indexOf(e)] = null
}
export function arrange(s: Run, by: 'quality' | 'type') {
  check(s.phase === 'prep')
  s.bag.sort((a, b) => {
    if (!a || !b) return Number(!!b) - Number(!!a)
    const type = a.t - b.t,
      quality = qualityOf(b) - qualityOf(a)
    return (by === 'type' ? type || quality : quality || type) || b.l - a.l || a.id - b.id
  })
}
