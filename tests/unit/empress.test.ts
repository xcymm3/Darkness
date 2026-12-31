import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle, dist, type Mob } from '../../src/game/battle.ts'
import { make, start } from '../../src/game/state.ts'
import { battleReadout } from '../../src/game/battle-hud.ts'
import { bossPose, drawFoe, impact } from '../../src/game/actors.ts'
import { cameraAt, onMap, worldH, worldW } from '../../src/game/arena.ts'
import { ritualEdge, ritualFloor } from '../../src/game/ritual-ink.ts'
import { drawField } from '../../src/game/night-effects.ts'

Object.assign(globalThis, { Path2D })
function scene(difficulty = 0) {
  const r = start(1356, 'finale', 'campaign', difficulty)
  r.done = 19
  r.phase = 'fight'
  r.slots[0] = make(r, 0, { quality: 0 })
  r.slots[0].aff = []
  const b = new Battle(r)
  b.cool.fill(Infinity)
  const q = b.queen!,
    boss = b.boss!
  const hit = (e: Mob = boss, n = 1e8) => b.damage(e, n, { b: b.builds[0]!, round: 1, slot: 0, n })
  const step = (frames: number) => {
    for (let i = 0; i < frames; i++) b.advance(0, 0, true)
  }
  const army = () => b.mobs.filter((e) => e.k < 8 && e.hp > 0)
  return { b, q, boss, hit, step, army }
}

test('三条生命独立截断溢出与持续伤害，两个 120 帧转场不重置玩家，最后一条才结算', () => {
  const { b, boss, q, hit, step } = scene()
  assert.equal(q.barSize, 200000)
  b.hp = 100
  hit()
  assert.equal(b.hp, 100)
  assert.equal(boss.hp, 400000)
  assert.equal(q.barSize, 250000)
  assert.equal(battleReadout(b, false).wave, '星葬女皇 Ⅱ 100%')
  assert.ok(!b.targets().includes(boss))
  b.later(1.9, () => hit())
  hit()
  step(119)
  assert.equal(boss.hp, 400000)
  assert.equal(q.alive, 0)
  step(1)
  assert.equal(q.alive, 4)
  assert.ok(q.cores.every((e) => e.hp === 20000))
  hit()
  assert.equal(boss.hp, 150000)
  assert.equal(q.phase, 3)
  assert.equal(q.alive, 0)
  assert.equal(q.barSize, 150000)
  assert.equal(b.visuals.filter((v) => v.style === 'coreBreak').length, 4)
  assert.equal(b.report.children, 0)
  step(119)
  hit()
  assert.equal(boss.hp, 150000)
  step(1)
  hit()
  step(1)
  assert.ok(b.win && b.over)
  assert.equal(b.report.boss[0], 600000)
  assert.equal(b.report.damage[0], 600000)
  assert.equal(b.ritual, undefined)
})

test('四核逐个解除护盾与随从加成，最后一枚破碎后易伤持续三秒', () => {
  const { b, boss, q, hit, step, army } = scene()
  hit()
  step(120)
  const [red, blue, violet, gold] = q.cores as [Mob, Mob, Mob, Mob]
  assert.ok(q.suppressOmens)
  const check = (loss: number) => {
    const before = boss.hp
    hit(boss, 100)
    assert.ok(Math.abs(before - boss.hp - loss) < 0.01)
  }
  check(20)
  const guard = army()[0]!
  guard.wait = 0
  const p = { x: guard.x, y: guard.y }
  b.enemy(guard)
  const fast = dist(guard, p)
  Object.assign(guard, p)
  hit(red)
  check(40)
  b.enemy(guard)
  assert.ok(fast > 0 && Math.abs(fast / dist(guard, p) - 1.2) < 1e-6)
  const buffed = guard.max
  guard.hp = guard.max * 0.75
  hit(blue)
  check(60)
  assert.ok(Math.abs(guard.max * 1.3 - buffed) < 1e-6)
  assert.ok(Math.abs(guard.hp / guard.max - 0.75) < 1e-6)
  hit(violet)
  check(80)
  hit(gold)
  check(130)
  assert.equal(q.suppressOmens, false)
  assert.equal(b.report.children, 0)
  assert.equal(b.coins.length, 0)
  assert.equal(b.report.damage[0]! - b.report.boss[0]!, 80000)
  step(179)
  check(130)
  step(1)
  check(100)
})

test('星门每扇两卫，开局和施法各八只，转阶段十二和十六只，黄金追加只影响常规召唤', () => {
  const { b, boss, q, hit, step, army } = scene()
  const first = b.ritual!
  Object.assign(b.player, { x: first.gates[0]!.x, y: first.gates[0]!.y })
  assert.doesNotMatch(battleReadout(b, false).detail, /封印/)
  step(51)
  assert.equal(army().length, 8)
  assert.ok(first.gates.every((g) => g.sealedAt === undefined))
  assert.ok(army().every((e) => !e.drop && e.tier === 2 && e.wait > b.time))
  step(114)
  assert.equal(army().length, 16)
  for (const e of army()) hit(e)
  assert.equal(b.coins.length, 0)
  hit()
  step(120)
  assert.equal(army().length, 12)
  assert.ok(q.active(3))
  for (const e of army()) hit(e)
  step(120)
  assert.equal(army().length, 10)
  for (const e of army()) hit(e)
  hit(q.cores[3])
  q.call(b, 'cast')
  step(90)
  assert.equal(army().length, 8)
  for (const e of army()) hit(e)
  hit(boss)
  step(120)
  assert.equal(army().length, 16)
  assert.ok(army().every((e) => e.k !== 4))
  boss.ready = Infinity
  for (const e of army()) hit(e)
  step(600)
  assert.equal(army().length, 0)
  assert.equal(b.schedule.length, 0)
  assert.equal(b.coins.length, 0)
})

