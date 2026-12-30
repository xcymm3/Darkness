import { type Bench } from './inventory.ts'
import { materialGain, feedOutcome, canMerge, check, eligible, fill, merge, needsReview, type FillGoal } from './prep.ts'
import { find, type Gem, type Run } from './state.ts'
import { MAX_LEVEL, feedBonus, lossXP, progress } from './growth.ts'

// A draft references existing gems. It never reserves an extra slot or awards XP on load.
export function reconcileFeed(s: Run) {
  const draft = s.feeding
  if (draft === undefined) return
  const owner = draft && find(s, draft.base)
  if (!owner || s.guide || s.phase !== 'prep' || (s.evolution && owner.id !== s.evolution.id)) {
    delete s.feeding
    return
  }
  const ids = new Set<number>()
  if (!s.evolution && Array.isArray(draft.parts)) {
    for (const id of draft.parts) {
      const g = find(s, id)
      if (g && eligible(s, owner, g)) ids.add(g.id)
    }
  }
  s.feeding = { base: owner.id, parts: [...ids] }
}

export function feedBench(s: Run): Bench {
  if (!s.feeding) return [0, 0, 0]
  const { base, parts } = s.feeding
  return [parts[0] ?? 0, base, parts[1] ?? 0, ...parts.slice(2)]
}

function owner(s: Run) {
  const g = s.feeding && find(s, s.feeding.base)
  check(s.phase === 'prep' && !s.guide && !s.evolution && g, '请先放入主体')
  return g
}

export function feedProjection(base: Gem, parts: Gem[], s?:Run) {
  const { bonuses, gain, next, pureFrom } = feedOutcome(base,parts,s)
  const bonus = parts.reduce((n, g) => n + feedBonus(g), 0)
  const loss = parts.reduce((n, g) => n + lossXP(g), 0)
  const result = { ...base, ...next }
  const extra = gain - bonuses.total - parts.reduce((n,g)=>n + materialGain(undefined,g),0)
  return { gain, bonus, extra, loss, result, bonuses, pureFrom, progress: progress(result) }
}

export function feedPreview(s: Run, ids: number[]) {
  const base = owner(s)
  const parts = ids.map((id) => {
    const g = find(s, id)
    check(g)
    return g
  })
  check(canMerge(s, base, parts))
  return { base, parts, ...feedProjection(base, parts, s), review: parts.some(needsReview) }
}

// Only an explicit confirmation consumes a restored draft, even if it contains
// nothing but ordinary items. Validate the exact list that appeared in the dialog.
export function confirmFeed(s: Run, baseId: number, ids: number[]) {
  const draft = s.feeding
  check(
    draft &&
      draft.base === baseId &&
      ids.length === draft.parts.length &&
      ids.every((id, i) => id === draft.parts[i]),
    '材料已变化，请重新查看',
  )
  const { base, gain } = feedPreview(s, ids)
  merge(s, base.id, ids)
  draft.parts = []
  return gain
}

export function feedOne(s: Run, id: number, protect = false) {
  const g = find(s, id)
  check(g && s.phase === 'prep' && !s.guide && !s.evolution)
  if (!s.feeding) {
    s.feeding = { base: id, parts: [] }
    return { kind: 'owner' } as const
  }
  const base = owner(s)
  check(base.l < MAX_LEVEL, '主体已达Ⅹ级')
  check(s.feeding.parts.length === 0, '请先处理已选材料')
  check(eligible(s, base, g), '上阵或锁定的元素只可作为主体')
  s.feeding.parts = [id]
  if (protect && needsReview(g)) return { kind: 'review' } as const
  return { kind: 'absorbed', gain: confirmFeed(s, base.id, [id]) } as const
}

export function fillDraft(s: Run, goal: FillGoal) {
  const base = owner(s)
  check(s.feeding && !s.feeding.parts.length)
  const ids = fill(s, base, [], goal)
  check(ids.length, '仓库没有可自动填充的材料')
  s.feeding.parts = ids
}

export function withdraw(s: Run, id?: number) {
  owner(s)
  const draft = s.feeding!
  if (id === undefined) draft.parts = []
  else {
    check(draft.parts.includes(id))
    draft.parts = draft.parts.filter((v) => v !== id)
  }
}
