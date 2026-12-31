import { guardPerCore, vulnerability } from './empress.ts'
import { traitGems } from './trait-marks.ts'
import type { Battle } from './battle.ts'
import { btn, gem } from './icons.ts'
import { starCoin } from './coins.ts'
import { waveLimit, skill } from './state.ts'
import { waveTitle } from './waves.ts'

// Fixed contours are drawn once. Health, cooldowns and the boss bar change
// independently of the ink around them, even when a frame is skipped.
const fork = '<path d="M42 17Q20 19 16 35L5 28 12 37 0 36 8 40 1 42 17 42 27 49 21 57 34 53 24 48 21 41 50 38 23 36 29 28 18 33 26 23 35 21 21 24 23 16 34 9 31 15 41 11 25 19 25 0 21 11 18 5 20 22 15 26 4 17 9 26 16 29Z"/>'
const star = '<path fill="currentColor" d="M0-9 1.6-1.7 8 0 1.6 1.8 0 9-1.8 1.6-8 0-1.7-1.6Z"/>'
export const heart = '<svg class="life-heart" aria-hidden="true" viewBox="0 0 32 30"><path fill="currentColor" d="M16 28 3 15C-5 4 9-5 16 5 25-5 37 5 29 15Z"/></svg>'
const thorns = `<svg aria-hidden="true" class="thorns" viewBox="0 0 380 72" fill="currentColor" preserveAspectRatio="none">
<path fill="none" stroke="currentColor" stroke-width="3.5" d="M29 43Q23 17 52 14L233 13 274 14 323 13Q359 12 352 43Q346 68 313 64L98 65 90 64 55 65Q34 63 29 43Z"/>
<path d="M31 32 35 21 44 16 62 12 116 15 63 15 102 17 51 15 41 20ZM181 12 269 10 237 13 328 14 306 17 226 14ZM49 61 132 65 121 67 61 65ZM254 65 343 59 325 66Z"/>
${fork}<g transform="translate(380 0) scale(-1 1)">${fork}</g></svg>`
const lunar = `<svg class="lunar" aria-hidden="true" viewBox="-84 -16 168 32" fill="currentColor">
<circle r="12.4"/><path d="M-30-9A9 9 0 1 0-30 9Q-42 0-30-9ZM30-9A9 9 0 1 1 30 9Q42 0 30-9ZM-67-6A6 6 0 1 0-67 6Q-76 1-67-6ZM67-6A6 6 0 1 1 67 6Q76 1 67-6Z"/></svg>`
const underline = `<svg class="sky-line" viewBox="0 0 440 38" fill="currentColor" preserveAspectRatio="none" aria-hidden="true">
<path d="M21 20Q36 27 63 27L227 28 207 27 367 27Q408 27 419 19Q412 27 382 30L305 31 320 30 93 31 66 30Q34 30 21 20Z"/>
<g transform="translate(12 13) scale(1.3 1.47)">${star}</g><g transform="translate(428 13) scale(1.3 1.47)">${star}</g></svg>`
const rim = `<svg aria-hidden="true" viewBox="-56 -56 112 112" class="orbit-rim" fill="none">
<path d="M-46 0Q-45-33-17-43C5-51 34-42 43-17Q49 3 40 22C31 40 9 50-13 44Q-44 35-46 0Z" stroke="currentColor" stroke-width="3"/>
<path fill="currentColor" d="M-42-15Q-28-44-9-46L-19-44-15-43-26-38ZM-47 3-43 13-45 9-36 26-44 15ZM11 44 32 32 20 42ZM40-15 47-3 45-12 35-28Z"/>
<g transform="translate(0 -46)">${star}</g><g transform="translate(0 46)">${star}</g><g transform="translate(-46 0)">${star}</g><g transform="translate(46 0)">${star}</g>
</svg>`
const pause = btn(rim + '<svg class="pause-mark" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M3 3H14L12 5V27L14 29H3L5 27V5ZM18 3H29L27 5V27L29 29H18L20 27V5Z"/></svg>', 'pause', 'pause', false, '暂停')

export function battleField(b: Battle, west: boolean) {
  const slots = b.builds.map((build) => {
    const g = build?.g
    if (!g) return `<div class="empty-slot" data-id="0" aria-label="空槽">${rim}</div>`
    return `<div class="q${g.quality}" data-id="${g.id}" aria-label="${skill(g)}">${rim}${gem(g, 'insignia')}${traitGems(g)}<b></b></div>`
  }).join('')
  return `<section class="field${b.boss ? ' boss-fight' : ''}" id="world">
    <canvas id="stage"></canvas>
    <div class="sky-clock">${lunar}<div class="reading"><span class="waveTitle"></span><svg class="north-star" viewBox="-9 -9 18 18" aria-hidden="true">${star}</svg><time class="timer"></time></div>${underline}<div class="royal-health"></div><span class="cast"></span></div>
    <div class="spoils">${starCoin}<span class="bank"></span><small class="bonus"></small></div>
    ${pause}
    <div class="battle-status${west ? ' west' : ''}">
      <div class="vital">${thorns}${heart}<span class="health"></span><span class="siphon"></span></div>
      <div class="slotsHud">${slots}</div>
    </div>
    <div id="stick" hidden><i></i></div>
  </section>`
}

