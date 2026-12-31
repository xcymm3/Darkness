import { legacyReports } from './legacy-reports.ts'
import { btn } from './icons.ts'
import { fullscreenButton } from './viewport.ts'
import type { Client } from './client.ts'

export function preferences(opt: Client['options'], showExport = true) {
  const slider = (key: 'music' | 'effects' | 'skillOpacity', name: string) =>
    `<label class="dusk-level"><span>${name}</span><input type="range" min="0" max="100" data-level="${key}" value="${opt[key]}"><output>${opt[key]}%</output></label>`
  const toggle = (key: string, label: string, value: boolean) =>
    `<button type="button" class="preference-toggle" role="switch" aria-checked="${value}" data-do="${key}">${label}<i>${value ? '开' : '关'}</i></button>`
  const select = (name: string, key: 'scale'|'speed'|'hand', choices: string[]) =>
    `<div class="preference-row"><span>${name}</span>${choices.map((label,i) => {
      const v = key === 'speed' ? i * 2 : i
      return btn(label, key+' '+v, v === opt[key] ? 'chosen' : '')
    }).join('')}</div>`
  return `<div class="preferences">
    <section><h3>画面与操作</h3>
      ${select('浮动摇杆','hand',['左半屏','右半屏'])}
      ${select('动效','speed',['标准','减少动效'])}
      ${select('字号','scale',['100%','125%','150%'])}
      ${slider('skillOpacity','己方特效')}
      ${toggle('numbers','伤害数字',opt.damageNumbers)}
    </section>
    <section><h3>声音与战备</h3>
      ${slider('music','背景音乐')}
      ${slider('effects','游戏音效')}
      ${toggle('sound','静音',opt.silent)}
      ${toggle('protectFeed','吞噬保护',opt.protectFeed)}
      <p>开启后，吞噬稀有及以上元素、带稀有及以上词条或已培养的材料时先确认。</p>
    </section></div><div class="preference-foot">${fullscreenButton()}${showExport ? btn('导出旧版战报', 'exportLegacy') : ''}<small>自动保存</small></div>`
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
  dialog.append(panel)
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
