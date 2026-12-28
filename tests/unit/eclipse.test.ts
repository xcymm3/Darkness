import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BRAKE_MS, CRUISE_MS, LEAD_MS, drumPose, projectCard, readingSteps } from '../../src/game/reading.ts'
import { start, gears } from '../../src/game/state.ts'
import { inkGear } from '../../src/game/ink-gear.ts'
import { Panel } from '../../src/game/pages.ts'
import { cardMark } from '../../src/game/eclipse-art.ts'
import { nudgeArtwork } from '../../src/game/nudge-preview.ts'

test('月蚀牌匣先拉环再下滚，停牌时恢复精确的三行位置，低动态模式按原时刻揭牌', () => {
  for (const [col, cruise] of CRUISE_MS.entries()) {
    const distance = 2 * (8 + 3 * col) + 3
    const stop = LEAD_MS + cruise + BRAKE_MS
    const pose = (time: number, quiet = false) => drumPose(time, cruise, distance, quiet)
    const start = { center: distance + 1, bend: 0, turn: 0 }
    const end = { center: 1, bend: 0, turn: 0 }
    assert.deepEqual(pose(0), start)
    assert.equal(pose(LEAD_MS).center, start.center)
    assert.equal(pose(600).turn, 1)
    assert.equal(pose(600).bend, 1)
    assert.ok(pose(600).center < pose(500).center)
    assert.ok(pose(stop - 30).center < 1)
    assert.deepEqual(pose(stop), end)
    assert.deepEqual(pose(stop + 900), end)
    assert.deepEqual(pose(stop - 1, true), start)
    assert.deepEqual(pose(stop, true), end)
    assert.ok(readingSteps(false).some((s) => s.kind === 'stop' && s.col === col && s.at === stop))
  }
})

test('转轮中心保持原大，远端牌面上下对称缩短、变暗，停稳时与连线中心重合', () => {
  const center = projectCard(0, 1)
  assert.equal(center.width, 1)
  assert.equal(center.height, 1)
  assert.equal(center.shade, 0)
  for (const q of [0.5, 1, 1.5, 2, 2.5]) {
    const edge = projectCard(q, 1)
    const mirror = projectCard(-q, 1)
    assert.equal(mirror.y, -edge.y)
    assert.equal(mirror.angle, -edge.angle)
    assert.equal(mirror.height, edge.height)
    assert.ok(edge.height > 0 && edge.height < 1 && edge.width < 1 && edge.shade > 0)
    if (q >= 1) assert.ok(edge.y < q)
    if (q >= 2) assert.equal(edge.shade, 1)
  }
  for (const q of [-1, 0, 1]) {
    assert.equal(projectCard(q, 0).y, q)
    assert.equal(projectCard(q, 0).height, 1)
  }
})

test('六种牌面与微调投影使用同一印记，商店每件装备都有独立插画', () => {
  const s = start(71)
  s.board = [0, 1, 2, 3, 4, 5, 7, 8, 6]
  s.spins = 1
  const screen = new Panel().prep(s)
  const previews = [0, 1, 2].map((col) => nudgeArtwork(s, col, false).strip)
  for (let i = 0; i < 6; i++) {
    assert.ok(cardMark(i) && screen.includes(cardMark(i)))
    assert.ok(previews[i % 3]!.includes(cardMark(i)))
    assert.ok(screen.includes('id="gem' + i + '-ink"'))
  }
  assert.ok(screen.includes('月蚀牌匣'))
  const artwork = Object.keys(gears).map(inkGear)
  assert.ok(artwork.every(Boolean))
  assert.equal(new Set(artwork).size, artwork.length)
})
