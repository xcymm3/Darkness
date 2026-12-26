import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attachInspect } from '../../src/game/inspect.ts'
import { start } from '../../src/game/state.ts'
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
  let visible = false
  const root = {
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
      return selector.includes('[data-gear]') ? this : null
    }
    getBoundingClientRect() {
      return { left: 220, top: 30, width: 80, height: 64 }
    }
  }
  const previous = new Map(
    ['Element', 'window', 'document'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  )
  Object.assign(globalThis, { Element: Gear, window: host, document: { createElement: () => tip } })
  const signal = new AbortController()
  try {
    attachInspect(
      root as unknown as HTMLElement,
      signal.signal,
      () => run,
      () => assert.fail('装备不能进合成栏'),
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
  } finally {
    signal.abort()
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
