import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nudgeArtwork } from '../../src/game/nudge-preview.ts'
import { nudgeCost } from '../../src/game/prep.ts'
import { start, WILD } from '../../src/game/state.ts'

function setup() {
  const s = start(174)
  s.spins = 1
  s.board = [0, 1, 0, 1, 2, 1, 3, 4, 5]
  return s
}

test('微调预览保留原转轴，问号下移旧牌，实线与虚线分别覆盖确定和可能的新增连线', () => {
  const s = setup()
  const before = structuredClone(s)
  const { strip, paths, hint } = nudgeArtwork(s, 1, false)
  assert.match(strip, /<b>\?<\/b>.*#gem1.*#gem2.*#gem4/)
  assert.equal(strip.match(/class="symbol"/g)?.length, 4)
  assert.match(paths, /class="certain" x1="50" y1="150" x2="250" y2="150"/)
  assert.match(paths, /class="possible" x1="50" y1="50" x2="250" y2="50"/)
  assert.equal(paths.match(/<line /g)?.length, 2)
  assert.ok(hint.includes(nudgeCost(s) + ' 金'))
  assert.match(hint, /确定 1.*可能 1/)
  assert.doesNotMatch(hint, /松手/)
  assert.deepEqual(s, before)
})

test('趋同进化可能打断中排时降为虚线，不提前更换中间牌', () => {
  const s = setup()
  s.cards = ['W3']
  const { strip, paths } = nudgeArtwork(s, 1, false)
  assert.match(paths, /class="possible" x1="50" y1="150" x2="250" y2="150"/)
  assert.doesNotMatch(paths, /class="certain"/)
  assert.match(strip, /#gem1.*#gem2/)
})

test('触屏提示松手与移开，展示全额返还的金额，无新连线时也能预览', () => {
  const s = setup()
  s.cards = ['E3']
  s.board = [0, 1, 2, 3, 4, 5, 2, 0, 3]
  const { hint, paths } = nudgeArtwork(s, 0, true)
  assert.match(hint, /无中奖线.*全返 15 金.*松手微调，移开取消/)
  assert.doesNotMatch(paths, /<line /)
  assert.equal(s.nudges, 0)
})

test('预览不重复计入未移动的中奖线，保留原有万能及污染牌图案', () => {
  const s = setup()
  s.board = [0, 2, WILD, 0, 3, WILD + 1, 0, 4, WILD + 2]
  const { strip, paths } = nudgeArtwork(s, 2, false)
  assert.doesNotMatch(paths, /x1="50" y1="50" x2="50"/)
  assert.match(strip, /#gem6.*#gem7.*#gem8/)
})
