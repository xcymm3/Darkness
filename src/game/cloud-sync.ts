import type { Profile } from './state.ts'
import { validate } from './save.ts'
import { VERSION } from './version.ts'
import type { Study } from './playtest.ts'

export const SLOT = 'garden_progress_v1'
export const LIMIT = 2 * 1024 * 1024
export const FORMAT = 'darkness.garden.progress.1'
export type Snapshot = { format: typeof FORMAT; build: string; profile: Profile; study?: Study }
type Response = { result: string; source?: string; updated_at?: number; blob?: Uint8Array | null }
export type CloudPort = {
  online: () => boolean
  get: () => Promise<Response>
  put: (
    bytes: Uint8Array,
    fields: Record<string, number | string>,
    expected: number | undefined,
  ) => Promise<Response>
  acknowledge: (receipt: string) => void
  changed: () => void
}
type Decision = 'restore' | 'upload' | 'same' | 'conflict' | 'new'
export function compareProgress(local: Profile, remote: Profile | null, base: string): Decision {
  if (!remote) return base ? 'conflict' : local.sync ? 'upload' : 'new'
  if (local.receipt === remote.receipt) return 'same'
  if (!local.rev || local.receipt === base) return 'restore'
  if (remote.receipt === base && local.sync) return 'upload'
  return 'conflict'
}

export function encodeProgress(p: Profile, limit = LIMIT) {
  const { sync, rankings, study, ...profile } = p
  const archive = study && { ...study, history: study.history.slice(0, 20) }
  // Normal saves are readable JSON. Drop only the oldest optional detail if near the SDK quota.
  const pack = () =>
    new TextEncoder().encode(
      JSON.stringify({ format: FORMAT, build: VERSION, profile, study: archive }, (key, value) =>
        typeof value === 'number' && !Number.isFinite(value) ? null : value,
      ),
    )
  let bytes = pack()
  while (bytes.length > limit && archive?.history.length) {
    archive.history.pop()
    bytes = pack()
  }
  if (bytes.length > limit) throw Error('云存档容量不足，进度已留在本机')
  return { bytes, records: archive?.history.length ?? 0 }
}
// Keep a text format for small saves. Bound gzip expansion before parsing downloaded data.
const expandedLimit = 12 * 1024 * 1024
async function transform(bytes: Uint8Array, codec: CompressionStream | DecompressionStream, limit: number) {
  const stream = new Blob([Uint8Array.from(bytes)]).stream().pipeThrough(codec)
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const part = await reader.read()
    if (part.done) break
    size += part.value.length
    if (size > limit) {
      await reader.cancel()
      throw Error('存档超过容量上限')
    }
    chunks.push(part.value)
  }
  const result = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    result.set(chunk, at)
    at += chunk.length
  }
  return result
}
export async function packCloud(p: Profile) {
  if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined')
    return encodeProgress(p)
  const full = encodeProgress(p, expandedLimit)
  if (full.bytes.length <= 32768) return full
  try {
    const bytes = await transform(full.bytes, new CompressionStream('gzip'), LIMIT)
    return { bytes, records: full.records }
  } catch {
    return encodeProgress(p)
  }
}
export async function unpackCloud(bytes: Uint8Array) {
  if (bytes.length > LIMIT) throw Error('异常云存档大小')
  if (bytes[0] === 31 && bytes[1] === 139)
    return decodeProgress(await transform(bytes, new DecompressionStream('gzip'), expandedLimit))
  return decodeProgress(bytes)
}
export function decodeProgress(bytes: Uint8Array): Profile {
  if (!bytes.length || bytes.length > expandedLimit) throw Error('异常云存档大小')
  const doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes), (key, value) => {
    if (
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype' ||
      (typeof value === 'string' && /[<>]/.test(value))
    )
      throw Error('非法存档内容')
    return value
  }) as Snapshot
  if (
    doc.format !== FORMAT ||
    !doc.profile?.receipt ||
    typeof doc.profile.receipt !== 'string' ||
    typeof doc.profile.ending !== 'boolean' ||
    doc.profile.rev < 1 ||
    doc.profile.study ||
    doc.profile.reports?.some(
      (r) => !Array.isArray(r.waves) || !Array.isArray(r.gear) || !Array.isArray(r.cards),
    ) ||
    typeof doc.profile.sync !== 'undefined' ||
    doc.profile.rankings ||
    (doc.profile.ending && !doc.profile.reports?.length)
  )
    throw Error('无法识别存档')
  const p = validate(doc.profile)
  p.sync = true
  const a = doc.study
  if (a !== undefined) {
    if (
      p.sharingChoice?.enabled === false ||
      a.schema !== 1 ||
      !/^[a-f0-9]{32}$/.test(a.key) ||
      !a.totals ||
      !Array.isArray(a.history) ||
      a.history.length > 20 ||
      (a.live &&
        (a.live.id !== p.active?.id || !a.live.waves?.length || a.live.waves.at(-1)?.wave !== p.active.done + 1))
    )
      throw Error('战报结构异常')
    p.study = a
  }
  return p
}