test('星核位置固定，走近可集火，紫曜有独立预警，击碎时取消尚未射出的星矢', () => {
  const { b, q, hit, step } = scene(2)
  hit()
  step(120)
  const violet = q.cores[2]!
  assert.equal(violet.max, 40000)
  const p = { x: violet.x, y: violet.y }
  Object.assign(b.player, p)
  b.spawn(0, b.player)
  assert.equal(b.closest(b.player)[0], violet)
  step(250)
  assert.equal(dist(violet, p), 0)
  assert.equal(violet.lastContactTick, undefined)
  assert.ok(b.fields.some((f) => f.name === '星矢齐射' && f.spokes.length === 8))
  hit(violet)
  assert.ok(!b.fields.some((f) => f.name === '星矢齐射'))
  step(70)
  assert.ok(!b.shots.some((s) => s.source?.includes('星矢齐射')))
})

test('转场清除旧警示与同帧敌弹，保留己方延时攻击，不会在新阶段补旧招', () => {
  const { b, boss, q, hit, step } = scene()
  hit()
  step(150)
  assert.ok(b.fields.some((f) => f.name === '旋转星裁'))
  let playerAction = 0
  b.later(0.6, () => playerAction++)
  const shot = { x: boss.x, y: boss.y, theta: 0, target: null, speed: 0, until: b.time + 2 }
  b.shots.push({ ...shot, t: 0, apply: () => hit() }, { ...shot, t: 6, apply: () => {}, hostile: 'star' })
  step(1)
  assert.equal(q.phase, 3)
  assert.equal(b.shots.length, 0)
  assert.equal(b.fields.length, 0)
  step(119)
  assert.equal(playerAction, 1)
  assert.equal(b.fields.length, 0)
  assert.equal(boss.warn, null)
})

test('群攻逐次锁定，轮舞七轮、坠落三击、星爆三轮，施法期间各开一次星门', () => {
  const { b, q, hit, step, army } = scene()
  hit()
  step(120)
  hit()
  const fields = new Set<(typeof b.fields)[number]>()
  const rituals = new Set<number>()
  for (let i = 0; i < 920; i++) {
    step(1)
    if (i % 20 === 0) for (const e of army()) hit(e)
    if (b.ritual && b.ritual.gates.length === 4) rituals.add(b.ritual.start)
    for (const f of b.fields) fields.add(f)
  }
  assert.equal(q.phase, 3)
  assert.equal(rituals.size, 3)
  const skill = (name: string) => [...fields].filter((f) => f.name === name)
  assert.deepEqual(
    skill('永夜轮舞').map((f) => f.spokes.length),
    Array(7).fill(12),
  )
  assert.deepEqual(
    skill('群星坠落').map((f) => f.r),
    [55, 55, 55],
  )
  assert.deepEqual(
    skill('终焉星爆').map((f) => f.spokes.length),
    [17, 17, 17],
  )
  assert.equal(b.omens.shots.length, 0)
  assert.equal(b.omens.title, '')
})

test('四角转场门可见且互不重叠，在场上限 32 只，退场不计击杀', () => {
  for (const x of [10, worldW - 10])
    for (const y of [10, worldH - 10]) {
      const { b, hit, step, army } = scene()
      Object.assign(b.player, { x, y })
      b.cam = cameraAt(b.player)
      hit()
      step(120)
      for (let i = 0; i < 20; i++) b.spawn(0, b.player, false, 2)
      hit()
      const gates = b.ritual!.gates
      assert.equal(gates.length, 8)
      for (const gate of gates) {
        assert.ok(b.visible(gate) && onMap(gate, 29))
        assert.ok(dist(gate, b.player) >= 100)
        for (const neighbor of gates) if (neighbor !== gate) assert.ok(dist(gate, neighbor) >= 72)
      }
      step(120)
      assert.equal(army().length, 32)
      assert.equal(b.report.children, 0)
      for (let i = 0; i < 500; i++) {
        step(1)
        assert.ok(army().length <= 32)
      }
    }
})

test('实战绘制覆盖星核三种动作、变身、终局招式与死亡，绘制不推进战斗', () => {
  const { b, boss, q, hit, step } = scene()
  const canvas = createCanvas(640, 344)
  const g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D
  const draw = () => {
    const tick = b.tick
    g.setTransform(1, 0, 0, 1, -b.cam.x, -b.cam.y)
    g.clearRect(b.cam.x, b.cam.y, 640, 344)
    ritualFloor(g, b, false)
    ritualEdge(g, b, false)
    for (const e of q.cores) drawFoe(g, e, b, false)
    for (const f of b.fields) drawField(g, f, b.time, false)
    drawFoe(g, boss, b, false)
    for (const fx of b.visuals) if (fx.style === 'coreBreak') assert.ok(impact(g, fx, b.time, false))
    assert.equal(g.globalAlpha, 1)
    assert.equal(b.tick, tick)
    assert.ok(g.getImageData(0, 0, 640, 344).data.some((v) => v > 0))
  }
  hit()
  step(121)
  draw()
  step(260)
  draw()
  hit()
  for (let i = 0; i < 920; i++) {
    step(1)
    if (i % 26 === 0) draw()
  }
  assert.equal(bossPose(boss, b).phase, 3)
  hit()
  step(1)
  assert.equal(bossPose(boss, b, 0.5).name, 'death')
  drawFoe(g, boss, b, false, 0.5)
})
