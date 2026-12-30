import { copiesAvailable, rewrites, refreshes } from './prep.ts'
import { lit, legendaryUnlocked, talentStats } from './talents.ts'
import { disables, constellation, traitFamilies, traitNames, omenFrame, gild } from './choice-art.ts'
import { resultsPage, type ReportTab } from './chronicle.ts'
import { traitMark } from './trait-marks.ts'
import { aspect, branch, roman, learnedLevel, modeText, patternText, traitText } from './growth.ts'
import { compareEvolution } from './evolution.ts'
import { fullscreenButton } from './viewport.ts'
import { VERSION } from './version.ts'
import type { Lesson } from './tutorial.ts'
import type { Bench } from './inventory.ts'
import { station, gearArt } from './station.ts'
import {
  build,
  levelPower,
  gears,
  boosts,
  label,
  rarities,
  find,
  routes,
  advanced,
  stageName,
  waveLimit,
  WAVE_LIMIT,
  difficulties,
  canLaunch,
  challenge,
  bossMaxHP,
  MID_BOSS_REWARD,
} from './state.ts'
import type { Trait, Gem, Profile, Run, Report } from './state.ts'
import { refund } from './prep.ts'
import { gem, btn, boostArt } from './icons.ts'
import { cardMark, marks, starCoin } from './eclipse-art.ts'
import { nightGarden, moons, watchers, fallenLeaves, rule, flare, orbit } from './folio.ts'
import { tarotInk } from './ink-tarot.ts'
import { routeInk } from './ink-routes.ts'
export const row = (...items: string[]) => '<div class="row">' + items.join('') + '</div>'
export const title = (name: string, back = 'home', side = '') =>
  `<header>${btn('‹ 返回', back)}<h2>${name}</h2>${side}</header>`
