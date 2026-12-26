import { exchangeBody } from './exchange.ts'
import { exchangeOffer, exchange, type ExchangeOffer } from './prep.ts'
import { playReading } from './reading.ts'
import { rewardCue } from './celebration.ts'
import { installNudgePreview } from './nudge-preview.ts'
import { confirmFeed, feedBench, feedOne, fillDraft, withdraw } from './feeding.ts'
import { feedPanel, fillPanel } from './feed-panel.ts'
import { sceneTheme, type TrackUrl } from './music.ts'
import { SoundBank, type Cue } from './sound.ts'
import { arrange, collect, dismantle, moveGem } from './inventory.ts'
import type { Place } from './inventory.ts'
import { Lesson } from './tutorial.ts'
import { spotlight } from './guide.ts'
import { attachInspect, flight } from './inspect.ts'
import { viewport, fullscreenButton, watchFullscreen, toggleFullscreen } from './viewport.ts'
import { attachDrag } from './drop.ts'
import { renderStation, boostProgress, unclaimed, waveIncome } from './station.ts'
import { waveTitle } from './waves.ts'
import { Battle, MAX_HP, PICKUP_RADIUS, threats } from './battle.ts'
import { paint } from './paint.ts'
import { FrameBudget } from './render-budget.ts'
import type { Atlas } from './paint.ts'
import {
  cfg,
  eliteChance,
  WAVE_REWARD,
  MID_BOSS_REWARD,
  empty,
  gears,
  find,
  label,
  crystals,
  end,
  start,
  modeName,
  nextMode,
  stageName,
  waveLimit,
  validDifficulty,
  unlockedDifficulty,
  canLaunch,
} from './state.ts'
import type { Run, Profile, PrologueSetting } from './state.ts'
import { openStore, retiredGear, SAVE } from './save.ts'
import { buy, check, choose, refund, sell, payoutText, nudge, evolve, depart, refill, spin } from './prep.ts'
import { gem, btn, symbols, phases } from './icons.ts'
import { evolutionPage, row, Panel, title, cards } from './pages.ts'
const uid = () => Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(1))[0]
type Store = Awaited<ReturnType<typeof openStore>>
type Options = {
  hand: number
  speed: number
  scale: number
  silent: boolean
  effects: number
  music: number
  skillOpacity: number
  damageNumbers: boolean
  prologue: PrologueSetting
}
export type Tools = { key: string; menu: (game: Client, cmd: string) => void }

