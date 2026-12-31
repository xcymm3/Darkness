import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle } from '../../src/game/battle.ts'
import { Client } from '../../src/game/client.ts'
import { pauseBook } from '../../src/game/intermission.ts'
import { preferences } from '../../src/game/preferences.ts'
import { make, start } from '../../src/game/state.ts'

test('战斗暂停显示本波实时数据，含分裂击杀和出战元素，序章沿用受限操作', () => {
  const s = start(551, 'pause', 'campaign', 2)
  s.done = 7
  s.gold = 68
  const gem = make(s, 0, { quality: 1 })
  gem.l = 3
  s.slots[0] = gem
  const b = new Battle(s)
  b.hp = 44
  b.time = 73.9
  b.report.kills = 20
  b.report.children = 3
  const panel = pauseBook(s, b, false, '')
  for (const part of ['第 8 / 20 波', '狂乱花园', 'class="low">44', '01:13',
    '本波击杀<strong>23', '持有金币<strong>68', 'data-do="continue"', 'data-do="settings"', 'data-do="settle"'])
    assert.ok(panel.includes(part), part)
  assert.match(panel, /class="q1" aria-label="[^"]+ (Ⅲ|III)"/)
  assert.doesNotMatch(panel, /data-do="party"/)
  const guide = pauseBook(s, b, true, '')
  assert.match(guide, /data-do="lessonExit"/)
  assert.doesNotMatch(guide, /data-do="(settings|help|home|dev)"/)
})

test('战备菜单保留角色与记录入口，古木之心按实际出战生命显示', () => {
  const s = start(33)
  s.phase = 'prep'
  s.remainingHP = 34
  s.owned.push({ id: 'H1', paid: 25, wave: 1 })
  const panel = pauseBook(s, null, false, '')
  assert.match(panel, /出战生命<strong><span>390<\/span><small> \/ 390/)
  for (const id of ['ok', 'party', 'records', 'settings', 'home', 'settle'])
    assert.ok(panel.includes('data-do="' + id + '"'))
})

test('设置反映当前值，保留 Craft 云存档位置，测试局不开放导出', () => {
  const panel = preferences({ hand: 1, speed: 2, scale: 2, music: 27, effects: 80,
    silent: true, damageNumbers: false, protectFeed: true, skillOpacity: 90 }, false)
  assert.match(panel, /class="preference-foot">\s*<small/)
  assert.match(panel, /data-level="music" value="27" style="--amount:27%"/)
  assert.match(panel, /aria-checked="true" data-do="protectFeed"/)
  assert.match(panel, /data-do="hand 1" aria-pressed="true"/)
  assert.doesNotMatch(panel, /data-do="exportLegacy"/)
})

test('只在取得完整本机战斗样本后显示性能栏', () => {
  const opt = { hand: 1, speed: 0, scale: 0, music: 27, effects: 80,
    silent: true, damageNumbers: false, protectFeed: true, skillOpacity: 90 }
  assert.doesNotMatch(preferences(opt), /战斗性能/)
  assert.match(preferences(opt, true, '第 9 波 · 48 FPS'), /战斗性能 · 仅本机[\s\S]*48 FPS/)
})

test('战斗中关闭设置先回到暂停界面，再次关闭才继续游戏', () => {
  const events: string[] = []
  const game = Object.assign(Object.create(Client.prototype), {
    page: 'battle', paused: true, profile: { active: start(42) },
    dialog: { dataset: { force: '0' }, classList: { contains: (key: string) => key === 'pause-menu' && events.length === 1 } },
    menu() { events.push('menu') },
    action(cmd: string) {
      if (cmd === 'continue') events.push('continue')
      else Client.prototype.action.call(this, cmd)
    },
  })
  game.action('close')
  assert.deepEqual(events, ['menu'])
  game.dialog.dataset.force = '1'
  game.action('close')
  assert.deepEqual(events, ['menu', 'continue'])
})
