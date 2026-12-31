import { syncForm } from '../../src/game/growth.ts'
import { gem } from '../../src/game/icons.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas'
import { worldW, worldH, viewW, viewH, center } from '../../src/game/arena.ts'
import { Battle, FLINCH_COOLDOWN } from '../../src/game/battle.ts'
import { start, make } from '../../src/game/state.ts'
import { battleField, battleReadout, clockText } from '../../src/game/battle-hud.ts'
import { glass, pendants } from '../../src/game/greenhouse.ts'
import { drawMap } from '../../src/game/ground.ts'
import { recoil } from '../../src/game/witch-reaction.ts'
import { danger } from '../../src/game/actors.ts'
import { threats } from '../../src/game/threats.ts'

test('血条旁只提示吸血实际回复量，合并同帧触发且到时消失', () => {
  const s = start(8)
  const g = s.slots[0] = make(s, 0)
  g.aff = [{ kind: 18, q: 1, bind: -1, v: 2.5 }]
  s.slots[1] = { ...g, id: ++s.serial }
  const b = new Battle(s)
  b.hp = 299
  const e = b.spawn(0, { x: 740, y: 330 })
  e.hp = e.max = 4000
  const cast = { slot: 0, b: b.builds[0]!, n: 400, round: 1 }
  b.hit(e, cast)
  assert.equal(battleReadout(b, false).siphon, '+1')
  b.time += 0.7
  assert.equal(battleReadout(b, false).siphon, '')
  b.tick += 240
  b.time += 4
  b.hp = 20
  b.hit(e, cast)
  b.hit(e, { ...cast, slot: 1, b: b.builds[1]! })
  assert.equal(battleReadout(b, false).siphon, '+15')
})

test('战斗读数分开显示生命、波次、倒计时、金币及待加倍数量', () => {
  const s = start(11, 'hud', 'campaign', 1)
  s.done = 6
  s.gold = 128
  s.carry = 4
  const b = new Battle(s)
  b.hp = 240
  b.time = b.duration - 17.2
  const view = battleReadout(b, false)
  assert.equal(view.health, '240 / 300')
  assert.equal(view.life, 80)
  assert.equal(view.wave, '第 7 / 20 波')
  assert.equal(view.timer, '00:18')
  assert.equal(view.bank, '128')
  assert.equal(view.bonus, '×2 · 4')
  assert.equal(clockText(60), '01:00')
  assert.equal(clockText(-1), '00:00')
  b.hp = -3
  b.time = b.duration + .02
  assert.equal(battleReadout(b,false).life, 0)
  assert.equal(battleReadout(b,false).timer, '00:00')
})

test('低血预警按实际生命上限判断，护盾和显示取整不影响阈值，回到三成即解除', () => {
  for (const enhanced of [false, true]) {
    const s = start(94)
    if (enhanced) s.owned = [{ id: 'H3', paid: 200, wave: 1 }]
    const b = new Battle(s)
    assert.equal(b.maxHP, enhanced ? 450 : 300)
    const threshold = b.maxHP * .3
    b.barrier = b.maxHP / 4
    for (const [delta, warning] of [[1, false], [0, false], [-.1, true], [-1, true], [0, false]] as const) {
      b.hp = threshold + delta
      assert.equal(battleReadout(b, false).lowLife, warning)
    }
    b.hp = 1
    assert.ok(battleReadout(b, true).lowLife)
    b.over = true
    assert.equal(battleReadout(b, true).lowLife, false)
  }
})

