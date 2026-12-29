import { achievements } from './achievements.ts'
import { chronicleIcon } from './chronicle-art.ts'
import { watchers, fallenLeaves, rule } from './folio.ts'
import { btn } from './icons.ts'
import { branches, benefit, cost, rarityWeights, spent, talentStats, tree, unlit } from './talents.ts'
import type { Profile } from './state.ts'

const emblem = (i: number) => chronicleIcon((['star', 'damage', 'gold', 'gear'] as const)[i]!)
const titles = ['元素品质', '战斗与出战', '塔罗牌匣', '元素词条']
const orbit = `<svg class="astral-disc" viewBox="-150 -150 300 300" aria-hidden="true">
  <g stroke="currentColor" fill="none">
    <circle r="124"/><circle r="139" stroke-dasharray="2 5"/>
    <path d="M0 -144 144 0 0 144 -144 0Z M95 -95 -95 -95 -95 95 95 95Z" opacity=".6"/>
    <circle r="64"/><circle r="56" stroke-dasharray="4 7"/>
    <path d="M-112 -20 112 20 M-20 112 20 -112 M-74 -74 74 74 M-74 74 74 -74"/>
  </g><path fill="#f3dcc3" d="M9 -37A38 38 0 1 0 36 5Q-13 18 9 -37Z"/>
  <path fill="#ff5360" d="M20 -34L23 -22 34 -19 23 -16 20 -4 17 -16 5 -19 17 -22Z"/>
</svg>`

function total(p: Profile, i: number) {
  const b = talentStats(p)
  if (i === 1) return `出战 ${b.slots} 位　生命 +${b.hp}　伤害 +${Math.round(b.damage*100)}%　攻速 +${Math.round(b.speed*100)}%`
  if (i === 2) return `开局 +${b.opening} 金　首抽减 ${b.discount} 金　万能 +${b.wild}%　金卡 +${b.gold}%${b.draft ? '　先选强化' : ''}`
  const rates = rarityWeights(p, i === 3)
  return `稀有 ${rates[1]}%　史诗 ${rates[2]}%　传奇 ${rates[3]}%` + (i === 3 ? `　双词条 ${b.pair}%` : '')
}

export function starMap(p: Profile, branch: number, index: number) {
  const ranks = p.talents ?? unlit()
  const rank = ranks[branch]!
  const node = tree[branch]![index]!
  const price = cost[index]!
  const action = index < rank ? '已点亮' : index > rank ? '先点亮前一星' : p.active ? '本局结束后可点亮'
    : price > p.crystal ? '还需 ' + (price - p.crystal) + ' 水晶' : '点亮　' + price + ' 水晶'
  return watchers + fallenLeaves + `<section class="atlas-wrap">
    <header>${btn('‹ 庭园', 'home')}<h1>天赋星图</h1><b>${chronicleIcon('crystal')}水晶　${p.crystal}</b></header>
    <div class="star-work">
      <div class="astral-tree">${orbit}
        ${branches.map((label, i) => btn(`${emblem(i)}<strong>${label}</strong><small>${ranks[i]} / 10</small>`,
          'branch '+i, 'sign sign-'+i + (branch === i ? ' lit' : ''), false, label + ' · ' + titles[i])).join('')}
      </div>
      <article class="star-card sign-${branch}">
        <h2>${branches[branch]} · ${titles[branch]}</h2>
        <p>${total(p, branch)}</p>
        <div class="tier-steps">${tree[branch]!.map((n,i) =>
          btn(String(i+1), 'node '+i, (i < rank ? 'lit ' : i === rank ? 'next ' : '') + (index === i ? 'picked' : ''),
            false, `第${i+1}星 ${n[0]} ${benefit(n)} ${cost[i]}水晶`)).join('')}</div>
        ${rule}
        <h3>${node[0]} <small>${price} 水晶</small></h3>
        <strong>${benefit(node)}</strong>
        ${btn(action, `invest ${branch} ${index}`, 'starlight', !!p.active || rank !== index || price > p.crystal)}
      </article>
    </div>
    <footer><span>守住更多波次，结算获得更多水晶。天赋在下次正式战役生效。</span>${btn('重置 · 返还 ' + spent(p), 'respec', '', !!p.active || !spent(p))}</footer>
  </section>`
}

export function achievementList(ids: string[] = [], onlyNew = false) {
  return `<div class="feat-list">${achievements.map(([id, name, text], i) => {
    const open = ids.includes(id)
    if (!open && onlyNew) return ''
    return `<article class="${open ? 'won' : ''}">${chronicleIcon((['star','waves','kills','time','damage','crystal','kills','boxes','damage','gear','gold','star'] as const)[i]!)}
      <div><h3>${name}</h3><span>${text}</span></div><small>${open ? '已解锁' : '未达成'}</small></article>`
  }).join('')}</div>`
}
export function awardsPage(p: Profile) {
  return watchers + fallenLeaves + `<section class="atlas-wrap trophy">
    <header>${btn('‹ 庭园', 'home')}<h1>庭园成就</h1><b>${p.achievements?.length ?? 0} / ${achievements.length}</b></header>
    ${achievementList(p.achievements)}
    <footer>每局结算时点亮成就，仅供收藏。</footer>
  </section>`
}
