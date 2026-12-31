import { Client } from './game/client'
import { btn } from './game/icons'
import { SAVE, openStore } from './game/save'
import { newStudy } from './game/playtest'
import { CloudChannel, SLOT, compareProgress } from './game/cloud-sync'
import type { Profile } from './game/state'
import type { PlatformService } from './skill-modules/platform-services/platform-service.mjs'
import { createSaveManager } from './skill-modules/platform-services/save.mjs'

const randomReceipt = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(16).padStart(8, '0')).join('')
const describe = (p: Profile) =>
  p.crystal +
  ' 水晶 · ' +
  Object.keys(p.grants).length +
  ' 局结算 · ' +
  (p.active ? '已守住 ' + p.active.done + ' 波' : '无未完成对局')
const message =
  '<p>云存档会将进度、天赋及游戏内最近 10 局战报保存到当前 Craft 账号，可跨设备续玩。战斗中退出从本波起点继续。</p>'
const sharingDetails =
  '<p>开发者可查看构筑、抽牌与买卖、战斗统计和阵亡前 10 秒生命变化，用于调整平衡。保留当前局、最近 20 局和累计统计，后台可关联 Craft 玩家 ID。</p>' +
  '<p>默认从新对局开始记录。停止分享后保留游戏进度，同步成功后其他设备也会沿用关闭设置，云端详细记录会清除。已下载的副本不受影响。</p>'

// Compare only explicit choices, independently of play time or save revisions.
// Concurrent choices at the same revision favour opting out.
function sharingChoice(selected: Profile, other: Profile | null) {
  const a = selected.sharingChoice
  const b = other?.sharingChoice
  if (b && (!a || b.revision > a.revision || (b.revision === a.revision && a.enabled && !b.enabled))) return b
  return a
}

async function namespace(service: PlatformService) {
  const bytes = new TextEncoder().encode(JSON.stringify([service.getAppId(), service.getPlayerId()]))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return SAVE + '.craft.' + Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('')
}

export class CloudClient extends Client {
  private channel?: CloudChannel
  private ready?: () => boolean
  private stopCloud?: () => void
  private chooseGuest?: () => void
  private remote: Profile | null = null
  private status = '本机存档'
  private connecting = false

