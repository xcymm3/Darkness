import { gears, boosts, stageName, waveLimit, retiredBoosts, type Report } from './state.ts'
import { schools } from './growth.ts'
import { livingIcon } from './living-icons.ts'
import { btn } from './icons.ts'
import { inkGear } from './ink-gear.ts'
import { retiredGear } from './save.ts'
import { tarotInk } from './ink-tarot.ts'
import { waveIncome } from './station.ts'
import { watchers, fallenLeaves, rule } from './folio.ts'
import { chronicleSeal, chronicleIcon as mark } from './chronicle-art.ts'

export type ReportTab = 'summary' | 'waves' | 'loadout' | number
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const format = (value: number) => Math.round(value).toLocaleString('zh-CN')
const pad = (value: number) => String(value).padStart(2, '0')
function duration(seconds: number) {
  const t = Math.round(seconds)
  return pad(Math.floor(t / 60)) + ':' + pad(t % 60)
}
function date(at: number) {
  const d = new Date(at)
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}　${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// The stored skill survives swaps, feeding and a later evolution of the same gem.
const spells = new Map<string, { t: number; key: string }>()
schools.forEach((school, t) => school.forEach(({base, paths}, q) => {
  ;[base, ...paths].forEach(({name}, i) => {
    const n = q * 3 + i
    spells.set(name, { t, key: n ? 'spell-' + (12 * t + n) : 'gem' + t })
  })
}))
function spell(slot = '空槽') {
  const name = slot.replace(/ #\d+$/, '')
  const item = spells.get(name)
  const icon = item ? `<svg aria-hidden="true" viewBox="0 0 64 64">${livingIcon(item.t, item.key)}</svg>` : mark('star')
  return `<span class="chronicle-spell${item ? '' : ' unknown'}">${icon}</span>`
}

export function damageBySkill(r: Report, boss = false) {
  type Part = { wave: number; slot: string; value: number }
  const groups = new Map<string, { name: string; damage: number; parts: Part[] }>()
  for (const w of r.waves) {
    const damage = boss ? w.boss : w.damage
    w.slots.forEach((slot, i) => {
      const value = damage[i] ?? 0
      if (value <= 0 || !Number.isFinite(value)) return
      const name = slot.replace(/ #\d+$/, '')
      const row = groups.get(name) ?? { name, damage: 0, parts: [] as Part[] }
      row.damage += value
      row.parts.push({ wave: w.wave, slot, value })
      groups.set(name, row)
    })
  }
  return [...groups.values()].sort((a,b) => b.damage - a.damage)
}

function skillBreakdown(r: Report, boss: boolean, i: number) {
  const item = damageBySkill(r, boss)[i]
  if (!item) return overview(r, boss)
  const peak = Math.max(1, ...item.parts.map(p => p.value))
  return `<div class="book-chapter">
    <h2>${btn('‹ 元素贡献', 'summary')} <strong>${safe(item.name)}</strong> ${boss ? '首领' : '全局'}　${format(item.damage)}</h2>
    <div class="book-scroll" tabindex="0">${item.parts.map(({ wave, slot, value }) =>
      `<div class="book-line book-slot">
        <small>第 ${wave} 波</small>${spell(slot)}<span>${safe(slot)}</span>
        <i class="book-gauge">${fill(value, peak)}</i>
        <strong>${format(value)}</strong>
      </div>`).join('')}</div></div>`
}

function waveList(r: Report) {
  return `<div class="book-chapter">
    <h2>波次明细 <small>共 ${r.waves.length} 波</small></h2>
    <div class="book-scroll" tabindex="0">${r.waves.map(w => {
      const { reward } = waveIncome(w, r.mode)
      return `<div class="book-line book-wave">
        <strong>第 ${w.wave} 波</strong>
        <span>${mark('time')}作战 ${w.time.toFixed(1)}s</span>
        <span>${mark('kills')}击杀 ${w.kills + (w.children ?? 0)}</span>
        <span>${mark('boxes')}宝箱 ${w.boxes}</span>
        <span>${mark('gold')}金币 +${w.income}</span>
        <span>战备 ${Math.round(w.prepMs / 1000)}s</span><span>抽取 ${w.spins}</span>
        <span>吞噬 ${w.fusions}</span><span>遗落 ${w.missed ?? 0}</span>
        ${reward ? '<small>含' + reward + '</small>' : ''}
      </div>`
    }).join('') || '尚无波次'}</div>
  </div>`
}

function loadout(r: Report) {
  const slots = r.waves.at(-1)?.slots ?? []
  return `<div class="book-chapter">
    <h2>最终构筑 ${r.lost ? '<small>溢出损失 ' + r.lost + ' 枚</small>' : ''}</h2>
    <div class="book-scroll book-items" tabindex="0">
      <h3>末波上阵</h3>
      <div>${slots.map(slot => `<span>${spell(slot)}${safe(slot)}</span>`).join('') || '未进入战斗'}</div>
      <h3>装备 · ${r.gear.length}</h3>
      <div>${r.gear.map(({id}) => Object.hasOwn(gears, id)
          ? `<span data-gear="${id}" tabindex="0">${inkGear(id)}${gears[id]!.name}</span>`
          : '<span>' + (retiredGear.get(id) ?? '旧版装备') + '</span>').join('') || '无'}</div>
      <h3>塔罗强化 · ${r.cards.length}</h3>
      <div>${r.cards.map((id, i) => {
        const name = r.cardNames?.[i] ?? boosts[id]?.name ?? retiredBoosts[id] ?? '旧版强化'
        return `<span>${Object.hasOwn(boosts, id) ? tarotInk(id) : mark('star')}${safe(name)}</span>`
      }).join('') || '无'}</div>
    </div>
  </div>`
}
const fill = (value: number, total: number) => `<i style="width:${total ? 100 * value / total : 0}%"></i>`

function overview(r: Report, boss: boolean) {
  const damage = damageBySkill(r, boss)
  const total = sum(damage.map(row => row.damage))
  const stat = (key: 'time' | 'kills' | 'boxes' | 'income', name: string) => {
    const value = sum(r.waves.map(w => w[key] + (key === 'kills' ? (w.children ?? 0) : 0)))
    return `<div>${mark(key === 'income' ? 'gold' : key)}${name}<strong>${key === 'time' ? duration(value) : format(value)}</strong></div>`
  }
  return `<div class="book-chapter book-overview">
    <div class="book-stats">${stat('time','战斗用时')}${stat('kills','击杀')}${stat('boxes','宝箱')}${stat('income','金币收入')}</div>
    <h2>${boss ? '首领伤害' : '全局伤害'} <strong>${format(total)}</strong>
      ${btn('⇄　' + (boss ? '全局伤害' : '首领伤害'), 'toggle')}
    </h2>
    <div class="book-scroll book-ranking">${damage.slice(0, 5).map(({ damage: n, name: slot }, i) => {
      const percent = total ? (100 * n / total).toFixed(1) : '0.0'
      return btn(`${spell(slot)}
        <span class="book-name"><small>${pad(i+1)}</small>${safe(slot)}<strong>${format(n)}</strong></span>
        <i class="book-gauge">${fill(n, total)}</i>
        <span class="book-percent">${percent}%</span>›`, 'slotReport ' + i, 'book-damage')
    }).join('') || '<p>暂无伤害记录</p>'}</div>
    <small>伤害前五 · 同名技能合计，包含已换下的元素 · 点按查看逐波贡献</small>
  </div>`
}

const backdrop = watchers + fallenLeaves
export function resultsPage(r: Report, boss: boolean, tab: ReportTab, archived: boolean) {
  const cause = r.end === '阵亡' ? `<small>第 ${r.done+1} 波 · ${r.withdrawn ? '主动结束' : safe(r.waves.at(-1)?.cause || '阵亡')}</small>` : ''
  const nav = (key: ReportTab, icon: 'damage' | 'waves' | 'gear', label: string) =>
    btn(mark(icon) + label, String(key), (typeof tab === 'number' ? 'summary' : tab) === key ? 'selected' : '')
  const chapter = typeof tab === 'number' ? skillBreakdown(r, boss, tab)
    : tab === 'waves' ? waveList(r) : tab === 'loadout' ? loadout(r) : overview(r, boss)
  return `${backdrop}<section class="chronicle">
    <div class="book-cover">
      ${chronicleSeal(r.end)}
      <h1>${r.end}</h1>${rule}
      <b>${stageName(r)}</b>
      <span>守住 ${r.done} / ${waveLimit(r)} 波</span>
      ${cause}
      <strong>${mark('crystal')}水晶 +${r.reward}</strong>
      ${r.first ? '<small>含首次通关 +50</small>' : ''}
      <div class="book-extras">${btn('排行榜', 'leaderboard')}${r.unlocked?.length ? btn('成就 +' + r.unlocked.length, 'rewards') : ''}</div>
    </div>
    <div class="book-right">
      <nav>${nav('summary','damage','战斗总览')}${nav('waves','waves','波次明细')}${nav('loadout','gear','最终构筑')}</nav>
      ${chapter}
    </div>
    ${btn(archived ? '返回战报' : '回到庭园', 'back', 'book-exit')}
  </section>`
}

export function historyPage(reports: Report[], page = 0) {
  const start = page * 5
  const pages = Math.ceil(reports.length / 5)
  const wins = reports.filter(r => r.end === '胜利').length
  const cleared = sum(reports.map(r => r.done))
  return `${backdrop}<section class="chronicle">
    <div class="book-cover">
      ${chronicleSeal('记录')}<h1>历次战报</h1>${rule}
      <b>${reports.length ? '最近 ' + reports.length + ' 局　' + wins + ' 胜' : '尚无对局'}</b>
      <span>累计守住 ${cleared} 波</span>
    </div>
    <div class="book-right">
      <div class="book-chapter book-index">
        <h2>最近十局 <small>点按一局查看战报</small></h2>
        <div class="book-scroll">${reports.slice(start, start + 5).map((r, i) =>
          btn(`<b class="outcome-${r.end}">${r.end}</b>
            <span>${stageName(r)}<small>${date(r.at)}</small></span>
            <span class="book-party" aria-hidden="true">${r.waves.at(-1)?.slots.map(spell).join('') ?? '—'}</span>
            <span>${mark('waves')}${r.done} / ${waveLimit(r)} 波</span>
            <span>${mark('crystal')}+${r.reward}</span>›`, 'report ' + (start + i), 'book-run')).join('') ||
          '<p>暂无战报<br><small>完成第一局后在这里回看。</small></p>'}
        </div>
        ${pages > 1 ? `<div class="book-pages">
          ${btn('‹　上一页', 'history ' + (page - 1), '', page === 0)}
          <strong>${page+1} / ${pages}</strong>
          ${btn('下一页　›', 'history ' + (page + 1), '', page + 1 === pages)}
        </div>` : ''}
      </div>
    </div>
    ${btn('返回选关', 'selection', 'book-exit')}
  </section>`
}
