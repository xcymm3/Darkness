import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { rolledTrait, syncForm, traitText } from '../../src/game/growth.ts'
import { description } from '../../src/game/pages.ts'
import { make, start } from '../../src/game/state.ts'

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`)

function arena(t = 3) {
  const s = start(391, 'venom', 'campaign')
  for (const slot of [0, 1]) {
    const g = s.slots[slot] = make(s, t, { quality: 0 })
    g.l = 2
    g.evolution = 1
    g.stats[2] = 0
    g.aff = slot ? [] : [rolledTrait(20, () => 0)]
    syncForm(g)
  }
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  b.cool.fill(Infinity)
  const spawn = (x: number, hp = 10000, k = 0) => {
    const e = b.spawn(k, { x: b.player.x + x, y: b.player.y })
    e.hp = e.max = hp
    e.speed = 0
    e.wait = Infinity
    return e
  }
  const cast = (slot = 0) => ({ b: b.builds[slot]!, slot, n: 100, round: 1 })
  const run = (frames: number) => {
    for (let i = 0; i < frames; i++) b.advance(0, 0, true)
  }
  return { b, spawn, cast, run }
}

test('毒针按屏内当前生命选目标，同血量优先近处，飞行中失去目标才重新选择', () => {
  const { b, spawn, run } = arena()
  const near = spawn(40, 12000)
  near.hp = 900
  const target = spawn(110)
  const other = spawn(150)
  spawn(600, 30000)
  b.cool[0] = 0
  run(1)
  const shot = b.shots[0]!
  assert.equal(shot.target, target)
  assert.equal(shot.landing, undefined)
  other.hp++
  run(1)
  assert.equal(shot.target, target)
  target.hp = 0
  run(1)
  assert.equal(shot.target, other)
  run(21)
  assert.ok(other.poison)
  assert.equal(near.hp, 900)
})

test('毒针附着后随目标移动，每隔 0.2 秒追击，天灾和已有毒层只放大直击', () => {
  const { b, spawn, cast, run } = arena()
  const e = spawn(10)
  const c = cast()
  assert.match(description(c.b.g, ''), /毒针.*5次.*2层.*16%/)
  assert.match(traitText(c.b.g.aff[0]!), /必定触发异常.*直击伤害 \+40%/)
  b.cast(c, e, [e])
  run(1)
  assert.equal(e.poison?.layers.length, 2)
  close(e.max - e.hp, 100 + 2 * 84)
  const zone = b.visuals.find(v => v.poison === 'venom' && v.style === 'zone')
  assert.equal(zone?.to, e)
  assert.equal(zone?.pulse, 5)
  const bystander = spawn(10)
  for (let i = 1; i < 5; i++) {
    e.x += 35
    const before = e.hp
    run(11)
    close(e.hp, before)
    run(1)
    // 0.6 秒时中毒已就绪，再叠两层。第四针吃不到天灾，第五针按四层计算。
    close(before - e.hp, 100 * (i === 4 ? 1.64 : 1.32) * (i === 3 ? 1 : 1.4) + (i === 3 ? 2 * 108 : 0))
  }
  assert.equal(e.poison?.layers.length, 4)
  const before = e.hp
  run(12)
  close(before - e.hp, 2 * 108)
  assert.equal(bystander.hp, bystander.max)
})

test('目标死亡后停止连击，满毒增伤封顶，过期毒层不会抬高首击', () => {
  const { b, spawn, cast, run } = arena()
  const e = spawn(10)
  const c = cast(1)
  c.b.statusChance = 0
  const other = spawn(35, 8000) // 首跳扣血后原目标仍是生命最高者
  for (let i = 0; i < 6; i++) b.dot(e, c, 3)
  const afterPoison = e.hp
  b.cast(c, e, [e, other])
  run(1)
  close(afterPoison - e.hp, 180)
  e.poison!.until = b.time + 0.2
  const before = e.hp
  run(12)
  close(before - e.hp, 100)
  e.hp = 0
  run(60)
  assert.equal(other.hp, other.max)
  assert.equal(other.poison, undefined)
})

test('天灾仅在同系触发间隔内增强持有者直击，六系到期首击均正常重新施加', () => {
  for (const [t, window] of [1, 3, 1.5, 0.5, 1, 1].entries()) {
    const { b, spawn, cast } = arena(t)
    const e = spawn(90)
    const hit = (slot: number, scale: number, bonus = 0) => {
      const before = e.hp
      b.hit(e, cast(slot))
      close(before - e.hp, 100 * scale * (t === 5 ? 1.2 : 1) + bonus)
    }
    const initial = [300, 50, 150, 168, 75, 0][t]!
    // A different slot can open the window. Even a 100% chance cannot grant its bonus.
    cast(1).b.statusChance = 1
    hit(1, 1, initial)
    const expiry = e.marks[t]!
    hit(0, 1.4)
    hit(1, 1)
    b.time = window - 1 / 60
    hit(0, 1.4)
    close(e.marks[t]!, expiry)
    b.time = window
    hit(0, 1, t === 0 ? 0 : t === 3 ? 216 : initial)
    close(e.marks[t]!, expiry + window)
  }
})

test('天灾不绕过宝箱免疫，不借用其他系冷却，也不放大派生爆炸', () => {
  const { b, spawn, cast } = arena(0)
  const box = spawn(140, 1000, 10)
  b.hit(box, cast())
  b.hit(box, cast())
  close(box.max - box.hp, 200)
  assert.equal(box.marks[0], undefined)
  const e = spawn(50)
  e.counts.status3 = 1
  b.hit(e, cast())
  close(e.max - e.hp, 400) // 直击与燃烧首跳
  b.blast(e, cast(), 10, 1)
  close(e.max - e.hp, 500)
})
