import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { antler, antlerHit, mushroomRadius } from '../../src/game/monster-tiers.ts'
import { eliteSigns } from '../../src/game/night-effects.ts'
import { make, start } from '../../src/game/state.ts'
import { bossPose, mobPose, drawFoe, danger, impact, arrow } from '../../src/game/actors.ts'

function fight(wave = 1) {
  const s = start(765)
  s.done = wave - 1
  s.slots[0] = make(s, 0, { route: -1 })
  const b = new Battle(s)
  b.schedule = []
  b.cool[0] = 100
  return b
}
const cast = (b: Battle) => ({ slot: 0, b: b.builds[0]!, n: 1, round: 1 })
// Exercise the browser frame cache with real raster surfaces, including elite masks.
Object.assign(globalThis, { Path2D, document: { createElement: () => createCanvas(1, 1) } })
const canvas = createCanvas(256, 256)
const g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D
function render(b: Battle) {
  g.setTransform(1, 0, 0, 1, 128 - b.player.x, 128 - b.player.y)
  for (const e of b.mobs) {
    if (e.warn || e.follow) danger(g, e, b.time)
    drawFoe(g, e, b, false)
  }
  for (const v of b.visuals) if (v.type === 6) impact(g, v, b.time, false)
  for (const a of b.shots) if (a.t === 6) arrow(g, b.time + 3 - a.until)
}
test('九种小怪朝向、待机、移动和攻击使用同一战斗时钟', () => {
  const skills = ['bite', 'dive', 'ram', 'charge', 'shoot', 'detonate', 'contact', 'haste', '', 'contact']
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
    const b = fight(),
      e = b.spawn(k, { x: b.player.x + (k === 4 ? 260 : 220), y: b.player.y })
    e.elite = true
    if (k === 9) assert.equal(mobPose(e, b).name, 'emerge')
    b.time = 1
    b.enemy(e)
    assert.equal(mobPose(e, b).flip, -1)
    assert.equal(mobPose(e, b).name, k === 0 ? 'run' : 'move')
    render(b)
    e.freeze = 2
    assert.equal(mobPose(e, b).name, 'idle')
    b.time = 3
    e.x = b.player.x - (k === 3 ? 120 : 30)
    if (k === 7) b.spawn(0, { x: b.player.x - 20, y: b.player.y })
    b.enemy(e)
    assert.equal(mobPose(e, b).name, skills[k])
    assert.equal(mobPose(e, b).flip, 1)
    b.time += 0.24
    render(b)
    b.damage(e, e.hp, cast(b))
    if (k === 6) assert.equal(b.mobs.filter((m) => m.k === 9).length, 4)
    b.mobs = b.mobs.filter((m) => m.hp > 0)
    for (let i = 0; i < 14; i++) {
      render(b)
      b.time += 0.04
    }
  }
})
test('灯弓偶蓄力时方向锁定，箭矢命中碎裂，烬灯菇自爆不重复播放普通死亡', () => {
  const b = fight()
  const bow = b.spawn(4, { x: b.player.x + 80, y: b.player.y })
  b.enemy(bow)
  b.player.x += 120
  assert.equal(mobPose(bow, b).flip, -1)
  b.player.x -= 120
  for (let i = 0; i < 48; i++) b.advance(0, 0, true)
  assert.equal(b.shots.length, 1)
  render(b)
  for (let i = 0; i < 35; i++) b.advance(0, 0, true)
  assert.ok(b.visuals.some((v) => v.style === 'shards'))
  const m = b.spawn(5, b.player)
  b.enemy(m)
  b.time += 1.1
  b.enemy(m)
  assert.ok(b.visuals.some((v) => v.style === 'bloom'))
  assert.ok(!b.visuals.some((v) => v.style === 'death'))
  render(b)
})
test('两场首领战覆盖降临、转阶段、召唤、连续施法与死亡', () => {
  for (const wave of [10, 20]) {
    const b = fight(wave),
      e = b.boss!,
      seen = new Set<string>()
    const poses = [0,.5,.99].map(t=>bossPose(e,b,0,t))
    assert.ok(poses.every(p=>p.name==='enter' && p.phase===1))
    assert.ok(poses[2]!.frame > poses[1]!.frame && poses[1]!.frame > poses[0]!.frame)
    assert.notEqual(bossPose(e,b).name,'enter')
    seen.add(poses[0]!.phase + poses[0]!.name)
    for (let i = 0; i < 2100; i++) {
      // Keep one phase's surviving guards from filling the next phase's
      // summon limit while the player's automatic attacks are disabled.
      if (i === 750) {
        for (const guard of b.mobs) if (guard !== e) b.damage(guard, 1e6, cast(b))
        b.damage(e, 0.51 * e.max, cast(b))
      }
      b.advance(Math.cos(i / 90), Math.sin(i / 90), true)
      const p = bossPose(e, b)
      const id = p.phase + p.name
      if (!seen.has(id) || i % 60 === 0) render(b)
      seen.add(id)
    }
    const actions =
      wave === 10
        ? ['1charge', '1moon', '0bloom', '2return', '2cut']
        : ['1star', '1ring', '1diagonal', '0ascend', '2star', '2ring', '2diagonal']
    for (const id of ['1enter', '1move', '2summon', ...actions]) assert.ok(seen.has(id), id)
    if (b.queen) {
      b.damage(e, 1e9, cast(b))
      for (let i=0; i<1050; i++) {
        b.advance(Math.cos(i/90), Math.sin(i/90), true)
        const p=bossPose(e,b)
        const id=p.phase+p.name
        if (!seen.has(id) || i%60 === 0) render(b)
        seen.add(id)
      }
      for (const id of ['3ascend','3enter','3dance','3fall','3nova','3move']) assert.ok(seen.has(id),id)
    }
    b.damage(e, e.hp, cast(b))
    b.advance(0, 0, true)
    assert.ok(b.win)
    assert.equal(bossPose(e, b, 0.45).name, 'death')
    drawFoe(g, e, b, false, 0.45)
  }
})