  // Loading the Phaser scene and signalling host readiness never await platform login.
  async connect(platform: PlatformService) {
    this.show('home')
    this.box('正在连接 Craft', '<p>正在核对账号，以便读取你的存档。</p>' + btn('本次离线游玩', 'cloudGuest'), true)
    const guest = new Promise<false>((resolve) => {
      this.chooseGuest = () => resolve(false)
    })
    const online = await Promise.race([
      guest,
      platform.whenReady().then(
        () => platform.isReady(),
        () => false,
      ),
    ])
    delete this.chooseGuest
    if (this.stop.signal.aborted) return
    if (!online || !platform.getPlayerId() || !platform.getAppId() || !crypto.subtle) {
      this.close()
      await super.load()
      this.toast('本次使用本机存档，重新进入 Craft 可连接云端')
      return
    }
    const session = platform.getSessionId()
    try {
      this.storageName = await namespace(platform)
    } catch {
      this.close()
      await super.load()
      this.toast('账号未就绪，本次仅使用本机存档')
      return
    }
    if (platform.getSessionId() !== session) {
      this.box('平台账号已变化', '<p>请重新进入游戏以读取当前账号。</p>', true)
      return
    }
    if (this.stop.signal.aborted) return
    const api = createSaveManager({ service: platform, storage: null })
    api.setMirrorEnabled(false)
    this.ready = () => platform.isReady() && platform.getSessionId() === session && !this.stop.signal.aborted
    const key = this.storageName + '.last'
    let last = ''
    try {
      last = localStorage.getItem(key) ?? ''
    } catch {
      /* Missing base requires a choice for divergent saves. */
    }
    const link = (this.channel = new CloudChannel(
      {
        online: this.ready,
        get: () => api.cloud.load(undefined, { slotKey: SLOT, includeBlob: true }),
        put: (blob, fields, token) =>
          api.cloud.save(fields, blob, undefined, {
            slotKey: SLOT,
            label: '月影庭园 · 进度与战报',
            ...(token && { ifMatchTimestamp: token }),
          }),
        acknowledge: (receipt) => {
          try {
            localStorage.setItem(key, receipt)
          } catch {}
        },
        changed: () => {
          this.status = link.status
          const label = this.dialog.querySelector('[data-cloud-status]')
          if (label) label.textContent = this.status
          if (/冲突|重试/.test(this.status)) this.toast(this.status + ' · 请在主菜单设置中核对')
        },
      },
      last,
    ))
    const off = platform.on('identity-changed', () => {
      if (this.ready?.()) return
      link.dispose()
      this.pause()
      this.box('平台账号已变化', '<p>已停止同步。请重新进入游戏以读取新账号的存档。</p>', true)
      this.busy = true
    })
    this.stopCloud = () => {
      off()
      link.dispose()
      api.dispose()
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) void link.flush()
      },
      { signal: this.stop.signal },
    )
    window.addEventListener('pagehide', () => void link.flush(), { signal: this.stop.signal })
    window.addEventListener(
      'online',
      () => {
        if (
          this.profile.sync &&
          this.page === 'home' &&
          !this.dialog.open &&
          !this.busy &&
          /重试/.test(this.status)
        )
          void this.runCloud('cloudCheck')
      },
      { signal: this.stop.signal },
    )
    await this.load()
  }
  override async load() {
    await super.load()
    if (!this.channel || this.testing || this.retry || !this.ready?.()) return
    if (this.profile.sync === false) {
      this.status = '仅存本机'
      return
    }
    await this.runCloud('cloudBoot')
  }
  override dispose() {
    this.stopCloud?.()
    super.dispose()
  }
  protected override syncCheckpoint(now: boolean) {
    if (!this.testing && this.ready?.()) this.channel?.save(this.profile, now)
  }
  override invitation() {
    const sharing = !this.testing && this.ready?.() && this.profile.sync && this.profile.study
    return super.invitation(sharing
      ? btn(
          '<strong>详细试玩分享已开启</strong>开发者可查看本局构筑、操作与战斗统计。<span>查看详情或关闭</span>',
          'cloudInfo', 'playtest-notice',
        )
      : '')
  }
  override settings() {
    super.settings()
    if (this.testing) return
    const foot = this.dialog.querySelector('.preference-foot small')
    if (foot)
      foot.outerHTML =
        this.channel && this.page === 'home'
          ? btn('云存档 · <span data-cloud-status>' + this.status + '</span>', 'cloudPanel')
          : '<small>' + this.status + '</small>'
  }
  override action(input: string) {
    if (input === 'cloudGuest') return this.chooseGuest?.()
    if (!input.startsWith('cloud')) return super.action(input)
    if (!this.channel || this.testing || !this.ready?.() || this.busy || this.connecting) return
    void this.runCloud(input)
  }
  private panel() {
    this.box(
      '云存档与试玩分享',
      '<p>当前状态 · <strong data-cloud-status>' +
        this.status +
        '</strong></p>' +
        message +
        (this.profile.sync
          ? btn('立即核对进度', 'cloudCheck', 'blue') +
            (this.profile.study
              ? '<p><strong>详细试玩分享已开启</strong></p>' + sharingDetails + btn('停止分享并清除附加记录', 'cloudStop')
              : '<p>详细试玩分享已关闭</p>' + btn('了解并开启试玩分享', 'cloudInfo')) +
            btn('暂停云同步', 'cloudDisable')
          : btn('连接云存档', 'cloudCheck', 'blue')) +
        '<p>暂停同步保留云端进度。恢复同步时，如进度不同，可自行选择。</p>',
    )
  }
  private async change(value: Profile) {
    if (!this.ready?.()) throw Error('账号已变化')
    this.profile = await this.store.replace(this.profile, value)
  }
  private async useProgress(source: Profile, upload: boolean) {
    const link = this.channel!
    const restoring = source !== this.profile
    const choice = sharingChoice(source, restoring ? this.profile : this.remote)
    const share = choice?.enabled ?? true
    const changed = choice !== source.sharingChoice || !!source.study !== share
    if (restoring || changed || !source.sync) {
      const p = { ...source, sync: true }
      if (changed) {
        p.receipt = randomReceipt()
        if (choice) p.sharingChoice = choice
        // Never revive an archive predating a stop, or attach an unselected run.
        if (share) p.study = newStudy()
        else delete p.study
      }
      await this.change(p)
    }
    if (!upload) link.accept(source)
    if (upload || changed) link.enable(this.profile)
    this.openProfile()
    if (changed && share) this.toast('详细试玩分享已开启，从新局开始记录，可在设置中关闭')
    else if (restoring) this.toast('已读取云存档' + (share ? ' · 试玩分享已开启' : ''))
  }
  private async setSharing(enabled: boolean) {
    const link = this.channel!
    const connected = link.writable
    if (enabled && !connected) return this.resolveCloud()
    await link.pause()
    const revision = (sharingChoice(this.profile, this.remote)?.revision ?? 0) + 1
    const p = { ...this.profile, receipt: randomReceipt(), sharingChoice: { revision, enabled } }
    if (enabled) p.study ??= newStudy()
    else delete p.study
    await this.change(p)
    if (!connected) return this.resolveCloud()
    link.enable(this.profile)
    if (this.page === 'invitation') this.show('invitation')
    else this.openProfile()
  }
  private async resolveCloud() {
    const link = this.channel!
    this.box('核对进度', '<p>正在读取云存档…</p>', true)
    this.remote = await link.read()
    switch (compareProgress(this.profile, this.remote, link.base)) {
      case 'new':
      case 'upload':
        return this.useProgress(this.profile, true)
      case 'restore':
        return this.useProgress(this.remote!, false)
      case 'same':
        return this.useProgress(this.profile, false)
      case 'conflict':
        link.waitForChoice()
        return this.box(
          '选择要保留的进度',
          '<p>本机 · ' +
            describe(this.profile) +
            '</p><p>云端 · ' +
            (this.remote ? describe(this.remote) : '未找到此前的存档') +
            '</p><p>确定后将使用所选进度覆盖另一份，水晶与战报不会相加。</p>' +
            (this.remote ? btn('保留云端，替换本机', 'cloudRestore', 'blue') : '') +
            btn('保留本机，写入云端', 'cloudKeep', 'danger') +
            btn('暂不处理', 'cloudLater'),
          true,
        )
    }
  }
  private async runCloud(command: string) {
    if (this.connecting || !this.ready?.()) return
    this.connecting = true
    this.busy = true
    const link = this.channel!
    try {
      switch (command) {
        case 'cloudBoot':
        case 'cloudImport': {
          if (!this.profile.rev) {
            const legacy = await openStore()
            try {
              const old = await legacy.legacy(this.storageName, command === 'cloudImport')
              if (old && command === 'cloudBoot')
                return this.box(
                  '发现旧版本机进度',
                  '<p>' +
                    describe(old) +
                    '</p><p>如果这是你的进度，可以复制到当前账号，再核对云端。原始存档仍保留在本机。</p>' +
                    btn('复制我的进度', 'cloudImport', 'blue') +
                    btn('不导入，查看云端', 'cloudCheck') +
                    btn('导出旧版战报', 'exportLegacy'),
                  true,
                )
              if (old) await this.change(old)
            } finally {
              legacy.close()
            }
          }
          await this.resolveCloud()
          break
        }
        case 'cloudCheck':
          await this.resolveCloud()
          break
        case 'cloudRestore':
          await this.useProgress(this.remote!, false)
          break
        case 'cloudLater':
          this.openProfile()
          break
        case 'cloudKeep':
          await this.useProgress(this.profile, true)
          break
        case 'cloudPanel':
          this.panel()
          break
        case 'cloudInfo':
          this.box(
            this.profile.study ? '详细试玩分享已开启' : '开启详细试玩分享',
            sharingDetails + (this.profile.study
              ? btn('停止分享并清除附加记录', 'cloudStop')
              : btn('同意并开启', 'cloudShare', 'blue')),
          )
          break
        case 'cloudDisable':
          await link.pause()
          await this.change({ ...this.profile, sync: false })
          this.status = '仅存本机'
          this.openProfile()
          break
        case 'cloudShare':
        case 'cloudStop':
          await this.setSharing(command === 'cloudShare')
          break
      }
    } catch {
      link.fail('仅本机保存，待重试')
      if (this.ready?.())
        this.box(
          '存档未同步',
          '<p>未能安全核对两份进度，已停止云端写入。可以继续使用本机进度，稍后在主菜单设置中重试。</p>' +
            btn('重新核对', 'cloudCheck', 'blue') +
            btn('先用本机进度', 'cloudLater'),
          true,
        )
    } finally {
      this.connecting = false
      if (this.ready?.()) this.busy = false
    }
  }
}
