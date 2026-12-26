import { aspect, branch, modeText, patternText, traitText } from './growth.ts'
import { compareEvolution } from './evolution.ts'
import { fullscreenButton } from './viewport.ts'
import { VERSION } from './version.ts'
import type { Lesson } from './tutorial.ts'
import type { Bench } from './inventory.ts'
import { station, gearArt } from './station.ts'
import {
  build,
  gears,
  boosts,
  label,
  rarities,
  find,
  routes,
  advanced,
  seq,
  crystals,
  stageName,
  waveLimit,
  difficulties,
  canLaunch,
  challenge,
  bossMaxHP,
  MID_BOSS_REWARD,
} from './state.ts'
import type { Trait, Gem, Profile, Run, Report } from './state.ts'
import { refund } from './prep.ts'
import { gem, btn, boostArt, phases } from './icons.ts'
export const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const title = (name: string, back = 'home', side = '') =>
  `<header>${btn('‹ 返回', back)}<h2>${name}</h2>${side}</header>`
export const stats = (g: Gem) =>
  `攻击 ${g.stats[0]} · 间隔 ${g.stats[1].toFixed(2)}s · 暴击 ${g.stats[2]}% · 暴伤 ${g.stats[3]}%`
function traitLine(a: Trait) {
  return `<span class="trait q${a.q}">${rarities[a.q]} · ${traitText(a)}</span>`
}
export const terms = (g: Gem) => g.aff.map(traitLine).join('<br>')
export function description(g: Gem, fallback: string) {
  const { mode, pattern } = aspect(g)
  const attack =
    patternText[pattern] ||
    (mode === 'hunt'
      ? '火弹可转向并重新索敌'
      : g.route < 0
        ? fallback
        : routes[g.t * 4 + g.route]![advanced(g) ? 3 : 2])
  return [attack, modeText[mode]].filter(Boolean).join(' · ')
}
export function evolutionPage(s: Run) {
  const pending = s.evolution!
  const g = find(s, pending.id)!
  const options = branch(g).paths.map((_, i) => compareEvolution(s, g, i))
  return `<section class="evolution">
  <div class="evo-heading"><h1>选择进化方向</h1>
    <span>${rarities[g.quality]} · ${label(options[0]!.before)} → Lv.${g.l}</span>
    <span>保留　${terms(g)}</span></div>
  <div class="evo-options">${options
    .map(({ after, choice, name, rows }, i) => {
      const detail = description(after, after.t === 5 ? '黑猫发射暗影弹' : '单发攻击')
      const metrics = rows
        .map(
          ([heading, from, to]) =>
            `<div><dt>${heading}</dt><dd>${from}</dd><dd class="${from === to ? '' : 'changed'}">${to}</dd></div>`,
        )
        .join('')
      return `<article class="q${g.quality}">
        <div class="evo-skill">${gem(after)}<h2>${name}</h2><p>${detail}</p></div>
        <dl>${metrics}</dl>
        <div class="evo-trait">新增　${traitLine(choice)}</div>
        ${btn('选择' + name, 'evolve ' + i, 'gold')}</article>`
    })
    .join('')}</div>
    <p>${options[0]!.equipped ? '按当前阵容' : '按单独上阵、无装备'}计算，未计入临时效果 · 技能和词条一起获得，本局固定</p>
  </section>`
}
export const cards = (s: Run) =>
  s.cards
    .map(
      (id) =>
        '<p class="owned-boost ' +
        (boosts[id]!.gold ? 'gilded' : '') +
        '">' +
        boostArt(id) +
        '<b>' +
        boosts[id]!.name +
        ' · ' +
        boosts[id]!.family +
        (boosts[id]!.gold ? ' · 金' : ' · 白') +
        '</b>　' +
        boosts[id]!.desc +
        '</p>',
    )
    .join('')