test('底部血条与元素栏一同换边，空槽和同系多槽都能定位', () => {
  const s = start(39)
  const first = make(s,0,{quality:1})
  const second = make(s,0,{quality:3})
  s.slots = [first,null,second]
  const b = new Battle(s)
  for (const west of [true,false]) {
    const html = battleField(b, west)
    assert.equal(html.includes('battle-status west'), west)
    assert.match(html, /class="battle-status(?: west)?">\s*<div class="vital">[\s\S]+?<\/div>\s*<div class="slotsHud">/)
    assert.equal(html.match(/data-do="pause"/g)?.length, 1)
    assert.ok(html.includes(gem(first, 'insignia')))
    assert.ok(html.includes(gem(second, 'insignia')))
    assert.doesNotMatch(html, /#gem0-ink/)
    assert.deepEqual([...html.matchAll(/data-id="(\d+)"/g)].map(m => +m[1]!), [first.id,0,second.id])
    assert.ok(html.includes(`class="q1" data-id="${first.id}"`))
    assert.ok(html.includes(`class="q3" data-id="${second.id}"`))
  }
})

test('序章显示教学进度，20 波战役改用首领血量、名称及正计时', () => {
  const lesson = new Battle(start(1, 'guide', 'prologue'))
  assert.equal(battleReadout(lesson,true).wave, '序章 1 / 20 波')
  assert.match(battleReadout(lesson,true).detail, /击败 0/)
  const s = start(88, 'night', 'campaign', 5)
  s.done = 10
  assert.equal(battleReadout(new Battle(s), false).wave, '第 11 / 20 波')
  s.done = 19
  const last = new Battle(s)
  const boss = last.boss!
  boss.hp = last.queen!.remainingFloor + last.queen!.barSize / 2
  last.time = 89.9
  const v = battleReadout(last,false)
  assert.equal(v.timer, '01:29')
  assert.equal(v.wave, last.bossName + ' Ⅰ 50%')
  assert.equal(v.percent, 50)
})

test('温室窗格中心透明，低动态固定吊坠和红叶，镜头平移时窗格与地面同步移动', async () => {
  Object.assign(globalThis, { Path2D })
  const art = await loadImage(readFileSync(new URL('../../src/game/ink-greenhouse.svg',import.meta.url)))
  const g = createCanvas(1280,688).getContext('2d')
  const frame = (x: number, time: number, quiet: boolean) => {
    g.setTransform(2,0,0,2,-2*x,0)
    g.clearRect(x,0,640,344)
    glass(g as unknown as CanvasRenderingContext2D, art as unknown as HTMLImageElement, false)
    pendants(g as unknown as CanvasRenderingContext2D, time, quiet)
    assert.equal(g.getImageData(640,344,1,1).data[3], 0)
    assert.deepEqual([g.getTransform().a,g.getTransform().e,g.globalAlpha],[2,x ? -2*x : 0,1])
    return Buffer.from(g.getImageData(0,0,415,290).data)
  }
  const still = frame(20,0,true)
  assert.ok(still.some(n=>n))
  assert.ok(still.equals(frame(20,2,true)))
  const shifted = frame(44,2,true)
  assert.ok(!still.equals(shifted))
  // Both rows depict the same world-space strip after the camera moves 24 units.
  for (let row = 0; row < 290; row++) {
    const pos = row * 415 * 4
    assert.ok(still.subarray(pos + 48 * 4, pos + 415 * 4)
      .equals(shifted.subarray(pos, pos + 367 * 4)))
  }
  assert.ok(!still.equals(frame(20,2,false)))
})

test('浏览器缓存按世界尺寸光栅化一次，横纵平移均取相同地图区域', () => {
  Object.assign(globalThis, { Path2D })
  const mark = createCanvas(worldW, worldH)
  const ink = mark.getContext('2d')
  ink.fillStyle = '#2570af'
  ink.fillRect(152, 124, 8, 8)
  const floor = createCanvas(worldW * 2, worldH * 2)
  const screen = createCanvas(1280, 688).getContext('2d')
  const layers: { width: number; height: number }[] = []
  Object.assign(globalThis, {
    document: { createElement: () => {
      const layer = createCanvas(1, 1)
      layers.push(layer)
      return layer
    } },
  })
  try {
    for (const [x, y] of [[0, 0], [124, 50], [32.5, 98.5]] as const) {
      screen.setTransform(2, 0, 0, 2, -2 * x, -2 * y)
      screen.clearRect(x, y, viewW, viewH)
      drawMap(screen as unknown as CanvasRenderingContext2D, floor as unknown as HTMLImageElement, x, y, false, mark as unknown as HTMLImageElement)
      assert.deepEqual([...screen.getImageData(2 * (156 - x), 2 * (128 - y), 1, 1).data], [37, 112, 175, 255])
    }
    // A change in pixel density or day/night must not allocate a glass layer.
    screen.canvas.width = 1920
    drawMap(screen as unknown as CanvasRenderingContext2D, floor as unknown as HTMLImageElement, 0, 0, true, mark as unknown as HTMLImageElement)
    assert.equal(layers.length, 1)
    assert.deepEqual([layers[0]!.width, layers[0]!.height], [worldW * 2, worldH * 2])
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
  }
})

test('烬灯菇的警戒线覆盖实际伤害半径，绘制不改变引爆时间', () => {
  Object.assign(globalThis,{ Path2D })
  const b = new Battle(start(20))
  const e = b.spawn(5,{x:110,y:110})
  b.warn(e,'自爆',1.1)
  const warning = structuredClone(e.warn)
  const g = createCanvas(220,220).getContext('2d')
  danger(g as unknown as CanvasRenderingContext2D,e,.5)
  assert.ok(g.getImageData(110+threats.mushroom,110,1,1).data[3])
  assert.equal(g.getImageData(122+threats.mushroom,110,1,1).data[3],0)
  assert.deepEqual(e.warn,warning)
})

test('温室缩为原来长宽的三分之二，玩家居中，镜头四角不越界', () => {
  assert.deepEqual([worldW, worldH], [Math.round(1280 / 1.5), Math.round(688 / 1.5)])
  assert.deepEqual([viewW, viewH], [640, 344])
  const b = new Battle(start(911))
  assert.deepEqual(b.player, center)
  assert.deepEqual([b.player.x - b.cam.x, b.player.y - b.cam.y], [320, 172])
  for (const dx of [-1, 1])
    for (const dy of [-1, 1]) {
      b.player = { x: dx < 0 ? 10 : worldW - 10, y: dy < 0 ? 20 : worldH - 20 }
      const edge = { ...b.player }
      b.advance(dx, dy, true)
      assert.deepEqual(b.player, edge)
      assert.equal(b.cam.x, dx < 0 ? 0 : worldW - viewW)
      assert.equal(b.cam.y, dy < 0 ? 0 : worldH - viewH)
    }
})

test('魔女受击闭眼和回弹有独立冷却，持续接触照常扣血，免伤不触发', () => {
  const b = new Battle(start(912))
  b.mobs = []
  b.schedule = []
  const enemy = b.spawn(0, { x: b.player.x + 12, y: b.player.y })
  enemy.speed = 0
  const ticks = (n: number, safe = false) => {
    for (let i = 0; i < n; i++) b.advance(0, 0, safe)
  }
  ticks(6, true)
  assert.equal(b.flinchAt, -Infinity)
  ticks(1)
  const first = b.flinchAt
  assert.equal(first, b.time)
  assert.equal(b.flinchSide, -1)
  assert.equal(recoil(.06, b.flinchSide)?.blink, 35)
  assert.ok(recoil(.06, b.flinchSide)!.angle < 0)
  assert.ok(recoil(.24, b.flinchSide)!.angle > 0)
  ticks(35)
  assert.equal(b.hp, 300 - 6 * 12 + 3)
  assert.equal(b.flinchAt, first)
  assert.equal(recoil(b.time - first, b.flinchSide), undefined)
  enemy.x = b.player.x - 12
  ticks(6)
  assert.ok(Math.abs(b.flinchAt - first - FLINCH_COOLDOWN) < 1e-6)
  assert.equal(b.flinchSide, 1)
  assert.equal(b.hp, 300 - 7 * 12 + 4)
  b.advance(1, 0)
  assert.ok(b.player.x > center.x)
})

test('远程攻击推动受击姿势，动画冷却不阻挡连续命中', () => {
  const b = new Battle(start(913))
  b.mobs = []
  b.schedule = []
  const hit = () => {
    b.shots.push({ ...b.player, t: 6, target: null, speed: 60, theta: 0, until: 2, apply: () => {} })
    b.advance(0, 0)
  }
  hit()
  const first = b.flinchAt
  assert.equal(first, b.time)
  assert.equal(b.flinchSide, 1)
  hit()
  assert.equal(b.hp, 244)
  for (let i = 0; i < 23; i++) b.advance(0, 0)
  hit()
  assert.equal(b.hp, 300 - 3 * 28 + 2)
  assert.equal(b.flinchAt, first)
  assert.deepEqual(b.player, center)
})

test('战斗槽的 72 个技能图标和实际出战元素一致，包括两条进化路线', () => {
  const s = start(2202)
  for (let t = 0; t < 6; t++) {
    for (let quality = 0; quality < 4; quality++) {
      const g = make(s, t, { quality })
      s.slots[0] = g
      for (const index of [-1, 0, 1]) {
        g.l = index === -1 ? 1 : 2
        g.evolution = index
        syncForm(g)
        const html = battleField(new Battle(s), false)
        const n = t * 12 + quality * 3 + index + 1
        const key = n % 12 === 0 ? 'gem' + t : 'spell-' + n
        assert.ok(html.includes('href="#' + key + '"'))
        assert.ok(html.includes(gem(g, 'insignia')))
      }
    }
  }
})

test('永夜异象在首领战和普通战短暂提示名称，结束后恢复原显示', () => {
  for (const wave of [10, 13]) {
    const s = start(121)
    s.done = wave - 1
    const b = new Battle(s)
    const detail = battleReadout(b, false).detail
    const first = b.omens.plan[0]!
    b.time = first.at
    b.omens.advance(b)
    assert.equal(battleReadout(b, false).detail, '永夜异象 · ' + first.kind)
    b.time += 1.5
    b.omens.advance(b)
    assert.equal(battleReadout(b, false).detail, detail)
  }
})
