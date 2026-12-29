import { Music, type TrackUrl } from './music.ts'
import { effectsEnd, samples } from './effect-samples.ts'

// Keep actions responsive while the shared sound file loads, or if it fails.
// These offline cues are discarded as soon as the recorded samples are ready.
type Layer = [
  start: number,
  duration: number,
  hz: number,
  end: number,
  gain: number,
  voice?: 'bell' | 'air' | 'reed',
]
const bell = (at: number, f: number, v = 0.13, len = 0.24): Layer => [at, len, f, f * 0.998, v, 'bell']
const thump = (at: number, f: number, v = 0.18, len = 0.09): Layer => [at, len, f, f * 0.32, v]
const air = (at: number, v: number, len: number): Layer => [at, len, 0, 0, v, 'air']
const chord = (...notes: number[]) => notes.map((f, i) => bell(i * 0.082, f, 0.13, 0.4))
export const score = {
  tap: [thump(0, 760, 0.09, 0.047)],
  page: [air(0, 0.09, 0.14), thump(0.034, 311, 0.058)],
  pause: [thump(0, 395), thump(0.073, 299, 0.107)],
  resume: [thump(0, 299), thump(0.073, 395, 0.107)],
  skill: [air(0, 0.075, 0.36), ...chord(440, 554, 880)],
  achievement: [thump(0, 225), ...chord(392, 587, 784, 988)],
  rank: [air(0, 0.075, 0.19), bell(0.084, 596, 0.08)],
  settle: [air(0, 0.104, 0.18), thump(0.088, 185), bell(0.15, 660, 0.08)],
  pull: [thump(0, 384), air(0, 0.102, 0.12), [0.025, 0.22, 155, 415, 0.076, 'reed'], thump(0.14, 288, 0.135)],
  spool: [
    thump(0, 392, 0.079, 0.049),
    air(0.01, 0.038, 0.058),
    thump(0.078, 520, 0.061, 0.05),
    air(0.09, 0.03, 0.05),
  ],
  stop1: [thump(0, 310), bell(0.008, 490, 0.07, 0.16)],
  stop2: [thump(0, 360), bell(0.008, 587, 0.08, 0.17)],
  stop3: [thump(0, 424), bell(0.008, 740, 0.08, 0.18)],
  // Reward accents fit the reveal window. Only one plays, regardless of the number of prizes.
  win: [thump(0, 414, 0.09, 0.048), bell(0.008, 988, 0.117, 0.23), bell(0.05, 1983, 0.054, 0.29)],
  winDouble: [
    thump(0, 390, 0.12),
    bell(0.004, 816, 0.13),
    thump(0.115, 495, 0.097),
    bell(0.119, 1240, 0.13, 0.31),
  ],
  winTriple: [
    air(0, 0.075, 0.21),
    [0, 0.23, 210, 640, 0.091, 'reed'],
    bell(0.095, 660, 0.13, 0.4),
    bell(0.11, 1316, 0.093, 0.38),
    bell(0.135, 2055, 0.041, 0.34),
  ],
  winBurst: [
    [0, 0.14, 145, 385, 0.105, 'reed'],
    thump(0.085, 244, 0.245, 0.37),
    air(0.09, 0.154, 0.25),
    bell(0.098, 484, 0.12, 0.445),
    bell(0.128, 1474, 0.08, 0.32),
  ],
  winEpic: [
    bell(0, 784, 0.129, 0.29),
    air(0.066, 0.075, 0.23),
    [0.115, 0.26, 640, 1730, 0.067],
    bell(0.235, 1568, 0.093, 0.31),
    bell(0.252, 2354, 0.042, 0.285),
  ],
  winLegendary: [
    bell(0, 1024, 0.112, 0.22),
    [0.008, 0.12, 395, 112, 0.098, 'reed'],
    thump(0.165, 328, 0.155, 0.27),
    air(0.17, 0.109, 0.16),
    bell(0.177, 1046, 0.152, 0.415),
    bell(0.192, 1564, 0.09, 0.38),
    bell(0.28, 2624, 0.047, 0.277),
  ],
  winFull: [
    [0, 0.24, 107, 392, 0.149, 'reed'],
    air(0.026, 0.077, 0.22),
    thump(0.118, 205, 0.26, 0.46),
    bell(0.124, 523, 0.16, 0.47),
    bell(0.135, 1052, 0.118, 0.42),
    bell(0.203, 2093, 0.068, 0.38),
    bell(0.284, 3134, 0.049, 0.302),
  ],
  nudge: [[0, 0.11, 296, 580, 0.11, 'reed'], thump(0.09, 526), bell(0.11, 880, 0.09, 0.14)],
  bag: [bell(0, 830, 0.09, 0.16), bell(0.04, 1108, 0.09, 0.13)],
  slots: [[0, 0.12, 368, 580, 0.09], bell(0.043, 880), bell(0.08, 1318, 0.07)],
  bench: [thump(0, 500), bell(0.024, 659, 0.12, 0.19)],
  forge: [air(0, 0.13, 0.27), [0, 0.22, 170, 680, 0.1], ...chord(330, 494, 659, 988)],
  trash: [air(0, 0.16, 0.21), thump(0.01, 272), thump(0.074, 141), [0.02, 0.185, 720, 120, 0.079, 'reed']],
  full: [thump(0, 197, 0.14), thump(0.064, 170, 0.13)],
  shop: [air(0, 0.11, 0.15), thump(0.06, 366, 0.12), thump(0.12, 434, 0.1)],
  buy: [thump(0, 312), bell(0.018, 1108), bell(0.088, 1661), bell(0.133, 2217, 0.051)],
  sell: [bell(0, 1661), bell(0.063, 1108), thump(0.107, 388)],
  boost: chord(494, 659, 988),
  // Gestures and transients use the existing instrument bank. Long voices are
  // reserved for rare attacks, keeping the centre clear for incoming attacks.
  fireCast: [air(0, 0.072, 0.19), [0, 0.105, 150, 410, 0.062, 'reed'], thump(0.047, 195, 0.049)],
  iceCast: [bell(0, 1631, 0.042, 0.29), bell(0.035, 2222, 0.025, 0.17), air(0, 0.032, 0.14)],
  voltCast: [[0, 0.05, 1800, 370, 0.05, 'reed'], air(0, 0.11, 0.065), air(0.049, 0.045, 0.059)],
  poisonCast: [thump(0, 480, 0.058, 0.096), [0.035, 0.12, 320, 660, 0.043], air(0.052, 0.045, 0.15)],
  windCast: [air(0, 0.051, 0.23), air(0.045, 0.069, 0.15), [0.01, 0.11, 610, 970, 0.031]],
  darkCast: [[0, 0.21, 97, 159, 0.079, 'reed'], [0.03, 0.19, 313, 217, 0.034], air(0.045, 0.047, 0.17)],
  cinder: [thump(0, 177, 0.1, 0.125), air(0.005, 0.095, 0.11), air(0.065, 0.045, 0.049)],
  crystal: [bell(0, 2257, 0.048, 0.119), bell(0.022, 1537, 0.033, 0.175), air(0, 0.084, 0.068)],
  arc: [air(0, 0.126, 0.045), [0.008, 0.068, 952, 80, 0.047, 'reed'], air(0.051, 0.048, 0.037)],
  acid: [thump(0, 608, 0.062, 0.078), [0.03, 0.074, 430, 699, 0.042], air(0.028, 0.047, 0.17)],
  slice: [air(0, 0.098, 0.075), [0, 0.079, 1240, 430, 0.044], thump(0.01, 430, 0.042, 0.054)],
  wraith: [thump(0, 198, 0.093, 0.1), [0.018, 0.144, 429, 148, 0.043, 'reed'], air(0.047, 0.048, 0.12)],
  critical: [air(0, 0.077, 0.052), bell(0.009, 1191, 0.055, 0.139), thump(0.003, 284, 0.091, 0.093)],
  eliteBreak: [
    air(0, 0.15, 0.16),
    bell(0.02, 1135, 0.08, 0.24),
    bell(0.059, 742, 0.06, 0.29),
    thump(0.04, 232, 0.09, 0.18),
  ],
  royalWarn: [bell(0, 313, 0.117, 0.35), bell(0.085, 469, 0.092, 0.36), thump(0.11, 137, 0.09, 0.27)],
  eliteWarn: [thump(0, 219, 0.128, 0.18), bell(0.042, 686, 0.075, 0.34)],
  omen: [air(0, 0.09, 0.25), [0, 0.36, 274, 551, 0.046], bell(0.038, 806, 0.04, 0.32)],
  sun: [thump(0, 146, 0.157, 0.44), air(0.035, 0.138, 0.49), [0.109, 0.26, 380, 76, 0.075, 'reed']],
  glacier: [
    air(0, 0.048, 0.35),
    bell(0, 987, 0.061, 0.51),
    bell(0.08, 1506, 0.04, 0.42),
    bell(0.11, 2098, 0.023, 0.32),
  ],
  thunder: [air(0, 0.132, 0.139), air(0.08, 0.075, 0.34), thump(0.039, 124, 0.167, 0.41)],
  blight: [
    [0, 0.29, 108, 402, 0.059, 'reed'],
    thump(0.049, 499, 0.078, 0.12),
    thump(0.15, 571, 0.074, 0.13),
    air(0.15, 0.061, 0.43),
  ],
  storm: [air(0, 0.115, 0.45), [0.01, 0.23, 343, 1002, 0.045], [0.106, 0.33, 514, 188, 0.05]],
  void: [[0, 0.54, 147, 65, 0.126, 'reed'], bell(0.07, 493, 0.08, 0.53), air(0, 0.081, 0.48)],
  hit: [air(0, 0.102, 0.061), thump(0, 435, 0.095, 0.059)],
  kill: [[0, 0.14, 340, 60, 0.122, 'reed'], air(0.014, 0.108, 0.14), thump(0.012, 185, 0.125)],
  harm: [air(0, 0.165, 0.137), [0, 0.22, 232, 56, 0.21, 'reed'], thump(0.027, 158, 0.25, 0.19)],
  // A dull contact, two close rim resonances and a quiet second contact.
  // The high partial decays first so a chest opening leaves room for warnings.
  coin: [
    thump(0, 691, 0.051, 0.021),
    air(0, 0.032, 0.014),
    bell(0.001, 1083, 0.066, 0.172),
    [0.001, 0.115, 1098, 1095, 0.024],
    [0.003, 0.069, 2587, 2579, 0.032],
    thump(0.023, 881, 0.024, 0.012),
    bell(0.024, 1593, 0.037, 0.091),
  ],
  chest: [thump(0, 263), air(0, 0.1, 0.13), ...chord(880, 1175, 1480)],
  warn: [bell(0, 349, 0.113, 0.31), bell(0.1, 330, 0.095, 0.27)],
  lunge: [air(0, 0.165, 0.22), [0, 0.17, 320, 94, 0.11]],
  bow: [[0, 0.128, 945, 368, 0.09, 'reed'], air(0, 0.07, 0.09)],
  quake: [thump(0, 173, 0.25, 0.38), air(0.014, 0.17, 0.35), [0.04, 0.38, 112, 53, 0.12, 'reed']],
  boss: [
    [0, 1.02, 147, 98, 0.14, 'reed'],
    bell(0.08, 294, 0.12, 0.9),
    bell(0.32, 220, 0.14, 0.7),
    thump(0.27, 125, 0.25, 0.6),
  ],
  bossQuick: [thump(0, 167, 0.22, 0.4), bell(0.118, 238, 0.14, 0.61)],
  empressIntro: [air(0, 0.077, 0.8), ...chord(392, 587, 880), bell(0.42, 196, 0.146, 1.2)],
  empressQuick: [air(0, 0.09, 0.42), bell(0.078, 784), bell(0.22, 294, 0.14, 0.59)],
  eclipse: [
    air(0, 0.13, 0.63),
    [0, 0.6, 105, 283, 0.12, 'reed'],
    bell(0.13, 349, 0.14, 0.7),
    bell(0.24, 370, 0.126, 0.69),
    thump(0.38, 156, 0.22, 0.55),
  ],
  shatter: [
    thump(0, 180, 0.25, 0.52),
    air(0.02, 0.18, 0.52),
    bell(0.1, 660),
    bell(0.18, 587),
    bell(0.25, 440, 0.16, 0.79),
  ],
  clear: chord(440, 659, 880),
  victory: [...chord(440, 587, 740, 880), bell(0.37, 1175, 0.145, 0.86), bell(0.39, 587, 0.125, 0.84)],
  loss: [[0, 0.64, 220, 98, 0.14, 'reed'], bell(0.08, 293, 0.1, 0.74), bell(0.32, 147, 0.165, 0.61)],
} satisfies Record<string, Layer[]>
export type Cue = keyof typeof score
export const sampleRate = 24000
export function synth(cue: Cue) {
  const layers: Layer[] = score[cue]
  const pcm = new Float32Array(Math.ceil(sampleRate * Math.max(...layers.map(([at, len]) => at + len))))
  let seed = 781,
    low = 0
  for (const [at, len, f, end, v, voice] of layers) {
    const first = Math.round(at * sampleRate),
      n = Math.round(len * sampleRate)
    let phase = 0
    for (let j = 0; j < n; j++) {
      const t = j / n
      phase += (Math.PI * 2 * (f + (end - f) * t)) / sampleRate
      const env = v * Math.min(1, j / 60) * (1 - t) ** (voice === 'reed' ? 1.6 : 2.7)
      let s = Math.sin(phase)
      if (voice === 'air') {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        low += 0.58 * (seed / 2147483648 - 1 - low)
        s = low
      } else if (voice === 'bell')
        s += 0.32 * Math.sin(phase * 2.018) * (1 - t) + 0.14 * Math.sin(phase * 3.8) * (1 - t) ** 3
      else if (voice === 'reed') s += 0.34 * Math.sin(phase * 2) + 0.18 * Math.sin(phase * 3)
      pcm[first + j] = pcm[first + j]! + s * env
    }
  }
  return pcm
}
export const casting = ['fireCast', 'iceCast', 'voltCast', 'poisonCast', 'windCast', 'darkCast'] as const
export const impacts = ['cinder', 'crystal', 'arc', 'acid', 'slice', 'wraith'] as const
export const signature = ['sun', 'glacier', 'thunder', 'blight', 'storm', 'void'] as const
const layers = new Map<Cue, number>()
for (const k of ['hit', 'kill', 'tap', 'coin', ...impacts] as const) layers.set(k, 0)
for (const k of [...casting, 'bow', 'lunge'] as const) layers.set(k, 1)
for (const k of ['critical', 'omen', ...signature, 'eliteBreak'] as const) layers.set(k, 2)
for (const k of ['eliteWarn', 'quake', 'warn'] as const) layers.set(k, 3)
const arrivals = ['boss', 'bossQuick', 'empressIntro', 'empressQuick'] as const
for (const k of ['eclipse', 'royalWarn', ...arrivals, 'shatter'] as const) layers.set(k, 4)
layers.set('harm', 5)
export const priority = (cue: Cue) => layers.get(cue) ?? 3
const spacing: Partial<Record<Cue, number>> = {
  hit: 0.08,
  kill: 0.105,
  harm: 0.16,
  coin: 0.12,
  quake: 0.16,
  warn: 0.43,
  lunge: 0.14,
  bow: 0.15,
  chest: 0.23,
  critical: 0.18,
  eliteBreak: 0.22,
  eliteWarn: 0.48,
  royalWarn: 0.35,
  omen: 0.46,
  ...Object.fromEntries(casting.map((k) => [k, 0.17])),
  ...Object.fromEntries(impacts.map((k) => [k, 0.112])),
  ...Object.fromEntries(signature.map((k) => [k, 0.55])),
}
export class SoundBank {
  private ctx?: AudioContext
  private bus?: GainNode
  private master?: DynamicsCompressorNode
  private effects = 0.82
  private lastImpact = -1
  private resolve: TrackUrl
  private recording: AudioBuffer | undefined
  private loading: AbortController | undefined
  private retryAt = 0
  readonly music: Music
  private buffers = new Map<Cue, AudioBuffer>()
  private active = new Map<AudioBufferSourceNode, number>()
  private last = new Map<Cue, number>()
  private reel: AudioBufferSourceNode | null = null
  private muted: () => boolean
  constructor(muted: () => boolean, resolve?: TrackUrl) {
    this.muted = muted
    this.resolve = resolve ?? ((k) => new URL('./moon/' + k + '.mp3', document.baseURI).href)
    this.music = new Music(this.resolve)
  }
  // One download and one decode for all effects. Never replay an event after
  // its frame has passed, even if the first request arrived mid-animation.
  private async loadEffects() {
    const ctx = this.ctx
    if (!ctx || !this.effects || this.muted() || this.recording || this.loading) return
    if (ctx.currentTime < this.retryAt || ctx.state === 'closed') return
    const gate = (this.loading = new AbortController())
    try {
      const response = await fetch(this.resolve('dusk-effects'), { signal: gate.signal })
      if (!response.ok) throw Error('effects')
      const bytes = await response.arrayBuffer()
      if (gate.signal.aborted) return
      const buffer = await ctx.decodeAudioData(bytes)
      if (gate.signal.aborted) return
      if (buffer.duration * 1000 < effectsEnd) throw Error('incomplete effects')
      this.recording = buffer
      this.buffers.clear()
    } catch {
      if (!gate.signal.aborted) this.retryAt = ctx.currentTime + 15
    } finally {
      if (this.loading === gate) this.loading = undefined
    }
  }
  arrival(wave: number, reduced: boolean) {
    if (wave === 20) this.play(reduced ? 'empressQuick' : 'empressIntro')
    else this.play(reduced ? 'bossQuick' : 'boss')
  }
  mix(effects: number, music: number, paused = false) {
    this.effects = effects / 100
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.effects, this.ctx.currentTime, 0.025)
    if (this.effects) void this.loadEffects()
    else this.stopEffects()
    this.music.levelTo(music / 100, paused)
  }
  flush(cues: Set<Cue>) {
    for (const cue of [...cues].sort((a, b) => priority(b) - priority(a))) this.play(cue)
    cues.clear()
  }
  // Browser autoplay policies require creation/resume in a user gesture, before asynchronous saves.
  unlock() {
    if (this.muted()) return
    try {
      if (!this.ctx) {
        const ctx = new AudioContext()
        const master = (this.master = ctx.createDynamicsCompressor())
        master.threshold.value = -13
        master.ratio.value = 7
        master.connect(ctx.destination)
        this.bus = ctx.createGain()
        this.bus.gain.value = this.effects
        this.bus.connect(master)
        this.ctx = ctx
      }
      if (this.master) this.music.attach(this.ctx, this.master)
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
      void this.loadEffects()
    } catch {
      /* Embedded browsers can disable audio entirely. */
    }
  }
  play(cue: Cue, rate = 1) {
    const ctx = this.ctx
    if (!ctx || !this.bus || this.muted() || ctx.state === 'closed') return
    const rank = priority(cue)
    const time = ctx.currentTime,
      elapsed = time - (this.last.get(cue) ?? -1)
    if (elapsed < (spacing[cue] ?? 0)) return
    if (cue === 'spool' && this.reel) return
    if (!this.effects) return
    if (rank >= 4) {
      const intro = arrivals.some((k) => k === cue)
      this.music.duck(intro ? (samples[cue][1] / 1000) * 0.62 : 0.18)
    }
    const contact = cue === 'hit' || impacts.some((k) => k === cue)
    if (contact && time - this.lastImpact < 0.072) return
    if (rank < 3 && time - Math.max(this.last.get('harm') ?? -1, this.last.get('royalWarn') ?? -1) < 0.095)
      return
    if (this.active.size >= 6 + rank && rank <= 2) return
    try {
      if (this.active.size >= 12) {
        let low = rank,
          voice: AudioBufferSourceNode | undefined
        for (const [node, n] of this.active)
          if (n < low && !node.loop) {
            voice = node
            low = n
          }
        if (!voice) return
        voice.stop()
        this.active.delete(voice)
      }
      let buffer = this.recording ?? this.buffers.get(cue)
      if (!buffer) {
        const pcm = synth(cue)
        buffer = ctx.createBuffer(1, pcm.length, sampleRate)
        buffer.getChannelData(0).set(pcm)
        this.buffers.set(cue, buffer)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      // Sample the audio clock for slight variation without drawing from the run's RNG.
      const vary = elapsed < 0.38 && (cue === 'coin' || contact || rank === 1)
      source.playbackRate.value = rate * (vary ? 1 + 0.032 * Math.sin(time * 71) : 1)
      source.loop = cue === 'spool'
      source.connect(this.bus)
      source.onended = () => {
        this.active.delete(source)
        source.disconnect()
      }
      if (this.recording) {
        const [start, duration] = samples[cue]
        if (source.loop) {
          source.loopStart = start / 1000
          source.loopEnd = (start + duration) / 1000
          source.start(0, source.loopStart)
        } else source.start(0, start / 1000, duration / 1000)
      } else source.start()
      this.last.set(cue, time)
      if (contact) this.lastImpact = time
      this.active.set(source, rank)
      if (source.loop) this.reel = source
    } catch {
      /* Playback failure must not interrupt a transaction or combat frame. */
    }
  }
  stopRoll() {
    this.reel?.stop()
    this.reel = null
  }
  private stopEffects() {
    this.loading?.abort()
    this.loading = undefined
    this.reel = null
    this.lastImpact = -1
    for (const voice of this.active.keys()) voice.stop()
    this.active.clear()
    this.last.clear()
  }
  hush() {
    this.stopEffects()
    this.music.hush()
  }
  dispose() {
    this.hush()
    this.music.dispose()
    void this.ctx?.close().catch(() => {})
    this.recording = undefined
    this.buffers.clear()
  }
}
