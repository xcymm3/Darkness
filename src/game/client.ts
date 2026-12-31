import { Arrival } from './arrival.ts'
import { clearLegacyExport, preferences, showLegacyExport } from './preferences.ts'
import { achievementList, awardsPage, starMap, preloadStarAtlas } from './star-map.ts'
import { invest, respec, spent, talentStats, tree, lit, reachable } from './talents.ts'
import { showLeaderboard, rankSettlement, type OnlineLeaderboard } from './leaderboard.ts'
import { calamityBonus, poisonLimit, poisonRamp, poisonStrength, venom } from './growth.ts'
import { historyPage } from './chronicle.ts'
import { battleField, bindReadout } from './battle-hud.ts'
import { fullRack } from './exchange.ts'
import { saleFlight } from './sale.ts'
import { playReading } from './reading.ts'
import { rewardCue } from './celebration.ts'
import { installNudgePreview } from './nudge-preview.ts'
import { confirmFeed, feedPreview, feedBench, feedOne, fillDraft, withdraw } from './feeding.ts'
import { feedPanel, fillPanel, batchPanel, batchSummary } from './feed-panel.ts'
import { sceneTheme, type TrackUrl } from './music.ts'
import { SoundBank, type Cue } from './sound.ts'
import { arrange, collect, dismantle, moveGem } from './inventory.ts'
import type { Place } from './inventory.ts'
import { Lesson } from './tutorial.ts'
import { spotlight } from './guide.ts'
import { attachInspect, flight } from './inspect.ts'
import { viewport, fullscreenButton, watchFullscreen, toggleFullscreen } from './viewport.ts'
import { attachDrag } from './drop.ts'
import { renderStation, offerHint, boostProgress, unclaimed, waveIncome } from './station.ts'
import { waveTitle } from './waves.ts'
import { Battle, MAX_HP, PICKUP_RADIUS, threats } from './battle.ts'
import { paint } from './paint.ts'
import { FrameBudget } from './render-budget.ts'
import type { Atlas } from './paint.ts'
import {
  cfg,
  WAVE_REWARD,
  MID_BOSS_REWARD,
  empty,
  find,
  label,
  crystals,
  end,
  stageName,
  waveLimit,
  WAVE_LIMIT,
  challenge,
  validDifficulty,
  unlockedDifficulty,
  canLaunch,
} from './state.ts'
import type { Run, Profile } from './state.ts'
import { observePlay } from './playtest.ts'
import { CombatLog } from './combat-log.ts'
import { openStore, SAVE } from './save.ts'
import { buy, check, choose, redraw, openRun, refund, sell, payoutText, nudge, evolve, rewrite, trace, depart, refill, spin } from './prep.ts'
import { btn, symbols, phases } from './icons.ts'
import { evolutionPage, row, Panel, cards } from './pages.ts'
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
  protectFeed: boolean
}
export type Tools = { key: string; menu: (game: Client, cmd: string) => void }

