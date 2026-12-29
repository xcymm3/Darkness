export const themes = ['menu', 'tarot', 'garden', 'eclipse', 'empress', 'afterglow'] as const
export type Theme = (typeof themes)[number]
export type TrackUrl = (key: string) => string
export function sceneTheme(page: string, wave = 0, boss = false): Theme {
  if (page === 'battle') return boss ? (wave === 20 ? 'empress' : 'eclipse') : 'garden'
  if (page === 'report' || page === 'history') return 'afterglow'
  return ['prep', 'party', 'choose'].includes(page) ? 'tarot' : 'menu'
}

type Channel = { name: Theme; source: AudioBufferSourceNode; volume: GainNode; start: number }
const fade = 0.8

// Decode on first use, not at boot. Only keep the two latest scores (normally
// preparation and combat). Resume the previous musical phrase on a return to that scene.
export class Music {
  private resolve: TrackUrl
  private wanted: Theme = 'menu'
  private active?: Channel | undefined
  private loading?: AbortController | undefined
  private cache = new Map<Theme, AudioBuffer>()
  private phase = new Map<Theme, number>()
  private out?: GainNode
  private level = 0.44
  private quiet = false
  private stopped = true
  private failedAt = 0
  constructor(resolve: TrackUrl) {
    this.resolve = resolve
  }
  scene(next: Theme) {
    if (next === this.wanted) return
    // Every new entrance is timed to the opening bars. A pause or a hidden tab
    // keeps its place because it doesn't change the requested scene.
    if (next === 'eclipse' || next === 'empress') this.phase.delete(next)
    this.wanted = next
    this.failedAt = 0
    this.loading?.abort()
    this.loading = undefined
    this.play()
  }
  attach(ctx: AudioContext, bus: AudioNode) {
    if (!this.out) {
      this.out = ctx.createGain()
      this.out.gain.value = this.target()
      this.out.connect(bus)
    }
    if (this.stopped) this.out.gain.setValueAtTime(this.target(), ctx.currentTime)
    this.stopped = false
    this.play()
  }
  levelTo(value: number, paused: boolean) {
    // The page refresh that mounts a boss must preserve its scheduled duck.
    if (this.level === value && this.quiet === paused) return
    this.level = value
    this.quiet = paused
    const bus = this.out
    if (!bus || this.stopped) return
    const t = bus.context.currentTime
    bus.gain.cancelScheduledValues(t)
    bus.gain.setTargetAtTime(this.target(), t, 0.085)
    if (!value) this.stopVoice(0.15)
    else this.play()
  }
  private target() {
    return this.level * (this.quiet ? 0.25 : 1)
  }
  duck(hold = 0.18) {
    if (!this.out || this.stopped || !this.level) return
    const t = this.out.context.currentTime,
      gain = this.out.gain
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(this.target() * 0.36, t, 0.016)
    gain.setTargetAtTime(this.target(), t + hold, 0.18)
  }
  private stopVoice(duration: number) {
    const channel = this.active
    if (!channel) return
    this.active = undefined
    const { source, volume, name, start } = channel
    const t = source.context.currentTime
    this.phase.set(name, (t - start) % source.buffer!.duration)
    const gain = volume.gain
    const level = gain.value
    gain.cancelScheduledValues(t)
    gain.setValueAtTime(level, t)
    gain.linearRampToValueAtTime(0, t + duration)
    source.stop(t + duration)
  }
  private play() {
    if (!this.out || this.stopped || this.level <= 0 || this.active?.name === this.wanted || this.loading)
      return
    if (this.failedAt && Date.now() - this.failedAt < 15000) return
    const gate = (this.loading = new AbortController())
    const ctx = this.out.context as AudioContext,
      name = this.wanted
    const load = async () => {
      let buffer = this.cache.get(name)
      if (!buffer) {
        const response = await fetch(this.resolve('dusk-' + name), { signal: gate.signal })
        if (!response.ok) throw Error('music')
        const bytes = await response.arrayBuffer()
        if (gate.signal.aborted) return
        buffer = await ctx.decodeAudioData(bytes)
      }
      if (gate.signal.aborted || this.stopped || this.wanted !== name || !this.level) return
      this.cache.delete(name)
      if (this.cache.size >= 2) this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(name, buffer)
      const source = ctx.createBufferSource(),
        volume = ctx.createGain()
      source.buffer = buffer
      source.loop = true
      source.connect(volume)
      volume.connect(this.out!)
      source.onended = () => {
        source.disconnect()
        volume.disconnect()
      }
      const t = ctx.currentTime,
        offset = this.phase.get(name) ?? 0
      volume.gain.setValueAtTime(0, t)
      volume.gain.linearRampToValueAtTime(1, t + fade)
      source.start(t, offset)
      this.stopVoice(fade)
      this.active = { source, volume, name, start: t - offset }
    }
    void load()
      .catch(() => {
        if (!gate.signal.aborted) {
          this.failedAt = Date.now()
          this.stopVoice(0.25)
        }
      })
      .finally(() => {
        if (this.loading === gate) this.loading = undefined
      })
  }
  hush() {
    this.stopped = true
    // Silence both sides of a crossfade, including the voice already fading away.
    if (this.out) {
      const t = this.out.context.currentTime
      this.out.gain.cancelScheduledValues(t)
      this.out.gain.setValueAtTime(0, t)
    }
    this.loading?.abort()
    this.loading = undefined
    this.stopVoice(0)
  }
  dispose() {
    this.hush()
    this.cache.clear()
    this.out?.disconnect()
  }
}
