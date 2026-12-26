import type { Gem } from './state.ts'

// Visual IDs follow the same order as schools: three skills per tier, twelve per element.
// Legacy animation fixtures use route alone and retain their old art.
export function spellIndex(g: Pick<Gem, 't' | 'quality' | 'evolution' | 'advanced'>) {
  return g.advanced === undefined ? undefined : g.t * 12 + g.quality * 3 + g.evolution + 1
}
