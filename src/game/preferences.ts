import { btn } from './icons.ts'
import { fullscreenButton } from './viewport.ts'
import type { Client } from './client.ts'

export function preferences(opt: Client['options']) {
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
    </section></div><div class="preference-foot">${fullscreenButton()}<small>自动保存</small></div>`
}
