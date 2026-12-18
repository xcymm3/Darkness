import { SoundBank, type Cue } from './sound.ts'
import { arrange, autoFill, benchWith, collect, stageGem, dismantle, moveGem, ready } from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import { Lesson } from './tutorial.ts'
import { spotlight } from './guide.ts'
import { attachInspect, flight } from './inspect.ts'
import { viewport, fullscreenButton, watchFullscreen, toggleFullscreen } from './viewport.ts'
import { attachDrag } from './drop.ts'
import { bindCord } from './loom.ts'
import { renderStation, boostProgress, ROLL_MS, PULL_MS, unclaimed } from './station.ts'
import { Battle, MAX_HP } from './battle.ts'
import { paint } from './paint.ts'
import type { Atlas } from './paint.ts'
import { empty, gears, find, label, crystals, end, start } from './state.ts'
import type { Run, Profile } from './state.ts'
import { openStore, retiredGear, SAVE } from './save.ts'
import { buy, check, choose, refund, sell, nudge, merge, depart, refill, spin } from './prep.ts'
import { gem, btn, symbols, phases } from './icons.ts'
import { row, Panel, title, cards } from './pages.ts'
const uid = () => Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(1))[0]
type Store = Awaited<ReturnType<typeof openStore>>
type Options = {
  hand: number
  speed: number
  scale: number
  silent: boolean
}
export type Tools = { key: string; menu: (game: Client, cmd: string) => void }