export class Client extends Panel {
  root: HTMLElement
  app: HTMLElement
  dialog: HTMLDialogElement
  notice: HTMLElement
  art: Atlas
  profile = empty()
  selectedDifficulty = 0
  store!: Store
  busy = false
  retry: (() => void) | null = null
  options: Options = {
    hand: 0,
    speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 2 : 0,
    scale: 0,
    silent: false,
    effects: 82,
    music: 40,
    skillOpacity: 100,
    damageNumbers: true,
    prologue: 'auto',
  }
  world: Battle | null = null
  paused = false
  canvas: HTMLCanvasElement | null = null
  keys = new Set<string>()
  pointer: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  last = 0
  debt = 0
  private readonly frameBudget = new FrameBudget()
  private reading = false
  private stopReading: (() => void) | undefined
  private clearNudge: () => void
  private feedQuote: Run['feeding']
  private quote: ExchangeOffer | undefined
  private replacement: number | undefined
  toastTimer = 0
  lastPrep = 0
  stop = new AbortController()
  sound: SoundBank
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
  constructor(root: HTMLElement, art: Atlas, musicUrl?: TrackUrl) {
    super()
    this.sound = new SoundBank(() => this.options.silent || document.hidden, musicUrl)
    this.root = root
    this.root.classList.add('garden')
    this.art = art
    for (const key of ['garden', 'hero', 'gear', 'boosts', 'crest'])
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
    // An older preference used 1 for fast spins. Keep only the visual accessibility option.
    if (this.options.speed !== 2) this.options.speed = 0
    const opts = { signal: this.stop.signal }
    for (const key of ['effects', 'music', 'skillOpacity'] as const) {
      const value = this.options[key]
      this.options[key] = Number.isFinite(value)
        ? Math.max(0, Math.min(100, Math.round(value)))
        : key === 'music'
          ? 40
          : 100
    }
    this.options.damageNumbers = this.options.damageNumbers !== false
    this.adjustSound()
    root.addEventListener(
      'input',
      (e) => {
        const el = e.target
        if (!(el instanceof HTMLInputElement)) return
        const key = el.dataset.level
        if (key !== 'music' && key !== 'effects' && key !== 'skillOpacity') return
        this.options[key] = el.valueAsNumber
        if (el.nextElementSibling) el.nextElementSibling.textContent = el.value + '%'
        this.adjustSound()
        this.savePrefs()
      },
      opts,
    )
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
        !this.reading &&
        !this.dialog.open,
      (...args) => this.dropItem(...args),
    )
    this.hideTip = attachInspect(
      root,
      this.stop.signal,
      () => (this.page === 'report' ? undefined : this.run),
      (id) => {
        if (this.busy || this.page !== 'prep' || this.dialog.open || this.reading) return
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
        if (el.dataset.gear && (el.closest('.lesson-target') || el.querySelector('.lesson-target'))) {
          if (this.lesson.step !== 'inspectGear') return false
          this.lessonAction(this.lesson.command)
          return true
        }
        if (this.lesson.staging && el.classList.contains('lesson-target')) return false
        if (this.lesson.step === 'inspect' && el.classList.contains('lesson-target'))
          this.lessonAction('inspect ' + el.dataset.id)
        return true
      },
    )
    this.clearNudge = installNudgePreview(
      this.app,
      () =>
        this.page === 'prep' &&
        !this.busy &&
        !this.reading &&
        !this.dialog.open &&
        !this.run?.evolution &&
        (!this.lesson || this.lesson.step === 'nudge')
          ? this.run
          : null,
      (column) => this.action('nudge ' + column),
      this.stop.signal,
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
        if (b && b.isConnected && !b.disabled && !this.busy && !this.reading) {
          if (b.dataset.do === 'exchangeConfirm' && e.detail > 1) return
          if (
            /^(settings|menu|pause|close|continue|history|help|hand|scale|speed|lessonNext|fullscreen|back|start|map|difficulty|launch|developerOptions|setPrologue|new|ok|resume|sort|toggleLock|sell)( |$)/.test(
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
        if (this.reading || this.busy || (e.repeat && ['Enter', ' '].includes(e.key))) return
        if (e.key === 'Escape') {
          e.preventDefault()
          if (this.dialog.open) this.action('close')
          else if (this.page === 'battle') this.pause()
          else if (this.page === 'party') this.action('prep')
          else if (this.page === 'report') this.action('back')
          else if (this.page === 'history' || this.page === 'selection') this.show('home')
          else if (this.page !== 'home') this.action('menu')
          return
        }
        if (this.dialog.open) return
        const k = e.key.toLowerCase()
        if (this.page === 'selection' && (k === 'arrowleft' || k === 'arrowright')) {
          e.preventDefault()
          return this.action(k === 'arrowleft' ? 'difficulty -1' : 'difficulty 1')
        }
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
            { arrowleft: -1, arrowright: 1, arrowup: -6, arrowdown: 6 } as Record<string, number>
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
        } else this.sound.unlock()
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
      if (this.profile.active && !this.profile.active.elementVersion) this.legacyPrompt()
    } catch (err) {
      this.failure(err, () => void this.load())
    }
  }
  legacyPrompt() {
    const s = this.run
    this.box(
      '旧版对局待结算',
      `<p>元素升级规则已改变，这一局无法继续。已守住 ${s.done} 波，确认结算后获得 ${crystals(s.done)} 水晶，保留战报和难度进度。</p>` +
        btn('确认结算', 'quit', 'gold'),
      false,
      '暂不结算',
    )
  }
  dispose() {
    this.clearGuide?.()
    this.stop.abort()
    this.store?.close()
    this.sound.dispose()
    cancelAnimationFrame(this.endingFrame)
    this.stopReading?.()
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
  box(caption: string, body: string, force = false, cancelLabel = '返回') {
    this.clearNudge()
    this.hideTip()
    this.feedQuote = undefined
    this.dialog.classList.remove('pause-menu')
    this.dialog.innerHTML = `<h2 id="caption">${caption}</h2>${body}${force ? '' : btn(cancelLabel, 'close', 'cancel')}`
    this.dialog.dataset.force = force ? '1' : '0'
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
    this.dialog.querySelector<HTMLButtonElement>('.cancel,button[data-do="continue"]')?.focus()
  }
  close() {
    this.feedQuote = undefined
    this.quote = this.replacement = undefined
    this.hideTip()
    this.dialog.close()
    this.dialog.innerHTML = ''
  }
  private showExchange(offer: ExchangeOffer, slot?: number) {
    this.quote = offer
    this.replacement = slot
    const title = slot === undefined ? '选择替换装备' : '确认替换装备'
    this.box(title, exchangeBody(offer, slot, this.run), false, '取消')
  }
  savePrefs() {
    try {
      localStorage.setItem('garden.options', JSON.stringify(this.options))
    } catch {}
  }
  developerOptions() {
    const selected = this.options.prologue
    const option = (key: PrologueSetting, label: string) =>
      btn(label, 'setPrologue ' + key, selected === key ? 'gold' : '')
    this.box(
      '开发者选项',
      '<h3>序章</h3>' +
        row(option('auto', '自动'), option('on', '开'), option('off', '关')) +
        '<p>自动模式仅首次直接进入序章。开启时每次新局直接进入序章，关闭时进入正式战役选关。</p>' +
        '<p aria-live="polite">下次开始游戏将进入「' +
        modeName(nextMode(this.profile, selected)) +
        '」。继续游戏不受影响。</p>',
    )
  }
  private adjustSound() {
    this.sound.mix(this.options.effects, this.options.music, this.page === 'battle' && this.paused)
  }
  settings() {
    const alt = (key: string, v: number, items: string[]) =>
      row(...items.map((t, i) => btn(t, key + ' ' + i, i === v ? 'blue' : '')))
    const opt = this.options
    const slider = (key: 'music' | 'effects' | 'skillOpacity', name: string) =>
      `<label class="dusk-level"><span>${name}</span><input type="range" min="0" max="100" data-level="${key}" value="${opt[key]}"><output>${opt[key]}%</output></label>`
    this.box(
      '偏好设置',
      '<h3>浮动摇杆</h3>' +
        alt('hand', opt.hand, ['左半屏', '右半屏']) +
        '<h3>画面动效</h3>' +
        row(
          btn('标准', 'speed 0', opt.speed === 0 ? 'blue' : ''),
          btn('减少动效', 'speed 2', opt.speed === 2 ? 'blue' : ''),
        ) +
        slider('skillOpacity', '己方特效') +
        row(
          btn(
            opt.damageNumbers ? '伤害数字 · 开' : '伤害数字 · 关',
            'numbers',
            opt.damageNumbers ? 'blue' : '',
          ),
        ) +
        '<h3>声音</h3>' +
        slider('music', '背景音乐') +
        slider('effects', '游戏音效') +
        '<h3>菜单文字</h3>' +
        alt('scale', opt.scale, ['100%', '125%', '150%']) +
        row(fullscreenButton(), btn(opt.silent ? '开启声音' : '静音', 'sound')),
    )
  }
  show(page = this.page, reveal = false) {
    this.clearNudge()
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
      'garden ' + (this.options.speed === 2 ? 'still' : '') + (this.testing ? ' sandbox' : '')
    this.root.style.setProperty('--scale', String([1, 1.25, 1.5][this.options.scale]))
    this.app.className = page
    const s = this.run
    switch (page) {
      case 'home':
        this.app.innerHTML = this.home(this.profile)
        break
      case 'selection':
        this.app.innerHTML = this.selection(this.selectedDifficulty, this.profile)
        break
      case 'choose':
        this.app.innerHTML = this.choose(s)
        break
      case 'prep':
        if(s.evolution){
          this.app.innerHTML=evolutionPage(s)
          break
        }
        if (!this.lesson) this.bench = feedBench(s)
        renderStation(this.app, this.prep(s, reveal), !this.lesson && !reveal && this.spinIndex < 0)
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
                stageName(r) +
                  ' · ' +
                  new Date(r.at).toLocaleString() +
                  '　' +
                  r.end +
                  ' · ' +
                  r.done +
                  ' 波 · 水晶 +' +
                  r.reward,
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
    this.sound.music.scene(sceneTheme(page, this.world?.wave, !!this.world?.boss))
    this.adjustSound()
    if (!this.reading && this.lesson && (page === 'prep' || page === 'choose'))
      this.clearGuide = spotlight(this.app, this.lesson, false)
    if (this.dev && page === 'home')
      this.app
        .querySelector('.menu')!
        .insertAdjacentHTML('beforeend', btn(this.testing ? '测试面板' : '进入测试局', 'dev', 'span'))
    const ref = old && this.app.querySelector<HTMLElement>('[data-do="' + old + '"]:enabled')
    ;(ref || this.app).focus({ preventScroll: true })
  }
  restoreGuide() {
    const s = this.profile.active!
    this.lesson = s.guide ? new Lesson(s) : null
    if (this.lesson) this.bench = this.lesson.bench
  }
  lessonAction(input: string) {
    const lesson = this.lesson!
    if (this.reading) return
    if (this.dialog.open) {
      if (input === 'lessonExit') {
        this.lesson = null
        return this.action('home')
      }
      if (input === 'continue' || input === 'close') {
        this.close()
        this.paused = false
        this.adjustSound()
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
    void this.commit(
      (s) => {
        check(new Lesson(s).act(input))
      },
      () => {
        this.restoreGuide()
        const phase = this.run.phase
        if (step === 'spin' || step === 'nudge') {
          this.nudging = step === 'spin' ? -1 : 1
          this.previousBoard = previousBoard
          return this.playRoll()
        }
        this.show(phase === 'fight' ? 'battle' : phase)
        fly?.()
        const cue: Partial<Record<typeof step, Cue>> = {
          fire: 'forge',
          ice: 'forge',
          choose: 'boost',
          buy: 'buy',
          refresh: 'shop',
          equip: 'slots',
          collect: 'bag',
        }
        if (placing) this.sound.play(step === 'main' ? 'bench' : 'forge')
        else if (cue[step]) this.sound.play(cue[step])
      },
    )
  }
  resume() {
    this.reset()
    this.restoreGuide()
    this.nudging = -1
    this.spinIndex = -1
    const s = this.run
    if (s.phase === 'fight') {
      this.show('battle')
      return
    }
    this.show(s.phase)
    if (s.phase === 'prep') {
      if (s.feeding?.parts.length && !s.evolution) this.ingredients()
      this.lastPrep = performance.now()
    }
  }
  stopRun(next?: 'prologue' | 'campaign') {
    const s = this.run
    this.box(
      '放弃' + stageName(s) + '当前进度？',
      `<p>已守住 ${s.done} 波，将结算 ${crystals(s.done)} 水晶。未完成波次没有水晶。${next ? '将从第一波重新开始，阵容和金币不会转移。' : ''}</p>` +
        btn(next ? '放弃并开始' + stageName({ mode: next, difficulty: this.selectedDifficulty }) : '确认放弃', next ? 'new' : 'quit', 'danger'),
    )
  }
  start() {
    const mode = nextMode(this.profile, this.options.prologue)
    const level = mode === 'prologue' ? 0 : this.selectedDifficulty
    if (mode === 'campaign' && !canLaunch(this.profile, level)) return
    void this.commit(
      (s, p) => {
        if (s) end(p, '放弃', Date.now())
        p.ending = false
        p.active = start(crypto.getRandomValues(new Uint32Array(1))[0] || 1, uid(), mode, level)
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
  draw(column = -1) {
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
        this.playRoll()
      },
    )
  }
  private playRoll() {
    const nudge = this.nudging >= 0
    this.reading = true
    this.app.inert = true
    this.spinIndex = 0
    this.show('prep')
    this.sound.play(nudge ? 'nudge' : 'pull')
    const strips = this.app.querySelectorAll('.strip')
    this.stopReading = playReading(this.app, nudge, (step) => {
      switch (step.kind) {
        case 'shuffle':
          this.sound.play('spool', 1.2)
          break
        case 'stop':
          strips[step.col]?.classList.add('turned')
          this.sound.play((['stop1', 'stop2', 'stop3'] as const)[step.col]!)
          if (step.col === 2) this.sound.stopRoll()
          break
        case 'reveal': {
          this.nudging = this.spinIndex = -1
          this.show('prep', true)
          const cue = rewardCue(this.run)
          if (cue) this.sound.play(cue)
          break
        }
        case 'ready':
          this.stopReading = undefined
          this.reading = this.app.inert = false
          this.app.querySelector('.tarot-award')?.remove()
          if (this.lesson) this.clearGuide = spotlight(this.app, this.lesson, false)
          this.app.focus({ preventScroll: true })
          break
      }
    })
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
    this.adjustSound()
    this.menu()
  }
  menu() {
    if (this.lesson)
      return this.box(
        '序章 · 第 ' + (this.run.done + 1) + ' / 10 波',
        '<p>前三波有引导和生命保护。进度自动保存，战斗中离开可从本波起点继续。</p>' +
          row(btn('继续序章', 'continue', 'gold'), btn('回到庭园', 'lessonExit')),
        true,
      )
    const battle = this.page === 'battle'
    this.box(
      (battle ? '暂停' : '本局菜单') + ' · ' + stageName(this.run),
      (battle
        ? phases +
          '<p class="pause-info">第 ' +
          (this.run.done + 1) +
          ' / ' + waveLimit(this.run) + ' 波　' + waveTitle(this.run.done + 1, !!this.run.guide) + ' · 已战斗 ' +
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
    const b = (this.world = new Battle(this.run))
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
    this.drawBattle(b)
    if (this.lesson)
      field.insertAdjacentHTML(
        'beforeend',
        `<div class="drill-note waiting ${this.options.hand ? 'east' : 'west'}">${this.options.hand ? '右' : '左'}半屏滑动或用 WASD 开始移动 · 自动攻击 · 最低 1 生命</div>`,
      )
    this.renderHUD()
    if (document.hidden) this.pause()
  }
  private drawBattle(b: Battle, ending = 0) {
    paint(this.canvas!.getContext('2d', { alpha: false })!, b, this.art, this.options.speed === 2, ending, {
      tier: this.frameBudget.tier,
      skillOpacity: this.options.skillOpacity,
      damageNumbers: this.options.damageNumbers,
    })
  }
  renderHUD() {
    const b = this.world!
    const set = (name: string, t: string, n?: number) => {
      const el = this.app.querySelector<HTMLElement>('.' + name)!
      if (el.textContent !== t) el.textContent = t
      if (n != null && el.style.getPropertyValue('--n') !== n + '%') el.style.setProperty('--n', n + '%')
    }
    set('health', '♥ ' + Math.ceil(Math.max(0, b.hp)) + ' / ' + MAX_HP, (100 * b.hp) / MAX_HP)
    const cast = b.boss?.warn?.cast ?? b.fields[0]?.name
    const bossBar = b.boss ? (100 * b.boss.hp) / b.boss.max : 0
    if (b.boss) this.app.querySelector('.field')!.classList.toggle('eclipsed', b.second)
    if (this.lesson) {
      const label = `序章 ${b.wave}/10 · ${waveTitle(b.wave, true)} `
      set(
        'waveTitle',
        label +
          (b.boss
            ? Math.ceil((100 * b.boss.hp) / b.boss.max) + '%'
            : '击败 ' + b.report.kills + ' · ✦ ' + b.run.gold),
        bossBar,
      )
      set('timer', b.boss ? '击败首领' : '剩 ' + Math.ceil(b.duration - b.time) + ' 秒')
      const note = this.app.querySelector<HTMLElement>('.drill-note')
      if (note && b.tick) {
        note.classList.remove('waiting')
        if (note.hidden !== b.time > 4) note.hidden = b.time > 4
        const hint = b.boss ? '红色是攻击预警，移出范围即可躲避' : '靠近发光的金币拾取 · 前三波最低 1 生命'
        if (note.textContent !== hint) note.textContent = hint
      }
    } else {
      set(
        'waveTitle',
        b.boss
          ? b.bossName +
              ' · ' +
              (cast || (b.second ? '蚀' : '望')) +
              '　' +
              Math.ceil((b.boss.hp / b.boss.max) * 100) +
              '%'
          : `${b.wave}/${waveLimit(b.run)} · ${waveTitle(b.wave)}　✦ ${b.run.gold}${b.run.carry ? ' ×2·' + b.run.carry : ''}`,
        bossBar,
      )
      set('timer', b.boss ? Math.floor(b.time) + ' s' : '剩 ' + Math.ceil(b.duration - b.time) + ' 秒')
    }
    this.app.querySelectorAll('.slotsHud b').forEach((el, i) => {
      const text = b.cool[i]! > b.time ? (b.cool[i]! - b.time).toFixed(1) : ''
      if (el.textContent !== text) el.textContent = text
    })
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
    this.frameBudget.observe(dt)
    this.debt += dt * 0.06 * this.speedFactor
    // No interpolation is used. Reuse the last frame on 90/120 Hz displays
    // until the simulation advances, retaining every 60 Hz input sample.
    if (!b.over && this.debt < 1) return
    for (let n = 0; this.debt >= 1 && n < 5 * this.speedFactor + 1 && !b.over; n++) {
      if (this.testing) this.inputs.push([b.tick, dx, dy])
      b.advance(dx, dy, this.safe && !this.lesson)
      this.debt--
    }
    if (b.cues) {
      this.sound.flush(b.cues)
    }
    if (b.over) this.sound.play(!b.win ? 'loss' : b.boss ? 'shatter' : 'clear')
    this.drawBattle(b)
    this.renderHUD()
    if (!b.over) return
    this.paused = true
    // Commit the result before playing the final shatter so a closed tab cannot lose the victory.
    void this.commit(
      (_, p) => b.finish(p),
      () => this.finishScene(b),
    )
  }
  finishScene(b: Battle) {
    if (!b.win || !b.boss || this.options.speed === 2 || document.hidden) {
      if (b.win && b.boss) this.sound.play('victory')
      this.exitBattle()
      return
    }
    const start = performance.now()
    const animate = (now: number) => {
      if (this.world !== b || !this.canvas || this.stop.signal.aborted) return
      const t = Math.max(0, (now - start) / 950)
      if (t < 1) {
        this.drawBattle(b, t)
        this.endingFrame = requestAnimationFrame(animate)
      } else {
        this.endingFrame = 0
        this.sound.play('victory')
        this.exitBattle()
      }
    }
    this.endingFrame = requestAnimationFrame(animate)
  }
  exitBattle() {
    this.world = null
    this.lesson = null
    if (this.run) this.resume()
    else this.endUI()
  }
  ingredients() {
    const draft = this.run.feeding
    if (!draft?.parts.length) return
    const { title, body } = feedPanel(this.run)
    this.box(title, body, false, '取消吞噬')
    this.feedQuote = structuredClone(draft)
  }
  private showDraft() {
    this.show('prep')
    this.ingredients()
  }
  private putOnBench(id: number, animate = false) {
    const s = this.run
    if (s.feeding?.parts.length) return this.ingredients()
    if (s.feeding?.base === id) return this.action('unset 1')
    const fly = animate ? flight(this.app, id, 'bench', this.options.speed) : null
    let result: ReturnType<typeof feedOne>
    void this.commit(
      (r) => {
        result = feedOne(r, id)
      },
      () => {
        this.locking = false
        this.show('prep')
        if (result.kind === 'review') return this.ingredients()
        fly?.()
        if (result.kind === 'absorbed') {
          this.sound.play('forge')
          if (!this.run.evolution) this.toast('吞噬 +' + result.gain + ' 经验')
        } else this.sound.play('bench')
      },
    )
  }
  private changeLock(id: number) {
    void this.commit((r) => {
      const g = find(r, id)
      check(g && r.phase === 'prep' && !r.evolution && !r.guide)
      check(!r.feeding?.parts.includes(id), '请先撤回材料')
      g.lock = !g.lock
    }, undefined, 'tap')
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
      if (zone === 'bench') return this.putOnBench(id)
      if (!fromBench && this.run[zone][index]?.id === id) return
      void this.commit((r) => {
        if (r[zone][index]?.id !== id) moveGem(r, id, zone, index)
        if (fromBench) delete r.feeding
      }, undefined, zone)
    } catch (e) {
      this.toast((e as Error).message)
    }
  }
  action(input: string): void {
    if (this.reading) return
    if (input === 'fullscreen') {
      void toggleFullscreen().catch(() => this.toast('浏览器未允许全屏，已保留横屏布局'))
      return
    }
    if (this.busy || this.endingFrame) return
    if (this.lesson && input !== 'retry' && input !== 'reload') return this.lessonAction(input)
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg),
      s = this.run
    if(s && !s.elementVersion && ['start','resume','launch','new'].includes(cmd)) return this.legacyPrompt()
    const resume = () => this.resume()
    switch (cmd) {
      case 'retry':
        this.close()
        this.retry?.()
        return
      case 'reload':
        this.lesson = null
        this.world = null
        this.store?.close()
        this.retry = null
        this.close()
        void this.load()
        return
      case 'close':
        if (this.dialog.dataset.force === '1') return
        if (this.feedQuote) return void this.commit((r) => withdraw(r))
        if (this.page === 'battle') return this.menu()
        return this.close()
      case 'ok':
      case 'continue':
        this.close()
        this.paused = false
        this.adjustSound()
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
          `<p>首次开始游戏直接进入序章，此后开始新局可选择正式战役。主菜单的「开发者选项」可更改序章设置。</p><p>序章共十波。前三波固定教学，生命最低 1 点。第三波击败庭主幻影后保留所有收获，从第四波起自由战备，失去生命保护。</p>
    <p>正式战役独立开局，无教学和锁血。小怪基础生命比序章高 25%。从难度 0 开始，每通关一档就解锁下一档，最高难度 5。首波 ${cfg.waves[0]!.duration} 秒，普通波逐步延长至 ${cfg.waves.at(-1)!.duration} 秒。第十波挑战月蚀庭主，难度 5 击败庭主可得 ${MID_BOSS_REWARD} 金，继续至第二十波迎战星葬女皇。首领战不限时。</p><p>触屏滑动或用 WASD、方向键移动，三槽自动施法。按 Esc 或 Ⅱ 暂停。</p>
    <p>敌人从视野外随机靠近。灯弓偶拉弓时锁定方向，横向移动躲箭，普通箭命中扣 ${threats.boltDamage} 点生命。棘角兽冲锋时避开正面，远离准备自爆的烬灯菇。</p>
    <p>难度 1 起出现金边精英，生命翻倍并拥有专属能力。精英灯弓偶向扇形区域同时射出三支箭，每支扣 ${threats.fanDamage} 点生命。精英棘角兽会再次冲锋，精英烬灯菇爆炸后会留下余火。普通波中击杀精英额外掉落 3 金，每波最多额外掉落 15 金，靠近拾取。</p>
    <p>难度 2 起，月蚀庭主解锁强化招式。难度 4 起灯弓偶射击更快。连环落月时保持移动，月刃扩散时找缺口。难度 5 的第 11 波起进入永夜，敌人生命逐波提升。第 12 波「金色军团」的精英概率升至 ${eliteChance({ mode: 'campaign', difficulty: 5 }, 12)}%。面对星葬女皇时避开十字和圆环，留意下一轮预警。</p>
    <p>每波开始时有 ${MAX_HP} 点生命，每秒回复 1 点。多只怪物接触伤害不叠加。特殊攻击同时命中只取最高伤害，之后有 0.4 秒的特殊攻击保护。火弹直飞，冰球环绕，激光麻痹，毒瓶落地，风刃追踪。暗系召唤使魔，命中附加侵蚀。</p>
    <p>正式战役每守住一波普通怪物可得 ${WAVE_REWARD} 金。序章前两波发放教学补助，第 4 波起按正式战役规则结算。前期多数怪物掉金币，后期每击杀几只才掉一枚。普通波默认刷新 1～2 次宝箱，击破后掉落 5、10、15 或 20～30 金。</p>
    <p>金币进入 ${PICKUP_RADIUS} 的拾取范围后会自动飞向你。上波漏掉几枚，本波拾取的前几枚就能获得双倍收益。次数只保留一波，进入首领战时清零。</p>
    <p>每个奇数波后选择强化，每项持续整局。每轮战备首抽必中，免费微调同样推进价格。金钱结转，下一波抽价重置。点击塔罗下方的读数可查看上一波收入明细。</p>
    <p>首抽后，悬停或按住列下箭头预览微调。整列下移一格，顶部随机补牌。实线必中，虚线可能中。手机松手执行，移出取消。仅结算经过该列的新连线，原线换系也算。默认与抽奖同价，精打细算每轮免前两次微调费用。</p><p>先放主体，再把闲置元素拖到吞噬台。普通一级、零经验、普通词条的材料会立刻被吞噬。其他材料会先列出损耗与收益，确认后才消耗。材料技能和词条不会转移。锁定与出战元素只可当主体。</p>
    <p>「填充」仅预选仓库里符合上述直接吞噬条件的材料，确认后才会消耗。升二、三、四级分别需 2、6、18 经验，溢出保留。二级选择技能和第二条词条，满级后每 10 经验再加 5% 伤害。点主体撤下，元素仍在原处。拖入红色垃圾桶松手即销毁，无返还。</p>
    <p>点击落地奖励入库，点仓库元素上阵，点出战元素卸下。未领元素本局跨波保留。电脑悬停查看、右键送入吞噬台。手机长按松手后可读详情、送入吞噬台或锁定。点击空白处收起。装备也能悬停或长按查看生效条件和收益。</p>
    <p>商店与塔罗共用金币，装备限 6 件。开局只有一抽金币，正式战役守住第一波解锁商店。装备未满时点击商品直接买入。满六件后先选旧装备，核对卖价和补差，再确认替换。</p>
    <p>元素按普通、稀有、史诗、传奇分为白蓝紫橙四档，概率 87%、9%、3%、1%。底部宝石代表词条品质。初始一条，二级两条。普通、稀有、史诗词条概率为 75%、20%、5%。</p><p>本机自动保存，重新进入从本波起点继续。结算获得水晶，暂时仅累计。</p>`,
        )
      case 'developerOptions':
        return this.developerOptions()
      case 'setPrologue':
        if (arg !== 'auto' && arg !== 'on' && arg !== 'off') return
        this.options.prologue = arg
        this.savePrefs()
        return this.developerOptions()
      case 'settings':
        return this.settings()
      case 'hand':
      case 'scale':
      case 'speed':
        if (cmd === 'speed' && i !== 0 && i !== 2) return
        this.options[cmd] = i
        this.savePrefs()
        this.root.style.setProperty('--scale', String([1, 1.25, 1.5][this.options.scale]))
        this.app.querySelector('.slotsHud')?.classList.toggle('west', !!this.options.hand)
        return this.settings()
      case 'numbers':
        this.options.damageNumbers = !this.options.damageNumbers
        this.savePrefs()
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
            .map((w) => {
              const { reward } = waveIncome(w, this.result.mode)
              return `<p>第 ${w.wave} 波 · ${w.time.toFixed(1)}s　击杀 ${w.kills}　宝箱 ${w.boxes}　金币 ${w.income}${reward ? '（含' + reward + '）' : ''}　遗落 ${w.missed ?? 0}　抽取 ${w.spins}　吞噬 ${w.fusions}　战备 ${Math.round(w.prepMs / 1000)}s</p>`
            })
            .join('') || '尚无波次',
        )
      case 'loadout': {
        const r = this.result
        return this.box(
          '最终构筑',
          `<p>${r.waves.at(-1)?.slots.join(' / ') || '—'}</p><p>强化 · ${r.cardNames?.join('、') || '无'}</p><p>装备 · ${r.gear.map((o) => retiredGear.get(o.id) ?? (Object.hasOwn(gears,o.id)?'<span data-gear="' + o.id + '">' + gears[o.id]!.name + '</span>':'旧版装备')).join('、') || '无'}</p>${r.lost ? '<p>溢出损失 ' + r.lost + ' 枚</p>' : ''}`,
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
        return this.stopRun()
      case 'quit':
        return void this.commit(
          (_, p) => (this.world ? this.world.finish(p, true) : end(p, '放弃', Date.now())),
          () => this.endUI(),
        )
      case 'start': {
        if (nextMode(this.profile, this.options.prologue) === 'prologue')
          return s ? this.stopRun('prologue') : this.start()
        const highest = unlockedDifficulty(this.profile)
        this.selectedDifficulty = s?.mode === 'campaign' ? Math.min(s.difficulty, highest) : highest
        return this.show('selection')
      }
      case 'map':
        this.app.querySelector<HTMLButtonElement>('.tiers button:enabled')?.focus()
        return
      case 'difficulty': {
        const level = this.selectedDifficulty + i
        if (this.page !== 'selection' || Math.abs(i) !== 1 || !validDifficulty(level)) return
        this.selectedDifficulty = level
        return this.show('selection')
      }
      case 'launch':
        if (this.page !== 'selection' || !canLaunch(this.profile, this.selectedDifficulty)) return
        return s ? this.stopRun('campaign') : this.start()
      case 'new':
        return this.start()
      case 'resume':
        return resume()
      case 'choose':
        return void this.commit((r) => choose(r, arg), resume, 'boost')
      case 'income': {
        const w = s.waves.at(-1)!
        return this.box(
          '本波收入',
          `<p>${waveIncome(w, s.mode).details || '未获得金币'}</p><b>共计 +${w.income} 金</b>`,
        )
      }
      case 'records': {
        const last = s.waves.at(-1)
        const income = last
          ? `<h3>第 ${last.wave} 波收入 +${last.income} 金</h3><p>${waveIncome(last, s.mode).details || '未获得金币'}</p>`
          : ''
        return this.box(
          '抽奖记录',
          `${income}<p>累计抽奖 ${s.total} 次　待领取 ${unclaimed(s, this).length} 枚</p>${s.rounds.map((r) => '<p>本次 · ' + payoutText(s, r) + '</p>').join('')}<p>${s.note}</p><h3>本局强化 · ${s.cards.length}/${waveLimit(s) / 2}</h3><p>${boostProgress(s)}</p>${cards(s)}`,
        )
      }
      case 'nudge':
        return this.draw(i)
      case 'pay':
        return this.draw()
      case 'stagePrize':
        return this.putOnBench(i, true)
      case 'lockGem':
        return this.changeLock(i)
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
        if (this.locking && this.page === 'prep') return this.changeLock(i)
        if (!s[dest].includes(null)) return this.flashFull(dest)
        return void this.commit(
          (r) => {
            const g = find(r, i)
            check(g)
            moveGem(r, i, dest, r[dest].indexOf(null))
          },
          undefined,
          dest,
        )
      }
      case 'sort':
        return void this.commit((r) => arrange(r, arg === 'type' ? 'type' : 'quality'))
      case 'ingredients':
        return this.ingredients()
      case 'withdraw':
        return void this.commit((r) => withdraw(r, i), () => this.showDraft(), 'tap')
      case 'unset':
        if (!s.feeding) return
        return void this.commit(
          (r) => {
            delete r.feeding
          },
          undefined,
          'tap',
        )
      case 'fill':
        if (s.feeding?.parts.length) return this.ingredients()
        return this.box('自动填充', fillPanel(s))
      case 'selectFeed':
        check(arg === 'next' || arg === 'max' || arg === 'all')
        return void this.commit((r) => fillDraft(r, arg), () => this.showDraft(), 'bench')
      case 'evolve':
        return void this.commit(
          (r) => evolve(r, i),
          () => this.show('prep'),
          'forge',
        )
      case 'merge': {
        const quote = this.feedQuote
        check(quote && this.dialog.open)
        let gain = 0
        return void this.commit(
          (r) => {
            gain = confirmFeed(r, quote.base, quote.parts)
          },
          () => {
            this.show('prep')
            if (!this.run.evolution)
              this.toast(label(find(this.run, quote.base)) + ' · 吞噬 +' + gain + ' 经验')
          },
          'forge',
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
        if (s.owned.length === 6) return this.showExchange(exchangeOffer(s, i))
        return void this.commit((r) => buy(r, i), undefined, 'buy')
      case 'exchangePick':
        if (this.dialog.open && this.quote && this.replacement === undefined && arg && this.quote.items[i])
          this.showExchange(this.quote, i)
        return
      case 'exchangeBack':
        if (this.dialog.open && this.quote) this.showExchange(this.quote)
        return
      case 'exchangeConfirm': {
        const offer = this.quote,
          slot = this.replacement
        if (!this.dialog.open || !offer || slot === undefined) return
        return void this.commit((r) => exchange(r, offer, slot), undefined, 'buy')
      }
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