export class Client extends Panel {
  // Start alongside the initial assets in both the web and Phaser entry points.
  private static readonly starAtlas = typeof Image === 'undefined' ? undefined : preloadStarAtlas()
  root: HTMLElement
  app: HTMLElement
  dialog: HTMLDialogElement
  notice: HTMLElement
  art: Atlas
  profile = empty()
  leaderboard?: OnlineLeaderboard
  private branch = 0
  private node = 0
  private historyIndex = 0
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
    protectFeed: false,
  }
  world: Battle | null = null
  paused = false
  canvas: HTMLCanvasElement | null = null
  keys = new Set<string>()
  pointer: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  last = 0
  debt = 0
  private readonly frameBudget = new FrameBudget()
  private arrival: Arrival | undefined
  private reading = false
  private stopReading: (() => void) | undefined
  private clearNudge: () => void
  private feedQuote: Run['feeding']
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
    const glasshouse = new Image()
    glasshouse.onload = () => { art.glasshouse = glasshouse }
    glasshouse.src = new URL('./ink-greenhouse.svg', import.meta.url).href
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
    this.options.protectFeed = this.options.protectFeed === true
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
        !this.locking && (!this.lesson || this.lesson.staging) &&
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
      this.cancelDrag,
      (el) => {
        if (!this.lesson) return false
        if (el.dataset.gear && (el.closest('.lesson-target') || el.querySelector('.lesson-target'))) {
          if (this.lesson.command !== 'inspectGear') return false
          this.lessonAction(this.lesson.command)
          return true
        }
        if (this.lesson.staging && el.classList.contains('lesson-target')) return false
        if (this.lesson.step === 'inspect' && el.classList.contains('lesson-target'))
          this.lessonAction('inspect ' + el.dataset.id)
        return true
      },
      () => this.options.protectFeed,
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
      (column, up) => this.action('nudge ' + column + (up ? ' up' : '')),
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
        if (this.locking && !this.dialog.open && !this.busy && (!b || b.dataset.do?.startsWith('blank'))) {
          this.action('toggleLock')
          return
        }
        if (b && b.isConnected && !b.disabled && !this.busy && !this.reading) {
          if (
            /^(settings|menu|pause|close|continue|history|report|slotReport|summary|toggle|waves|loadout|help|hand|scale|speed|protectFeed|lessonNext|fullscreen|back|start|selection|map|difficulty|launch|beginCampaign|tutorial|campaign|new|ok|resume|sort|toggleLock|toggleSale)( |$)/.test(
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
          else if (this.locking) this.action('toggleLock')
          else if (this.selling !== null) this.action('toggleSale')
          else if (this.page === 'battle') this.pause()
          else if (this.page === 'party') this.action('prep')
          else if (this.page === 'report') this.action(this.reportTab === 'summary' ? 'back' : 'summary')
          else if (this.page === 'invitation') this.action('campaign')
          else if (this.page === 'history' || this.page === 'talents') this.action('selection')
          else if (this.page === 'selection' || this.page === 'awards') this.show('home')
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
          this.lastChoice = this.lastPrep = 0
          this.sound.hush()
          this.pause()
        } else {
          this.sound.unlock()
          if (this.page === 'choose') this.lastChoice = performance.now()
          if (this.page === 'prep') this.lastPrep = performance.now()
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
  storageName = SAVE
  protected syncCheckpoint(_now: boolean) {}
  private lastChoice = 0
  async load() {
    try {
      this.store = await openStore(this.testing ? this.dev!.key : this.storageName)
      const [profile] = await Promise.all([this.store.read(), Client.starAtlas])
      this.profile = profile
      this.openProfile()
    } catch (err) {
      this.failure(err, () => void this.load())
    }
  }
  protected openProfile() {
    this.report = 0
    this.bossOnly = false
    this.reportTab = 'summary'
    this.show(this.profile.ending ? 'report' : 'home')
    if (this.profile.active && !this.profile.active.elementVersion) this.legacyPrompt()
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
    clearLegacyExport(this.dialog)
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
    const archive = this.profile.study
    const p = archive
      ? structuredClone({ ...this.profile, study: { ...archive, history: [] } })
      : structuredClone(this.profile)
    if (archive && p.study) p.study.history = archive.history.slice()
    let score: ReturnType<typeof rankSettlement>
    try {
      if (p.active?.phase === 'prep' && this.lastPrep && p.active.waves.length)
        p.active.waves.at(-1)!.prepMs += Math.round(performance.now() - this.lastPrep)
      change(p.active!, p)
      if (!this.testing) {
        score = rankSettlement(this.profile, p, this.leaderboard)
        if (p.study) {
          const t = this.profile.active?.phase === 'choose' ? this.lastChoice : this.lastPrep
          // Interrupted or very long idle gaps are excluded from active preparation time.
          const elapsed = t ? Math.min(60000, Math.max(0, Math.round(performance.now() - t))) : 0
          observePlay(this.profile, p, this.world, elapsed)
        }
      }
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
      this.lastChoice = this.run?.phase === 'choose' ? performance.now() : 0
      if (!this.testing) this.syncCheckpoint(!p.active || p.active.phase === 'fight' || !!this.world)
      this.retry = null
      if (score) this.leaderboard?.submit(score)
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
    clearLegacyExport(this.dialog)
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
    clearLegacyExport(this.dialog)
    this.feedQuote = undefined
    this.hideTip()
    this.dialog.close()
    this.dialog.innerHTML = ''
  }
  private completeSale() {
    const id = this.selling
    if (!id) return
    const s = this.run
    if (this.busy || this.reading || this.dialog.open || this.page !== 'prep' || !s || s.guide || s.evolution) return
    const index = s.owned.findIndex(o => o.id === id)
    const item = s.owned[index]
    if (!item) return
    const fly = saleFlight(this.app, id, refund(item.paid, s))
    void this.commit((r) => {
      check(r.owned[index]?.id === id)
      sell(r, index)
    }, () => {
      this.show()
      fly()
    }, 'sell')
  }
  savePrefs() {
    try {
      localStorage.setItem('garden.options', JSON.stringify(this.options))
    } catch {}
  }
  private adjustSound() {
    this.sound.mix(this.options.effects, this.options.music, this.page === 'battle' && this.paused)
  }
  settings() {
    const scroll = this.dialog.open ? this.dialog.scrollTop : 0
    const focus = (document.activeElement as HTMLElement)?.dataset.do
    this.box('设置', preferences(this.options, !this.testing))
    if (focus) [...this.dialog.querySelectorAll<HTMLButtonElement>('[data-do]')]
      .find(button => button.dataset.do === focus)?.focus({ preventScroll: true })
    this.dialog.scrollTop = scroll
  }
  show(page = this.page, reveal = false, selling: string | null = null) {
    if (page !== 'prep' || selling !== null) this.locking = false
    this.selling = selling
    this.clearNudge()
    this.clearGuide?.()
    this.clearGuide = undefined
    const old = (document.activeElement as HTMLElement)?.dataset.do
    this.close()
    this.release()
    this.cancelDrag()
    this.page = page
    if (page !== 'battle') this.arrival = undefined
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
      case 'talents':
        this.app.innerHTML = starMap(this.profile, this.branch, this.node, this.selectedDifficulty)
        break
      case 'awards':
        this.app.innerHTML = awardsPage(this.profile)
        break
      case 'home':
        this.app.innerHTML = this.home(this.profile)
        break
      case 'invitation':
        this.app.className = 'home'
        this.app.innerHTML = this.invitation()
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
        this.app.innerHTML = historyPage(this.profile.reports, this.historyIndex)
        break
      case 'report':
        this.app.innerHTML = this.results(this.result, !this.profile.ending)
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
    const sold = step === 'sellArrow' ? saleFlight(this.app, 'C1', refund(lesson.run.owned[0]!.paid, lesson.run)) : null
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
        sold?.()
        const cue: Partial<Record<typeof step, Cue>> = {
          fire: 'forge',
          ice: 'forge',
          choose: 'boost',
          buy: 'buy',
          buyArrow: 'buy',
          buyEye: 'buy',
          selectArrow: 'tap',
          sellArrow: 'sell',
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
    if (s.phase === 'choose') this.lastChoice = performance.now()
    if (s.phase === 'prep') {
      if (s.feeding?.parts.length && !s.evolution) this.ingredients()
      this.lastPrep = performance.now()
    }
  }
  stopRun(next?: 'prologue' | 'campaign') {
    const s = this.run
    const confirm = next === 'campaign' ? '结算并前往星图' : next === 'prologue' ? '放弃并开始序章' : '确认放弃'
    this.box(
      '放弃' + stageName(s) + '当前进度？',
      `<p>已守住 ${s.done} 波，将结算 ${crystals(s.done)} 水晶。未完成波次没有水晶。${next ? '放弃后无法续玩，阵容和金币不会转移。' : ''}</p>` +
        btn(confirm, next ? 'new ' + next : 'quit', 'danger'),
    )
  }
  private showTalents(branch: number) {
    this.branch = branch
    this.node = Math.max(0, tree[branch]!.findIndex((_, j) =>
      !lit(this.profile, branch, j) && reachable(this.profile, branch, j)))
    this.sound.play('page')
    this.show('talents')
  }
  start(mode: 'prologue' | 'campaign') {
    const level = mode === 'prologue' ? 0 : this.selectedDifficulty
    if (mode === 'campaign' && (this.page !== 'talents' || this.run || !canLaunch(this.profile, level))) return
    void this.commit(
      (s, p) => {
        if (s) end(p, '放弃', Date.now())
        p.ending = false
        p.active = openRun(crypto.getRandomValues(new Uint32Array(1))[0] || 1, uid(), mode, level, p.talents)
      },
      () => this.resume(),
    )
  }
  endUI() {
    this.lesson = null
    this.world = null
    this.paused = false
    this.report = 0
    this.reportTab = 'summary'
    this.bossOnly = false
    this.show('report')
    if (this.result.unlocked?.length) {
      this.sound.play('achievement')
      this.action('rewards')
    }
  }
  draw(column = -1, up = false) {
    const previousBoard = this.run.board.slice()
    void this.commit(
      (s) => {
        if (column < 0) spin(s, this.forced)
        else nudge(s, column, undefined, up)
        const w = s.waves.at(-1)
        if (w) w.spins++
      },
      () => {
        this.forced = undefined

        this.nudging = column
        this.upward = up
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
    this.sound.play('pause')
    this.adjustSound()
    this.menu()
  }
  menu() {
    if (this.lesson)
      return this.box(
        '序章 · 第 ' + (this.run.done + 1) + ' / ' + waveLimit(this.run) + ' 波',
        '<p>前三波有引导和生命保护。进度自动保存，战斗中离开可从本波起点继续。</p>' +
          row(btn('继续序章', 'continue', 'gold'), btn('回到庭园', 'lessonExit'), btn('结束本局并结算', 'settle', 'fatal')),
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
          btn('结束本局并结算', 'settle', 'fatal'),
          this.dev ? btn(this.testing ? '调试面板' : '进入测试局', 'dev') : '',
        ) +
        (battle ? '<p>回到庭园后，可从本波起点续玩。</p>' : ''),
      true,
    )
    this.dialog.classList.toggle('pause-menu', battle)
  }
  mountBattle() {
    const b = (this.world = new Battle(this.run))
    if (!this.testing && this.profile.study?.live?.id === b.run.id)
      b.log = new CombatLog(b.maxHP, b.run.slots.length, b.hp)
    b.cues = new Set()
    if (b.boss) this.sound.arrival(b.wave, this.options.speed === 2)
    this.debt = 0
    this.last = 0
    this.paused = false
    this.inputs = []
    this.times = []
    this.app.innerHTML = battleField(b, !!this.options.hand)
    const field = this.app.querySelector<HTMLElement>('#world')!
    this.canvas = field.querySelector('canvas')!
    this.updateReadout = bindReadout(field, !!this.lesson)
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
    if (this.lesson)
      field.insertAdjacentHTML(
        'beforeend',
        `<div class="drill-note waiting ${this.options.hand ? 'east' : 'west'}">${this.options.hand ? '右' : '左'}半屏滑动或用 WASD 移动<br>避开碰撞和弹幕 · 教学期间最低 1 生命</div>`,
      )
    this.renderHUD()
    this.arrival = b.boss ? new Arrival(field, b.wave, this.options.speed === 2) : undefined
    this.drawBattle(b)
    if (document.hidden) this.pause()
  }
  private drawBattle(b: Battle, ending = 0) {
    paint(this.canvas!.getContext('2d', { alpha: false })!, b, this.art, this.options.speed === 2, ending, {
      ...(this.arrival ? { entering: this.arrival.progress } : {}),
      tier: this.frameBudget.tier,
      skillOpacity: this.options.skillOpacity,
      damageNumbers: this.options.damageNumbers,
    })
  }
  private updateReadout?: (b: Battle) => void
  renderHUD() {
    const b = this.world!
    this.updateReadout?.(b)
    if (this.lesson) {
      const note = this.app.querySelector<HTMLElement>('.drill-note')
      if (note && b.tick) {
        note.classList.remove('waiting')
        if (note.hidden !== b.time > 4) note.hidden = b.time > 4
        const hint = b.boss ? '红色是攻击预警，移出范围即可躲避' : '靠近发光的金币拾取 · 前三波最低 1 生命'
        if (note.textContent !== hint) note.textContent = hint
      }
    }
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
    if (this.arrival) {
      if (this.arrival.advance(dt)) this.arrival = undefined
      this.drawBattle(b)
      return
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
    if (!this.run) return this.endUI()
    this.resume()
    if (this.options.speed !== 2)
      this.app.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' })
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
  private rejectLocked(id: number) {
    if (!find(this.run, id)?.lock) return false
    this.sound.play('full')
    for (const mark of this.app.querySelectorAll<HTMLElement>(`[data-id="${id}"] .gem-lock`)) {
      mark.animate([{ color: '#ff3045', transform: 'rotate(-18deg)' }, { color: '#ff3045', transform: 'rotate(18deg)' },
        { color: '#ff3045', transform: 'rotate(-10deg)' }, {}], { duration: 330 })
    }
    return true
  }
  private putOnBench(id: number, animate = false) {
    const s = this.run
    if (this.locking) return this.changeLock(id)
    if (s.feeding && s.feeding.base !== id && this.rejectLocked(id)) return
    if (s.feeding?.parts.length) return this.ingredients()
    if (s.feeding?.base === id) return this.action('unset 1')
    const fly = animate ? flight(this.app, id, 'bench', this.options.speed) : null
    let result: ReturnType<typeof feedOne>
    void this.commit(
      (r) => {
        result = feedOne(r, id, this.options.protectFeed)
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
      if (r.feeding?.parts.includes(id)) withdraw(r, id)
      g.lock = !g.lock
    }, undefined, find(this.run, id)?.lock ? 'tap' : 'bench')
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
      if (zone === 'trash' && this.rejectLocked(id)) return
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
    if (input === 'exportLegacy') {
      if (this.dialog.open && !this.testing) void showLegacyExport(this.dialog, this.storageName)
      return
    }
    if (input === 'settle') {
      if (!this.dialog.open || !this.profile.active || (this.world && !this.paused)) return
      return void this.commit((_, p) => {
        if (this.world) this.world.surrender(p)
        else {
          end(p, '阵亡', Date.now())
          p.reports[0]!.withdrawn = true
        }
      }, () => this.endUI(), 'settle')
    }
    if (this.lesson && input !== 'retry' && input !== 'reload') return this.lessonAction(input)
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg),
      s = this.run
    if(s && !s.elementVersion && ['tutorial','resume','launch','new'].includes(cmd)) return this.legacyPrompt()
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
        if (this.paused) this.sound.play('resume')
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
          `<p>每次开始新局时可进入教程，或跳过教程选择正式战役难度。继续游戏直接回到原有进度。</p><p>序章和正式战役均为 ${WAVE_LIMIT} 波。序章前三波固定教学，生命最低 1 点。第三波击败庭主幻影后保留所有收获，从第四波起自由战备，失去生命保护。</p>
    <p>正式战役独立开局，无教学和锁血。小怪基础生命比序章高 25%。从难度 0 开始，每通关一档就解锁下一档，最高难度 5。首波 ${cfg.waves[0]!.duration} 秒，普通波逐步延长至 ${cfg.waves.at(-1)!.duration} 秒。</p>
    <p>第 10 波击败月蚀庭主可得 ${MID_BOSS_REWARD} 金，保留构筑继续战备。第 11 波起进入永夜。第 12 波「金色军团」的精英概率为本难度通常值的两倍，序章和难度 0 无精英。第 ${WAVE_LIMIT} 波击败星葬女皇即通关。首领战不限时。</p><p>触屏滑动或用 WASD、方向键移动，上阵元素自动施法。魔女全身都会受伤，帽檐和双脚也要避开怪物、弹幕和地面攻击。按 Esc 或 Ⅱ 暂停。</p>
    <p>小怪有基础、进阶、高等三种形态。同一形态的生命固定。前 5 波只有基础怪，第 6 波起逐渐换成进阶怪。第 11 波起少量高等怪混入，第 16 波约占一半，第 19 波起只出现高等怪。</p>
    <p>灯弓偶拉弓时锁定方向，普通箭扣 ${threats.boltDamage} 点生命。双弦弩偶连续射两箭，星弦弩偶扇射三箭。侧移躲开冲锋后，还要避开镰角兽的挑击和灾角兽的侧刺。</p>
    <p>远离膨胀的烬灯菇，击杀可打断自爆。荚壳上的种子提示会分裂出几只小芽。优先击杀铃兰使，能解除周围小怪的加速。</p>
    <p>难度 1 起出现金边精英，生命翻倍并拥有专属能力。精英灯弓偶向扇形区域同时射出三支箭，每支扣 ${threats.fanDamage} 点生命。精英棘角兽会再次冲锋，精英烬灯菇爆炸后会留下余火。普通波中击杀精英额外掉落 3 金，每波最多额外掉落 15 金，靠近拾取。</p>
    <p>难度 2 起首领生命翻倍，月蚀庭主解锁强化招式。难度 3 起所有怪物生命提升 30%。难度 4 起精英出现率翻倍，灯弓偶射击更快。难度 5 在难度 4 的基础上将所有怪物生命再提升 100%，包括精英与首领。两次全体生命加成合计为原来的 ${challenge(5).healthMultiplier} 倍。</p>
    <p>第 10 波起，永夜异象逐渐变得频繁。留意月蚀之雨与星轨交错的弹道，避开猩红月轮的射线。荆棘牢笼出现时保持移动，星落前离开落点，黑潮袭来时从缺口穿过。</p>
    <p>第 10、20 波的小怪只从首领召唤的法阵中出现。青绿色圆环是倒计时，走进阵内即可封印，踩过就能离开。弓形代表弩偶，角形代表冲锋怪，优先封住威胁最大的那一扇。随从不掉金币，击败首领即过关。</p>
    <p>月蚀庭主冲锋时向侧面躲开，落月后继续走，留意下一次落点。面对星葬女皇时，躲开第一轮星屑后还要寻找第二轮的缺口。女皇生命降至 22% 时停止新召唤，进入永夜终曲。</p>
    <p>天赋星图从上往下点亮，菱形分支二选一。第四、第五个出战位两条战斗路线都能获得，每系第 Ⅱ、Ⅳ、Ⅵ 层各二选一，三个方向可各选一项终极天赋。对局结束后可免费重置，返还全部水晶。</p>
    <p>基础生命 ${MAX_HP} 点。每局满血开始，战斗中每 0.2 秒固定恢复 1 点。剩余生命带入下一波，装备古木之心可在每波开战时回满。每只怪接触伤害独立计算，同时命中会叠加。击杀有 1% 概率掉落血滴，生命不高于 80% 时靠近可恢复 20% 最大生命。</p>
    <p>每次直接命中有 15% 概率触发异常，多段攻击逐次判定。异常伤害不暴击、不吸血、不会再触发异常。每个敌人的同系异常共享冷却，中毒 0.5 秒，其他 1 秒。寒冷和麻痹在效果结束后开始冷却。</p>
    <p>燃烧持续 3 秒，点燃时立即结算，之后每秒一次。每次造成火系攻击的 50% 加目标最大生命的 5%（首领 0.5%），合计最多为攻击的 3 倍。再次点燃只刷新时长。</p>
    <p>寒冷持续 2 秒，减速 50%，从命中起每 0.5 秒造成冰系攻击的 50%。麻痹让敌人 0.5 秒无法行动，并立即造成电系攻击的 150%。</p>
    <p>新增毒层立即造成首次伤害，之后每秒一次。每层造成毒系攻击的 ${poisonStrength * 100}%，每层还使全部毒伤提高 ${poisonRamp * 100}%，最多 ${poisonLimit} 层。叠毒刷新所有毒层的持续时间，基础 5 秒。满层后替换最早的毒层，不追加首次伤害。暗系侵蚀使敌人受到的伤害提高 20%，持续 3 秒。</p>
    <p>致命毒素锁定屏内当前生命最高的目标，毒针命中后在 1 秒内连击 ${venom.hits} 次。每次触发中毒叠 2 层，每击按命中前的毒层增伤，每层 +${venom.perLayer * 100}%。目标死亡后，剩余连击结束。</p>
    <p>风系击退 30 个单位，碰到其他敌人时，被推者受到 150% 攻击伤害，沿途最多 5 个敌人各受 100%。撞墙另受 200%，什么都没撞到则受 75%。首领不被推动，直接受 150%。</p>
    <p>精英受到的寒冷减速为通常的 70%，麻痹时间和击退距离减半。首领免疫麻痹和击退，寒冷减速减半。控制抗性不减免异常伤害。附魔先增加触发率，再由催化翻倍。深化增强异常效果，寒冷最多减速 80%，麻痹最长 1 秒。</p>
    <p>正式战役每守住一波普通怪物可得 ${WAVE_REWARD} 金。序章前两波发放教学补助，第 4 波起按正式战役规则结算。前期多数怪物掉金币，后期每击杀几只才掉一枚。普通波默认刷新 1～2 次宝箱，击破后掉落 5、10、15 或 20～30 金。</p>
    <p>金币进入 ${PICKUP_RADIUS} 的拾取范围后会自动飞向你。上波漏掉几枚，本波拾取的前几枚就能获得双倍收益。次数只保留一波，进入首领战时清零。</p>
    <p>每个奇数波后选择强化，每项持续整局。每轮战备首抽必中，免费微调同样推进价格。金钱结转，下一波抽价重置。点击塔罗下方的读数可查看上一波收入明细。</p>
    <p>首抽后，悬停或按住列下箭头预览微调。整列移动一格，空位随机补牌。点亮倒悬后也能向上微调。实线必中，虚线可能中。手机松手执行，移出取消。凡是经过微调列的中奖线都结算，原线同系也能再中。默认与抽奖同价，精打细算每轮免前两次微调费用。</p><p>先放主体，再把闲置元素拖到吞噬台。默认直接吞噬。可在设置中开启吞噬保护，吞噬稀有及以上元素、带稀有及以上词条或已培养的材料时先确认。材料技能和词条不会转移。经验折算后，「饲料」额外提供 1 点经验，「养料」额外提供 2 点，两者互斥。锁定与出战元素只可当主体。</p>
    <p>「填充」可手选仓库和地面上的多枚材料，一次确认吞噬。自动填充只选普通一级、零经验、普通词条的未锁定仓库材料。升至Ⅱ、Ⅲ、Ⅳ分别需 2、6、15 经验，之后每级多需 5 点。最高Ⅹ级，最多 10 条词条。二级从两个技能和词条组合中选一个，三级起每次升级都保留技能并三选一新增词条，连升多级可依次选择。点主体撤下，元素仍在原处。拖入红色垃圾桶松手即销毁，无返还。</p>
    <p>点击落地奖励入库，点仓库元素上阵，点出战元素卸下。未领元素本局跨波保留。电脑悬停查看、右键送入吞噬台。手机长按查看，拖到吞噬台操作。点仓库右上角的锁，可连续点选锁定或解锁。锁定后仍可当主体，不能被吞噬或销毁。点空白处退出。装备也能悬停或长按查看生效条件和收益。</p>
    <p>商店与塔罗共用金币，装备限 6 件。初始金币够抽一次，天赋可追加金币，正式战役守住第一波解锁商店。每轮免费刷新一次，保留锁定商品。「开市」增加一次，用完后不能付费刷新。点击商品买入，满栏须先出售。点装备栏右侧「出售」，点装备核对返还金额，再点同一件出售。手机长按装备仅查看详情。暴击显示红字，赤瞳面具使最终暴击伤害倍率翻倍。</p>
    <p>白、蓝、紫、橙分别代表普通、稀有、史诗、传奇。元素与词条分别抽取。初始概率均为 89%、9%、2%、0%。点亮微光后，元素和词条分别有 0.6% 的传奇概率。升级候选沿用词条概率，无法出现的档位会重抽。</p>
    <p>右下角图标标明词条种类与品质。数值抽定后不再改变，同名词条数值也可能不同。普通属性可重复叠加。悬停或长按查看实际效果。未出战元素按首个空位试算，满阵时按最后一位试算。</p>
    <p>天灾在可以触发异常时必定触发。目标暂时无法再次触发同系异常时，携带天灾的元素对它的直击伤害提高 ${calamityBonus * 100}%，包括寒冷和麻痹生效期间。持续掉血不受加成。</p>
    <p>天灾让附魔和催化失效，宿命让精准失效，原词条保留。回响有机会额外施放完整技能，追加施法不能再触发回响。元素君主可以叠加，强化全部同系出战元素。禁术会增加玩家承受的伤害。吸血按最大生命恢复，每枚元素独立冷却 1 秒，持续掉血和宝箱不触发。</p><p>本机自动保存，重新进入从本波起点继续。结算获得水晶，可在天赋星图解锁出战位、双词条和开局强化。仅对新开的正式战役生效。</p>`,
        )
      case 'settings':
        return this.settings()
      case 'hand':
      case 'scale':
      case 'speed':
        if (cmd === 'speed' && i !== 0 && i !== 2) return
        this.options[cmd] = i
        this.savePrefs()
        this.root.style.setProperty('--scale', String([1, 1.25, 1.5][this.options.scale]))
        this.app.querySelector('.battle-status')?.classList.toggle('west', !!this.options.hand)
        return this.settings()
      case 'protectFeed': {
        this.options.protectFeed = !this.options.protectFeed
        this.savePrefs()
        const hint = this.app.querySelector('[data-feed-hint]')
        if (hint && s?.feeding) {
          const id = s.feeding.base
          hint.textContent = offerHint(s.tray.some((g) => g.id === id), this.options.protectFeed)
        }
        return this.settings()
      }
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
      case 'leaderboard':
        this.sound.play('rank')
        return showLeaderboard(this)
      case 'rewards':
        if (this.page === 'report' && this.result.unlocked?.length)
          this.box('本局成就 · ' + this.result.unlocked.length, achievementList(this.result.unlocked, true))
        return
      case 'awards':
        this.sound.play('page')
        return this.show('awards')
      case 'branch':
        if (this.page !== 'talents' || !tree[i]) return
        return this.showTalents(i)
      case 'node': {
        const index = Number(input.split(' ')[2])
        if (this.page !== 'talents' || !tree[i]?.[index]) return
        this.branch = i
        this.node = index
        return this.show()
      }
      case 'invest': {
        const rank = Number(input.split(' ')[2])
        if (this.page !== 'talents' || this.branch !== i || rank !== this.node) return
        return void this.commit((_, p) => invest(p, i, rank), () => {
          this.node = rank
          this.show()
        }, 'skill')
      }
      case 'respec':
        return this.box('重置全部天赋？', '<p>返还 ' + spent(this.profile) + ' 水晶，可重新分配。</p>' +
          btn('重置并返还','resetStars','danger'))
      case 'resetStars':
        if (!this.dialog.open || this.page !== 'talents') return
        return void this.commit((_,p) => respec(p), () => {
          this.node = 0
          this.show()
        }, 'page')
      case 'history':
        this.historyIndex = i
        return this.show('history')
      case 'report':
        this.report = i
        this.reportTab = 'summary'
        this.bossOnly = false
        return this.show('report')
      case 'toggle':
        this.bossOnly = !this.bossOnly
        return this.show()
      case 'slotReport':
      case 'summary':
      case 'waves':
      case 'loadout':
        this.reportTab = cmd === 'slotReport' ? i : cmd
        return this.show()
      case 'back':
        if (!this.profile.ending) {
          this.show('history')
          this.app.querySelector<HTMLButtonElement>('[data-do="report ' + this.report + '"]')?.focus()
          return
        }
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
      case 'start':
        return this.show('invitation')
      case 'tutorial':
        if (this.page !== 'invitation') return
        return s ? this.stopRun('prologue') : this.start('prologue')
      case 'campaign': {
        if (this.page !== 'invitation') return
        const highest = unlockedDifficulty(this.profile)
        this.selectedDifficulty = s?.mode === 'campaign' ? Math.min(s.difficulty, highest) : highest
        return this.show('selection')
      }
      case 'selection': {
        const source = this.page
        if (source !== 'talents' && source !== 'history') return
        this.show('selection')
        const target = source === 'talents' ? 'launch' : 'history'
        this.app.querySelector<HTMLButtonElement>('[data-do="' + target + '"]')?.focus({ preventScroll: true })
        return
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
        return s ? this.stopRun('campaign') : this.showTalents(this.branch)
      case 'beginCampaign':
        return this.start('campaign')
      case 'new':
        if (!s || !this.dialog.open) return
        if (arg === 'campaign' && this.page === 'selection' && canLaunch(this.profile, this.selectedDifficulty))
          return void this.commit((_, p) => {
            end(p, '放弃', Date.now())
            p.ending = false
          }, () => this.showTalents(this.branch))
        if (arg === 'prologue' && this.page === 'invitation') return this.start(arg)
        return
      case 'resume':
        return resume()
      case 'redraw':
        return void this.commit(redraw, resume, 'page')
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
          `${income}<p>累计抽奖 ${s.total} 次　待领取 ${unclaimed(s, this).length} 枚</p>${s.rounds.map((r) => '<p>本次 · ' + payoutText(s, r) + '</p>').join('')}<p>${s.note}</p><h3>本局强化 · ${s.cards.length}/${waveLimit(s) / 2 + talentStats(s).draft}</h3><p>${boostProgress(s)}</p>${cards(s)}`,
        )
      }
      case 'nudge':
        return this.draw(i, input.endsWith(' up'))
      case 'pay':
        return this.draw()
      case 'stagePrize':
        return this.putOnBench(i, true)
      case 'collect': {
        if (this.locking) return this.changeLock(i)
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
        return this.box('选择材料', fillPanel(s))
      case 'batchFeed':
        return this.box('手选吞噬材料', batchPanel(s))
      case 'pickPart':
      case 'reviewBatch': {
        const list = this.dialog.querySelector<HTMLElement>('.batch-list')
        check(list && s.feeding && !s.feeding.parts.length)
        const part = list.querySelector<HTMLButtonElement>('[data-do="pickPart ' + i + '"]')
        if (part) part.ariaPressed = String(part.ariaPressed !== 'true')
        const ids = [...list.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]')]
          .map(b => Number(b.dataset.do!.split(' ')[1]))
        if (part) {
          this.dialog.querySelector('[data-batch]')!.textContent = batchSummary(s,ids)
          this.dialog.querySelector<HTMLButtonElement>('[data-do="reviewBatch"]')!.disabled = !ids.length
          return
        }
        return void this.commit(r => {
          feedPreview(r,ids)
          r.feeding!.parts = ids
        }, () => this.showDraft(), 'bench')
      }
      case 'selectFeed':
        check(arg === 'next' || arg === 'max' || arg === 'all')
        return void this.commit((r) => fillDraft(r, arg), () => this.showDraft(), 'bench')
      case 'rewrite':
        return void this.commit(rewrite, () => this.show('prep'), 'page')
      case 'trace':
        return void this.commit(r => trace(r,i), () => this.show('prep'), 'forge')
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
        if (s.owned.length >= 6) return fullRack(this.app)
        return void this.commit((r) => buy(r, i), undefined, 'buy')
      case 'manageGear':
        if (this.page === 'party') this.show('prep', false, '')
        return
      case 'toggleSale':
        if (this.page === 'prep' && !this.dialog.open && s.owned.length && !s.evolution)
          this.show('prep', false, this.selling === null ? '' : null)
        return
      case 'sell':
        if (this.page !== 'prep' || this.selling === null || this.dialog.open || !s.owned.some(o => o.id === arg)) return
        if (this.selling === arg) return this.completeSale()
        this.sound.play('tap')
        return this.show('prep', false, arg)
      default:
        this.dev?.menu(this, input)
    }
  }
}