export class Panel {
  lesson: Lesson | null = null
  page = 'home'
  locking = false
  bench: Bench = [0, 0, 0]
  nudging = -1
  previousBoard: number[] = []
  spinIndex = -1
  bossOnly = false
  report = 0
  reset() {
    this.locking = false
    this.bench = [0, 0, 0]
  }
  home(p: Profile) {
    const s = p.active
    const phase = s && (s.phase === 'fight' ? '从波初继续' : s.phase === 'choose' ? '选择强化'
      : s.evolution ? '选择进化' : s.feeding?.parts.length ? '核对吞噬' : '战备中')
    const progress = !s ? '炼金温室 · 六档难度' : s.elementVersion
      ? stageName(s) + ' · 第 ' + (s.done + 1) + ' / ' + waveLimit(s) + ' 波 · ' + phase
      : '旧局 · 已守住 ' + s.done + ' / ' + waveLimit(s) + ' 波'
    return `<section class="home">${fullscreenButton('expand')}<span class="build-tag">${VERSION}</span>
  <div class="menu">
    <div class="kicker">DARKNESS</div>
    <h1>月影庭园</h1>${phases}
    <nav aria-label="主菜单">
      ${s ? btn(s.elementVersion ? '继续游戏' : '结算旧局', 'resume', 'primary') : ''}
      ${btn('开始游戏', 'start', s ? '' : 'primary')}
      ${btn('历次战报', 'history') + btn('玩法说明', 'help') + btn('偏好设置', 'settings') + btn('开发者选项', 'developerOptions')}
    </nav>
    <small>水晶 ${p.crystal}　·　${progress}</small>
  </div></section>`
  }
  selection(level: number, profile: Profile) {
    const rule = challenge(level)
    const stage = { mode: 'campaign', difficulty: level } as const
    const long = waveLimit(stage) === 20
    const bossLife = (wave: number) => bossMaxHP(stage, wave).toLocaleString('zh-CN')
    const locked = !canLaunch(profile, level)
    const status = locked ? '未解锁' : profile.clearedDifficulties.includes(level) ? '已通关' : '可挑战'
    return (
      title('选择关卡') +
      `<section class="journey">
        <button class="map-card" data-do="map" aria-pressed="true" aria-label="地图 1 炼金温室，已选中">
          <span>地图 01　✓</span>
          <svg aria-hidden="true" viewBox="-100 -100 200 200">
            <circle r="86" fill="none" stroke="currentColor" stroke-dasharray="1 5"/>
            <circle r="76" fill="none" stroke="currentColor"/>
            <circle r="60" fill="#b51c2c"/>
            <path fill="#061012" d="M-44 -41 A60 60 0 1 0 59 11 A55 55 0 0 1 -44 -41Z"/>
            <path fill="currentColor" d="M0 -52 Q4 -5 31 0Q4 5 0 52Q-4 5 -31 0Q-4 -5 0 -52M-96 0L-82 -5L-70 0L-82 5ZM96 0L82 -5L70 0L82 5Z"/>
          </svg>
          <strong>炼金温室</strong><small>月 影 庭 园</small>
        </button>
        <div class="paths">
          <div class="path-heading"><strong>正式战役</strong><span>${status}</span></div>
          <div role="group" aria-label="选择难度" class="tiers">
            ${btn('‹', 'difficulty -1', 'tier-arrow', level === 0, '降低难度')}
            <strong aria-live="polite">难度 ${level}</strong>
            ${btn('›', 'difficulty 1', 'tier-arrow', level === difficulties.length - 1, '提高难度')}
          </div>
          <div class="edict" aria-live="polite">
            <h3>${difficulties[level]}<span>${long ? 20 : 10} 波</span></h3>
            <p>${rule.elitePercent ? '金边精英 ' + rule.elitePercent + '% · 双倍生命' : '无精英敌人'}　·　${rule.healthMultiplier > 1 ? '全体生命 +30%' : '基础生命'}</p>
            ${rule.elitePercent ? '<p>精英有专属能力 · 额外掉落 3 金' + (level >= 4 ? ' · 弓手射击加快' : '') + '</p>' : ''}
            ${rule.bossMultiplier > 1 ? '<p>首领生命 ×' + rule.bossMultiplier + ' · 解锁强化招式</p>' : ''}
            <p>第 10 波　月蚀庭主 <b>♥ ${bossLife(10)}</b>${long ? ' · 奖励 ' + MID_BOSS_REWARD + ' 金' : ''}</p>
            ${long ? '<p>第 20 波　星葬女皇 <b>♥ ' + bossLife(20) + '</b></p>' : ''}
          </div>
          ${btn(locked ? '通关难度 ' + (level - 1) + ' 后解锁' : '进入战役　›', 'launch', 'gold', locked)}
        </div>
      </section>`
    )
  }
  choose(s: Run) {
    const w = s.waves.at(-1)!
    const transition = s.mode === 'prologue' && s.done === 3
    return (
      (this.lesson
        ? '<header><h2>序章 · 第一波完成</h2></header>'
        : title(
            transition ? '序章 · 庭主幻影已击败' : stageName(s) + ' · 第 ' + s.done + ' 波守住了',
            'menu',
            btn('收入 +' + w.income, 'income', 'gold'),
          )) +
      `<section class="blessings">
   <h1>塔罗强化</h1>
   <p>${this.lesson ? '每逢奇数波结束，三选一。选中的强化持续整局。' : transition ? '阵容、装备、强化与金币已保留。第 4 波起自由战备，生命不再锁定。' : '本局强化 ' + (s.cards.length + 1) + ' / ' + waveLimit(s) / 2 + '　·　持续至本局结束'}</p>
   <div class="cards">${s.options
     .map(
       (
         id,
       ) => `<article class="${boosts[id]!.gold ? 'gilded' : 'ivory'}"><div class="rune">${boostArt(id)}</div><small class="boost-tag">${boosts[id]!.gold ? '金' : '白'} · ${boosts[id]!.family}</small><h2>${boosts[id]!.name}</h2>
   <p>${boosts[id]!.desc}</p>${btn('确认选择', 'choose ' + id, 'blue')}</article>`,
     )
     .join('')}</div>
   <small>击杀 ${w.kills}　·　宝箱 ${w.boxes}　·　金币 ${s.gold} · 遗落 ${w.missed ?? 0}</small></section>`
    )
  }
  prep(s: Run, reveal = false) {
    return station(s, this, reveal)
  }
  party(s: Run) {
    return (
      title('上阵与装备', 'prep') +
      `<section class="paper scroll">${s.slots
        .map((g, i) => {
          if (!g) return '<p>空槽 ' + (i + 1) + '</p>'
          const b = build(s, g)
          return `<div class="between" data-id="${g.id}">${gem(g)}<b>${label(g)}</b>基准 ${(b.base * (1 + b.damage)).toFixed(1)} · ${b.interval.toFixed(2)}s · 暴击 ${Math.round(b.crit * 100)}% ${btn('卸下', 'gem ' + g.id)}</div>`
        })
        .join(
          '',
        )}<h2>已持装备 · ${s.owned.length}/6</h2>${s.owned.map(({ id, paid, wave }, i) => `<p data-gear="${id}">${btn(paid ? '出售 ' + refund(paid, s) + '金' : '移除', 'sell ' + i)} ${gearArt(id)}${gears[id]!.name} · 第 ${wave} 波 · 实付 ${paid} · ${gears[id]!.desc}</p>`).join('') || '可从战备商店购买。'}</section>`
    )
  }
  results(r: Report) {
    const v = seq(3).map((i) => r.waves.reduce((n, w) => n + (this.bossOnly ? w.boss : w.damage)[i]!, 0)),
      total = v.reduce((a, b) => a + b)
    return (
      title(stageName(r) + ' · 战报', 'back', btn(this.bossOnly ? '全局伤害' : '首领伤害', 'toggle')) +
      `<section class="paper scroll"><div class="kicker">✦　月 影 庭 园　✦</div><h1>${r.end}</h1>
    ${r.end === '阵亡' ? '第 ' + (r.done + 1) + ' 波 · ' + r.waves.at(-1)?.cause : ''}
    <h3>守住 ${r.done} / ${waveLimit(r)} 波　水晶 +${crystals(r.done)} ${r.first ? '　首次通关 +50' : ''}</h3>
    <p>${this.bossOnly ? '仅首领本体' : '全局三槽贡献'} · 总计 ${Math.round(total)}</p>
    ${v.map((n, i) => btn('第 ' + (i + 1) + ' 槽 <meter min="0" max="' + (Math.max(...v) || 1) + '" value="' + n + '"></meter> ' + Math.round(n) + ' · ' + Math.round((100 * n) / (total || 1)) + '%', 'slotReport ' + i, 'bar')).join('')}
    ${row(btn('波次明细', 'waves'), btn('最终构筑', 'loadout'), btn('回到庭园', 'back', 'gold'))}</section>`
    )
  }
}
