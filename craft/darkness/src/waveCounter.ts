// The host owns the identity and lifetime total. No player names, IDs or scores in local storage.
export const BOARD_KEY = 'waves_cleared_total'

interface Session {
  isReady(): boolean
  getSessionId(): number
  on(event: 'state-change', listener: () => void): () => void
}

interface Board {
  configure(order: 'desc', policy: 'ACCUMULATE', range: [number, number], key: string,
    options: { type: 'comprehensive'; period: 'all_time' }): void
  report(score: number, name: undefined, callback: undefined,
    options: { boardKey: string; period: 'all_time' }): Promise<{ result: string }>
}

interface Round {
  wave: number
  run: { done: number }
  win: boolean
}

export function createWaveCounter(service: Session, board: Board) {
  board.configure('desc', 'ACCUMULATE', [0, 2147483647], BOARD_KEY, {
    type: 'comprehensive', period: 'all_time',
  })
  let active: Round | undefined
  let owner: number | undefined
  let entered = false
  let registered = false
  let pending = 0
  let sending = false
  let stopped = false

  // Buffer only while waiting for initial host identity. An ambiguous network failure
  // must not be replayed: an additive report may already have reached the server.
  async function flush() {
    if (stopped || sending || !service.isReady()) return
    owner ??= service.getSessionId()
    if (owner !== service.getSessionId() || (registered && !pending)) return
    const delta = pending
    pending = 0
    registered = true
    sending = true
    try {
      const reply = await board.report(delta, undefined, undefined, {
        boardKey: BOARD_KEY, period: 'all_time',
      })
      if (reply.result !== 'OK') console.warn('[waves] Report rejected')
    } catch {
      console.warn('[waves] Report unconfirmed')
    } finally {
      sending = false
      if (pending || !registered) void flush()
    }
  }

  const unsubscribe = service.on('state-change', () => {
    if (entered) void flush()
  })
  return {
    enter(round: Round) {
      if (stopped) return
      const current = service.isReady() ? service.getSessionId() : undefined
      if (owner !== undefined && current !== owner) {
        pending = 0
        registered = false
      }
      owner = current
      entered = true
      active = round
      void flush() // Register the first battle even if the player never clears a wave.
    },
    committed(round: Round) {
      if (stopped || round !== active) return
      active = undefined
      if (!round.win || round.run.done !== round.wave) return
      if (owner !== undefined && owner !== service.getSessionId()) return
      pending++
      void flush()
    },
    dispose() {
      stopped = true
      unsubscribe()
      active = undefined
      pending = 0
    },
  }
}