export class Client extends Panel {
  root: HTMLElement
  app: HTMLElement
  dialog: HTMLDialogElement
  notice: HTMLElement
  art: Atlas
  profile = empty()
  store!: Store
  busy = false
  retry: (() => void) | null = null
  options: Options = {
    hand: 0,
    speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 2 : 0,
    scale: 0,
    silent: false,
  }
  world: Battle | null = null
  paused = false
  canvas: HTMLCanvasElement | null = null
  keys = new Set<string>()
  pointer: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  last = 0
  debt = 0
  timer = 0
  toastTimer = 0
  lastPrep = 0
  stop = new AbortController()
  sound = new SoundBank(() => this.options.silent || document.hidden)
  endingFrame = 0
  dev: Tools | null = null
  testing = false
  safe = false
  speedFactor = 1
  forced: number[] | undefined
  fps = 0
  frames = 0
  since = 0
  times: number[] = []
  inputs: number[][] = []
  hideTip: () => void
  clearGuide: (() => void) | undefined
  cancelDrag: () => void
  constructor(root: HTMLElement, art: Atlas) {
    super()
    this.root = root
    this.root.classList.add('garden')
    this.art = art
    for (const key of ['garden', 'hero', 'gear', 'boosts'])
      root.style.setProperty('--' + key, 'url("' + art[key]!.src + '")')
    root.innerHTML =
      '<div id="symbols" aria-hidden="true">' +
      symbols +
      '</div><main tabindex="-1"></main><dialog aria-labelledby="caption"></dialog><div role="status" id="notice"></div>'
    this.app = root.querySelector('main')!
    this.dialog = root.querySelector('dialog')!
    this.notice = root.querySelector('#notice')!
    try {
      Object.assign(this.options, JSON.parse(localStorage.getItem('garden.options') || '{}'))
    } catch {}
    const opts = { signal: this.stop.signal }
    const unlock = () => this.sound.unlock()
    for (const kind of ['pointerdown', 'pointerup', 'keydown'])
      root.addEventListener(kind, unlock, { ...opts, capture: true })
    this.cancelDrag = attachDrag(
      this.app,
      this.stop.signal,
      () =>
        this.page === 'prep' &&
        (!this.lesson || this.lesson.staging) &&
        !this.busy &&
        this.spinIndex < 0 &&
        !this.dialog.open,
      (...args) => this.dropItem(...args),
    )
    this.hideTip = attachInspect(
      root,
      this.stop.signal,
      () => (this.page === 'report' ? undefined : this.run),
      (id) => {
        if (this.busy || this.page !== 'prep' || this.dialog.open || this.spinIndex >= 0) return
        try {
          this.action('stagePrize ' + id)
        } catch (err) {
          this.toast((err as Error).message)
        }
      },
      () => !!this.lesson?.staging,
      this.cancelDrag,
      (el) => {
        if (!this.lesson) return false
        if (this.lesson.step === 'inspect' && el.classList.contains('lesson-target'))
          this.lessonAction('inspect ' + el.dataset.id)
        return true
      },
    )
    watchFullscreen(root, this.stop.signal)
    window.addEventListener(
      'resize',
      () => {
        this.release()
        this.cancelDrag()
      },
      opts,
    )
    root.addEventListener(
      'click',
      (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button[data-do]')
        if (b && !b.disabled && !this.busy) {
          if (
            /^(settings|menu|pause|close|continue|history|help|hand|scale|speed|lessonNext|fullscreen|back|start|new|ok|resume|sort|toggleLock|sell)( |$)/.test(
              b.dataset.do!,
            )
          )
            this.sound.play('tap')
          try {
            this.action(b.dataset.do!)
          } catch (err) {
            this.toast(String(err))
          }
        }
      },
      opts,
    )
    this.dialog.oncancel = (e) => {
      e.preventDefault()
      this.action('close')
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.busy || (e.repeat && ['Enter', ' '].includes(e.key))) return
        if (e.key === 'Escape') {
          e.preventDefault()
          if (this.dialog.open) this.action('close')
          else if (this.page === 'battle') this.pause()
          else if (this.page === 'party') this.action('prep')
          else if (this.page === 'report') this.action('back')
          else if (this.page === 'history') this.show('home')
          else if (this.page !== 'home') this.action('menu')
          return
        }
        if (this.dialog.open) return
        const k = e.key.toLowerCase()
        if (
          this.page === 'battle' &&
          ['w', 'a', 's', 'd', 'arrowleft', 'arrowup', 'arrowright', 'arrowdown'].includes(k)
        ) {
          e.preventDefault()
          this.keys.add(k)
        }
        const el = e.target as HTMLElement
        if (el.closest('.pockets') && k.startsWith('arrow')) {
          const buttons = [...this.app.querySelectorAll<HTMLButtonElement>('.pockets button')]
          const delta = (
            { arrowleft: -1, arrowright: 1, arrowup: -9, arrowdown: 9 } as Record<string, number>
          )[k]!
          e.preventDefault()
          for (let i = buttons.indexOf(el as HTMLButtonElement) + delta; buttons[i]; i += delta)
            if (!buttons[i]!.disabled) {
              buttons[i]!.focus()
              break
            }
        }
      },
      opts,
    )
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()), opts)
    window.addEventListener('blur', () => this.pause(), opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          this.sound.hush()
          this.pause()
        }
      },
      opts,
    )
  }
  get run() {
    return this.lesson?.run ?? this.profile.active!
  }
  get result() {
    return this.profile.reports[this.report]!
  }
  async load() {
    try {
      this.store = await openStore(this.testing ? this.dev!.key : SAVE)
      this.profile = await this.store.read()

      this.report = 0
      this.show(this.profile.ending ? 'report' : 'home')
    } catch (err) {
      this.failure(err, () => void this.load())
    }
  }
  dispose() {
    this.clearGuide?.()
    this.stop.abort()
    this.store?.close()
    this.sound.dispose()
    cancelAnimationFrame(this.endingFrame)
    clearTimeout(this.timer)
    clearTimeout(this.toastTimer)
    this.root.replaceChildren()
  }
  failure(err: unknown, retry: () => void) {
    this.retry = retry
    this.paused = true
    this.release()
    this.box(
      '进度读写中断',
      '<p>已停止操作，原存档不会自动清除。请检查浏览器的存储权限和可用空间。</p><p id="reason"></p>' +
        row(btn('重读进度', 'reload'), btn('重试', 'retry', 'blue')),
      true,
    )
    this.dialog.querySelector('#reason')!.textContent = String(err)
  }
  async commit(change: (s: Run, p: Profile) => void, after: () => void = () => this.show(), cue?: Cue) {
    if (this.busy) return
    const p = structuredClone(this.profile)
    try {
      if (p.active?.phase === 'prep' && this.lastPrep && p.active.waves.length)
        p.active.waves.at(-1)!.prepMs += Math.round(performance.now() - this.lastPrep)
      change(p.active!, p)
    } catch (err) {
      this.toast(String(err))
      return
    }
    p.rev++
    p.receipt = uid()
    const write = async () => {
      this.busy = true
      this.root.setAttribute('aria-busy', 'true')
      try {
        this.profile = await this.store.write(p)
      } catch (err) {
        this.failure(err, () => void write())
        return
      } finally {
        this.busy = false
        this.root.removeAttribute('aria-busy')
      }
      this.lastPrep = this.run?.phase === 'prep' ? performance.now() : 0
      this.retry = null
      if (cue) this.sound.play(cue)
      after()
    }
    await write()
  }
  toast(t: string) {
    clearTimeout(this.toastTimer)
    this.notice.textContent = t
    this.toastTimer = window.setTimeout(() => (this.notice.textContent = ''), 2400)
  }
  box(caption: string, body: string, force = false) {
    this.hideTip()
    this.dialog.classList.remove('pause-menu')
    this.dialog.innerHTML = `<h2 id="caption">${caption}</h2>${body}${force ? '' : btn('返回', 'close', 'cancel')}`
    this.dialog.dataset.force = force ? '1' : '0'
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
    this.dialog.querySelector<HTMLButtonElement>('.cancel,button[data-do="continue"]')?.focus()
  }
  close() {
    this.hideTip()
    this.dialog.close()
    this.dialog.innerHTML = ''
  }
  savePrefs() {
    try {
      localStorage.setItem('garden.options', JSON.stringify(this.options))
    } catch {}
  }
  settings() {
    const alt = (key: string, v: number, items: string[]) =>
      row(...items.map((t, i) => btn(t, key + ' ' + i, i === v ? 'blue' : '')))
    const opt = this.options
    this.box(
      '偏好设置',
      '<h3>浮动摇杆</h3>' +
        alt('hand', opt.hand, ['左半屏', '右半屏']) +
        '<h3>开奖演出</h3>' +
        alt('speed', opt.speed, ['标准', '快速', '减少动效']) +
        '<h3>菜单文字</h3>' +
        alt('scale', opt.scale, ['100%', '125%', '150%']) +
        row(
          fullscreenButton(),
          btn(opt.silent ? '开启声音' : '静音', 'sound'),
          this.page === 'home' ? btn('新手演练', 'lesson') : '',
        ),
    )
  }
  show(page = this.page, reveal = false) {
    this.clearGuide?.()
    this.clearGuide = undefined
    const old = (document.activeElement as HTMLElement)?.dataset.do
    this.close()
    this.release()
    this.cancelDrag()
    this.page = page
    this.app.onpointerdown =
      this.app.onpointermove =
      this.app.onpointercancel =
      this.app.onlostpointercapture =
      this.app.onpointerup =
        null
    this.root.className =
      'garden ' + ['', 'fast', 'still'][this.options.speed] + (this.testing ? ' sandbox' : '')
    this.root.style.setProperty('--scale', String([1, 1.25, 1.5][this.options.scale]))
    this.app.className = page
    const s = this.run
    switch (page) {
      case 'home':
        this.app.innerHTML = this.home(this.profile)
        break
      case 'choose':
        this.app.innerHTML = this.choose(s)
        break
      case 'prep':
        this.tidy()
        renderStation(this.app, this.prep(s, reveal), !this.lesson && !reveal && this.spinIndex < 0)
        if (!this.lesson && this.spinIndex < 0)
          bindCord(this.app.querySelector<HTMLButtonElement>('.lever')!, () => {
            if (!this.busy && !this.dialog.open) this.draw(-1, true)
          })
        break
      case 'party':
        this.app.innerHTML = this.party(s)
        break
      case 'history':
        this.app.innerHTML =
          title('最近十局') +
          '<section class="paper scroll">' +
          (this.profile.reports
            .map((r, i) =>
              btn(
                new Date(r.at).toLocaleString() + '　' + r.end + ' · ' + r.done + ' 波 · 水晶 +' + r.reward,
                'report ' + i,
                'bar',
              ),
            )
            .join('') || '<p>完成第一局后在这里回看。</p>') +
          '</section>'
        break
      case 'report':
        this.app.innerHTML = this.results(this.result)
        break
      case 'battle':
        this.mountBattle()
        break
    }
    if (this.lesson && (page === 'prep' || page === 'choose'))
      this.clearGuide = spotlight(this.app, this.lesson, this.spinIndex >= 0)
    if (this.dev && page === 'home')
      this.app
        .querySelector('.menu')!
        .insertAdjacentHTML('beforeend', btn(this.testing ? '测试面板' : '进入测试局', 'dev', 'span'))
    const ref = old && this.app.querySelector<HTMLElement>('[data-do="' + old + '"]:enabled')
    ;(ref || this.app).focus({ preventScroll: true })
  }
  beginLesson(auto = false) {
    this.reset()
    this.lesson = new Lesson(auto)
    this.lastPrep = 0
    this.show('prep')
  }
  leaveLesson() {
    const auto = this.lesson!.auto
    const completed = this.lesson!.step === 'complete'
    clearTimeout(this.timer)
    this.sound.stopRoll()
    this.spinIndex = this.nudging = -1
    this.world = null
    this.paused = false
    this.reset()
    this.lesson = null
    this.close()
    if (!completed) return this.show('home')
    if (auto && !this.profile.active) return this.start()
    if (this.profile.tutorialSeen) return this.show('home')
    void this.commit(
      (_, p) => {
        p.tutorialSeen = true
      },
      () => this.show('home'),
    )
  }
  lessonAction(input: string) {
    const lesson = this.lesson!
    if (this.spinIndex >= 0) return
    if (lesson.step === 'complete') {
      if (input === 'lessonDone') this.leaveLesson()
      return
    }
    if (this.dialog.open) {
      if (input === 'lessonExit') return this.leaveLesson()
      if (input === 'continue' || input === 'close') {
        this.close()
        this.paused = false
        this.debt = this.last = 0
        if (document.hidden) this.pause()
      }
      return
    }
    if (input === 'pause') return this.pause()
    if (input === 'menu') return this.menu()
    if (!lesson.accepts(input)) return
    const step = lesson.step
    const fly =
      lesson.target && (step === 'collect' || step === 'equip' || lesson.staging)
        ? flight(
            this.app,
            lesson.target.id,
            step === 'collect' ? 'bag' : step === 'equip' ? 'slots' : 'bench',
            this.options.speed,
          )
        : null
    const previousBoard = lesson.run.board.slice()
    const placing = lesson.staging
    lesson.act(input)
    this.bench = lesson.bench
    if (step === 'spin' || step === 'nudge') {
      this.nudging = step === 'spin' ? -1 : 1
      this.previousBoard = previousBoard
      this.pulled = false
      return this.playRoll()
    }
    this.show(lesson.run.phase === 'fight' ? 'battle' : lesson.run.phase)
    fly?.()
    const cue: Partial<Record<typeof step, Cue>> = {
      merge: 'forge',
      choose: 'boost',
      buy: 'buy',
      refresh: 'shop',
      equip: 'slots',
      collect: 'bag',
    }
    if (placing) this.sound.play('bench')
    else if (cue[step]) this.sound.play(cue[step])
  }
  resume() {
    this.reset()

    this.nudging = -1
    this.spinIndex = -1
    const s = this.run
    if (s.phase === 'fight') {
      this.show('battle')
      return
    }
    this.show(s.phase)
    if (s.phase === 'prep') {
      this.lastPrep = performance.now()
    }
  }
  stopRun(replace = false) {
    const p = this.profile,
      s = this.run
    this.box(
      '放弃当前对局？',
      `<p>已守住 ${s.done} 波，将结算 ${crystals(s.done)} 水晶。未完成波次没有水晶。${replace ? '结算后直接进入新局。' : ''}</p>` +
        btn('确认放弃' + (replace ? '并开始新局' : ''), replace ? 'new' : 'quit', 'danger'),
    )
  }
  start() {
    void this.commit(
      (s, p) => {
        if (s) end(p, '放弃', Date.now())
        p.ending = false
        p.tutorialSeen = true
        p.active = start(crypto.getRandomValues(new Uint32Array(1))[0] || 1, uid())
      },
      () => this.resume(),
    )
  }
  endUI() {
    this.world = null
    this.paused = false
    this.report = 0
    this.bossOnly = false
    this.show('report')
  }
  draw(column = -1, pulled = false) {
    const previousBoard = this.run.board.slice()
    void this.commit(
      (s) => {
        if (column < 0) spin(s, this.forced)
        else nudge(s, column)
        const w = s.waves.at(-1)
        if (w) w.spins++
      },
      () => {
        this.forced = undefined

        this.nudging = column
        this.previousBoard = previousBoard
        this.pulled = pulled
        this.playRoll()
      },
    )
  }
  playRoll(animate = true) {
    clearTimeout(this.timer)
    const s = this.run
    if (animate) this.sound.play(this.nudging >= 0 ? 'nudge' : 'pull')
    if (animate && this.options.speed !== 2) {
      this.spinIndex = 0
      this.show('prep')
      this.app.querySelectorAll('.strip').forEach((strip, column) => {
        // Listen to the actual CSS timeline, including the shorter manual pull and fast mode.
        if (column === 0)
          strip.addEventListener(
            'animationstart',
            (e) => {
              if ((e as AnimationEvent).animationName === 'windWarp' && strip.isConnected)
                this.sound.play('spool', this.options.speed ? 1.5 : 1)
            },
            { signal: this.stop.signal },
          )
        strip.addEventListener(
          'animationend',
          (e) => {
            if ((e as AnimationEvent).animationName === 'brake' && strip.isConnected) {
              this.sound.play((['stop1', 'stop2', 'stop3'] as const)[column]!)
              if (column === 2) this.sound.stopRoll()
            }
          },
          { signal: this.stop.signal },
        )
      })
      this.timer = window.setTimeout(
        () => this.playRoll(false),
        (this.nudging >= 0 ? 460 : ROLL_MS - (this.pulled ? PULL_MS : 0)) / (this.options.speed ? 2 : 1),
      )
      return
    }
    this.sound.stopRoll()
    this.nudging = -1
    this.spinIndex = -1

    this.pulled = false
    this.show('prep', this.options.speed !== 2)
    if (s.rounds.at(-1)?.lines.length || s.fresh.length) this.sound.play('win')
  }
  release() {
    this.keys.clear()
    this.pointer = null
    const stick = this.app.querySelector<HTMLElement>('#stick')
    if (stick) stick.hidden = true
  }
  pause() {
    this.release()
    if (this.page !== 'battle' || this.paused || !this.world || this.world.over) return
    this.paused = true
    this.menu()
  }
  menu() {
    if (this.lesson)
      return this.box(
        '新手演练',
        '<p>演练仅使用练习资源，不影响正式对局。</p>' +
          row(btn('继续演练', 'continue', 'gold'), btn('返回主菜单，稍后重练', 'lessonExit')),
        true,
      )
    const battle = this.page === 'battle'
    this.box(
      battle ? '暂停' : '本局菜单',
      (battle
        ? phases +
          '<p class="pause-info">第 ' +
          (this.run.done + 1) +
          ' / 10 波　·　已战斗 ' +
          Math.floor(this.world!.time) +
          ' 秒</p>'
        : '') +
        row(
          ...(battle
            ? [btn('继续游戏', 'continue', 'gold')]
            : [
                btn('返回', 'ok', 'blue'),
                ...(this.run.phase === 'prep' ? [btn('角色', 'party'), btn('记录', 'records')] : []),
              ]),
          btn('玩法说明', 'help'),
          btn('设置', 'settings'),
          btn('回到庭园', 'home'),
          btn('放弃本局', 'abandon', 'danger'),
          this.dev ? btn(this.testing ? '调试面板' : '进入测试局', 'dev') : '',
        ) +
        (battle ? '<p>回到庭园后，可从本波起点续玩。</p>' : ''),
      true,
    )
    this.dialog.classList.toggle('pause-menu', battle)
  }
  mountBattle() {
    const b = (this.world = this.lesson?.battle() ?? new Battle(this.run))
    b.cues = new Set()
    if (b.boss) this.sound.play('boss')
    this.debt = 0
    this.last = 0
    this.paused = false
    this.inputs = []
    this.times = []
    this.app.innerHTML = `<section class="field${b.boss ? ' boss-fight' : ''}" id="world">
   <canvas id="stage"></canvas>
   <div class="health"></div><div class="waveTitle"></div><div class="timer"></div>
   <div class="slotsHud ${this.options.hand ? 'west' : ''}">${b.builds.map((o) => '<div data-id="' + (o?.g.id ?? 0) + '">' + (o ? gem(o.g) : '—') + '<b></b></div>').join('')}</div>
   <div id="stick" hidden><i></i></div>${btn('Ⅱ', 'pause', 'pause', false, '暂停')}</section>`
    const field = this.app.querySelector<HTMLElement>('#world')!
    this.canvas = field.querySelector('canvas')!
    const stick = field.querySelector<HTMLElement>('#stick')!
    this.app.onpointerdown = (e) => {
      if (e.button !== 0 || this.pointer || this.paused || (e.target as Element).closest('button')) return
      const view = viewport(),
        rect = view.rect(field.getBoundingClientRect()),
        point = view.point(e.clientX, e.clientY),
        x = Math.min(rect.width - 24, Math.max(24, point.x - rect.left)),
        y = point.y - rect.top
      if (Number(x > rect.width / 2) !== this.options.hand) return
      this.pointer = { id: e.pointerId, x: point.x, y: point.y, dx: 0, dy: 0 }
      field.setPointerCapture(e.pointerId)
      stick.hidden = false
      stick.style.left = x + 'px'
      stick.style.top = y + 'px'
      stick.firstElementChild!.removeAttribute('style')
    }
    this.app.onpointermove = (e) => {
      const q = this.pointer
      if (!q || q.id !== e.pointerId) return
      const point = viewport().point(e.clientX, e.clientY)
      q.dx = (point.x - q.x) / 40
      q.dy = (point.y - q.y) / 40
      const k = 28 / Math.max(1, Math.hypot(q.dx, q.dy))
      ;(stick.firstElementChild as HTMLElement).style.transform =
        'translate(' + q.dx * k + 'px,' + q.dy * k + 'px)'
    }
    this.app.onpointercancel =
      this.app.onlostpointercapture =
      this.app.onpointerup =
        (e) => {
          if (this.pointer?.id === e.pointerId) this.release()
        }
    paint(this.canvas.getContext('2d')!, b, this.art, this.options.speed === 2)
    if (this.lesson)
      field.insertAdjacentHTML(
        'beforeend',
        `<div class="drill-note waiting ${this.options.hand ? 'east' : 'west'}">${this.options.hand ? '右' : '左'}半屏滑动或用 WASD 开始移动 · 自动攻击 · 最低 1 生命</div>`,
      )
    this.renderHUD()
    if (document.hidden) this.pause()
  }
  renderHUD() {
    const b = this.world!
    const set = (name: string, t: string, n?: number) => {
      const el = this.app.querySelector<HTMLElement>('.' + name)!
      el.textContent = t
      if (n != null) el.style.setProperty('--n', n + '%')
    }
    set('health', '♥ ' + Math.ceil(Math.max(0, b.hp)) + ' / ' + MAX_HP, (100 * b.hp) / MAX_HP)
    set(
      'waveTitle',
      b.boss
        ? (b.second ? '月蚀庭主 · 蚀　' : '月蚀庭主 · 望　') +
            Math.ceil((b.boss.hp / b.boss.max) * 100) +
            '%'
        : '第 ' + b.wave + ' / 10 波　✦ ' + b.run.gold + (b.run.carry ? ' ×2·' + b.run.carry : ''),
      b.boss ? (100 * b.boss.hp) / b.boss.max : 0,
    )
    if (b.boss) this.app.querySelector('.field')!.classList.toggle('eclipsed', b.second)
    if (this.lesson) {
      const label = '第 ' + b.wave + ' / 3 关 · '
      set(
        'waveTitle',
        label +
          (b.boss
            ? '月蚀庭主 ' + Math.ceil((100 * b.boss.hp) / b.boss.max) + '%'
            : '击败 ' + b.report.kills + ' · 金币 ' + b.run.gold),
      )
      set('timer', b.boss ? '击败首领' : '剩 ' + Math.ceil(b.duration - b.time) + ' 秒')
      const note = this.app.querySelector<HTMLElement>('.drill-note')
      if (note && b.tick) {
        note.classList.remove('waiting')
        note.hidden = b.time > 4
        note.textContent = b.boss
          ? '红色是攻击预警，移出范围即可躲避'
          : '靠近发光的金币拾取 · 练习中最低 1 生命'
      }
    } else set('timer', b.boss ? Math.floor(b.time) + ' s' : '剩 ' + Math.ceil(b.duration - b.time) + ' 秒')
    this.app
      .querySelectorAll('.slotsHud b')
      .forEach((el, i) => (el.textContent = b.cool[i]! > b.time ? (b.cool[i]! - b.time).toFixed(1) : ''))
    this.app.querySelector('.slotsHud')?.classList.toggle('fade', b.player.y - b.cam.y > 260)
  }
  frame(now: number) {
    if (this.page !== 'battle' || !this.world || !this.canvas || this.busy || this.paused) return
    const b = this.world,
      dt = this.last ? now - this.last : 0
    this.last = now
    if (dt > 750 || this.debt > 40) {
      this.pause()
      return
    }
    if (this.testing) {
      this.times.push(dt)
      if (this.times.length > 600) this.times.shift()
    }
    this.frames++
    if (now - this.since >= 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.since))
      this.frames = 0
      this.since = now
    }
    const down = (a: string, d: string) => Number(this.keys.has(a) || this.keys.has(d))
    const dx = this.pointer?.dx ?? down('d', 'arrowright') - down('a', 'arrowleft'),
      dy = this.pointer?.dy ?? down('s', 'arrowdown') - down('w', 'arrowup')
    if (this.lesson && !b.tick && Math.hypot(dx, dy) < 0.1) return
    this.debt += dt * 0.06 * this.speedFactor
    for (let n = 0; this.debt >= 1 && n < 5 * this.speedFactor + 1 && !b.over; n++) {
      if (this.testing) this.inputs.push([b.tick, dx, dy])
      b.advance(dx, dy, this.safe && !this.lesson)
      this.debt--
    }
    if (b.cues) {
      for (const cue of b.cues) this.sound.play(cue)
      b.cues.clear()
    }
    if (b.over) this.sound.play(!b.win ? 'loss' : b.boss ? 'shatter' : 'clear')
    paint(this.canvas.getContext('2d')!, b, this.art, this.options.speed === 2)
    this.renderHUD()
    if (!b.over) return
    this.paused = true
    if (this.lesson) return this.finishScene(b)
    // Commit the result before playing the final shatter so a closed tab cannot lose the victory.
    void this.commit(
      (_, p) => b.finish(p),
      () => this.finishScene(b),
    )
  }
  finishScene(b: Battle) {
    if (!b.win || !b.boss || this.options.speed === 2 || document.hidden) {
      if (b.win && b.boss) this.sound.play('victory')
      this.exitBattle(b)
      return
    }
    const start = performance.now()
    const animate = (now: number) => {
      if (this.world !== b || !this.canvas || this.stop.signal.aborted) return
      const t = Math.max(0, (now - start) / (this.options.speed ? 475 : 950))
      if (t < 1) {
        paint(this.canvas.getContext('2d')!, b, this.art, false, t)
        this.endingFrame = requestAnimationFrame(animate)
      } else {
        this.endingFrame = 0
        this.sound.play('victory')
        this.exitBattle(b)
      }
    }
    this.endingFrame = requestAnimationFrame(animate)
  }
  exitBattle(b: Battle) {
    if (this.lesson) {
      this.lesson.finishDrill(b)
      this.world = null
      this.release()
      if (this.lesson.step === 'complete') {
        this.box(
          '三关演练完成',
          '<p>已击败练习庭主。正式对局有九波生存战，第十波挑战庭主。练习奖励不会带入正式对局。</p>' +
            btn(this.lesson.auto ? '开启正式对局' : '返回主菜单', 'lessonDone', 'gold'),
          true,
        )
      } else this.show(this.lesson.run.phase)
      return
    }
    this.world = null
    if (this.run) this.resume()
    else this.endUI()
  }
  tidy() {
    const s = this.run
    this.bench = this.bench.map((id) => {
      const g = find(s, id)
      if (!g || g.l >= 4) return 0
      return id
    }) as Bench
  }
  putOnBench(id: number, index: number) {
    this.bench = benchWith(this.run, this.bench, index, id)
    this.sound.play('bench')
    this.show('prep')
  }
  flashFull(zone: Place) {
    this.sound.play('full')
    const still = this.options.speed === 2 || matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const el of this.app.querySelectorAll<HTMLElement>(`.socket[data-zone="${zone}"]`)) {
      const red = { borderColor: '#ff3843', boxShadow: 'inset 0 0 1em #ed102578,0 0 .42em #f11' }
      el.animate(
        [
          {},
          ...[-5, 5, -3, 3].map((angle) => ({
            ...red,
            transform: still ? 'none' : `translateX(${angle / 2}px) rotate(${angle}deg)`,
          })),
          {},
        ],
        { duration: 400, easing: 'ease-in-out' },
      )
    }
  }
  dropItem(id: number, zone: Place | 'trash', index: number, fromBench: boolean) {
    if (this.lesson) {
      if (zone === 'bench' && this.lesson.acceptsDrop(id, index)) this.lessonAction(this.lesson.command)
      return
    }
    try {
      if (zone === 'trash') return void this.commit((r) => dismantle(r, id), undefined, 'trash')
      if (zone === 'bench') return this.putOnBench(id, index)
      const unstage = () => {
        if (fromBench) this.bench[this.bench.indexOf(id)] = 0
        if (fromBench || this.run[zone][index]?.id === id) this.sound.play(zone)
        this.show('prep')
      }
      if (this.run[zone][index]?.id === id) return fromBench ? unstage() : undefined
      void this.commit((r) => moveGem(r, id, zone, index), unstage)
    } catch (e) {
      this.toast((e as Error).message)
    }
  }
  action(input: string): void {
    if (input === 'fullscreen') {
      void toggleFullscreen().catch(() => this.toast('浏览器未允许全屏，已保留横屏布局'))
      return
    }
    if (this.busy || this.endingFrame) return
    if (this.lesson) return this.lessonAction(input)
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg),
      s = this.run
    if (this.spinIndex >= 0 && cmd !== 'skip') return
    const resume = () => this.resume()
    switch (cmd) {
      case 'retry':
        this.close()
        this.retry?.()
        return
      case 'reload':
        this.world = null
        this.store?.close()
        this.retry = null
        this.close()
        void this.load()
        return
      case 'close':
        if (this.dialog.dataset.force === '1') return
        if (this.page === 'battle') return this.menu()
        return this.close()
      case 'ok':
      case 'continue':
        this.close()
        this.paused = false
        this.debt = this.last = 0
        if (document.hidden) this.pause()
        return
      case 'pause':
        return this.pause()
      case 'menu':
        return this.menu()
      case 'home':
        this.world = null
        this.paused = false
        this.lastPrep = 0
        this.reset()
        return this.show('home')
      case 'help':
        return this.box(
          '庭园守则',
          `<p>守住九波，首波 20 秒，之后每波延长 5 秒，最后击败月蚀庭主。第十波不限时。触屏滑动或用 WASD、方向键移动，三槽自动施法。按 Esc 或 Ⅱ 暂停。</p>
    <p>每波 30 生命。火球直飞，冰球环绕，激光麻痹，毒瓶落地，风刃追踪。暗系召唤使魔，命中附加侵蚀。</p><p>靠近拾取怪物和宝箱掉落的金币。漏掉几枚，下波前几枚收益翻倍，次数仅限下一波。第 1、3、5、7、9 波后选择强化，每项持续整局。每轮战备首抽必中，免费微调同样推进价格。金钱结转，下一波抽价重置。</p>
    <p>首抽后可微调一列，下移一格，顶部随机补入。默认与织造同价，精打细算每轮免前两次微调费用，只结算经过该列的线。</p><p>合成需要三枚同级元素，金色和普通各占一格。中间主体决定系别、品质和攻击形态，异系专属词条消失。金色四级自动进阶。拖入红色垃圾桶松手即销毁，无返还。下拉金环到底松手，或点「织造」开始抽取。商店与织机共用金币，装备限6件。开局只有一抽金币，守住第一波解锁商店。点击落地奖励入库，右键或长按送到工作台。未领元素本局保留。悬停查看元素和装备，手机按住仓库元素或装备查看。点击仓库元素上阵，点击出战元素卸下。右键直接合成备料。商店点击即购买。</p>
    <p>白框为普通元素，金框为金色元素。基础金色概率 15%，自带特殊攻击和两条词条。</p><p>本机自动保存，重新进入从本波起点继续。结算获得水晶，暂时仅累计。</p>`,
        )
      case 'settings':
        return this.settings()
      case 'hand':
      case 'scale':
      case 'speed':
        this.options[cmd] = i
        this.savePrefs()
        this.root.style.setProperty('--scale', String([1, 1.25, 1.5][this.options.scale]))
        this.app.querySelector('.slotsHud')?.classList.toggle('west', !!this.options.hand)
        return this.settings()
      case 'sound':
        this.options.silent = !this.options.silent
        if (this.options.silent) this.sound.hush()
        else {
          this.sound.unlock()
          this.sound.play('bag')
        }
        this.savePrefs()
        return this.settings()
      case 'history':
        return this.show('history')
      case 'report':
        this.report = i
        this.bossOnly = false
        return this.show('report')
      case 'toggle':
        this.bossOnly = !this.bossOnly
        return this.show()
      case 'slotReport':
        return this.box(
          '第 ' + (i + 1) + ' 槽 · ' + (this.bossOnly ? '首领' : '全局'),
          this.result.waves
            .map(
              (w) =>
                `<p>第 ${w.wave} 波 · ${w.slots[i]} · ${Math.round((this.bossOnly ? w.boss : w.damage)[i]!)}</p>`,
            )
            .join('') || '未进入战斗',
        )
      case 'waves':
        return this.box(
          '逐波记录',
          this.result.waves
            .map(
              (w) =>
                `<p>第 ${w.wave} 波 · ${w.time.toFixed(1)}s　击杀 ${w.kills}　宝箱 ${w.boxes}　金币 ${w.income}　遗落 ${w.missed ?? 0}　抽取 ${w.spins}　合成 ${w.fusions}　战备 ${Math.round(w.prepMs / 1000)}s</p>`,
            )
            .join('') || '尚无波次',
        )
      case 'loadout': {
        const r = this.result
        return this.box(
          '最终构筑',
          `<p>${r.waves.at(-1)?.slots.join(' / ') || '—'}</p><p>强化 · ${r.cardNames?.join('、') || '无'}</p><p>装备 · ${r.gear.map((o) => retiredGear.get(o.id) ?? '<span data-gear="' + o.id + '">' + gears[o.id]!.name + '</span>').join('、') || '无'}</p>${r.lost ? '<p>溢出损失 ' + r.lost + ' 枚</p>' : ''}`,
        )
      }
      case 'back':
        if (!this.profile.ending) return this.show('home')
        return void this.commit(
          (_, p) => {
            p.ending = false
          },
          () => this.show('home'),
        )
      case 'abandon':
      case 'replace':
        return this.stopRun(cmd === 'replace')
      case 'quit':
        return void this.commit(
          (_, p) => (this.world ? this.world.finish(p, true) : end(p, '放弃', Date.now())),
          () => this.endUI(),
        )
      case 'resetLesson':
        return void this.commit(
          (_, p) => {
            p.tutorialSeen = false
          },
          () => this.beginLesson(),
        )
      case 'lesson':
        return this.beginLesson()
      case 'start':
        if (!this.profile.tutorialSeen && !this.testing && !this.profile.active)
          return this.beginLesson(true)
        return this.start()
      case 'new':
        if (!this.profile.tutorialSeen && !this.testing) return this.beginLesson()
        return this.start()
      case 'resume':
        if (!this.profile.tutorialSeen && !this.testing) return this.beginLesson()
        return resume()
      case 'choose':
        return void this.commit((r) => choose(r, arg), resume, 'boost')
      case 'income': {
        const w = s.waves.at(-1)!
        return this.box(
          '本波收入',
          `<p>怪物 +${w.mobGold ?? 0}　宝箱 +${w.boxGold}　遗落奖励 +${w.bonusGold ?? 0}${'handGold' in w && w.handGold ? '　旧装备 +' + Number(w.handGold) : ''}　利息 +${w.interest}</p><b>共计 +${w.income} 金</b>`,
        )
      }
      case 'records':
        return this.box(
          '织机记录',
          `<p>累计织造 ${s.total} 次　待领取 ${unclaimed(s, this).length} 枚</p>${s.rounds.map((r, n) => '<p>第 ' + (n + 1) + ' 盘　' + r.lines.length + ' 线 · ×' + r.factor + ' · ' + r.amount + ' 枚 · +' + r.coins + ' 金</p>').join('')}<p>${s.note}</p><h3>本局强化 · ${s.cards.length}/5</h3><p>${boostProgress(s)}</p>${cards(s)}`,
        )
      case 'nudge':
        return this.draw(i)
      case 'pay':
        return this.draw()
      case 'skip':
        return this.playRoll(false)
      case 'stagePrize': {
        const g = find(s, i)
        check(g)
        if (this.bench.includes(i)) return
        if (!this.bench.includes(0)) return this.flashFull('bench')
        const fly = flight(this.app, i, 'bench', this.options.speed)
        this.bench = stageGem(s, this.bench, i)
        this.show('prep')
        fly()
        this.sound.play('bench')
        return
      }
      case 'collect': {
        if (!s.bag.includes(null)) return this.flashFull('bag')
        check(!this.bench.includes(i))
        const fly = flight(this.app, i, 'bag', this.options.speed)
        return void this.commit(
          (r) => collect(r, i),
          () => {
            this.show('prep')
            fly()
            this.sound.play('bag')
          },
        )
      }
      case 'deploy':
        return void this.commit(
          (r) => {
            const g = r.bag.find(Boolean)
            check(g && !r.slots.some(Boolean))
            moveGem(r, g.id, 'slots', 0)
          },
          undefined,
          'slots',
        )
      case 'party':
      case 'prep':
        this.locking = false
        return this.show(cmd)
      case 'go':
        return void this.commit(depart, resume)
      case 'blank':
        if (arg.startsWith('bag')) return
        return this.toast('将仓库元素拖到这里，或点元素选择出战')
      case 'toggleLock':
        this.locking = !this.locking
        return this.show()
      case 'gem': {
        const dest = s.slots.some((g) => g?.id === i) ? 'bag' : 'slots'
        if (!this.locking && !s[dest].includes(null)) return this.flashFull(dest)
        return void this.commit(
          (r) => {
            const g = find(r, i)
            check(g)
            if (this.locking && this.page === 'prep') {
              check(g.lock || ![this.bench[0], this.bench[2]].includes(i), '请先撤下副材')
              g.lock = !g.lock
              return
            }
            moveGem(r, i, dest, r[dest].indexOf(null))
          },
          undefined,
          this.locking ? 'tap' : dest,
        )
      }
      case 'sort':
        return void this.commit((r) => arrange(r, arg === 'type' ? 'type' : 'quality'))
      case 'unset':
        this.sound.play('tap')
        this.bench[i] = 0
        return this.show('prep')
      case 'fill':
        const previous = this.bench
        this.bench = autoFill(s, this.bench)
        if (previous.some((id, j) => id !== this.bench[j])) this.sound.play('bench')
        if (!ready(s, this.bench)) this.toast('安全材料不足，可手动放入其他同级材料')
        return this.show()
      case 'merge': {
        const [a, b, c] = this.bench
        check(ready(s, this.bench))
        let product = 0
        return void this.commit(
          (r) => {
            product = merge(r, b, [a, c].filter(Boolean))
          },
          () => {
            this.reset()
            this.sound.play('forge')
            const g = find(this.run, product)!
            if (g.l < 4 && !this.run.tray.includes(g)) this.bench[1] = product
            this.show('prep')
            this.toast('合成成功 · ' + label(g) + (this.run.tray.includes(g) ? ' · 已落地' : ''))
          },
        )
      }
      case 'hold':
        return void this.commit((r) => {
          check(r.done > 0, '守住第一波后商店开放')
          if (r.stock[i]) r.locks[i] = !r.locks[i]
        })
      case 'refresh':
        return void this.commit((r) => refill(r), undefined, 'shop')
      case 'buy':
        return void this.commit((r) => buy(r, i), undefined, 'buy')
      case 'sell': {
        const o = s.owned[i]!
        return this.box(
          '确认出售 ' + gears[o.id]!.name + '？',
          btn('出售 · 返还 ' + refund(o.paid, s) + ' 金', 'sold ' + i, 'danger'),
        )
      }
      case 'sold':
        return void this.commit((r) => sell(r, i), undefined, 'sell')
      default:
        this.dev?.menu(this, input)
    }
  }
}
