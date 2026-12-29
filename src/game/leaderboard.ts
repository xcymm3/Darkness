import type { Client } from './client.ts'
import { WAVE_LIMIT, type Profile } from './state.ts'

export type SurvivalScore = { done: number; kills: number; elapsedMs: number }
type PersonalBest = SurvivalScore & { id: string }
export type LocalRankings = { playerId: string; best: PersonalBest[] }
type RankRow = SurvivalScore & { rank: number; name: string; self: boolean }
type BoardResult =
  | { status: 'ready'; name: string; rows: RankRow[]; unsent: boolean }
  | { status: 'retry' | 'reload'; message: string }

export interface OnlineLeaderboard {
  submit(score: SurvivalScore): void
  query(): Promise<BoardResult>
  onReady(refresh: () => void): () => void
}

export function playerId(value: unknown) {
  if (typeof value !== 'string') return ''
  const id = value.normalize('NFKC').trim()
  return /^[\p{Script=Han}a-zA-Z0-9_-]{1,12}$/u.test(id) ? id : ''
}

const whole = (n: number) => Number.isSafeInteger(n) && n >= 0
export const compareScores = (a: SurvivalScore, b: SurvivalScore) =>
  b.done - a.done || b.kills - a.kills || a.elapsedMs - b.elapsedMs

// The local board is independent of the rolling ten-report archive. Treat missing
// or damaged optional data as an empty board without preventing game recovery.
export function localRankings(data: LocalRankings | undefined, score?: SurvivalScore): LocalRankings {
  const id = playerId(data?.playerId) || '玩家01'
  const best = new Map<string, PersonalBest>()
  function consider(entry: PersonalBest) {
    const owner = playerId(entry?.id)
    if (!owner || !whole(entry.done) || entry.done > WAVE_LIMIT || !whole(entry.kills) || !whole(entry.elapsedMs)) return
    const previous = best.get(owner)
    if (!previous || compareScores(entry, previous) < 0) {
      best.set(owner, { id: owner, done: entry.done, kills: entry.kills, elapsedMs: entry.elapsedMs })
    }
  }
  if (Array.isArray(data?.best)) data.best.forEach(consider)
  if (score) consider({ ...score, id })
  return { playerId: id, best: [...best.values()].sort(compareScores) }
}

// Called on the draft transaction. Local bests commit with the report. An online
// result is returned to the client for submission only after that write succeeds.
export function rankSettlement(before: Profile, draft: Profile, online?: OnlineLeaderboard) {
  const report = draft.reports[0]
  if (!before.active || draft.active || !draft.ending || report?.id !== before.active.id ||
      Object.hasOwn(before.grants, report.id) || !Object.hasOwn(draft.grants, report.id) ||
      report.limit !== WAVE_LIMIT || !whole(report.done) || report.done > WAVE_LIMIT ||
      (report.done === WAVE_LIMIT ? report.end !== '胜利' : report.end !== '阵亡')) return
  let seconds = 0, kills = 0
  for (const wave of report.waves) {
    if (!whole(wave?.kills) || !whole(wave.children ?? 0) || !Number.isFinite(wave.time) || wave.time < 0) return
    seconds += wave.time
    kills += wave.kills + (wave.children ?? 0)
  }
  const score = { done: report.done, kills, elapsedMs: Math.round(seconds * 1000) }
  if (!whole(kills) || !whole(score.elapsedMs)) return
  if (online) return score
  draft.rankings = localRankings(draft.rankings, score)
}

function clock(ms: number) {
  return String(Math.floor(ms / 60000)).padStart(2, '0') + ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + String(ms % 1000).padStart(3, '0')
}

function drawRows(root: HTMLElement, rows: RankRow[]) {
  const table = root.querySelector('table')!
  const body = table.tBodies[0]!
  body.replaceChildren()
  for (const entry of rows) {
    const tr = body.insertRow()
    if (entry.self) tr.setAttribute('aria-current', 'true')
    if (entry.rank <= 3) tr.classList.add('rank-medal')
    if (entry.done === WAVE_LIMIT) tr.classList.add('rank-clear')
    // Platform display names always go through textContent, including for the current player.
    for (const value of [entry.rank, entry.name, entry.done, entry.kills, clock(entry.elapsedMs)]) {
      tr.insertCell().textContent = String(value)
    }
  }
  table.hidden = rows.length === 0
  root.querySelector<HTMLElement>('.rank-status')!.textContent = rows.length ? '' : '暂无成绩，通关或阵亡后上榜'
}

