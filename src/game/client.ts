import { Battle } from './battle.ts'
import { paint } from './paint.ts'
import type { Atlas } from './paint.ts'
import {
  empty,
  gears,
  boosts,
  has,
  find,
  seq,
  label,
  crystals,
  end,
  start,
  elements,
  skill,
} from './state.ts'
import type { Run, Profile, Report } from './state.ts'
import { openStore, SAVE } from './save.ts'
import {
  buy,
  check,
  choose,
  equip,
  evolve,
  fill,
  eligible,
  merge,
  price,
  refill,
  rescue,
  spin,
  left,
  spinCost,
} from './prep.ts'
import { gem, btn, symbols } from './icons.ts'
import { row, terms, Panel, title, cards } from './pages.ts'
const uid = () => Date.now().toString(36) + '-' + crypto.getRandomValues(new Uint32Array(1))[0]
type Store = Awaited<ReturnType<typeof openStore>>
type Options = { hand: number; speed: number; scale: number; silent: boolean; seen: string[]; skip: boolean }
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
          else if (['work', 'shop', 'party'].includes(this.page)) this.action('prep')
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
        if (el.closest('.grid') && k.startsWith('arrow')) {
          const buttons = [...this.app.querySelectorAll<HTMLButtonElement>('.grid button')]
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
    const last = this.app.querySelector('.bag'),
      leftPos = last?.scrollLeft ?? 0,
      top = last?.scrollTop ?? 0
    const old = (document.activeElement as HTMLElement)?.dataset.do
    this.close()
    this.release()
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
        this.app.innerHTML = this.prep(s)
        break
      case 'shop':
        this.app.innerHTML = this.shop(s)
        break
      case 'work':
        this.app.innerHTML = this.work(s)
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
    if (this.dev && page === 'home')
      this.app
        .querySelector('.menu')!
        .insertAdjacentHTML('beforeend', btn(this.testing ? '测试面板' : '进入测试局', 'dev', 'span'))
    const bag = this.app.querySelector('.bag')
    if (bag) {
      bag.scrollLeft = leftPos
      bag.scrollTop = top
    }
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
      this.hint(
        '炼金阵',
        '横、竖、斜三连，每条线给一枚元素。每五次付费必出，券不推进保底。点仓库元素可以上阵。下一波也能带走余钱。',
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
  draw(free: boolean, confirmed = false) {
    if (!this.run.bag.includes(null) && !confirmed)
      return this.box(
        '仓库已满',
        '<p>此抽的全部元素都会损失。仍要消耗' +
          (free ? '一张券' : spinCost(this.run) + ' 金币') +
          '吗？</p>' +
          btn('继续抽取', 'risk ' + Number(free), 'danger'),
      )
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
        if (this.run.phase === 'rescue') this.show('rescue')
        else this.playRoll()
      },
    )
  }
  playRoll(i = 0) {
    clearTimeout(this.timer)
    const s = this.run
    if (i >= s.rounds.length || this.options.speed === 2) {
      this.spinIndex = -1
      this.show('prep')
      this.app.querySelector('.fresh')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (s.fresh.length) this.chime(1047, 0.35)
      if (seq(3).some((j) => [...s.bag, ...s.slots].filter((e) => e?.l === j + 1).length >= 3))
        this.hint(
          '元素合成',
          '打开工作台，选一个主体，填充另两枚同级元素再确认。允许跨系合成，异系专属词条会暂时失效。锁定能防止误耗。',
        )
      return
    }
    this.spinIndex = i
    this.show('prep')
    this.chime(660)
    this.timer = window.setTimeout(() => this.playRoll(i + 1), this.options.speed ? 600 : 1200)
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
      row(
        ...(battle
          ? [btn('继续', 'continue', 'gold')]
          : [
              btn('返回', 'ok', 'blue'),
              ...(this.run.phase === 'prep'
                ? [btn('角色', 'party'), btn('记录', 'records'), btn('抽前干预', 'intervene')]
                : []),
            ]),
        btn('玩法说明', 'help'),
        btn('设置', 'settings'),
        btn('回到庭园', 'home'),
        btn('放弃本局', 'abandon', 'danger'),
        this.dev ? btn(this.testing ? '调试面板' : '进入测试局', 'dev') : '',
      ) + (battle ? '<p>回营后可从本波起点续玩。</p>' : ''),
      true,
    )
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
    set('timer', b.boss ? Math.floor(b.time) + ' s' : '剩 ' + Math.ceil(60 - b.time) + ' s')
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
  action(input: string): void {
    if (this.busy) return
    const [cmd = '', arg = ''] = input.split(' '),
      i = Number(arg),
      s = this.run,
      g = s && find(s, this.base)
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
    <p>击杀、金币袋和打破宝箱带来金币。每波选一个持续整局的强化。付费每五抽保底一次，免费券单算。金钱结转，下一波抽价重置。</p>
    <p>同级三合一。主体保留胚子，材料贡献词条。三级选择形态。仓库满时额外元素会损失。购买装备后立即生效。</p>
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
          `<p>${r.waves.at(-1)?.slots.join(' / ') || '—'}</p><p>强化 · ${r.cards.map((id) => boosts[id]!.name).join('、') || '无'}</p><p>装备 · ${r.gear.map((o) => gears[o.id]!.name).join('、') || '无'}</p><p>溢出损失 ${r.lost} 枚</p>`,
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
          `<p>累计付费 ${s.total} 抽　仓满损失 ${s.lost} 枚</p>${s.rounds.map((r, n) => '<p>第 ' + (n + 1) + ' 盘　' + r.lines.length + ' 线 · ×' + r.factor + ' · ' + r.amount + ' 枚 · +' + r.coins + ' 金</p>').join('')}<h3>本局强化</h3>${cards(s)}`,
        )
      case 'pay':
      case 'free':
        return this.draw(cmd === 'free')
      case 'risk':
        this.close()
        return this.draw(!!i, true)
      case 'skip':
        return this.playRoll(s.rounds.length)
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
    <h3>${gears.S1!.name} · ${left(s, 'S1')}</h3>${s.board.length ? row(...s.board.map((t, n) => btn(n + 1 + ' ' + elements[t], 'pin ' + n, this.lock === n ? 'gold' : '', !left(s, 'S1')))) : '先完成一次抽取'}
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
            this.rescue = ''
            this.playRoll()
          },
        )
      case 'party':
      case 'prep':
      case 'work':
      case 'shop':
        this.reset()
        this.show(cmd)
        if (cmd === 'shop')
          this.hint('装备商店', '每格独立出售，锁住想保留的商品再刷新。已购装备常驻本局，角色页可半价卖出。')
        return
      case 'go':
        if (!s.slots.some(Boolean)) {
          this.reset()
          this.emptyEquip = true
          return this.show('work')
        }
        return void this.commit((r) => {
          r.phase = 'fight'
        }, resume)
      case 'gem': {
        if (this.emptyEquip)
          return void this.commit(
            (r) => equip(r, i, 0),
            () => this.action('prep'),
          )
        if (this.forge && g) {
          if (this.materials.includes(i)) this.materials = this.materials.filter((v) => v !== i)
          else if (!eligible(s, g, find(s, i))) return this.toast('须选择仓库中同级、未锁定的其他元素')
          else if (this.materials.length >= (this.furnace ? 1 : 2)) return this.toast('材料已满，先点击移除')
          else this.materials.push(i)
          return this.show()
        }
        this.base = i
        this.reset()
        return this.show('work')
      }
      case 'filter':
        return this.box(
          '筛选 · 其他格变暗',
          row(
            ...['全部', ...elements].map((v, n) =>
              btn(v, 'type ' + (n - 1), n - 1 === this.filter ? 'blue' : ''),
            ),
          ) +
            row(
              ...seq(5).map((n) =>
                btn(n ? 'Lv.' + n : '不限', 'tier ' + n, n === this.filterLevel ? 'blue' : ''),
              ),
            ) +
            row(
              ...['不限', '已锁', '未锁'].map((v, n) =>
                btn(v, 'mode ' + n, n === this.lockMode ? 'blue' : ''),
              ),
            ),
        )
      case 'type':
        this.filter = i
        return this.show()
      case 'tier':
        this.filterLevel = i
        return this.show()
      case 'mode':
        this.lockMode = i
        return this.show()
      case 'sort':
        return void this.commit((r) => {
          r.bag.sort((a, b) => (!a ? Number(!!b) : !b ? -1 : a.t - b.t || b.l - a.l || a.id - b.id))
        })
      case 'remove':
        this.materials.splice(i, 1)
        return this.show()
      case 'fill':
        if (this.lockMode !== 1 && (!this.filterLevel || this.filterLevel === g!.l))
          this.materials = fill(s, g!, this.materials, this.filter, this.furnace ? 1 : 2)
        if (this.materials.length < (this.furnace ? 1 : 2)) this.toast('安全材料不足，可调整筛选或手动选择')
        return this.show()
      case 'change':
        this.reset()
        return this.show()
      case 'forge':
        this.forge = true
        return this.show()
      case 'furnace':
        this.furnace = !this.furnace
        if (this.furnace) this.materials.splice(1)
        return this.show()
      case 'merge': {
        let next = 0
        return void this.commit(
          (r) => {
            next = merge(r, this.base, this.materials, this.furnace)
          },
          () => {
            this.base = next
            this.reset()
            this.chime(880, 0.3)
            if (this.run.phase === 'evolve') resume()
            else this.show()
          },
        )
      }
      case 'evolve':
        return void this.commit(
          (r) => evolve(r, i),
          () => this.action('work'),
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
              btn(
                n + 1 + ' · ' + label(e),
                e ? 'swap ' + n : 'put ' + n,
                '',
                e === g || (!e && s.slots.includes(g)),
              ),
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
        return void this.commit((r) => equip(r, this.base, i))
      case 'unequip':
        return void this.commit((r) => {
          const n = r.bag.indexOf(null),
            e = find(r, this.base)
          check(n >= 0 && e && r.slots.includes(e))
          r.slots[r.slots.indexOf(e)] = null
          r.bag[n] = e
        })
      case 'discard':
        return this.box(
          '永久销毁 ' + label(g),
          '传承词条也将丢失，不返还金币。<p>' + terms(g!) + '</p>' + btn('确认销毁', 'destroy', 'danger'),
        )
      case 'destroy':
        return void this.commit((r) => {
          const e = find(r, this.base)
          check(e && !e.lock && r.bag.includes(e) && [...r.slots, ...r.bag].filter(Boolean).length > 1)
          r.bag[r.bag.indexOf(e)] = null
        })
      case 'quote': {
        const id = s.stock[i]!,
          o = gears[id]!,
          fee = price(s, id)
        return this.box(
          o.name,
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
          if (r.stock[i]) r.locks[i] = !r.locks[i]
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
