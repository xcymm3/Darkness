import { syncForm, rarities } from '../game/growth.ts'
import type { Tools } from '../game/client.ts'
import { SANDBOX_KEY, assertSandbox } from './contract.ts'
import { btn } from '../game/icons.ts'
import { gears, boosts, make, trait, start, elements, seq } from '../game/state.ts'
import { refill } from '../game/prep.ts'
import { row } from '../game/pages.ts'
export const tools: Tools = {
  key: SANDBOX_KEY,
  menu(c, input) {
    const [cmd, arg] = input.split(' ')
    const toggle = () => {
      c.close()
      c.store.close()
      c.world = null
      c.paused = false
      c.speedFactor = 1
      c.safe = false
      c.forced = undefined
      c.testing = !c.testing
      c.lastPrep = 0
      void c.load()
    }
    if (!c.testing) {
      if (cmd === 'dev') toggle()
      return
    }
    assertSandbox(c.dev!.key)
    const value = (id: string) => c.dialog.querySelector<HTMLInputElement>('#' + id)!.value
    const num = (id: string) => Number(value(id))
    const b = c.world
    if (cmd === 'exitTest') return toggle()
    if (cmd === 'preset') {
      const wave = num('wave'),
        seed = num('seed')
      if (!Number.isInteger(seed) || seed < 1 || seed > 4294967295) return
      void c.commit(
        (_, p) => {
          p.ending = false
          const s = (p.active = start(seed, crypto.randomUUID()))
          s.done = wave - 1
          if (s.done) {
            s.gold = 1000
            s.slots[0] = make(s, 0)
            s.phase = 'prep'
            refill(s, false)
          }
        },
        () => {
          c.world = null
          c.paused = false
          c.resume()
        },
      )
      return
    }
    if (cmd === 'rate') c.speedFactor = Number(arg)
    if (cmd === 'safe') c.safe = !c.safe
    if (cmd === 'export') {
      const link = document.createElement('a')
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify({
              checkpoint: c.run,
              inputs: c.inputs,
              times: c.times,
              stats: b?.report,
              tick: b?.tick,
              fps: c.fps,
            }),
          ],
          { type: 'application/json' },
        ),
      )
      link.href = url
      link.download = 'garden-replay.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 500)
    }
    if (cmd === 'inject' && c.run?.phase === 'prep') {
      const board = value('board')
      if (!/^[0-8]{9}$/.test(board)) return
      const id = value('grant'),
        e = num('element'),
        l = num('level'),
        route = num('route'),
        quality = rarities.indexOf(value('quality'))
      const gold = num('gold'),
        atk = num('attack'),
        gap = num('gap'),
        crit = num('crit'),
        mult = num('mult')
      if (!Number.isInteger(gold) || gold < 0 || gold > 1e6 || atk <= 0 || gap < 0.1 || crit < 0 || mult < 1)
        return
      void c.commit(
        (s) => {
          s.gold = gold
          if (s.owned.length < 6 && gears[id] && (!gears[id]!.unique || !s.owned.some((o) => o.id === id)))
            s.owned.push({ id, wave: s.done, paid: 0 })
          if (id.startsWith('+') && !s.cards.includes(id.slice(1))) s.cards.push(id.slice(1))
          if (e >= 0 && s.bag.includes(null)) {
            const g = make(s, e, { quality })
            g.l = l
            if (l > 1) {
              g.evolution = route
              g.aff.push(trait(s, [g.aff[0]!.kind]))
              if (l >= 3) g.aff.push(trait(s, g.aff.map((a) => a.kind), 'thirdTrait'))
              syncForm(g)
            }
            g.stats = [atk, gap, crit, mult]
            s.bag[s.bag.indexOf(null)] = g
          }
        },
        () => {
          c.forced = Array.from(board, Number)
          c.show('prep')
        },
      )
      return
    }
    const select = (id: string, items: string[]) =>
      '<select id="' + id + '">' + items.map((t) => '<option>' + t + '</option>').join('') + '</select>'
    const field = (id: string, n: number) =>
      '<input type="number" style="width:6em" id="' + id + '" value="' + n + '">'
    c.box(
      '隔离测试局 · ' + c.fps + ' FPS',
      `<p>${b ? '帧 ' + b.tick + ' · 敌人 ' + b.mobs.length + ' · DPS ' + (b.report.damage.reduce((x, y) => x + y) / Math.max(0.01, b.time)).toFixed(1) : '可覆盖当前测试局'}</p>
  ${row(...[0.25, 0.5, 1, 2, 4].map((v) => btn(v + '×', 'rate ' + v, v === c.speedFactor ? 'blue' : '')), btn(c.safe ? '取消无敌' : '无敌', 'safe'), btn('导出记录', 'export'))}
  <p>随机种子 ${field('seed', c.run?.seed || 1)}　第 ${select(
    'wave',
    seq(10).map((i) => String(i + 1)),
  )} 波 ${btn('重开测试局', 'preset')}</p>
  ${
    c.run?.phase === 'prep'
      ? `<p>金币 ${field('gold', c.run.gold)}　下一盘 0火1冰2电3毒4风5暗6万能7/8污染 <input id="board" size="10" value="000012123"></p>
  <select id="grant"><option value="">无</option>${[gears, boosts]
    .map((set, i) =>
      Object.entries(set)
        .map(([id, o]) => '<option value="' + (i ? '+' : '') + id + '">' + id + ' ' + o.name + '</option>')
        .join(''),
    )
    .join('')}</select>
  <p><select id="element"><option value="-1">不加元素</option>${elements.map((t, n) => '<option value="' + n + '">' + t + '</option>').join('')}</select>
  等级 ${select('level', ['1', '2', '3', '4'])} 进化 ${select('route', ['0', '1'])} 品质 ${select('quality', rarities)}</p>
  <p>攻 ${field('attack', 12)} 间隔 ${field('gap', 2)} 暴 ${field('crit', 12)} 伤 ${field('mult', 170)}</p>${btn('应用测试数据', 'inject', 'blue')}`
      : ''
  }
  ${btn('退出测试局', 'exitTest', 'danger')}`,
    )
  },
}