export function clockText(seconds: number) {
  const t = Math.max(0, Math.floor(seconds))
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}

export function battleReadout(b: Battle, lesson: boolean) {
  const boss = b.boss
  const life = Math.max(0, Math.min(100, (100 * b.hp) / b.maxHP))
  const q = b.queen
  const remaining = boss ? boss.hp - (q?.remainingFloor ?? 0) : 0
  const percent = boss ? Math.max(0, (100 * remaining) / (q?.barSize ?? boss.max)) : 0
  const cast = boss?.warn?.cast ?? boss?.warn?.kind ?? b.fields[0]?.name
  const title = b.omens.title
  const ritual = b.ritual
  const phase = q ? ['',' Ⅰ',' Ⅱ',' Ⅲ'][q.phase] : ''
  const queenHint = !q ? ''
    : b.time < q.lockedUntil ? (q.phase === 2 ? '四核护佑 · 召唤十二卫' : '碎翼加冕 · 召唤十六卫')
    : q.alive ? (cast ?? '靠近星核') + ' · 减伤 ' + Math.round(q.alive * guardPerCore * 100) + '%'
    : q.exposedUntil > b.time ? '星核尽碎 · 易伤 ' + Math.round(vulnerability * 100) + '%'
    : cast ? cast + (ritual ? ' · 星门敕令' : '') : ritual ? '星门敕令' : ''
  const call = q ? queenHint : ritual
    ? ritual.name + ' · 踏入法阵封印 ' +
      ritual.gates.filter((gate) => gate.sealedAt !== undefined).length + '/' + ritual.gates.length
    : ''
  return {
    health: Math.ceil(Math.max(0, b.hp)) + ' / ' + b.maxHP,
    siphon: b.siphon && b.time - b.siphon.time < 0.65 ? '+' + Number(b.siphon.amount.toFixed(2)) : b.barrier ? `护盾 ${Math.ceil(b.barrier)}` : b.frenzy ? "嗜血" : '',
    life,
    lowLife: !b.over && life < 30,
    wave: boss ? b.bossName + phase + ' ' + Math.ceil(percent) + '%' : (lesson ? '序章 ' : '第 ') + b.wave + ' / ' + waveLimit(b.run) + ' 波',
    timer: boss && lesson ? '击败首领' : clockText(boss ? b.time : Math.ceil(b.duration - b.time)),
    bank: String(b.run.gold),
    bonus: b.run.carry ? '×2 · ' + b.run.carry : '',
    detail: call || (title ? '永夜异象 · ' + title
      : boss ? cast || (lesson ? '移出红色预警' : q?.phase === 3 ? '永夜终曲' : b.second ? '蚀' : '望')
      : lesson ? waveTitle(b.wave,true) + ' · 击败 ' + b.report.kills : ''),
    percent,
  }
}

// Bind only on entering the field. No querySelector or SVG replacement in the frame loop.
export function bindReadout(field: HTMLElement, lesson: boolean) {
  const get = (name: string) => field.querySelector<HTMLElement>('.' + name)!
  const vital = get('vital'), health = get('health'), bank = get('bank'), bonus = get('bonus')
  const wave = get('waveTitle'), timer = get('timer'), cast = get('cast'), healthBar = get('royal-health')
  const spoils = get('spoils'), siphon = get('siphon')
  let receiving = false
  const status = get('battle-status'), slots = get('slotsHud')
  const cooldowns = [...slots.children].map((node) => node.querySelector('b'))
  const set = (node: Element, value: string) => {
    if (node.textContent !== value) node.textContent = value
  }
  return (b: Battle) => {
    const v = battleReadout(b, lesson)
    set(health, v.health)
    set(siphon, v.siphon)
    set(bank, v.bank)
    set(bonus, v.bonus)
    // Use the same batched pickup pulse as the field. Opening funds have no
    // pulse, and a chest can update the number without restarting the spring.
    const age = b.collection ? b.time - b.collection.pulse : -1
    if (age >= 0 && age < .24) {
      const t = age / .24
      const lift = 1.55 * Math.sin(2 * Math.PI * (t + .05)) * (1 - t) ** 2
      spoils.style.setProperty('--receipt', lift.toFixed(3))
      receiving = true
    } else if (receiving) {
      spoils.style.removeProperty('--receipt')
      receiving = false
    }
    set(wave, v.wave)
    set(timer, v.timer)
    set(cast, v.detail)
    cast.classList.toggle('nightfall', !b.ritual && !!b.omens.title)
    cast.classList.toggle('sealing', !b.queen && !!b.ritual)
    if (vital.style.getPropertyValue('--life') !== v.life + '%') vital.style.setProperty('--life', v.life + '%')
    field.classList.toggle('low-life', v.lowLife)
    vital.classList.toggle('full', v.life === 100)
    if (b.boss) {
      field.classList.toggle('eclipsed', b.second)
      healthBar.style.setProperty('--remaining', v.percent + '%')
    }
    cooldowns.forEach((el, i) => {
      if (el) set(el, b.cool[i]! > b.time ? (b.cool[i]! - b.time).toFixed(1) : '')
    })
    status.classList.toggle('fade', b.player.y - b.cam.y > 260)
  }
}
