// Short mono cues generated once on demand, shared by the Web and Craft clients.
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
  hit: [air(0, 0.102, 0.061), thump(0, 435, 0.095, 0.059)],
  kill: [[0, 0.14, 340, 60, 0.122, 'reed'], air(0.014, 0.108, 0.14), thump(0.012, 185, 0.125)],
  harm: [air(0, 0.165, 0.137), [0, 0.22, 232, 56, 0.21, 'reed'], thump(0.027, 158, 0.25, 0.19)],
  coin: [
    thump(0, 840, 0.046, 0.027),
    air(0.002, 0.019, 0.024),
    bell(0.005, 1064, 0.072, 0.103),
    bell(0.012, 2558, 0.021, 0.076),
    bell(0.046, 1586, 0.055, 0.19),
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
}
export class SoundBank {
  private ctx?: AudioContext
  private bus?: DynamicsCompressorNode
  private buffers = new Map<Cue, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private last = new Map<Cue, number>()
  private reel: AudioBufferSourceNode | null = null
  private muted: () => boolean
  constructor(muted: () => boolean) {
    this.muted = muted
  }
  // Browser autoplay policies require creation/resume in a user gesture, before asynchronous saves.
  unlock() {
    if (this.muted()) return
    try {
      if (!this.ctx) {
        const ctx = new AudioContext()
        this.bus = ctx.createDynamicsCompressor()
        this.bus.threshold.value = -13
        this.bus.ratio.value = 7
        this.bus.connect(ctx.destination)
        this.ctx = ctx
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Embedded browsers can disable audio entirely. */
    }
  }
  play(cue: Cue, rate = 1) {
    const ctx = this.ctx
    if (!ctx || !this.bus || this.muted() || ctx.state === 'closed') return
    const time = ctx.currentTime,
      gap = spacing[cue] ?? 0
    if (time - (this.last.get(cue) ?? -1) < gap) return
    if (cue === 'spool' && this.reel) return
    if (this.active.size >= 10 && ['hit', 'kill', 'coin', 'bow', 'lunge', 'tap'].includes(cue)) return
    try {
      let buffer = this.buffers.get(cue)
      if (!buffer) {
        const samples = synth(cue)
        buffer = ctx.createBuffer(1, samples.length, sampleRate)
        buffer.getChannelData(0).set(samples)
        this.buffers.set(cue, buffer)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value =
        rate * (cue === 'coin' && time - (this.last.get(cue) ?? -1) < 0.38 ? 1.12 : 1)
      source.loop = cue === 'spool'
      source.connect(this.bus)
      source.onended = () => {
        this.active.delete(source)
        source.disconnect()
      }
      source.start()
      this.last.set(cue, time)
      this.active.add(source)
      if (source.loop) this.reel = source
    } catch {
      /* Playback failure must not interrupt a transaction or combat frame. */
    }
  }
  stopRoll() {
    this.reel?.stop()
    this.reel = null
  }
  hush() {
    this.reel = null
    for (const voice of this.active) voice.stop()
    this.active.clear()
    this.last.clear()
  }
  dispose() {
    this.hush()
    void this.ctx?.close().catch(() => {})
    this.buffers.clear()
  }
}
