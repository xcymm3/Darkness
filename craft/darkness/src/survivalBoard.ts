// This BEST board is independent of the developer's additive wave counter.
export const SURVIVAL_KEY = 'survival_best_v1'
const options = { boardKey: SURVIVAL_KEY, period: 'all_time' } as const
const TIME_SLOTS = 100_000_000
const KILL_SLOTS = 1_000_000
const MAX_SCORE = 21 * KILL_SLOTS * TIME_SLOTS - 1

type Score = { done: number; kills: number; elapsedMs: number }
type Item = { rank: number; player_id: string; player_name: string; score: number }

interface Session {
  whenReady(): Promise<void>
  isReady(): boolean
  getSessionId(): number
  getPlayerId(): string
  getPlayerName(): string
  on(event: 'state-change', listener: () => void): () => void
}

interface Board {
  configure(order: 'desc', policy: 'BEST', range: [number, number], key: string,
    config: { type: 'comprehensive'; period: 'all_time' }): void
  report(score: number, name: undefined, callback: undefined, opts: typeof options): Promise<{ result: string }>
  query(callback: undefined, opts: typeof options & { limit: number; includeSelf: boolean }):
    Promise<{ result: string; items?: Item[]; self?: Item | null }>
}

// Craft sorts one number and does not guarantee extra on reads. Store the three
// sort keys losslessly in a safe integer. Never let one field spill into another.
export function encodeScore({ done, kills, elapsedMs }: Score) {
  if (![done, kills, elapsedMs].every((n) => Number.isInteger(n) && n >= 0) ||
      done > 20 || kills >= KILL_SLOTS || elapsedMs >= TIME_SLOTS) return
  return (done * KILL_SLOTS + kills) * TIME_SLOTS + (TIME_SLOTS - 1 - elapsedMs)
}

export function decodeScore(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SCORE) return
  const count = Math.floor(value / TIME_SLOTS)
  return {
    done: Math.floor(count / KILL_SLOTS),
    kills: count % KILL_SLOTS,
    elapsedMs: TIME_SLOTS - 1 - value % TIME_SLOTS,
  }
}

function playerName(name: string, id: string) {
  return (typeof name === 'string' && name.trim()) || '玩家' + id.slice(-6)
}

export function createSurvivalBoard(service: Session, board: Board) {
  board.configure('desc', 'BEST', [0, MAX_SCORE], SURVIVAL_KEY, { type: 'comprehensive', period: 'all_time' })
  let currentRun: string | undefined
  let owner: number | undefined
  let pending = Promise.resolve(true)
  let disposed = false
  const unsubscribe = service.on('state-change', () => {
    if (currentRun && service.isReady()) owner ??= service.getSessionId()
  })

  async function report(score: Score, session: number | undefined) {
    const value = encodeScore(score)
    if (value === undefined) return false
    try {
      await service.whenReady()
      const bound = session ?? owner
      if (disposed || !service.isReady() || (bound !== undefined && bound !== service.getSessionId())) return false
      const reply = await board.report(value, undefined, undefined, options)
      return reply.result === 'OK'
    } catch {
      return false
    }
  }

  const offline = { status: 'reload', message: '平台连接失败' } as const
  const retry = { status: 'retry', message: '排行榜加载失败，请重试' } as const
  async function query() {
    try {
      // Opening the board straight from the result screen must wait for that
      // submission. Neither path delays the first frame or the saved result.
      const [sent] = await Promise.all([pending, service.whenReady()])
      if (disposed || !service.isReady()) return offline
      const session = service.getSessionId()
      const reply = await board.query(undefined, { ...options, limit: 50, includeSelf: true })
      if (disposed || !service.isReady()) return offline
      if (session !== service.getSessionId() || reply.result === 'PLATFORM_UNAVAILABLE') {
        return { status: 'retry' as const, message: '平台暂不可用，请重试' }
      }
      if (reply.result === 'AUTH_FAILED') return { status: 'retry' as const, message: '平台登录验证失败，请重试' }
      if (reply.result === 'FORBIDDEN') return { status: 'retry' as const, message: '当前账号无权查看排行榜' }
      const empty = reply.result === 'BOARD_NOT_FOUND' || reply.result === 'ARCHIVED'
      if (!empty && reply.result !== 'OK') return retry
      const id = service.getPlayerId()
      function readRow(row: Item) {
        const score = decodeScore(row.score)
        if (!score || !Number.isSafeInteger(row.rank) || row.rank < 1 || !row.player_id) return []
        return [{ ...score, rank: row.rank, name: playerName(row.player_name, row.player_id), self: row.player_id === id }]
      }
      const rows = empty ? [] : (reply.items ?? []).flatMap(readRow)
      if (!empty && reply.self?.player_id === id && !rows.some(row => row.self)) rows.push(...readRow(reply.self))
      return { status: 'ready' as const, name: playerName(service.getPlayerName(), id), rows, unsent: !sent }
    } catch {
      return service.isReady() ? retry : offline
    }
  }

  return {
    enter(run: string) {
      if (currentRun === run) return
      currentRun = run
      owner = service.isReady() ? service.getSessionId() : undefined
    },
    submit(score: Score) {
      pending = report(score, owner ?? (service.isReady() ? service.getSessionId() : undefined))
    },
    query,
    onReady(refresh: () => void) {
      return service.on('state-change', () => {
        if (service.isReady() && !disposed) refresh()
      })
    },
    dispose() {
      disposed = true
      unsubscribe()
    },
  }
}