export class CloudChannel {
  private port: CloudPort
  private token: number | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private pending: Profile | null = null
  private active: Promise<void> | undefined
  private closed = false
  private allowed = false
  private verified = false
  base: string
  status = '等待连接'
  constructor(port: CloudPort, base: string) {
    this.port = port
    this.base = base
  }
  private label(status: string) {
    this.status = status
    if (!this.closed) this.port.changed()
  }
  private check() {
    if (this.closed || !this.port.online()) throw Error('平台身份已变化，请重进游戏')
  }
  private tokenOf(r: Response) {
    if (!r.updated_at || r.updated_at <= 0 || !Number.isSafeInteger(r.updated_at))
      throw Error('云端未返回存档版本')
    return r.updated_at
  }
  async read() {
    await this.pause()
    this.check()
    this.verified = false
    this.label('正在核对云存档')
    const reply = await this.port.get()
    this.check()
    if (reply.source !== 'cloud') throw Error('未连接云端')
    if (reply.result === 'NOT_FOUND') {
      this.token = undefined
      this.verified = true
      return null
    }
    if (reply.result !== 'OK' || !reply.blob) throw Error('云端读取失败')
    this.token = this.tokenOf(reply)
    const profile = await unpackCloud(reply.blob)
    this.check()
    this.verified = true
    return profile
  }
  accept(remote: Profile) {
    this.check()
    this.base = remote.receipt
    this.port.acknowledge(this.base)
    this.allowed = true
    this.label('已同步')
  }
  enable(local: Profile) {
    this.check()
    if (!this.verified) throw Error('请先核对云存档')
    this.allowed = true
    this.save(local, true)
  }
  save(p: Profile, immediate = false) {
    if (this.closed || !p.sync || !this.allowed) return
    if (p.receipt === this.base && !this.active && !this.pending) return
    this.pending = p
    clearTimeout(this.timer)
    this.label('待同步')
    if (immediate) void this.flush()
    else this.timer = setTimeout(() => void this.flush(), 1500)
  }
  async flush() {
    clearTimeout(this.timer)
    if (this.active) return this.active
    if (!this.pending || !this.allowed || this.closed) return
    this.active = this.drain()
    try {
      await this.active
    } finally {
      this.active = undefined
      if (this.pending && this.allowed) void this.flush()
    }
  }
  private async drain() {
    try {
      while (this.pending && this.allowed && !this.closed) {
        const p: Profile = this.pending
        this.pending = null
        this.check()
        this.label('同步中')
        const { bytes, records } = await packCloud(p)
        this.check()
        if (!this.allowed || this.pending) continue
        // A new slot has no timestamp. Recheck just before creating it on first launch.
        if (this.token === undefined) {
          const fresh = await this.port.get()
          this.check()
          if (fresh.source !== 'cloud' || fresh.result !== 'NOT_FOUND') {
            this.fail(fresh.result === 'OK' ? '进度冲突，待选择' : '仅本机保存，待重试')
            return
          }
          if (!this.allowed || this.pending) continue
        }
        const reply = await this.port.put(
          bytes,
          {
            build: VERSION,
            wave: p.active?.done ?? 0,
            reports: records,
            sharing: p.study ? 1 : 0,
            crystals: p.crystal,
          },
          this.token,
        )
        this.check()
        if (reply.source !== 'cloud' || reply.result !== 'OK') {
          this.fail(reply.result === 'CONFLICT' ? '进度冲突，待选择' : '仅本机保存，待重试')
          return
        }
        this.token = this.tokenOf(reply)
        this.base = p.receipt
        this.port.acknowledge(this.base)
        this.label('已同步')
      }
    } catch {
      this.fail('仅本机保存，待重试')
    }
  }
  fail(message: string) {
    this.verified = false
    this.allowed = false
    this.pending = null
    this.label(message)
  }
  waitForChoice() {
    this.allowed = false
    this.label('进度冲突，待选择')
  }
  get writable() {
    return this.allowed && this.verified
  }
  async pause() {
    this.allowed = false
    this.pending = null
    clearTimeout(this.timer)
    await this.active
  }
  dispose() {
    this.closed = true
    void this.pause()
  }
}