type Host = Pick<Client, 'box' | 'dialog' | 'stop' | 'profile' | 'commit' | 'leaderboard'>

function showLocal(host: Host, root: HTMLElement) {
  const standings = localRankings(host.profile.rankings)
  const input = root.querySelector('input')!
  input.value = standings.playerId
  drawRows(root, standings.best.map(({ id, ...score }, index) => ({
    ...score, rank: index + 1, name: id, self: id === standings.playerId,
  })))
  const hint = root.querySelector<HTMLElement>('.rank-hint')!
  if (host.profile.active && !host.profile.active.elementVersion) {
    input.disabled = true
    root.querySelector('button')!.disabled = true
    hint.textContent = '请先结算旧版对局'
    return
  }
  root.querySelector('form')!.onsubmit = (event) => {
    event.preventDefault()
    const id = playerId(input.value)
    if (!id) {
      hint.textContent = '限 1 至 12 个汉字、字母、数字、下划线或短横线'
      input.focus()
      return
    }
    void host.commit((_, profile) => {
      profile.rankings = { ...standings, playerId: id }
    }, () => {
      if (!root.isConnected) return showLeaderboard(host)
      showLocal(host, root)
      hint.textContent = '已保存，下次结算使用此 ID'
    })
  }
}

function showOnline(host: Host, root: HTMLElement, board: OnlineLeaderboard) {
  const status = root.querySelector<HTMLElement>('.rank-status')!
  const action = root.querySelector('button')!
  let request = 0
  async function refresh() {
    if (!root.isConnected) return
    const current = ++request
    status.textContent = '正在读取排行榜…'
    action.disabled = true
    root.querySelector('table')!.hidden = true
    const result = await board.query()
    if (!root.isConnected || current !== request) return
    action.disabled = false
    const user = root.querySelector<HTMLElement>('.rank-user')!
    user.textContent = ''
    action.onclick = refresh
    if (result.status !== 'ready') {
      status.textContent = result.message
      action.textContent = result.status === 'reload' ? '重新加载游戏' : '重试'
      if (result.status === 'reload') action.onclick = () => window.location.reload()
      return
    }
    user.textContent = '我的账号 · ' + result.name
    action.textContent = '刷新'
    drawRows(root, result.rows)
    if (result.unsent) status.textContent = '最近一次成绩未能确认上榜，战报已保存'
  }
  const unsubscribe = board.onReady(() => {
    // The initial query already awaits a pending identity. Only a late arrival
    // after that query has settled needs a second request.
    if (!action.disabled) void refresh()
  })
  const signal = host.stop.signal
  host.dialog.addEventListener('close', () => {
    unsubscribe()
    signal.removeEventListener('abort', unsubscribe)
  }, { once: true, signal })
  signal.addEventListener('abort', unsubscribe, { once: true })
  void refresh()
}

export function showLeaderboard(host: Host) {
  const board = host.leaderboard
  host.box(board ? '在线排行榜' : '本地排行榜', `<section class="ranking">
    ${board ? '<div class="rank-identity"><b class="rank-user"></b><button type="button">刷新</button><small>前 50 名及本人</small></div>' :
      `<form class="rank-identity">
        <label>玩家 ID <input autocomplete="off" maxlength="12" spellcheck="false"></label>
        <button type="submit">保存 ID</button>
        <small class="rank-hint" role="status">切换 ID 会保留原成绩</small>
      </form>`}
    <div class="rank-list" tabindex="0" aria-label="玩家排名">
      <p class="rank-status" role="status"></p>
      <table hidden>
        <thead><tr><th>名次</th><th>${board ? '平台玩家' : '玩家 ID'}</th><th>守住波数</th><th>总击杀</th><th>战斗用时</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <small>每人保留最佳成绩 · 先比守住波数，再比总击杀，同分用时短者优先</small>
  </section>`)
  const root = host.dialog.querySelector<HTMLElement>('.ranking')!
  if (board) showOnline(host, root, board)
  else showLocal(host, root)
}
