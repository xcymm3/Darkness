// Parse developer downloads in memory. Do not extract supplied paths, copy the full
// profile into a report, or fall back to the ten ordinary (non-consenting) reports.
import { unzipSync } from 'fflate'
import { gunzipSync } from 'node:zlib'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { FORMAT, LIMIT } from '../src/game/cloud-sync.ts'
import type { Session, Study } from '../src/game/playtest.ts'

const budget = 128 * 1024 * 1024
const valid = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const ids = (a: string[]) => Array.isArray(a) && a.every((s) => typeof s === 'string' && /^[A-Z]\d{1,4}$/.test(s))
function validSession(s: Session) {
  return (
    typeof s?.id === 'string' &&
    s.id.length <= 96 &&
    s.id.length > 0 &&
    [s.build, s.latest].every((b) => typeof b === 'string' && /^v[\d.]+\+[0-9a-f]{8}$/.test(b)) &&
    ['campaign', 'prologue', 'classic'].includes(s.mode) &&
    valid(s.difficulty) &&
    ['胜利', '阵亡', '放弃', '主动结束', '未完成'].includes(s.result) &&
    valid(s.done) &&
    Array.isArray(s.waves) &&
    s.waves.length > 0 &&
    s.waves.length <= 20 &&
    s.waves.every((w, i) => {
      const b = w.stats,
        c = w.combat
      return (
        w.wave === i + 1 &&
        Array.isArray(w.slots) &&
        w.slots.length <= 6 &&
        w.slots.every(
          (g) =>
            g === null || (Number.isInteger(g.t) && g.t >= 0 && g.t < 6 && valid(g.l) && Array.isArray(g.aff)),
        ) &&
        ids(w.cards) &&
        ids(w.gear.map((g) => g.id)) &&
        ids(w.trades.map((g) => g.id)) &&
        ids(w.offers.map((o) => o.id)) &&
        w.choices.every((d) => ids(d.options) && (!d.choice || d.options.includes(d.choice))) &&
        w.draws.every((d) => valid(d.cost) && valid(d.coins) && valid(d.lines) && Array.isArray(d.rewards)) &&
        Array.isArray(w.upgrades) &&
        [w.prepMs, w.decisionsMs, w.feeds, w.consumed, w.trashed, w.bagPeak, w.refreshes].every(valid) &&
        (!b ||
          (valid(b.time) &&
            valid(b.kills) &&
            valid(b.children) &&
            valid(b.income) &&
            typeof b.cause === 'string' &&
            valid(b.interest) &&
            valid(b.missed) &&
            b.items &&
            Object.values(b.items).every(valid) &&
            b.damage.length === w.slots.length &&
            b.boss.length === w.slots.length &&
            b.damage.every(valid) &&
            b.boss.every(valid))) &&
        (!c ||
          (valid(c.minimum) &&
            valid(c.max) &&
            valid(c.lowSeconds) &&
            valid(c.chillSeconds) &&
            valid(c.stunSeconds) &&
            Array.isArray(c.slots) &&
            [c.lost, c.recovered, c.excess].every((d) => Object.values(d).every(valid))))
      )
    })
  )
}

export function parseDownloads(inputs: Iterable<Uint8Array>) {
  const studies: Study[] = []
  let ordinary = 0,
    rejected = 0,
    files = 0
  function read(bytes: Uint8Array, depth = 0) {
    if (!bytes.length || depth > 6 || bytes.length > budget) throw Error('下载包过大或嵌套过深')
    if (bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3) {
      if (depth > 1) throw Error('压缩包嵌套过深')
      let total = 0
      const entries = unzipSync(bytes, {
        filter: (entry) => {
          if (entry.name.endsWith('/')) return false
          total += entry.originalSize
          if (total > budget || entry.originalSize > budget) throw Error('解压后超出限制')
          return true
        },
      })
      for (const file of Object.values(entries))
        try {
          read(file, depth + 1)
        } catch {
          rejected++
        }
      return
    }
    if (bytes[0] === 31 && bytes[1] === 139) return read(gunzipSync(bytes, { maxOutputLength: budget }), depth + 1)
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim()
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      if (/^[A-Za-z0-9+/=_-]+$/.test(text)) return read(Buffer.from(text, 'base64'), depth + 1)
      throw Error('无法识别')
    }
    function walk(v: unknown, n: number) {
      if (n > 10 || !v) return
      if (typeof v === 'string') {
        const s = v.trim()
        if (s.startsWith('{') || s.startsWith('[')) walk(JSON.parse(s), n + 1)
        else if (s.length > 48 && /^[A-Za-z0-9+/_=-]+$/.test(s)) {
          const decoded = Buffer.from(s, 'base64')
          if (decoded[0] === 123 || decoded[0] === 31) read(decoded, depth + 1)
        }
        return
      }
      if (typeof v !== 'object') return
      if (Array.isArray(v)) {
        if (typeof v[0] === 'number' && v.length <= LIMIT && (v[0] === 123 || (v[0] === 31 && v[1] === 139)))
          read(Uint8Array.from(v), depth + 1)
        else
          for (const entry of v) {
            try {
              walk(entry, n + 1)
            } catch {
              rejected++
            }
          }
        return
      }
      const doc = v as Record<string, unknown>
      if (doc.format === FORMAT) {
        const a = doc.study as Study | undefined
        if (!a) {
          ordinary++
          return
        }
        if (
          a.schema !== 1 ||
          !/^[a-f0-9]{32}$/.test(a.key) ||
          !Array.isArray(a.history) ||
          a.history.length > 20 ||
          !a.history.every(validSession) ||
          (a.live && !validSession(a.live)) ||
          !a.totals ||
          ![a.totals.started, a.totals.finished, a.totals.cleared, a.totals.wins, a.totals.kills].every(valid)
        )
          throw Error('战报不完整')
        studies.push(a)
        return
      }
      for (const [key, value] of Object.entries(doc)) {
        if (typeof value === 'object' || /blob|payload|^data$|save|content|^value$|garden_progress/i.test(key)) {
          try {
            walk(value, n + 1)
          } catch {
            rejected++
          }
        }
      }
    }
    const count = ordinary + studies.length + rejected
    walk(json, 0)
    if (count === ordinary + studies.length + rejected) rejected++
  }
  for (const data of inputs) {
    files++
    try {
      read(data)
    } catch {
      rejected++
    }
  }
  return { studies, files, rejected, ordinary }
}

export function* downloads(path: string, depth = 0): Generator<Uint8Array> {
  const info = statSync(path)
  if (info.isDirectory()) {
    if (depth > 5) return
    for (const file of readdirSync(path, { withFileTypes: true })) {
      if (file.isSymbolicLink() || file.name.startsWith('.') || file.name === 'analysis') continue
      if (file.isDirectory() || file.isFile()) yield* downloads(join(path, file.name), depth + 1)
    }
  } else if (info.isFile()) {
    if (info.size > budget) throw Error('单个文件超过 128 MiB，请分批导出。')
    yield readFileSync(path)
  }
}
