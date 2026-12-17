import {
  arrange,
  autoFill,
  benchWith,
  collect,
  stageGem,
  hasRoom,
  blockedCell,
  dismantle,
  moveGem,
  ready,
} from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import { attachInspect, flight } from './inspect.ts'
import { attachDrag } from './drop.ts'
import { boostProgress, ROLL_MS, unclaimed } from './station.ts'
import { Battle, MAX_HP } from './battle.ts'
import { paint } from './paint.ts'
import type { Atlas } from './paint.ts'
import { empty, gears, find, label, crystals, end, start } from './state.ts'
import type { Run, Profile } from './state.ts'
import { openStore, SAVE } from './save.ts'
import { buy, check, choose, refund, sell, nudge, merge, depart, refill, spin } from './prep.ts'
import { firstFusionRecipe } from './tutorial.ts'
import { gem, btn, symbols, phases } from './icons.ts'
import { row, Panel, title, cards } from './pages.ts'
const uid = () => Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(1))[0]
type Store = Awaited<ReturnType<typeof openStore>>
type Options = {
  hand: number
  speed: number
  scale: number
  silent: boolean
  seen: string[]
  skip: boolean
}
export type Tools = { key: string; menu: (game: Client, cmd: string) => void }

export class Client extends Panel {
  root: HTMLElement
  app: HTMLElement
  dialog: HTMLDialogElement
  coach: HTMLElement
  coachTarget: HTMLElement | null = null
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
    seen: [],
    skip: false,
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
  audio?: AudioContext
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
  cancelDrag: () => void
  constructor(root: HTMLElement, art: Atlas) {
    super()
    this.root = root
    this.art = art
    root.style.setProperty('--garden', 'url("' + art.garden!.src + '")')
    root.style.setProperty('--hero', 'url("' + art.hero!.src + '")')
    root.innerHTML =
      '<div id="symbols" aria-hidden="true">' +
      symbols +
      '</div><main tabindex="-1"></main><dialog aria-labelledby="caption"></dialog><div role="status" id="notice"></div><div id="tutorial-coach" class="tutorial-coach" role="status" aria-live="polite" aria-atomic="true" hidden><svg aria-hidden="true"><defs><marker id="tutorial-arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs><path class="tutorial-line" marker-end="url(#tutorial-arrow)"/></svg><div class="tutorial-copy"></div></div>'
    this.app = root.querySelector('main')!
    this.dialog = root.querySelector('dialog')!
    this.coach = root.querySelector('#tutorial-coach')!
    this.notice = root.querySelector('#notice')!
    try {
      Object.assign(this.options, JSON.parse(localStorage.getItem('garden.options') || '{}'))
    } catch {}
    const opts = { signal: this.stop.signal }
    this.cancelDrag = attachDrag(
      this.app,
      this.stop.signal,
      () =>
        this.page === 'prep' &&
        !this.busy &&
        !this.breaking &&
        this.spinIndex < 0 &&
        !this.dialog.open &&
        !this.tutorialForcesAction(),
      (...args) => this.dropItem(...args),
    )
    this.hideTip = attachInspect(
      root,
      this.stop.signal,
      () => (this.page === 'report' ? undefined : this.run),
      (id) => {
        if (
          this.busy ||
          this.page !== 'prep' ||
          this.dialog.open ||
          this.breaking ||
          this.spinIndex >= 0
        )
          return
        try {
          this.action('stagePrize ' + id)
        } catch (err) {
          this.toast((err as Error).message)
        }
      },
      () => ['wait-fusion', 'fusion'].includes(this.profile.active?.tutorial.step ?? ''),
    )
    root.addEventListener(
      'click',
      (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button[data-do]')
        if (b && !b.disabled && !this.busy) {
          this.chime(580, 0.035)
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
          else if (this.breaking) this.action('break')
          else if (this.page === 'party') this.action('prep')
          else if (this.page === 'report') this.action('back')
          else if (this.page === 'history') this.show('home')
          else if (this.page !== 'home') this.action('menu')
          return
        }
        if (this.dialog.open) return
        const k = e.key.toLowerCase(),
          el = e.target as HTMLElement
        if (
          ['enter', ' '].includes(k) &&
          this.profile.active?.tutorial.step === 'fusion' &&
          el instanceof HTMLButtonElement &&
          Number(el.dataset.id) === this.nextTutorialMaterial()
        ) {
          e.preventDefault()
          this.action('stagePrize ' + el.dataset.id)
          return
        }
        if (
          this.page === 'battle' &&
          ['w', 'a', 's', 'd', 'arrowleft', 'arrowup', 'arrowright', 'arrowdown'].includes(k)
        ) {
          e.preventDefault()
          this.keys.add(k)
        }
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
    window.addEventListener('resize', () => this.renderTutorial(), opts)
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()), opts)
    window.addEventListener('blur', () => this.pause(), opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.pause()
      },
      opts,
    )
  }
  get run() {
    return this.profile.active!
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
    this.stop.abort()
    this.store?.close()
    this.audio?.close()
    clearTimeout(this.timer)
    clearTimeout(this.toastTimer)
    this.root.replaceChildren()
  }
  chime(hz: number, d = 0.12) {
    if (this.options.silent) return
    try {
      const ctx = (this.audio ??= new AudioContext())
      if (ctx.state === 'suspended') void ctx.resume()
      const wave = ctx.createOscillator(),
        gain = ctx.createGain()
      wave.frequency.value = hz
      gain.gain.value = 0.045
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d)
      wave.connect(gain).connect(ctx.destination)
      wave.start()
      wave.stop(ctx.currentTime + d)
    } catch {}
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
  async commit(change: (s: Run, p: Profile) => void, after: () => void = () => this.show()) {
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
    this.hideTutorial()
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
    this.renderTutorial()
  }
  savePrefs() {
    try {
      localStorage.setItem('garden.options', JSON.stringify(this.options))
    } catch {}
  }
  tutorialForcesAction() {
    const step = this.profile.active?.tutorial.step
    return (
      this.page === 'prep' &&
      ['pull', 'collect', 'equip', 'fusion'].includes(step ?? '')
    )
  }
  tutorialActionAllowed(cmd: string, arg = '') {
    const s = this.profile.active
    if (!s || this.page !== 'prep') return true
    if (s.tutorial.step === 'wait-fusion') return cmd !== 'merge'
    if (!this.tutorialForcesAction()) return true
    const safe = [
      'menu',
      'close',
      'pause',
      'continue',
      'settings',
      'hand',
      'scale',
      'speed',
      'sound',
      'guide',
      'help',
      'home',
      'abandon',
      'replace',
      'quit',
      'retry',
      'reload',
      'ok',
      'noHints',
    ]
    if (safe.includes(cmd)) return true
    if (this.spinIndex >= 0) return cmd === 'skip'
    const id = Number(arg)
    switch (s.tutorial.step) {
      case 'pull':
        return cmd === 'pay'
      case 'collect':
        return cmd === 'collect' && id === s.tutorial.itemId
      case 'equip':
        return cmd === 'gem' && id === s.tutorial.itemId
      case 'fusion':
        return (
          (cmd === 'stagePrize' && id === this.nextTutorialMaterial()) ||
          (cmd === 'merge' && this.tutorialFusionReady(s))
        )
      default:
        return true
    }
  }
  tutorialButtonAllowed(button: HTMLButtonElement) {
    const s = this.profile.active
    const [cmd = '', arg = ''] = (button.dataset.do ?? '').split(' ')
    if (s?.tutorial.step === 'wait-fusion') return cmd !== 'merge'
    if (!s || !this.tutorialForcesAction()) return true
    if (['menu', 'close'].includes(cmd)) return true
    if (this.spinIndex >= 0) return cmd === 'skip'
    const id = Number(arg)
    switch (s.tutorial.step) {
      case 'pull':
        return cmd === 'pay'
      case 'collect':
        return cmd === 'collect' && id === s.tutorial.itemId
      case 'equip':
        return cmd === 'gem' && id === s.tutorial.itemId
      case 'fusion':
        return (
          (cmd === 'merge' && this.tutorialFusionReady(s)) ||
          (Number(button.dataset.id) === this.nextTutorialMaterial() &&
            (button.dataset.prize !== undefined ||
              ['bag', 'slots'].includes(button.dataset.zone ?? '')))
        )
      default:
        return true
    }
  }
  nextTutorialMaterial() {
    const tutorial = this.profile.active?.tutorial
    return tutorial?.materials?.find((id) => !this.bench.includes(id)) ?? 0
  }
  tutorialFusionReady(s: Run) {
    const materials = s.tutorial.materials ?? []
    const selected = this.bench.filter(Boolean)
    return (
      materials.length > 0 &&
      selected.length === materials.length &&
      materials.every((id) => selected.includes(id)) &&
      ready(s, this.bench)
    )
  }
  beginTutorialFusion(s: Run) {
    if (s.tutorial.step !== 'wait-fusion') return
    let materials: number[] | undefined
    if (ready(s, this.bench)) materials = this.bench.filter(Boolean)
    else materials = firstFusionRecipe(s, this.bench)
    if (!materials) return
    if (this.bench.some((id) => id && !materials!.includes(id))) this.bench = [0, 0, 0]
    s.tutorial = { step: 'fusion', materials }
  }
  tutorialTarget() {
    const s = this.profile.active
    if (!s || this.page !== 'prep' || !this.tutorialForcesAction() || this.dialog.open)
      return undefined
    const step = s.tutorial.step
    if (this.spinIndex >= 0) return undefined
    if (step === 'pull') return this.app.querySelector<HTMLElement>('.lever') ?? undefined
    if (step === 'collect')
      return this.app.querySelector<HTMLElement>(`[data-prize="${s.tutorial.itemId}"]`) ?? undefined
    if (step === 'equip')
      return this.app.querySelector<HTMLElement>(`[data-zone="bag"][data-id="${s.tutorial.itemId}"]`) ?? undefined
    if (step === 'fusion') {
      const next = this.nextTutorialMaterial()
      if (next) return this.app.querySelector<HTMLElement>(`[data-id="${next}"][data-zone]:not([data-zone="bench"]),[data-prize="${next}"]`) ?? undefined
      if (this.tutorialFusionReady(s))
        return this.app.querySelector<HTMLElement>('button[data-do="merge"]') ?? undefined
    }
  }
  tutorialCopy() {
    const step = this.profile.active?.tutorial.step
    const touch = matchMedia('(hover: none)').matches
    if (step === 'pull') return '拉动拉杆'
    if (step === 'collect') return touch ? '轻触入库' : '左键入库'
    if (step === 'equip') return touch ? '轻触上阵 · 长按入台' : '左键上阵 · 右键入台'
    if (step === 'fusion') {
      return this.nextTutorialMaterial()
        ? touch
          ? '长按放入工作台'
          : '右键放入工作台'
        : '合成一次'
    }
    return ''
  }
  hideTutorial() {
    this.coach.hidden = true
    this.coachTarget?.classList.remove('tutorial-target')
    this.coachTarget = null
  }
  renderTutorial() {
    this.hideTutorial()
    const step = this.profile.active?.tutorial.step
    if (this.page === 'prep' && step === 'wait-fusion') {
      this.app.querySelector<HTMLButtonElement>('button[data-do="merge"]')?.setAttribute('disabled', '')
      this.app.querySelector<HTMLButtonElement>('button[data-do="merge"]')?.classList.add('tutorial-muted')
      return
    }
    if (!this.tutorialForcesAction()) return
    for (const button of this.app.querySelectorAll<HTMLButtonElement>('button[data-do]')) {
      if (!this.tutorialButtonAllowed(button)) {
        button.disabled = true
        button.classList.add('tutorial-muted')
      }
    }
    const target = this.tutorialTarget()
    if (!target) return
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    this.coachTarget = target
    target.classList.add('tutorial-target')
    const width = Math.min(260, innerWidth - 24)
    const bubble = this.coach.querySelector<HTMLElement>('.tutorial-copy')!
    bubble.textContent = this.tutorialCopy()
    bubble.style.width = width + 'px'
    this.coach.setAttribute(
      'aria-label',
      this.profile.active?.tutorial.step === 'fusion' && this.nextTutorialMaterial()
        ? '右键或长按放入工作台，键盘 Enter 也可'
        : bubble.textContent ?? '',
    )
    this.coach.hidden = false
    const rect = target.getBoundingClientRect()
    const left = Math.max(12, Math.min(innerWidth - width - 12, rect.left + rect.width / 2 - width / 2))
    const below = rect.bottom + 58 < innerHeight - 8
    const top = below ? rect.bottom + 12 : Math.max(8, rect.top - 54)
    bubble.style.left = left + 'px'
    bubble.style.top = top + 'px'
    const box = bubble.getBoundingClientRect()
    const tx = rect.left + rect.width / 2
    const ty = rect.top + rect.height / 2
    const sx = Math.max(box.left + 14, Math.min(box.right - 14, tx))
    const sy = below ? box.top : box.bottom
    const path = this.coach.querySelector<SVGPathElement>('.tutorial-line')!
    const svg = path.ownerSVGElement!
    svg.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`)
    path.setAttribute('d', `M ${sx} ${sy} Q ${sx} ${(sy + ty) / 2} ${tx} ${ty}`)
  }
  hint(id: string, desc: string) {
    if (this.options.skip || this.options.seen.includes(id) || this.testing) return
    this.options.seen.push(id)
    this.savePrefs()
    this.box(
      '学徒手记 · ' + id,
      '<p>' + desc + '</p>' + row(btn('跳过全部', 'noHints'), btn('知道了', 'ok', 'gold')),
      true,
    )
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
        row(btn(opt.silent ? '开启声音' : '静音', 'sound'), btn('重看引导', 'guide')),
    )
  }
  show(page = this.page) {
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
        this.app.innerHTML = this.prep(s)
        this.landing = false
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
    if (this.dev && page === 'home')
      this.app
        .querySelector('.menu')!
        .insertAdjacentHTML('beforeend', btn(this.testing ? '测试面板' : '进入测试局', 'dev', 'span'))
    this.renderTutorial()
    const ref = old && this.app.querySelector<HTMLElement>('[data-do="' + old + '"]:enabled')
    ;(ref || this.app).focus({ preventScroll: true })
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
      if (s.done && s.tutorial.step === 'done')
        this.hint(
          '炼金阵',
          '横竖斜三连可中奖。落地元素左键入库、右键入台；仓库元素左键上阵、右键入台。',
        )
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
        p.active = start(crypto.getRandomValues(new Uint32Array(1))[0] || 1, uid())
        p.active.tutorial = { step: p.tutorialSeen || this.testing ? 'done' : 'pull' }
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
    const oldColumn = this.run.board.filter((_, i) => i % 3 === column)
    void this.commit(
      (s) => {
        if (column < 0) spin(s, this.forced)
        else nudge(s, column)
        const w = s.waves.at(-1)
        if (w) w.spins++
        if (s.tutorial.step === 'pull') {
          const first = s.tray[0]
          if (first) s.tutorial = { step: 'collect', itemId: first.id }
        } else this.beginTutorialFusion(s)
      },
      () => {
        this.forced = undefined

        this.nudging = column
        this.oldColumn = oldColumn
        this.playRoll()
      },
    )
  }
  playRoll(animate = true) {
    clearTimeout(this.timer)
    const s = this.run
    if (animate && this.options.speed !== 2) {
      this.spinIndex = 0
      this.show('prep')
      this.chime(660)
      this.app.querySelectorAll('.strip').forEach((strip, column) => {
        strip.addEventListener(
          'animationend',
          (e) => {
            if ((e as AnimationEvent).animationName === 'brake') this.chime(300 + column * 80, 0.07)
          },
          { signal: this.stop.signal },
        )
      })
      this.timer = window.setTimeout(
        () => this.playRoll(false),
        (this.nudging >= 0 ? 460 : ROLL_MS) / (this.options.speed ? 2 : 1),
      )
      return
    }
    this.nudging = -1
    this.spinIndex = -1

    this.landing = true
    this.show('prep')
    if (s.fresh.length) this.chime(1047, 0.35)
  }
  release() {
    this.keys.clear()
    this.pointer = null
    const stick = this.app.querySelector<HTMLElement>('#stick')
    if (stick) stick.hidden = true
  }
  pause() {
    this.release()
    if (this.page !== 'battle' || this.paused || this.world?.over) return
    this.paused = true
    this.menu()
  }
  menu() {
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
    const b = (this.world = new Battle(this.run))
    this.debt = 0
    this.last = 0
    this.paused = false
    this.inputs = []
    this.times = []
    this.app.innerHTML = `<section class="field" id="world">
   <canvas id="stage"></canvas>
   <div class="health"></div><div class="waveTitle"></div><div class="timer"></div>
   <div class="slotsHud ${this.options.hand ? 'west' : ''}">${b.builds.map((o) => '<div data-id="' + (o?.g.id ?? 0) + '">' + (o ? gem(o.g.t) : '—') + '<b></b></div>').join('')}</div>
   <div id="stick" hidden><i></i></div>${btn('Ⅱ', 'pause', 'pause', false, '暂停')}</section>`
    const field = this.app.querySelector<HTMLElement>('#world')!
    this.canvas = field.querySelector('canvas')!
    const stick = field.querySelector<HTMLElement>('#stick')!
    this.app.onpointerdown = (e) => {
      if (e.button !== 0 || this.pointer || this.paused || (e.target as Element).closest('button'))
        return
      const rect = field.getBoundingClientRect(),
        x = Math.min(rect.width - 24, Math.max(24, e.clientX - rect.left)),
        y = e.clientY - rect.top
      if (Number(x > rect.width / 2) !== this.options.hand) return
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
      field.setPointerCapture(e.pointerId)
      stick.hidden = false
      stick.style.left = x + 'px'
      stick.style.top = y + 'px'
      stick.firstElementChild!.removeAttribute('style')
    }
    this.app.onpointermove = (e) => {
      const q = this.pointer
      if (!q || q.id !== e.pointerId) return
      q.dx = (e.clientX - q.x) / 40
      q.dy = (e.clientY - q.y) / 40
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
    this.renderHUD()
    if (document.hidden) this.pause()
    else if (!this.testing && !this.options.skip && !this.options.seen.includes('移动')) {
      this.paused = true
      this.hint(
        '移动',
        '按住' +
          (this.options.hand ? '右' : '左') +
          '半屏滑动，或用 WASD、方向键移动。角色自动攻击屏内目标。躲开敌人，靠近金币袋，守住 60 秒。',
      )
    }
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
        ? '月蚀庭主　' + Math.ceil((b.boss.hp / b.boss.max) * 100) + '%'
        : '第 ' + b.wave + ' / 10 波　✦ ' + (b.run.gold + b.income()),
      b.boss ? (100 * b.boss.hp) / b.boss.max : 0,
    )
    set('timer', b.boss ? Math.floor(b.time) + ' s' : '剩 ' + Math.ceil(60 - b.time) + ' 秒')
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
    this.debt += dt * 0.06 * this.speedFactor
    const prev = b.hp,
      old = b.report.kills,
      stage = b.second
    for (let n = 0; this.debt >= 1 && n < 5 * this.speedFactor + 1 && !b.over; n++) {
      if (this.testing) this.inputs.push([b.tick, dx, dy])
      b.advance(dx, dy, this.safe)
      this.debt--
    }
    if (b.second !== stage) this.chime(196, 0.55)
    else if (prev > b.hp) this.chime(110)
    else if (b.report.kills > old) this.chime(780, 0.08)
    paint(this.canvas.getContext('2d')!, b, this.art, this.options.speed === 2)
    this.renderHUD()
    if (b.over) {
      this.paused = true
      void this.commit(
        (_, p) => b.finish(p),
        () => {
          this.world = null
          if (this.run) this.resume()
          else this.endUI()
        },
      )
    }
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
    this.show('prep')
  }
  flashFull(zone: Place) {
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
    try {
      if (zone === 'trash') return void this.commit((r) => dismantle(r, id))
      if (zone === 'bench') {
        const item = find(this.run, id)
        if (
          blockedCell(this.run, this.bench) === index ||
          (item &&
            !this.bench.includes(id) &&
            !this.bench[index] &&
            !hasRoom(this.run, this.bench, item))
        )
          return this.flashFull('bench')
        return this.putOnBench(id, index)
      }
      const unstage = () => {
        if (fromBench) this.bench[this.bench.indexOf(id)] = 0
        this.show('prep')
      }
      if (this.run[zone][index]?.id === id) return unstage()
      void this.commit((r) => moveGem(r, id, zone, index), unstage)
    } catch (e) {
      this.toast((e as Error).message)
    }
  }
  action(input: string): void {
    if (this.busy) return
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg)
    if (this.spinIndex >= 0 && cmd !== 'skip') return
    if (!this.tutorialActionAllowed(cmd, arg)) return
    const s = this.run
    if (this.breaking && !['break', 'gem', 'blank', 'reload', 'retry'].includes(cmd))
      return this.toast('请先结束销毁')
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
      case 'noHints':
        this.options.skip = true
        this.savePrefs()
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
          `<p>守住九波，每波 60 秒，最后击败月蚀庭主。第十波不限时。触屏滑动或用 WASD、方向键移动，三槽自动施法。按 Esc 或 Ⅱ 暂停。</p>
    <p>每波 30 生命。火球直飞，冰球环绕，激光麻痹，毒瓶落地，风刃追踪。暗刺只攻击面朝方向，移动可以转身。</p><p>击杀、金币袋和打破宝箱带来金币。第 1、3、5、7、9 波后选择强化，每项持续整局。每轮战备首抽必中，免费旋转同样推进价格。金钱结转，下一波抽价重置。</p>
    <p>首抽后可微调一列，下移一格，顶部随机补入。费用及涨价与旋转相同，只结算经过该列的线。</p><p>合成用同级三份，金色抵两份。中间主体决定系别、品质和攻击形态，异系专属词条消失。金色四级自动进阶。拖到垃圾桶销毁，无返还。每波过关得3券，装备限6件。开局只有一抽金币，守住第一波解锁商店。点击落地奖励入库，右键或长按送到工作台。未领元素本局保留。悬停查看元素和装备，手机按住仓库元素或装备查看。点击仓库元素上阵，点击出战元素卸下。右键直接合成备料。商店点击即购买。</p>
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
        this.savePrefs()
        return this.settings()
      case 'guide':
        this.options.skip = false
        this.options.seen = []
        this.savePrefs()
        this.box('引导已恢复', '<p>下次进入对应环节时显示。</p>')
        return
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
                `<p>第 ${w.wave} 波 · ${w.time.toFixed(1)}s　击杀 ${w.kills}　宝箱 ${w.boxes}　金币 ${w.income}　券 ${w.vouchers}　抽取 ${w.spins}　合成 ${w.fusions}　战备 ${Math.round(w.prepMs / 1000)}s</p>`,
            )
            .join('') || '尚无波次',
        )
      case 'loadout': {
        const r = this.result
        return this.box(
          '最终构筑',
          `<p>${r.waves.at(-1)?.slots.join(' / ') || '—'}</p><p>强化 · ${r.cardNames?.join('、') || '无'}</p><p>装备 · ${r.gear.map((o) => '<span data-gear="' + o.id + '">' + gears[o.id]!.name + '</span>').join('、') || '无'}</p>${r.lost ? '<p>溢出损失 ' + r.lost + ' 枚</p>' : ''}`,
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
      case 'new':
      case 'start':
        return this.start()
      case 'resume':
        return resume()
      case 'choose':
        return void this.commit((r) => choose(r, arg), resume)
      case 'income': {
        const w = s.waves.at(-1)!
        return this.box(
          '本波收入',
          `<p>守住 +20　击杀 +${w.killGold}　金币袋 +${w.bagGold}　宝箱 +${w.boxGold}　装备 +${w.income - 20 - w.killGold - w.bagGold - w.boxGold}</p><b>共计 +${w.income} 金 · +${w.vouchers} 兑换券</b>`,
        )
      }
      case 'records':
        return this.box(
          '阵盘记录',
          `<p>累计旋转 ${s.total} 次　待领取 ${unclaimed(s, this).length} 枚</p>${s.rounds.map((r, n) => '<p>第 ' + (n + 1) + ' 盘　' + r.lines.length + ' 线 · ×' + r.factor + ' · ' + r.amount + ' 枚 · +' + r.coins + ' 金</p>').join('')}<p>${s.note}</p><h3>本局强化 · ${s.cards.length}/5</h3><p>${boostProgress(s)}</p>${cards(s)}`,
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
        if (!hasRoom(s, this.bench, g)) return this.flashFull('bench')
        if (this.bench.includes(i)) return
        const fly = flight(this.app, i, 'bench', this.options.speed)
        this.bench = stageGem(s, this.bench, i)
        this.show('prep')
        fly()
        this.chime(860)
        return
      }
      case 'collect': {
        if (!s.bag.includes(null)) return this.flashFull('bag')
        check(!this.bench.includes(i))
        const fly = flight(this.app, i, 'bag', this.options.speed)
        return void this.commit(
          (r) => {
            collect(r, i)
            if (r.tutorial.step === 'collect' && r.tutorial.itemId === i)
              r.tutorial = { step: 'equip', itemId: i }
          },
          () => {
            this.show('prep')
            fly()
            this.chime(980, 0.13)
          },
        )
      }
      case 'deploy':
        return void this.commit((r) => {
          const g = r.bag.find(Boolean)
          check(g && !r.slots.some(Boolean))
          moveGem(r, g.id, 'slots', 0)
        })
      case 'party':
      case 'prep':
        this.locking = false
        this.breaking = false
        return this.show(cmd)
      case 'go':
        return void this.commit(depart, resume)
      case 'blank':
        if (this.breaking || arg.startsWith('bag')) return
        return this.toast('将仓库元素拖到这里，或点元素选择出战')
      case 'break':
        this.locking = false
        this.breaking = !this.breaking
        return this.show()
      case 'toggleLock':
        this.locking = !this.locking
        return this.show()
      case 'gem': {
        if (this.breaking) return void this.commit((r) => dismantle(r, i))
        const dest = s.slots.some((g) => g?.id === i) ? 'bag' : 'slots'
        if (!this.locking && !s[dest].includes(null)) return this.flashFull(dest)
        return void this.commit((r) => {
          const g = find(r, i)
          check(g)
          if (this.locking && this.page === 'prep') {
            check(g.lock || ![this.bench[0], this.bench[2]].includes(i), '请先撤下副材')
            g.lock = !g.lock
            return
          }
          moveGem(r, i, dest, r[dest].indexOf(null))
          if (r.tutorial.step === 'equip' && r.tutorial.itemId === i && r.slots.some((item) => item?.id === i)) {
            r.tutorial = { step: 'wait-fusion' }
            this.beginTutorialFusion(r)
          }
        })
      }
      case 'sort':
        return void this.commit((r) => arrange(r, arg === 'type' ? 'type' : 'quality'))
      case 'unset':
        this.bench[i] = 0
        return this.show('prep')
      case 'fill':
        this.bench = autoFill(s, this.bench)
        if (!ready(s, this.bench)) this.toast('安全材料不足，可手动放入其他同级材料')
        return this.show()
      case 'merge': {
        const [a, b, c] = this.bench
        check(ready(s, this.bench))
        let product = 0
        const tutorialMerge = s.tutorial.step === 'fusion'
        return void this.commit(
          (r, p) => {
            product = merge(r, b, [a, c].filter(Boolean))
            if (tutorialMerge) {
              r.tutorial = { step: 'done' }
              p.tutorialSeen = true
            }
          },
          () => {
            this.reset()
            this.chime(900, 0.3)
            if (tutorialMerge && !this.options.seen.includes('炼金阵')) {
              this.options.seen.push('炼金阵')
              this.savePrefs()
            }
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
        return void this.commit((r) => refill(r))
      case 'buy':
        return void this.commit((r) => buy(r, i))
      case 'sell': {
        const o = s.owned[i]!
        return this.box(
          '确认出售 ' + gears[o.id]!.name + '？',
          btn('出售 · 返还 ' + refund(o.paid) + ' 券', 'sold ' + i, 'danger'),
        )
      }
      case 'sold':
        return void this.commit((r) => sell(r, i))
      default:
        this.dev?.menu(this, input)
    }
  }
}
