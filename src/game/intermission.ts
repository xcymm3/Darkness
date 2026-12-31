import type { Battle } from './battle.ts'
import { clockText, heart } from './battle-hud.ts'
import { chronicleIcon, chronicleSeal } from './chronicle-art.ts'
import { watchers, fallenLeaves, rule } from './folio.ts'
import { roman } from './growth.ts'
import { btn, gem } from './icons.ts'
import { departureHealth, maxHealth, skill, stageName, waveLimit, type Run } from './state.ts'
import { waveTitle } from './waves.ts'

// Small, solid cuts keep their silhouettes even at the smallest landscape size.
const cuts = {
  play: 'M5 2L22 12L5 22L7 12Z',
  back: 'M11 2L1 12L11 22L10 15Q20 14 23 20Q22 8 10 9Z',
  settings: 'M10 1H14L15 4L18 5L21 4L23 8L20 11V13L23 16L21 20L17 19L15 20L14 23H10L9 20L6 19L3 20L1 16L4 13V11L1 8L3 4L6 5L9 4ZM7 12A5 5 0 1 0 17 12A5 5 0 1 0 7 12M12 8L13 11L16 12L13 13L12 16L11 13L8 12L11 11Z',
  help: 'M1 4Q6 3 11 6V21Q6 18 1 19ZM13 6Q18 3 23 4V19Q18 18 13 21ZM16 9V16L18 14L20 16V8ZM3 8L9 10V9L3 7ZM3 12L9 14V13L3 11Z',
  home: 'M2 21L4 18V9L12 1L20 9V18L22 21H14V15L12 12L10 15V21ZM12 5L11 8L8 9L11 10L12 12L13 10L16 9L13 8Z',
  settle: 'M4 2H7V3L22 6L17 10L21 15L7 13V22H3L4 18ZM12 6L11 9L9 10L12 11L13 13L14 10L16 9L13 8Z',
  export: 'M10 1H14V11L20 9L12 18L4 9L10 11ZM2 15H5V20H19V15H22V23H2Z',
  sound: 'M1 9H6L13 3V21L6 15H1ZM15 7Q22 12 15 17V14Q18 12 15 10ZM18 3Q29 12 18 21V18Q25 12 18 6Z',
  vision: 'M0 12Q12-4 24 12Q12 28 0 12ZM6 12A6 6 0 1 0 18 12A6 6 0 1 0 6 12M12 7L13 11L17 12L13 13L12 17L11 13L7 12L11 11Z',
  save: 'M12 0L16 6L12 5L5 12L12 20L19 13L20 9L23 12L12 24L1 12ZM8 11L12 13L22 3L12 17Z',
  tip: 'M5 2L19 12L5 22L12 12Z',
}
export const cut = (key: keyof typeof cuts) =>
  `<svg class="ink-cut" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="${cuts[key]}"/></svg>`

export function nightBook(title: string, cover: string, primary: string, page: string, settings = false) {
  return `${watchers}${fallenLeaves}<section class="chronicle night-book ${settings ? 'preferences' : 'intermission'}">
    <div class="book-cover">${chronicleSeal(settings ? '设置' : '暂停')}<h1>${title}</h1>${rule}${cover}</div>
    <div class="book-right">${page}</div>${primary}
  </section>`
}

export function pauseBook(s: Run, battle: Battle | null, guide: boolean, developer: string) {
  const wave = s.done + 1
  const hp = battle?.hp ?? departureHealth(s)
  const max = battle?.maxHP ?? maxHealth(s)
  const stat = (icon: string, label: string, value: string | number) =>
    `<div>${icon}${label}<strong>${value}</strong></div>`
  const stats = `<div class="book-stats">
    ${stat(heart, battle ? '当前生命' : '出战生命', `<span${hp < max * .3 ? ' class="low"' : ''}>${Math.ceil(hp)}</span><small> / ${max}</small>`)}
    ${battle ? stat(chronicleIcon('time'), '已战斗', clockText(battle.time)) : stat(chronicleIcon('waves'), '已守住', s.done)}
    ${battle ? stat(chronicleIcon('kills'), '本波击杀', battle.report.kills + battle.report.children) : stat(chronicleIcon('gear'), '装备', s.owned.length + ' / 6')}
    ${stat(chronicleIcon('gold'), '持有金币', s.gold)}
  </div>`
  const team = s.slots.map(g => g
    ? `<span class="q${g.quality}" aria-label="${skill(g)} ${roman(g.l)}">${gem(g, 'rest-gem')}<b>${roman(g.l)}</b></span>`
    : '<span class="unfilled" aria-label="空槽"></span>').join('')
  const entry = (key: string, icon: string, text: string, hint = '') =>
    btn(`${icon}<span>${text}</span>${hint ? `<small>${hint}</small>` : ''}${cut('tip')}`, key, 'rest-link')
  const items = [
    !guide && !battle && s.phase === 'prep' ? `<div class="rest-pair">${entry('party', chronicleIcon('gear'), '角色')}${entry('records', cut('help'), '记录')}</div>` : '',
    ...(!guide ? [entry('settings', cut('settings'), '设置'), entry('help', cut('help'), '玩法说明')] : []),
    entry(guide ? 'lessonExit' : 'home', cut('home'), '回到庭园', battle ? '可从本波起点续玩' : '保留本局进度'),
    !guide && developer ? entry('dev', chronicleIcon('star'), developer) : '',
    entry('settle', cut('settle'), '结束本局并结算'),
  ].join('')
  return nightBook(
    battle ? '战斗暂停' : '本局菜单',
    `<b>第 ${wave} / ${waveLimit(s)} 波</b><span>${waveTitle(wave, guide)}</span><small>${stageName(s)}</small>`,
    btn(cut(battle ? 'play' : 'back') + (guide ? '继续序章' : battle ? '继续游戏' : '返回'), guide || battle ? 'continue' : 'ok', 'book-exit'),
    `${stats}<div class="rest-party" aria-label="出战元素">${team}</div>
     ${guide ? '<p class="rest-note">序章前三波有操作引导，生命最低保留 1 点。</p>' : ''}
     <div class="rest-actions">${items}</div>`,
  )
}