const ranks = [0, 1, 2] as const
function blank() {
  g.setTransform(1, 0, 0, 1, 128, 128)
  g.clearRect(-128, -128, 256, 256)
}
const inked = (x: number, y: number) => !!g.getImageData(128 + x, 128 + y, 1, 1).data[3]
test('同帧混合三阶小怪时，静止姿势与死亡画面保留阶级，镜像和精英不污染缓存', () => {
  const b = fight()
  b.time = 1
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
    const e = b.spawn(k, b.player)
    e.x = e.y = 0
    e.wait = 0
    e.freeze = 2
    e.facing = 1
    e.elite = false
    const frame = (death = false) => {
      blank()
      g.scale(3, 3)
      if (death)
        impact(
          g,
          {
            type: 6,
            style: 'death',
            pulse: k,
            tier: e.tier,
            start: 0,
            end: 1,
            x: 0,
            y: 0,
            r: 0,
          },
          0.08,
          false,
        )
      else drawFoe(g, e, b, false)
      const result = Buffer.from(canvas.data())
      assert.ok(result.some(Boolean), `${k} / ${e.tier}`)
      return result
    }
    for (const death of [false, true]) {
      const clips = ranks.map((tier) => {
        e.tier = tier
        return frame(death)
      })
      for (const tier of ranks)
        assert.ok(!clips[tier]!.equals(clips[(tier + 1) % 3]!), `${k} / ${tier} / ${death}`)
      if (!death) {
        e.facing = -1
        assert.ok(!clips[2]!.equals(frame()))
        e.elite = true
        e.facing = 1
        assert.ok(!clips[2]!.equals(frame()))
        e.elite = false
        e.tier = 0
        assert.ok(clips[0]!.equals(frame()))
      }
    }
  }
})

test('镰角挑击和灾角横刺的旋转预警与伤害边界一致，菇圈随阶级扩大', () => {
  const b = fight()
  for (const tier of ranks) {
    const m = b.spawn(5, b.player, false, tier)
    m.warn = { kind: '自爆', x: 0, y: 0, length: 0, start: 0, end: 1, theta: 0 }
    blank()
    danger(g, m, 0.5, true)
    for (const rank of ranks) assert.equal(inked(mushroomRadius(rank), 0), rank === tier)
    if (!tier) continue
    const e = b.spawn(3, b.player, false, tier)
    for (const theta of [0, Math.PI / 2]) {
      const origin = { x: 0, y: 0, theta }
      e.follow = { ...origin, kind: '挑击', start: 0, end: antler.delay }
      blank()
      danger(g, e, 0.2)
      for (const [x, y] of [
        [28, 0],
        [0, 55],
        [-20, 0],
        [0, -48],
        [50, 0],
        [0, 69],
        [18, 49],
      ] as const)
        assert.equal(inked(x, y), antlerHit(origin, tier, { x, y }), `${tier} / ${theta} / ${x},${y}`)
    }
  }
})

test('高等弓手显示三条箭路，进阶弓手的两次松弦对齐实际开火', () => {
  for (const tier of ranks) {
    const b = fight()
    const e = b.spawn(4, { x: b.player.x - 80, y: b.player.y }, false, tier)
    b.enemy(e)
    assert.equal(e.warn?.kind, '瞄准')
    blank()
    g.translate(-e.x, -e.y)
    eliteSigns(g, e, e.warn!.end / 2)
    assert.equal(inked(43, 10), tier === 2)
    b.time = e.warn!.end
    b.enemy(e)
    assert.equal(mobPose(e, b).frame, 36)
    if (tier !== 1) continue
    assert.equal(e.follow?.kind, '连射')
    b.time = e.follow!.end
    b.enemy(e)
    assert.equal(mobPose(e, b).frame, 51)
    assert.equal(b.shots.length, 2)
  }
})
