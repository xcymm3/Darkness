import { legacyReports } from './legacy-reports.ts'
import { btn } from './icons.ts'
import { cut, nightBook } from './intermission.ts'
import { fullscreenButton } from './viewport.ts'
import type { Client } from './client.ts'

export function preferences(opt: Client['options'], showExport = true, performanceReport = '') {
  const slider = (key: 'music' | 'effects' | 'skillOpacity', name: string) =>
    `<label class="dusk-level"><span>${name}</span><input type="range" min="0" max="100" data-level="${key}" value="${opt[key]}" style="--amount:${opt[key]}%"><output>${opt[key]}%</output></label>`
  const toggle = (key: string, label: string, value: boolean) =>
    `<button type="button" class="preference-toggle" role="switch" aria-label="${label}" aria-checked="${value}" data-do="${key}">${label}<i aria-hidden="true">${value ? '开' : '关'}</i></button>`
  const select = (name: string, key: 'scale' | 'speed' | 'hand', choices: string[]) =>
    `<div class="preference-row" role="group" aria-label="${name}"><span>${name}</span>${choices.map((label, i) => {
      const v = key === 'speed' ? i * 2 : i
      return `<button type="button" data-do="${key} ${v}" aria-pressed="${opt[key] === v}">${label}</button>`
    }).join('')}</div>`
  const section = (icon: 'sound' | 'vision', title: string, control: string) =>
    `<div class="rest-heading"><h3>${cut(icon)}${title}</h3>${control}</div>`
  return nightBook('设置',
    `<div class="preference-foot">
       <small class="rest-saved">${cut('save')}更改自动保存</small>
       ${fullscreenButton()}${showExport ? btn(cut('export') + '导出旧版战报', 'exportLegacy') : ''}
     </div>`,
    btn(cut('back') + '返回', 'close', 'book-exit cancel'),
    `<div class="preference-list">
      ${section('sound', '声音', toggle('sound', '静音', opt.silent))}
      ${slider('music', '背景音乐')}
      ${slider('effects', '游戏音效')}
      ${section('vision', '画面与操作', toggle('numbers', '伤害数字', opt.damageNumbers))}
      ${slider('skillOpacity', '己方特效')}
      ${select('动效', 'speed', ['标准', '减少动效'])}
      ${select('字号', 'scale', ['100%', '125%', '150%'])}
      ${select('浮动摇杆', 'hand', ['左半屏', '右半屏'])}
      <div class="rest-guard">${toggle('protectFeed', '吞噬保护', opt.protectFeed)}
        <p>元素或词条达到稀有，或材料已培养时，吞噬前需确认。</p>
      </div>
      ${performanceReport ? `<details class="draw-report"><summary>战斗性能 · 仅本机</summary>
        <p>${performanceReport}</p><small>最近一次约 2 秒的战斗采样。提交绘制不含 GPU 执行时间。</small></details>` : ''}
    </div>`, true)
}

export function clearLegacyExport(dialog: HTMLDialogElement) {
  const panel = dialog.querySelector('.legacy-export')
  const url = panel?.querySelector('a')?.href
  if (url) URL.revokeObjectURL(url)
  panel?.remove()
}

// Keep the original dialog (including an outstanding cloud choice) intact.
export async function showLegacyExport(dialog: HTMLDialogElement, owner: string) {
  clearLegacyExport(dialog)
  const panel = document.createElement('section')
  panel.className = 'legacy-export'
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  status.textContent = '正在读取本机旧版战报…'
  panel.append(status)
  const page = dialog.querySelector('.preferences .book-right')
  if (page) {
    const back = document.createElement('button')
    back.type = 'button'
    back.dataset.do = 'settings'
    back.textContent = '返回设置'
    panel.prepend(back)
    page.append(panel)
    back.focus({ preventScroll: true })
  } else dialog.append(panel)
  const reveal = () => panel.scrollIntoView({ block: 'nearest' })
  reveal()
  try {
    const data = await legacyReports(owner)
    if (!panel.isConnected) return
    if (!data) {
      status.textContent = '本机未找到旧版战报。请在原电脑、原浏览器配置和原游戏入口重试。'
      return
    }
    status.textContent = '找到 ' + data.reports.length + ' 局战报。' +
      (data.skipped ? '已跳过 ' + data.skipped + ' 条异常记录。' : '') +
      '仅导出战报，不导入进度，不写入云端。'
    const json = JSON.stringify(data, null, 2)
    const download = document.createElement('a')
    download.download = 'Darkness-旧版战报-' + data.exportedAt.slice(0, 10) + '.json'
    download.href = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }))
    download.textContent = '下载 JSON'
    const copy = document.createElement('button')
    copy.type = 'button'
    copy.textContent = '复制 JSON'
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(json)
        status.textContent = '已复制 ' + data.reports.length + ' 局战报，可粘贴到文本文件中。'
      } catch {
        if (!panel.isConnected) return
        const text = panel.querySelector('textarea') ?? document.createElement('textarea')
        text.readOnly = true
        text.setAttribute('aria-label', '旧版战报 JSON')
        text.value = json
        panel.append(text)
        status.textContent = '浏览器限制了复制，请手动复制下方已选中的内容。'
        text.focus()
        text.select()
        reveal()
      }
    }
    panel.append(download, copy)
  } catch (error) {
    status.textContent = error instanceof Error && !(error instanceof DOMException)
      ? error.message : '无法读取本机战报，请检查浏览器的存储权限后重试。'
  } finally {
    if (panel.isConnected) reveal()
  }
}
