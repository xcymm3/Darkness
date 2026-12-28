import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas'
import { Battle } from '../../src/game/battle.ts'
import { start, make } from '../../src/game/state.ts'
import { battleField, battleReadout, clockText } from '../../src/game/battle-hud.ts'
import { greenhouse } from '../../src/game/greenhouse.ts'
import { danger } from '../../src/game/actors.ts'
import { threats } from '../../src/game/threats.ts'

test('温室顶栏分开显示生命、波次、倒计时、金币及待加倍数量', () => {
  const s = start(11, 'hud', 'campaign', 1)
  s.done = 6
  s.gold = 128
  s.carry = 4
  const b = new Battle(s)
  b.hp = 24
  b.time = b.duration - 17.2
  const view = battleReadout(b, false)
  assert.equal(view.health, '24 / 30')
  assert.equal(view.life, 80)
  assert.equal(view.wave, '第 7 / 10 波')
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

test('空槽和同系多槽都能定位，左右手切换保留对应元素身份和品质', () => {
  const s = start(39)
  const first = make(s,0,{quality:1})
  const second = make(s,0,{quality:3})
  s.slots = [first,null,second]
  const b = new Battle(s)
  for (const west of [true,false]) {
    const html = battleField(b, west)
    assert.equal(html.includes('slotsHud west'), west)
    assert.equal(html.match(/data-do="pause"/g)?.length, 1)
    assert.equal(html.match(/href="#gem0-ink"/g)?.length, 2)
    assert.deepEqual([...html.matchAll(/data-id="(\d+)"/g)].map(m => +m[1]!), [first.id,0,second.id])
    assert.ok(html.includes(`class="q1" data-id="${first.id}"`))
    assert.ok(html.includes(`class="q3" data-id="${second.id}"`))
  }
})

test('序章显示教学进度，20 波战役改用首领血量、名称及正计时', () => {
  const lesson = new Battle(start(1, 'guide', 'prologue'))
  assert.equal(battleReadout(lesson,true).wave, '序章 1 / 10 波')
  assert.match(battleReadout(lesson,true).detail, /击败 0/)
  const s = start(88, 'night', 'campaign', 5)
  s.done = 10
  assert.equal(battleReadout(new Battle(s), false).wave, '第 11 / 20 波')
  s.done = 19
  const last = new Battle(s)
  const boss = last.boss!
  boss.hp = boss.max / 2
  last.time = 89.9
  const v = battleReadout(last,false)
  assert.equal(v.timer, '01:29')
  assert.equal(v.wave, last.bossName + ' 50%')
  assert.equal(v.percent, 50)
})

test('温室窗格中心透明，低动态固定吊坠和红叶，镜头平移不改变边框', async () => {
  Object.assign(globalThis, { Path2D })
  const art = await loadImage(readFileSync(new URL('../../src/game/ink-greenhouse.svg',import.meta.url)))
  const g = createCanvas(1280,688).getContext('2d')
  const frame = (x: number, time: number, quiet: boolean) => {
    g.setTransform(2,0,0,2,-2*x,0)
    g.clearRect(x,0,640,344)
    greenhouse(g as unknown as CanvasRenderingContext2D, art as unknown as HTMLImageElement, x,0,time,quiet,false)
    assert.equal(g.getImageData(640,344,1,1).data[3], 0)
    assert.deepEqual([g.getTransform().a,g.getTransform().e,g.globalAlpha],[2,x ? -2*x : 0,1])
    return Buffer.from(g.getImageData(0,0,415,290).data)
  }
  const still = frame(20,0,true)
  assert.ok(still.some(n=>n))
  assert.ok(still.equals(frame(320,2,true)))
  assert.ok(!still.equals(frame(20,2,false)))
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
