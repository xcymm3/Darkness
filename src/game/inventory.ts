import { canMerge, check, fill } from './prep.ts'
import { find, units, isGold } from './state.ts'
import type { Gem, Run } from './state.ts'

export type Place = 'bag' | 'slots' | 'bench'
export type Bench = [number, number, number]
export const qualityOf = (g: Gem) => Number(isGold(g))
export function blockedCell(s: Run, bench: Bench) {
  const [left, main, right] = bench.map((id) => find(s, id))
  if (left && isGold(left)) return 2
  if (right && isGold(right)) return 0
  if (main && isGold(main)) return right ? 0 : 2
  return -1
}
export function hasRoom(s: Run, bench: Bench, g: Gem) {
  return (
    bench.reduce((count, id) => {
      const item = find(s, id)
      return count + (item ? units(item) : 0)
    }, 0) +
      units(g) <=
    3
  )
}

// The workbench references stable IDs. Items remain in their original cells until fusion commits.
export function benchWith(s: Run, current: Bench, index: number, id: number): Bench {
  const e = find(s, id)
  check(s.phase === 'prep' && index >= 0 && index < 3 && e && e.l < 4, '满级元素无法合成')
  check(index !== blockedCell(s, current), '金色已占用此格')
  const next: Bench = [...current]
  const previous = next.indexOf(id)
  if (previous >= 0) next[previous] = next[index]!
  next[index] = id
  const gems = next.map((n) => find(s, n))
  check(
    gems.every((g) => !g || g.l === e.l),
    '请使用同等级元素',
  )
  check(!gems[0]?.lock && !gems[2]?.lock, '锁定元素只能作主体')
  const blocked: number = blockedCell(s, next)
  check(
    (blocked < 0 || !next[blocked]) && gems.reduce((sum, g) => sum + (g ? units(g) : 0), 0) <= 3,
    '金色占两份，请保留主体位',
  )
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
export function ready(s: Run, bench: Bench) {
  const base = find(s, bench[1])
  const parts = [bench[0], bench[2]].filter(Boolean).map((id) => find(s, id))
  return !!base && parts.every((g): g is Gem => !!g) && canMerge(s, base, parts)
}
export function moveGem(s: Run, id: number, place: 'slots' | 'bag', index: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && e && Number.isInteger(index) && index >= 0 && index < s[place].length)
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
  check(cell >= 0, '仓库已满，奖励仍在地面，可直接送入工作台')
  moveGem(s, id, 'bag', cell)
}
export function stagePrize(s: Run, current: Bench, id: number): Bench {
  check(s.tray.some((g) => g.id === id) && !current.includes(id), '奖励已放置')
  return stageGem(s, current, id)
}
export function stageGem(s: Run, current: Bench, id: number) {
  const g = find(s, id)
  check(g && !current.includes(id))
  check(hasRoom(s, current, g), '工作台已满')
  const index = [1, 0, 2].find((i) => !current[i] && i !== blockedCell(s, current))
  check(index !== undefined)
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
  check(s.phase === 'prep' && e && canBreak(s, e), '保留已锁定、出战和最后一枚元素')
  if (s.bag.includes(e)) s.bag[s.bag.indexOf(e)] = null
  else s.tray.splice(s.tray.indexOf(e), 1)
  s.fresh = s.fresh.filter((k) => k !== id)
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
