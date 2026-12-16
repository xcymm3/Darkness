import {
  arrange,
  autoFill,
  benchWith,
  collect,
  stagePrize,
  dismantle,
  moveGem,
  qualityOf,
  ready,
} from './inventory.ts'
import type { Bench, Place } from './inventory.ts'
import { attachDrag, attachPrizes } from './drop.ts'
import { boostProgress, gearArt, icon, ROLL_MS, TRAY_SIZE, unclaimed } from './station.ts'
import { Battle } from './battle.ts'
import { paint } from './paint.ts'
import type { Atlas } from './paint.ts'
import {
  empty,
  gears,
  reelNames,
  rarities,
  find,
  seq,
  label,
  crystals,
  end,
  start,
  elements,
} from './state.ts'
import type { Run, Profile } from './state.ts'
import { openStore, SAVE } from './save.ts'
import {
  buy,
  check,
  choose,
  compactShelf,
  evolve,
  merge,
  depart,
  price,
  refill,
  rescue,
  spin,
  left,
  spinCost,
} from './prep.ts'
import { gem, btn, symbols, phases } from './icons.ts'
import { row, terms, stats, Panel, title, cards } from './pages.ts'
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
      '</div><main tabindex="-1"></main><dialog aria-labelledby="caption"></dialog><div role="status" id="notice"></div>'
    this.app = root.querySelector('main')!
    this.dialog = root.querySelector('dialog')!
    this.notice = root.querySelector('#notice')!
    try {
      Object.assign(this.options, JSON.parse(localStorage.getItem('garden.options') || '{}'))
    } catch {}
    const opts = { signal: this.stop.signal }
    this.cancelDrag = attachDrag(
      this.app,
      this.stop.signal,
      () =>
        this.page === 'prep' && !this.busy && !this.breaking && this.spinIndex < 0 && !this.dialog.open,
      (...args) => this.dropItem(...args),
    )
    attachPrizes(this.app, this.stop.signal, (id) => {
      try {
        this.action('stagePrize ' + id)
      } catch (err) {
        this.toast((err as Error).message)
      }
    })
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
      if (this.run) compactShelf(this.run)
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
    this.dialog.classList.remove('pause-menu')
    this.dialog.innerHTML = `<h2 id="caption">${caption}</h2>${body}${force ? '' : btn('返回', 'close', 'cancel')}`
    this.dialog.dataset.force = force ? '1' : '0'
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
    this.dialog.querySelector<HTMLButtonElement>('.cancel,button[data-do="continue"]')?.focus()
  }
  close() {
    this.dialog.close()
    this.dialog.innerHTML = ''
  }
  savePrefs() {
    try {
      localStorage.setItem('garden.options', JSON.stringify(this.options))
    } catch {}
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
        this.trayPage = Math.max(
          0,
          Math.min(this.trayPage, Math.ceil(unclaimed(s, this).length / TRAY_SIZE) - 1),
        )
        this.app.innerHTML = this.prep(s)
        this.landing = false
        break
      case 'party':
        this.app.innerHTML = this.party(s)
        break
      case 'evolve':
        this.app.innerHTML = this.evolve(s)
        break
      case 'rescue':
        this.app.innerHTML = this.rescuePage(s)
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
    const ref = old && this.app.querySelector<HTMLElement>('[data-do="' + old + '"]:enabled')
    ;(ref || this.app).focus({ preventScroll: true })
  }
  resume() {
    this.reset()
    this.a = this.b = this.lock = this.bias = -1
    this.rescue = ''
    this.spinIndex = -1
    const s = this.run
    if (s.phase === 'fight') {
      this.show('battle')
      return
    }
    this.show(s.phase)
    if (s.phase === 'prep') {
      this.lastPrep = performance.now()
      if (s.done)
        this.hint(
          '炼金阵',
          '横、竖、斜三连，每条线给一枚元素。点击领奖槽中的元素入库，右键或长按放到工作台。未收取的元素本局保留。每轮首抽必中。金星可代替任意元素，裂痕和枯骨不能中奖。仓库元素可拖至出战位或工作台，点按查看详情。下一波也能带走余钱。',
        )
    }
    if (s.phase === 'evolve')
      this.hint('三级进化', '已消耗材料。选一条技能路线，升至四级会强化主体的这条路线。')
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
  draw(free: boolean) {
    void this.commit(
      (s) => {
        spin(s, free, this.bias, this.lock, this.forced)
        const w = s.waves.at(-1)
        if (w) w.spins++
      },
      () => {
        this.forced = undefined
        this.bias = this.lock = this.a = this.b = -1
        this.rescue = ''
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
      this.app.querySelectorAll('.strip').forEach((strip, row) => {
        strip.addEventListener(
          'animationend',
          (e) => {
            if ((e as AnimationEvent).animationName === 'brake') this.chime(300 + row * 80, 0.07)
          },
          { signal: this.stop.signal },
        )
      })
      this.timer = window.setTimeout(
        () => this.playRoll(false),
        this.options.speed ? ROLL_MS / 2 : ROLL_MS,
      )
      return
    }
    this.spinIndex = -1
    if (s.phase === 'rescue') return this.show('rescue')
    this.trayPage = 0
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
                ...(this.run.phase === 'prep'
                  ? [
                      btn('角色', 'party'),
                      btn('记录', 'records'),
                      btn('抽前干预', 'intervene'),
                      this.run.stock[3]
                        ? btn('旧货架 · ' + gears[this.run.stock[3]]!.name, 'quote 3')
                        : '',
                    ]
                  : []),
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
   <canvas id="stage" width="1280" height="688"></canvas>
   <div class="health"></div><div class="waveTitle"></div><div class="timer"></div>
   <div class="slotsHud ${this.options.hand ? 'west' : ''}">${b.builds.map((o) => '<div>' + (o ? gem(o.g.t) : '—') + '<b></b></div>').join('')}</div>
   <div id="stick" hidden><i></i></div>${btn('Ⅱ', 'pause', 'pause', false, '暂停')}</section>`
    const field = this.app.querySelector<HTMLElement>('#world')!
    this.canvas = field.querySelector('canvas')!
    const stick = field.querySelector<HTMLElement>('#stick')!
    this.app.onpointerdown = (e) => {
      if (this.pointer || this.paused || (e.target as Element).closest('button')) return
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
    set('health', '♥ ' + Math.ceil(Math.max(0, b.hp)) + ' / 100', b.hp)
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
    this.bench = this.bench.map((id, j) => {
      const g = find(s, id)
      if (!g || g.l >= 4 || (j !== 1 && (s.slots.includes(g) || g.lock))) return 0
      return id
    }) as Bench
  }
  putOnBench(id: number, index: number) {
    this.bench = benchWith(this.run, this.bench, index, id)
    this.show('prep')
  }
  dropItem(id: number, zone: Place, index: number, fromBench: boolean) {
    try {
      if (zone === 'bench') return this.putOnBench(id, index)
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
  detail(id: number) {
    const s = this.run,
      g = find(s, id)!
    this.base = id
    const on = s.slots.includes(g),
      bench = this.bench.indexOf(id),
      q = qualityOf(g)
    const choice = this.bench[0] === 0 ? 0 : 2
    const asMaterial = !on && !g.lock && g.l < 4 && !this.bench[choice]
    this.box(
      label(g),
      `<div class="gem-detail"><div class="item-head q${q}">${icon(g.t)}${rarities[q]} · ${on ? '出战中' : '仓库'}${g.lock ? ' · 已锁定' : ''}</div>
   <p>${stats(g)}</p><p>${terms(g)}</p></div>` +
        row(
          btn(g.lock ? '解锁' : '锁定', 'lock'),
          btn(on ? '换位' : '出战', 'equip', 'blue'),
          on ? btn('卸下', 'unequip', '', !s.bag.includes(null)) : '',
        ) +
        row(
          bench >= 0 ? btn('撤下工作台', 'unset ' + bench) : '',
          g.l < 4 && bench !== 1 ? btn('放入主体', 'stage 1', 'gold') : '',
          asMaterial && bench < 0 ? btn('作为材料', 'stage ' + choice) : '',
        ),
    )
  }
  action(input: string): void {
    if (this.busy) return
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg),
      s = this.run,
      g = s && find(s, this.base)
    if (this.spinIndex >= 0 && cmd !== 'skip') return
    if (this.breaking && !['break', 'gem', 'blank', 'reload', 'retry'].includes(cmd))
      return this.toast('请先结束分解')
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
    <p>击杀、金币袋和打破宝箱带来金币。第 1、3、5、7、9 波后选择强化，每项持续整局。每轮战备首抽必中，免费旋转同样推进价格。金钱结转，下一波抽价重置。</p>
    <p>同级三合一。主体保留胚子，材料贡献词条。三级选择形态。开局只有一抽金币，守住第一波解锁商店。点击奖励入库，右键或长按送到工作台。未领元素本局保留。购买装备后立即生效。</p>
    <p>本机自动保存，重新进入从本波起点继续。结算获得水晶，暂时仅累计。</p>`,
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
                `<p>第 ${w.wave} 波 · ${w.time.toFixed(1)}s　击杀 ${w.kills}　宝箱 ${w.boxes}　收入 ${w.income}　抽取 ${w.spins}　合成 ${w.fusions}　战备 ${Math.round(w.prepMs / 1000)}s</p>`,
            )
            .join('') || '尚无波次',
        )
      case 'loadout': {
        const r = this.result
        return this.box(
          '最终构筑',
          `<p>${r.waves.at(-1)?.slots.join(' / ') || '—'}</p><p>强化 · ${r.cardNames?.join('、') || '无'}</p><p>装备 · ${r.gear.map((o) => gears[o.id]!.name).join('、') || '无'}</p>${r.lost ? '<p>溢出损失 ' + r.lost + ' 枚</p>' : ''}`,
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
          '金币明细',
          `<p>守住 +20　击杀 +${w.kills * 2}　金币袋 +${w.bagGold}　宝箱 +${w.boxGold}　装备 +${w.income - 20 - w.kills * 2 - w.bagGold - w.boxGold}</p><b>共计 +${w.income}</b>`,
        )
      }
      case 'records':
        return this.box(
          '阵盘记录',
          `<p>累计旋转 ${s.total} 次　待领取 ${unclaimed(s, this).length} 枚</p>${s.rounds.map((r, n) => '<p>第 ' + (n + 1) + ' 盘　' + r.lines.length + ' 线 · ×' + r.factor + ' · ' + r.amount + ' 枚 · +' + r.coins + ' 金</p>').join('')}<p>${s.note}</p><h3>本局强化 · ${s.cards.length}/5</h3><p>${boostProgress(s)}</p>${cards(s)}`,
        )
      case 'pay':
      case 'free':
        return this.draw(cmd === 'free')
      case 'skip':
        return this.playRoll(false)
      case 'prizes':
        this.trayPage = i
        return this.show('prep')
      case 'stagePrize':
        this.bench = stagePrize(s, this.bench, i)
        this.chime(860)
        return this.show('prep')
      case 'collect':
        check(!this.bench.includes(i))
        return void this.commit(
          (r) => collect(r, i),
          () => {
            this.show('prep')
            this.chime(980, 0.13)
            if (
              seq(3).some(
                (j) => [...this.run.bag, ...this.run.slots].filter((e) => e?.l === j + 1).length >= 3,
              )
            )
              this.hint(
                '元素合成',
                '拖到工作台，中间放主体，两边放同级材料。右键或长按领奖槽内的元素可以直接送到工作台。撤下后回到原位置。',
              )
          },
        )
      case 'deploy':
        return void this.commit((r) => {
          const g = r.bag.find(Boolean)
          check(g && !r.slots.some(Boolean))
          moveGem(r, g.id, 'slots', 0)
        })
      case 'bias':
        this.bias = this.bias === i ? -1 : i
        return this.action('intervene')
      case 'pin':
        this.lock = this.lock === i ? -1 : i
        return this.action('intervene')
      case 'intervene':
        return this.box(
          '抽前干预',
          `<p>仅下次生效，再点取消，抽取时扣次数。</p>
    <h3>${gears.S1!.name} · ${left(s, 'S1')}</h3>${s.board.length ? row(...s.board.map((t, n) => btn(n + 1 + ' ' + reelNames[t], 'pin ' + n, this.lock === n ? 'gold' : '', !left(s, 'S1')))) : '先完成一次抽取'}
    <h3>${gears.S2!.name} · ${left(s, 'S2')}</h3>${row(...elements.map((v, n) => btn(v, 'bias ' + n, this.bias === n ? 'gold' : '', !left(s, 'S2'))))}`,
        )
      case 'res':
        this.rescue = arg
        this.a = this.b = -1
        return this.show()
      case 'cell':
        if (this.rescue === 'S4' && this.a !== -1 && this.b < 0) this.b = i
        else {
          this.a = i
          if (this.rescue === 'S4') this.b = -1
        }
        return this.show()
      case 'convert':
        this.b = i
        return this.show()
      case 'accept':
      case 'rescue':
        return void this.commit(
          (r) => rescue(r, cmd === 'accept' ? '' : this.rescue, this.a, this.b),
          () => {
            this.a = this.b = -1
            const reroll = cmd === 'rescue' && this.rescue === 'S3'
            this.rescue = ''
            this.playRoll(reroll)
          },
        )
      case 'party':
      case 'prep':
        this.breaking = false
        return this.show(cmd)
      case 'go':
        return void this.commit(depart, resume)
      case 'blank':
        if (this.breaking || arg.startsWith('bag')) return
        return this.toast('将仓库元素拖到这里，或点元素选择出战')
      case 'break':
        this.breaking = !this.breaking
        return this.show()
      case 'gem':
        if (this.breaking) return void this.commit((r) => dismantle(r, i))
        return this.detail(i)
      case 'stage':
        this.close()
        return this.putOnBench(this.base, i)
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
        return void this.commit(
          (r) => {
            product = merge(r, b, [a, c])
          },
          () => {
            this.reset()
            this.chime(900, 0.3)
            const g = find(this.run, product)!
            if (this.run.phase === 'evolve') return resume()
            if (g.l < 4 && !this.run.tray.includes(g)) this.bench[1] = product
            this.show('prep')
            this.toast('合成成功 · ' + label(g) + (this.run.tray.includes(g) ? ' · 已放回领奖槽' : ''))
          },
        )
      }
      case 'evolve':
        return void this.commit(
          (r) => evolve(r, i),
          () => this.show('prep'),
        )
      case 'lock':
        return void this.commit((r) => {
          const e = find(r, this.base)!
          e.lock = !e.lock
        })
      case 'equip':
        return this.box(
          '选择上阵位置',
          row(
            ...s.slots.map((e, n) =>
              btn(n + 1 + ' · ' + label(e), e ? 'swap ' + n : 'put ' + n, '', e === g),
            ),
          ),
        )
      case 'swap':
        return this.box(
          '确认交换',
          `<p>${label(g)} 与第 ${i + 1} 槽的 ${label(s.slots[i])} 交换位置。</p>` +
            btn('交换', 'put ' + i, 'blue'),
        )
      case 'put':
        return void this.commit((r) => moveGem(r, this.base, 'slots', i))
      case 'unequip':
        return void this.commit((r) => {
          const n = r.bag.indexOf(null),
            e = find(r, this.base)
          check(n >= 0 && e && r.slots.includes(e))
          r.slots[r.slots.indexOf(e)] = null
          r.bag[n] = e
        })
      case 'quote': {
        const id = s.stock[i]!,
          o = gears[id]!,
          fee = price(s, id)
        return this.box(
          o.name,
          gearArt(id) +
            '<p>' +
            o.desc +
            '</p><p>已有 ' +
            s.owned.filter((v) => v.id === id).length +
            ' 件 · 购买后余 ' +
            (s.gold - fee) +
            ' 金币</p>' +
            btn('购买 ' + fee, 'buy ' + i, 'gold', s.gold < fee),
        )
      }
      case 'hold':
        return void this.commit((r) => {
          check(r.done > 0, '守住第一波后商店开放')
          if (r.stock[i]) r.locks[i] = !r.locks[i]
          compactShelf(r)
        })
      case 'refresh':
        return void this.commit((r) => refill(r))
      case 'buy':
        return void this.commit((r) => buy(r, i))
      case 'sell': {
        const o = s.owned[i]!
        return this.box(
          '移除 ' + gears[o.id]!.name,
          '<p>效果消失，返还 ' +
            Math.floor(o.paid / 2) +
            ' 金币。本波使用次数不重置。</p>' +
            btn('确认移除', 'sold ' + i, 'danger'),
        )
      }
      case 'sold':
        return void this.commit(
          (r) => {
            const o = r.owned.splice(i, 1)[0]!
            r.gold += Math.floor(o.paid / 2)
          },
          () => {
            if (!left(this.run, 'S1')) this.lock = -1
            if (!left(this.run, 'S2')) this.bias = -1
            this.show()
          },
        )
      default:
        this.dev?.menu(this, input)
    }
  }
}
