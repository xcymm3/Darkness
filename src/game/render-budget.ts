import type { Battle, Fx, Point } from './battle.ts'

export type RenderOptions = { tier?: number; skillOpacity?: number; damageNumbers?: boolean; mobile?: boolean }

// A short, local-only sample of actual battle draws. Browser callbacks can
// run at 120 Hz while the simulation and drawing advance at most 60 Hz.
export class DrawSample {
  private last = 0
  private elapsed = 0
  private count = 0
  private worst = 0
  private logic = 0
  private paint = 0
  private summary = ''
  get report() { return this.summary }

  reset() {
    this.last = this.elapsed = this.count = this.worst = this.logic = this.paint = 0
  }
  record(now: number, logic: number, paint: number, wave: number, mobs: number, width: number, tier: number) {
    const dt = now - this.last
    if (this.last && dt > 0) {
      this.elapsed += dt
      this.worst = Math.max(this.worst, dt)
      this.count++
      this.logic += logic
      this.paint += paint
      if (this.elapsed >= 2000) {
        const rate = this.count < 20 ? '' : Math.round(1000 * this.count / this.elapsed) + ' FPS · '
        const costs = this.count < 20 ? '' :
          ' · 计算 ' + (this.logic / this.count).toFixed(1) + ' ms · 提交绘制 ' + (this.paint / this.count).toFixed(1) + ' ms'
        this.summary = '第 ' + wave + ' 波 · ' + mobs + ' 只怪 · 画布宽 ' + width + ' px · 减负 ' + tier + '/5 · ' +
          rate + this.count + ' 帧 · 最大间隔 ' + Math.round(this.worst) + ' ms' + costs
        this.reset()
      }
    }
    this.last = now
  }
}

// Sample elapsed display time, never simulation ticks. Require two slow windows
// in a row, but four healthy ones to undo a change. A single long frame is not
// sustained load. Battle entry and the first frame after resume have dt = 0.
export class FrameBudget {
  tier = 0
  private elapsed = 0
  private samples = 0
  private missed = 0
  private trend = 0

  observe(dt: number) {
    if (!(dt > 0 && dt < 500)) {
      this.elapsed = this.samples = this.missed = this.trend = 0
      return
    }
    this.elapsed += dt
    this.samples++
    if (dt > 21) this.missed++
    if (this.elapsed < 800) return

    const fraction = this.missed / this.samples
    const slow = fraction >= 0.2 || (this.missed >= 3 && this.elapsed / this.samples > 20)
    const smooth = fraction <= 0.05 && this.elapsed / this.samples < 18.5
    if (slow) this.trend = Math.max(0, this.trend) + 1
    else if (smooth) this.trend = Math.min(0, this.trend) - 1
    else this.trend = 0
    this.elapsed = this.samples = this.missed = 0
    if (this.trend >= 2 || this.trend <= -4) {
      this.tier = Math.min(5, Math.max(0, this.tier + Math.sign(this.trend)))
      this.trend = 0
    }
  }
}

export function renderBudget(b: Battle, options: RenderOptions = {}) {
  const tier = options.tier ?? 0
  const enemyShots = b.shots.filter((a) => a.t === 6)
  const ominous = b.omens.shots.length + b.omens.seals.length
  const threatened = ominous > 0 || enemyShots.length > 0 || b.fields.length > 0 || b.mobs.some((e) => e.warn || e.dash || e.follow)
  const load = b.visuals.length + b.shots.length + ominous + 0.3 * b.mobs.length
  const crowded = load >= 54
  const limit = options.skillOpacity ?? 100
  const ceiling = Number.isFinite(limit) ? Math.max(0, Math.min(1, limit / 100)) : 1
  // Apply the user's upper bound to friendly layers only. Keep spells solid in
  // a quiet room and progressively clear the field during overlapping attacks.
  const opacity = ceiling * Math.max(0.38, Math.min(threatened ? 0.78 : 1, 1.12 - load / 140))
  return {
    tier,
    enemyShots,
    crowded,
    opacity,
    quiet: crowded || tier >= 1,
    numberLimit: tier >= 3 ? 4 : crowded ? 6 : 18,
    damageNumbers: options.damageNumbers !== false,
    // Keep native density on a healthy device. React to sustained mobile
    // pressure in the first slow tier, long before desktop's final fallback.
    maxWidth: options.mobile && tier > 0 ? (tier >= 3 ? 1280 : 1600) : 2560,
    scale: tier >= 5 ? 0.75 : 1,
  }
}

// Only afterimages and secondary sparks can expire early. Damage zones, beams,
// projectiles, enemy silhouettes and all warnings have their original lifetime.
const traces = new Set(['spark', 'burst', 'coal', 'chip', 'impact', 'shatter'])
export function omitTrace(v: Fx, tier: number, now: number, p: Point) {
  if (tier < 1 || v.type === 6 || !traces.has(v.style)) return false
  if (v.style === 'spark' || v.style === 'burst') return true
  if (tier >= 2 && now - v.start > 0.65 * (v.end - v.start)) return true
  return tier >= 4 && (v.x - p.x) ** 2 + (v.y - p.y) ** 2 > 220 ** 2
}
