import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attachInspect, facts } from '../../src/game/inspect.ts'
import { build, make, start } from '../../src/game/state.ts'
import { rolledTrait, syncForm, traitPool, traitText } from '../../src/game/growth.ts'
import { traitGems, traitMark } from '../../src/game/trait-marks.ts'
import { traitFamilies, traitNames } from '../../src/game/choice-art.ts'
import { battleField } from '../../src/game/battle-hud.ts'
import { Battle } from '../../src/game/battle.ts'
import { HOLD_MS } from '../../src/game/viewport.ts'

// Isolated listeners and a manual clock. No browser or device input.
test('商店首次长按可读价，松手不会交易，短按和取消不残留详情', () => {
  const run = start(123)
  const listeners = new Map<string, (event: object) => void>()
  let pending: (() => void) | undefined
  let captureBlur = false
  function register(name: string, listener: (event: object) => void, options: { capture?: boolean }) {
    if (name === 'blur') captureBlur = !!options.capture
    listeners.set(name, listener)
  }
  const tip = {
    innerHTML: '',
    style: {},
    offsetWidth: 180,
    offsetHeight: 80,
    contains: () => false,
    remove() {
      visible = false
    },
  }
  let visible = false, canSell = false, selling = false
  const sold: string[] = []
  const target = {
    style: {}, offsetWidth: 80,
    classList: { toggle: (_key: string, on: boolean) => { selling = on } },
    firstElementChild: { textContent: '' },
    getBoundingClientRect: () => ({ left: 270, right: 320, top: 12, bottom: 92 }),
    remove: () => { selling = false },
  }
  const root = {
    querySelector: () => canSell ? target : null,
    addEventListener: register,
    append() {
      visible = true
    },
  }
  const host = {
    innerWidth: 390,
    innerHeight: 844,
    addEventListener: register,
    setTimeout(fn: () => void, ms: number) {
      assert.equal(ms, HOLD_MS)
      pending = fn
      return 1
    },
    clearTimeout() {
      pending = undefined
    },
  }
  class Gear {
    dataset = { gear: 'B7' }
    isConnected = true
    matches() {
      return false
    }
    closest(selector: string) {
      if (selector === '.gear-cell:enabled' && canSell) return this
      return selector.includes('[data-gear]') ? this : null
    }
    getBoundingClientRect() {
      return { left: 220, top: 30, width: 80, height: 64 }
    }
  }
  const previous = new Map(
    ['Element', 'window', 'document'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  )
  Object.assign(globalThis, { Element: Gear, window: host, document: { createElement: (tag: string) => tag === 'aside' ? tip : target, addEventListener: register } })
  const signal = new AbortController()
  try {
    attachInspect(
      root as unknown as HTMLElement,
      signal.signal,
      () => run,
      () => assert.fail('装备不能进合成栏'),
      undefined, undefined, undefined, undefined,
      (id) => sold.push(id),
    )
    const touch = {
      isPrimary: true,
      pointerId: 9,
      pointerType: 'touch',
      button: 0,
      target: new Gear(),
      clientX: 245,
      clientY: 50,
    }
    const emit = (name: string, event: object = touch) => listeners.get(name)!(event)
    for (const owned of [false, true]) {
      if (owned) run.owned.push({ id: 'B7', paid: 80, wave: 1 })
      emit('pointerdown')
      if (captureBlur) emit('blur')
      emit('focusout')
      assert.ok(pending)
      pending()
      assert.equal(visible, true)
      assert.match(tip.innerHTML, owned ? /售出返/ : /售价/)
      emit('pointerup')
      emit('pointerout')
      let stopped = false
      emit('click', {
        detail: 0,
        preventDefault() {},
        stopPropagation() {
          stopped = true
        },
      })
      assert.equal(stopped, true)
      assert.equal(visible, true)
      emit('pointerdown')
      emit('pointerup')
      emit('click', {})
      assert.equal(visible, false)
      assert.equal(pending, undefined)
    }
    emit('pointerdown')
    emit('pointercancel')
    assert.equal(pending, undefined)
    assert.equal(visible, false)
    canSell = true
    const zone = { ...touch, clientX: 294 }
    const hold = () => {
      emit('pointerdown')
      assert.ok(pending)
      pending()
    }
    hold()
    emit('pointerup')
    assert.equal(visible, true)
    hold()
    emit('pointermove', zone)
    assert.ok(selling)
    emit('pointermove')
    assert.ok(!selling)
    emit('pointerup')
    hold()
    emit('visibilitychange')
    emit('pointerup', zone)
    assert.deepEqual(sold, [])
    hold()
    emit('pointermove', zone)
    emit('pointerup', zone)
    emit('pointerup', zone)
    assert.deepEqual(sold, ['B7'])
    assert.equal(visible, false)
  } finally {
    signal.abort()
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})

test('同一词条在卡片与角标复用图案，颜色和文字均按词条品质显示', () => {
  const s = start(643)
  const g = make(s, 1, { quality: 3 })
  s.bag[0] = g
  const shapes = new Set<string>()
  for (const [q, kinds] of traitPool.entries()) {
    for (const kind of kinds) {
      const a = rolledTrait(kind, n => n - 1)
      g.aff = [a]
      const mark = traitMark(a)
      const path = mark.match(/ d="([^"]+)"/)?.[1]
      assert.ok(path && path.startsWith('M'))
      shapes.add(path)
      assert.ok(traitGems(g).includes(mark))
      const html = facts(s, { id: String(g.id), zone: 'bag' })
      assert.ok(html.includes('read-gem q3'))
      assert.doesNotMatch(html, /undefined|NaN/)
      assert.ok(html.includes(`read-trait q${q}`) && html.includes(mark))
      assert.ok(traitNames[kind] && traitFamilies[kind])
      assert.ok(html.includes(traitNames[kind]))
      assert.doesNotMatch(traitText(a), /自身|全体伤害/)
      assert.ok(html.replace(/<[^>]+>/g, '').includes(traitText(a)))
    }
  }
  assert.equal(shapes.size, traitPool.flat().length)
})

test('饲料与养料详情分别标明额外经验，底栏给出已计入奖励的材料总经验', () => {
  const s = start(441)
  const g = make(s, 3, { quality: 0 })
  s.bag[0] = g
  for (const [q, bonus] of [1, 2].entries()) {
    g.aff = [{ kind: 13 + q, q, bind: -1 }]
    const html = facts(s, { id: String(g.id), zone: 'bag' }).replace(/<[^>]+>/g, '')
    assert.ok(html.includes(q ? '养料' : '饲料') && html.includes('被吞噬'))
    assert.ok(html.includes('+' + bonus))
    assert.ok(html.includes(`作材料 +${1 + bonus} 经验`))
  }
})

test('出战卡片只列实战值，双词条各自一行，查看不修改阵容', () => {
  const s = start(88)
  const g = make(s, 2, { quality: 2 })
  g.aff = [rolledTrait(10, () => 0), rolledTrait(11, () => 0)]
  g.l = 2
  g.evolution = 1
  syncForm(g)
  s.slots[0] = g
  const before = structuredClone(s)
  const actual = build(s, g)
  const html = facts(s, { id: String(g.id), zone: 'slots' })
  assert.equal(html.match(/class="read-trait /g)?.length, 2)
  assert.ok(html.indexOf('data-trait="10"') < html.indexOf('data-trait="11"'))
  assert.ok(!html.includes('基础') && html.includes('实战'))
  assert.ok(html.includes(actual.interval.toFixed(2) + 's'))
  assert.ok(html.includes('100%') && html.includes('左键卸下'))
  assert.deepEqual(s, before)
  assert.ok(battleField(new Battle(s), false).includes(traitGems(g)))
})

test('未出战时按空位或第三位试算，带入装备和元素君主，不更改阵容', () => {
  const s = start(545)
  s.slots = [make(s, 0), null, make(s, 2)]
  s.owned.push({ id: 'G1', paid: 35, wave: 1 })
  const g = make(s, 3, { quality: 3 })
  g.aff = [rolledTrait(22, () => 0)]
  s.bag[0] = g
  for (const i of [1, 2]) {
    if (i === 2) s.slots[1] = make(s, 1)
    const before = structuredClone(s)
    const slots = s.slots.slice()
    slots[i] = g
    const value = build({ ...s, slots }, g)
    const html = facts(s, { id: String(g.id), zone: 'bag' })
    assert.ok(html.includes('试放 ' + (i + 1) + ' 号位'))
    assert.ok(!html.includes('基础') && html.includes('实战'))
    assert.ok(html.includes('>' + Number((value.base * (1 + value.damage)).toFixed(2)) + '</b>'))
    assert.equal(html.match(/<b class="read-live">/g)?.length, 4)
    assert.deepEqual(s, before)
  }
})

test('多词条角标使用余量提示，悬浮窗只合并同值词条', () => {
  const s = start(323)
  const g = make(s, 4, { quality: 1 })
  g.l = 12
  g.aff = Array.from({ length: 12 }, (_, i) => rolledTrait(i % 3, () => 0))
  s.slots[0] = g
  const html = facts(s, { id: String(g.id), zone: 'slots' })
  assert.equal(html.match(/class="read-trait /g)?.length, 3)
  assert.equal(html.match(/>×4</g)?.length, 3)
  assert.match(traitGems(g), />\+10</)
  assert.equal(traitGems(g).match(/data-trait=/g)?.length, 2)
  g.aff[11] = rolledTrait(22, () => 0)
  const before = structuredClone(g)
  assert.ok(traitGems(g).includes(traitMark(g.aff[11])))
  assert.deepEqual(g, before)
})

test('普通属性不同数值分别显示。宿命与天灾保留并标出失效词条', () => {
  const s = start(624)
  const g = s.slots[0] = make(s, 0, { quality: 0 })
  g.aff = [rolledTrait(0, () => 0), rolledTrait(0, n => n - 1)]
  const card = () => facts(s, { zone: 'slots', id: String(g.id) }).replace(/<[^>]*>/g, '')
  assert.match(card(), /强攻伤害 \+8%.*强攻伤害 \+15%/s)
  g.aff.push(...[2, 4, 19, 11, 20].map(id => rolledTrait(id, () => 0)))
  const text = card()
  assert.match(text, /精准暴击率 \+4%已因宿命失效/)
  assert.equal(text.match(/已因天灾失效/g)?.length, 2)
  assert.match(text, /100% 触发燃烧/)
  assert.doesNotMatch(text, /undefined|NaN|×2/)
})

test('悬浮窗的异常数值包含附魔、催化、深化及装备效果', () => {
  const s = start(644)
  s.owned = ['F1', 'F2', 'F4'].map(id => ({ id, paid: 65, wave: 1 }))
  const details = [
    /40% 触发燃烧.*最大生命的 11%，首领 1\.1%，上限为攻击的 6 倍/,
    /40% 触发寒冷 · 4 秒 · 结束后冷却 1 秒.*移速降低 55%/,
    /40% 触发麻痹 · 0\.55 秒 · 结束后冷却 1 秒/,
    /40% 触发中毒 · 8 秒.*攻击的 27\.5%.*10 层/,
    /40% 触发击退 · 冷却 1 秒.*33 个单位/,
    /40% 触发侵蚀 · 3 秒.*受到伤害 \+22%/,
  ]
  for (const [t, pattern] of details.entries()) {
    const g = s.slots[0] = make(s, t, { quality: 0 })
    g.aff = [4, 15, 19].map(id => rolledTrait(id, () => 0))
    const text = facts(s, { zone: 'slots', id: String(g.id) }).replace(/<[^>]+>/g, '')
    assert.match(text, pattern)
    if (t === 3) assert.match(text, /暴伤\s+6\.25/)
  }
})
