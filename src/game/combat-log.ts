// Opt-in counters attached to a live battle only. No extra RNG or wall-clock input.
type Breakdown = Record<string, number>
const add = (map: Breakdown, key: string, n: number) => {
  map[key] = (map[key] ?? 0) + n
}
type Sample = {
  tick: number
  hp: number
  shield: number
  enemies: number
  shots: number
  hits: Breakdown
  healed: number
}

export class CombatLog {
  max: number
  minimum: number
  lowTicks = 0
  shield = 0
  lost: Breakdown = {}
  recovered: Breakdown = {}
  excess: Breakdown = {}
  slots: { hits: number; crits: number; status: number; effects: number; overkill: number; kills: number }[]
  chillTicks = 0
  stunTicks = 0
  bossHalf?: number
  private window: Sample[] = []
  private incoming = new Map<string, number>()
  private hits: Breakdown = {}
  private healed = 0

  constructor(max: number, slots: number, startingHP = max) {
    this.max = max
    this.minimum = startingHP
    this.slots = Array.from({ length: slots }, () => ({
      hits: 0,
      crits: 0,
      status: 0,
      effects: 0,
      overkill: 0,
      kills: 0,
    }))
  }
  hit(slot: number, proc: boolean, critical: boolean, dealt: number, attempted: number, killed: boolean) {
    const t = this.slots[slot]!
    if (proc) t.effects += dealt
    else t.hits++
    if (critical) t.crits++
    if (killed) t.kills++
    t.overkill += Math.max(0, attempted - dealt)
  }
  heal(kind: string, amount: number, effective: number) {
    add(this.recovered, kind, effective)
    add(this.excess, kind, Math.max(0, amount - effective))
    this.healed += effective
  }
  incomingHit(source: string, n: number) {
    this.incoming.set(source, (this.incoming.get(source) ?? 0) + n)
  }
  // Simultaneous sources share mitigation, shields and the final HP cap proportionally.
  hurt(raw: number, lost: number, shield: number, hp: number) {
    this.minimum = Math.min(this.minimum, Math.max(0, hp))
    this.shield += shield
    for (const [source, n] of this.incoming) {
      add(this.lost, source, (lost * n) / raw)
      add(this.hits, source, (lost * n) / raw)
    }
  }
  frame(tick: number, hp: number, shield: number, enemies: number, shots: number, ended: boolean) {
    this.incoming.clear()
    if (hp < this.max * 0.3) this.lowTicks++
    if (tick % 12 && !ended) return
    this.window.push({ tick, hp: Math.max(0, hp), shield, enemies, shots, hits: this.hits, healed: this.healed })
    while (this.window.length && this.window[0]!.tick <= tick - 600) this.window.shift()
    this.hits = {}
    this.healed = 0
  }
  summary(hp: number, died: boolean) {
    return {
      max: this.max,
      minimum: this.minimum,
      hp: Math.max(0, hp),
      lowSeconds: this.lowTicks / 60,
      absorbed: this.shield,
      lost: this.lost,
      recovered: this.recovered,
      excess: this.excess,
      slots: this.slots,
      chillSeconds: this.chillTicks / 60,
      stunSeconds: this.stunTicks / 60,
      ...(this.bossHalf !== undefined && { bossHalf: this.bossHalf }),
      ...(died && { lastTen: this.window }),
    }
  }
}
