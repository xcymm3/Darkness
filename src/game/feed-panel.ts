import { feedPreview } from './feeding.ts'
import { MAX_TRAITS, roman, lossXP, progress, rarities } from './growth.ts'
import { btn, gem } from './icons.ts'
import { terms } from './pages.ts'
import { materialGain, check, fill, type FillGoal } from './prep.ts'
import { find, label, type Run } from './state.ts'

export function fillPanel(s: Run) {
  const base = s.feeding && find(s, s.feeding.base)
  check(base)
  const option = (goal: FillGoal, name: string) => {
    const ids = fill(s, base, [], goal)
    const preview = ids.length ? feedPreview(s, ids) : undefined
    const next = preview?.result ?? base
    return btn(
      `<strong>${name}</strong><b>${ids.length} 枚<small> · +${preview?.gain ?? 0} 经验</small></b><span>${roman(next.l)} · ${progress(next)}</span>`,
      'selectFeed ' + goal,
      'feed-target',
      !ids.length,
    )
  }
  return `<section class="feed-panel">
    <div class="feed-owner q${base.quality}">${gem(base)}<strong>${label(base)}</strong><span>${progress(base)}</span></div>
    <div class="feed-goals">${option('next', '下一级')}${base.l < 4 ? option('max', '升至 Ⅳ级') : ''}${option('all', '全部安全材料')}</div>
    <p>只选仓库里未锁定的一级零经验元素，元素和词条均须为普通。预览经验已包含饲料加成，确认后才会吞噬。</p>
  </section>`
}

export function feedPanel(s: Run) {
  const { base, parts, review, result, gain, bonus, extra, loss, progress: after } = feedPreview(s, s.feeding?.parts ?? [])
  const bonusNote = bonus ? `<em>（含饲料 +${bonus}）</em>` : ''
  const lossNote = loss ? ` · 损耗 ${loss} 经验` : ''
  const choices = Math.max(0, Math.min(result.l, base.l + MAX_TRAITS - base.aff.length) - Math.max(2, base.l))
  const upgrades = [
    base.l < 2 && result.l >= 2 ? 'Ⅱ级 选择进化方向并新增一条词条。' : '',
    choices ? '保留进化方向，新增 ' + choices + ' 次词条三选一。' : '',
  ].join('')
  const list = parts
    .map(
      (g) => `<button class="ingredient q${g.quality}" data-do="withdraw ${g.id}" type="button">
    ${gem(g)}<span><b>${rarities[g.quality]} · ${label(g)}</b><br>${terms(g)}</span>
    <strong>+${materialGain(s,g)} 经验${lossXP(g) ? ' · 损耗 ' + lossXP(g) : ''}<br>撤回</strong></button>`,
    )
    .join('')
  return {
    title: review ? '确认使用高价值材料？' : '核对吞噬材料',
    body: `<section class="feed-panel">
      <div class="feed-owner q${base.quality}">${gem(base)}<strong>${label(base)}</strong><span>→ ${roman(result.l)} · ${after}</span></div>
      <p class="${review ? 'feed-risk' : ''}">${review ? '高价值材料的技能和词条将永久消失。' : '材料只提供经验。'}${upgrades}</p>
      <div class="ingredients-list">${list}</div>
      <div class="feed-total"><span>${parts.length} 枚 · 获得 <b>${gain}</b> 经验${bonusNote}${extra ? '<em>汲取 +' + extra + '</em>' : ''}${lossNote}</span>${btn('确认吞噬', 'merge', 'gold')}</div>
    </section>`,
  }
}