function traitLine(a: Trait) {
  return `<span class="trait q${a.q}">${traitMark(a)}${rarities[a.q]}${traitNames[a.kind]} · ${traitText(a)}</span>`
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
function inscribe(s: Run, g: Gem, choices: Trait[]) {
  const previous = learnedLevel(g)
  const level = previous + 1
  const later = Math.min(g.l - level, 9 - g.aff.length)
  const retained = g.aff.length <= 3
    ? g.aff.map((a) => traitMark(a) + traitNames[a.kind]).join('　')
    : g.aff.length + ' 条词条'
  const note = (a: Trait) => {
    const warning = disables(a.kind, g.aff)
    if (warning) return ' · ' + warning
    const n = g.aff.filter((t) => t.kind === a.kind).length
    return n ? ' · 叠加至 ' + (n + 1) + ' 层' : ''
  }
  return `<section class="imprint folio">
    ${watchers}${fallenLeaves}
    <h1>铭刻词条</h1>
    <div class="imprint-powers">
      ${rewrites(s) ? btn((lit(s,1,4)?'月读 · 重抽词条 ×':'改写 ×') + rewrites(s),'rewrite') : ''}
      ${copiesAvailable(s).map((a,i)=>btn('拓印 · '+traitNames[a.kind],'trace '+i,'',false,traitText(a))).join('')}
    </div>
    <div class="lineage q${g.quality}"><b>${rarities[g.quality]} · ${aspect(g).name} ${roman(previous)} → ${roman(level)}</b>
      <span>保留　${retained}</span>
    </div>
    <div class="power-step">${rule}保留技能　等级攻击倍率 ${levelPower(previous)} → ${levelPower(level)} 倍${rule}</div>
    <div class="seals">${choices.map((a, i) => `<article class="q${a.q}">
      <div class="carving">${constellation}${traitMark(a)}</div>
      <small>${rarities[a.q]}词条${note(a) || ' · ' + traitFamilies[a.kind]}</small>
      <h2>${traitNames[a.kind]}</h2>${rule}
      <p>${gild(traitText(a))}</p>
      ${btn('铭刻', 'evolve ' + i, 'swipe', false, '铭刻' + traitNames[a.kind] + '，' + traitText(a) + note(a))}
    </article>`).join('')}</div>
    <p class="fineprint">铭刻一条词条，保留已有词条${later ? ' · 本次选择后还有 ' + later + ' 次铭刻' : ''}</p>
  </section>`
}
export function evolutionPage(s: Run) {
  const pending = s.evolution!
  const g = find(s, pending.id)!
  if (pending.choices.length === 3) return inscribe(s, g, pending.choices)
  const options = branch(g).paths.map((_, i) => compareEvolution(s, g, i))
  const base = options[0]!.before
  return `<section class="evolution folio">
    ${watchers}${fallenLeaves}
    <div class="lineage q${g.quality}">
      <b>${rarities[g.quality]} · ${label(base)} → ${roman(g.l)}</b>
      <span>保留　${terms(g)}</span>
    </div>
    <details class="compare"><summary><span>对比数值</span><span>查看符印</span></summary></details>
    <h1>元素进化</h1>${rewrites(s) && lit(s,1,4) ? btn('月读 · 重抽词条','rewrite','lunar-rewrite') : ''}
    <div class="ancestor q${g.quality}">
      <svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>${marks}</defs></svg>
      ${orbit}${cardMark(g.t)}
      <strong>${aspect(base).name}<span>${g.l > 2 ? '跨级总倍率' : '等级攻击倍率'}</span>${levelPower(1)} → ${levelPower(g.l)} 倍</strong>
    </div>
    <div class="evo-options">
    ${options.map(({ after, choice, name, rows, effect }, i) => {
      const warning = disables(choice.kind, g.aff)
      const detail = description(after, after.t === 5 ? '黑猫发射暗影弹' : '单发攻击')
      const metrics = rows.map(([heading, from, to]) =>
        `<div><dt>${heading}</dt><dd>${from}</dd><dd class="${from === to ? '' : 'changed'}">${to}</dd></div>`,
      ).join('')
      return `<article>
        <div class="route-seal">${routeInk(g, i === 0 ? 0 : 1)}</div>
        <div class="route-stats"><p>${detail}</p><dl>${metrics}</dl></div>
        <h2>${name}</h2>
        <p class="route-effect">${gild(effect)}</p>${rule}
        <div class="evo-trait">${traitLine(choice)}${warning ? ` · ${warning}` : ''}</div>
        ${btn('选择', 'evolve ' + i, 'swipe', false, '选择' + name + '，' + effect + '，新增' + traitText(choice) + (warning ? '，' + warning : ''))}</article>`
    }).join('')}</div>
    ${g.l >= 3 ? '<p class="next-imprint">选好技能后，' + (g.l === 3 ? (g.bonusTrait ? '再选第四条词条' : '再选第三条词条') : '再逐级铭刻 ' + Math.min(g.l - 2, 9 - Number(!!g.bonusTrait)) + ' 条词条') + '</p>' : ''}
    <p class="fineprint">${options[0]!.equipped ? '按当前阵容' : '按首个空位、满阵试放第 ' + s.slots.length + ' 位'}计算，未计入临时效果 · 技能和词条一起获得，本局固定</p>
  </section>`
}
function boostText(s:Run,id:string) {
  return id === 'E5' && !legendaryUnlocked(s) ? '每净消费 120 金获得一枚随机元素，稀有 75%、史诗 25%。出售与退款扣回进度。' : boosts[id]!.desc
}
export const cards = (s: Run) =>
  s.cards
    .map((id) => {
      const { name, gold } = boosts[id]!
      const desc = boostText(s,id)
      return `<p class="owned-boost${gold ? ' gilded' : ''}">${boostArt(id)}<b>${name} · ${gold ? '金' : '白'}</b>　${desc}</p>`
    })
    .join('')
export class Panel {
  lesson: Lesson | null = null
  page = 'home'
  locking = false
  selling: string | null = null
  bench: Bench = [0, 0, 0]
  nudging = -1
  upward = false
  previousBoard: number[] = []
  spinIndex = -1
  bossOnly = false
  report = 0
  reportTab: ReportTab = 'summary'
  reset() {
    this.locking = false
    this.bench = [0, 0, 0]
  }
  home(p: Profile) {
    const s = p.active
    const phase = s && (s.phase === 'fight' ? '从波初继续' : s.phase === 'choose' ? '选择强化'
      : s.evolution ? (s.evolution.choices.length === 3 ? '铭刻词条' : '选择进化') : s.feeding?.parts.length ? '核对吞噬' : '战备中')
    const progress = !s ? '炼金温室' : s.elementVersion
      ? stageName(s) + ' · 第 ' + (s.done + 1) + ' / ' + waveLimit(s) + ' 波 · ' + phase
      : '旧局 · 已守住 ' + s.done + ' / ' + waveLimit(s) + ' 波'
    return `<section class="home">${nightGarden}${fullscreenButton('expand')}<span class="build-tag">${VERSION}</span>
  <div class="menu">
    <div class="kicker">DARKNESS</div>
    <h1>月影庭园</h1>${moons}
    <nav aria-label="主菜单">
      ${s ? btn(s.elementVersion ? '继续游戏' : '结算旧局', 'resume', 'primary') : ''}
      ${btn('开始游戏', 'start', s ? '' : 'primary')}
      <div class="garden-links">
        ${btn('天赋星图', 'talents') + btn('成就', 'awards') + btn('排行榜', 'leaderboard')}
        ${btn('历次战报', 'history') + btn('玩法说明', 'help') + btn('偏好设置', 'settings')}
      </div>
    </nav>
    <small>水晶 ${p.crystal}<span>${progress}</span></small>
  </div></section>`
  }
  invitation() {
    return `<section class="home">${nightGarden}${fullscreenButton('expand')}<span class="build-tag">${VERSION}</span>
      <div class="menu invitation">
        <div class="kicker">PROLOGUE</div>
        <h2>要进行新手教程吗？</h2>${moons}
        <p>序章共 ${WAVE_LIMIT} 波。前三波学习抽牌、吞噬<br>和战斗，生命最低保留 1 点。</p>
        <p>第四波起自由战备，天赋仅在正式战役生效。</p>
        <nav aria-label="选择新局模式">
          ${btn('进入教程', 'tutorial', 'primary')}
          ${btn('跳过教程，选择难度', 'campaign')}
        </nav>
      </div></section>`
  }
  selection(level: number, profile: Profile) {
    const rule = challenge(level)
    const stage = { mode: 'campaign', difficulty: level } as const
    const health = level === 5
      ? `全体生命 +30%，再 +100%（合计 ×${rule.healthMultiplier}）`
      : rule.healthMultiplier > 1 ? '全体生命 +30%' : '基础生命'
    const bossLife = (wave: number) => bossMaxHP(stage, wave).toLocaleString('zh-CN')
    const locked = !canLaunch(profile, level)
    const status = locked ? '未解锁' : profile.clearedDifficulties.includes(level) ? '已通关' : '可挑战'
    return (
      title('选择关卡') +
      `<section class="journey">
        <button class="map-card" data-do="map" aria-pressed="true" aria-label="地图 1 炼金温室，已选中">
          <span class="glass-cover" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="map-number">地图 01</span>
          <strong>炼金温室</strong><small>月影庭园</small>
        </button>
        <div class="paths">
          <div class="path-heading"><strong>正式战役</strong><span>${status}</span></div>
          <div role="group" aria-label="选择难度" class="tiers">
            ${btn('‹', 'difficulty -1', 'tier-arrow', level === 0, '降低难度')}
            <strong aria-live="polite">难度 ${level}</strong>
            ${btn('›', 'difficulty 1', 'tier-arrow', level === difficulties.length - 1, '提高难度')}
          </div>
          <div class="edict" aria-live="polite">
            <h3>${difficulties[level]}${moons}<span>${WAVE_LIMIT} 波</span></h3>
            <p>${health}</p>
            <p>${rule.elitePercent ? `金边精英 ${rule.elitePercent}% · 双倍生命 · 精英有专属能力 · 掉落 +3 金` : '无精英敌人'}</p>
            ${rule.bossMultiplier > 1 ? `<p>首领生命 ×${rule.bossMultiplier} · 解锁强化招式${level >= 4 ? ' · 弓手射击加快' : ''}</p>` : ''}
            <p class="map-lord">第 10 波　月蚀庭主 <b>♥ ${bossLife(10)}</b> · 奖励 ${MID_BOSS_REWARD} 金</p>
            <p class="map-lord">第 ${WAVE_LIMIT} 波　星葬女皇 <b>♥ ${bossLife(WAVE_LIMIT)}</b></p>
          </div>
          ${btn(locked ? '通关难度 ' + (level - 1) + ' 后解锁' : '进入战役　›', 'launch', 'gold', locked)}
        </div>
      </section>`
    )
  }
  choose(s: Run) {
    const w = s.waves.at(-1)
    const transition = s.mode === 'prologue' && s.done === 3
    const result = !w ? '先知 · 开局占卜' : this.lesson ? '序章 · 第一波完成' : transition ? '序章 · 庭主幻影已击败' : stageName(s) + ' · 第 ' + s.done + ' 波守住了'
    const prompt = this.lesson ? '奇数波结束时选择强化，持续整局' : transition
      ? '保留阵容、装备、强化与金币 · 第 4 波起自由战备，生命不再锁定'
      : '本局强化 ' + (s.cards.length + 1) + ' / ' + (waveLimit(s) / 2 + talentStats(s).draft) + '　·　持续至本局结束'
    return `<section class="blessings folio">
      ${watchers}${fallenLeaves}
      <div class="wave-result">${this.lesson ? '' : btn('‹ 返回', 'menu')}<span>${result}</span></div>
      <div class="wave-income">${w ? `${this.lesson ? '' : btn(starCoin + '收入 +' + w.income + ' ›', 'income')}<span>击杀 ${w.kills + (w.children ?? 0)} · 宝箱 ${w.boxes} · 遗落 ${w.missed ?? 0} · 金币 ${s.gold}</span>` : `<span>天赋赠予额外强化 · 金币 ${s.gold}</span>`}</div>
      <h1>塔罗强化</h1>
      <div class="one-of-three">${rule}${refreshes(s) ? btn('转运 · 刷新整组 ×'+refreshes(s),'redraw','redraw') : '三选一'}${rule}</div>
      <div class="cards">${s.options.map((id) => {
        const card = {...boosts[id]!, desc:boostText(s,id)}
        return `<article class="${card.gold ? 'gilded' : 'ivory'}">
          ${card.gold ? flare : ''}${omenFrame}
          <div class="stamp-art">${tarotInk(id)}</div>
          <small class="boost-tag">${card.gold ? '金色' : '白色'}</small>
          <h2>${card.name}</h2>${rule}
          <p class="${card.desc.length > 26 ? 'long' : ''}">${gild(card.desc)}</p>
          ${btn('选择', 'choose ' + id, 'swipe', false, '选择' + card.name + '，' + card.desc)}
        </article>`
      }).join('')}</div>
      <p class="fineprint">${prompt}</p>
    </section>`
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
          return `<div class="between" data-id="${g.id}">${gem(g)}<b>${label(g)}</b>攻击 ${Number((b.base * (1 + b.damage)).toFixed(2))} · ${b.interval.toFixed(2)}s · 暴击 ${Math.min(100, Math.round(b.crit * 100))}% · 异常 ${Math.round(b.statusChance * 100)}% ${btn('卸下', 'gem ' + g.id)}</div>`
        })
        .join(
          '',
        )}<h2>已持装备 · ${s.owned.length}/6</h2>${s.owned.length ? btn("管理装备", "manageGear") : ""}${s.owned.map(({ id, paid, wave }) => `<p data-gear="${id}">${gearArt(id)}${gears[id]!.name} · 第 ${wave} 波 · 实付 ${paid} 金 · 售出返 ${refund(paid, s)} 金 · ${gears[id]!.desc}</p>`).join('') || '可从战备商店购买。'}</section>`
    )
  }
  results(r: Report, archived = false) {
    return resultsPage(r, this.bossOnly, this.reportTab, archived)
  }
}
