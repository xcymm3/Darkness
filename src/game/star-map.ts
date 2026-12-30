import { achievements } from './achievements.ts'
import { chronicleIcon } from './chronicle-art.ts'
import { watchers, fallenLeaves, rule } from './folio.ts'
import { btn } from './icons.ts'
import { branches, floors, needs, nodeCost, blocker, reachable, lit, fork, spent, tree } from './talents.ts'
import type { Profile } from './state.ts'

const centres: (string | [number,number,number])[][] = [
 [[333,146,55],[236,237,46],[333,237,46],[429,237,45],[255,353,70],'drop',[202,461,45],[290,461,45],[375,461,45],[457,461,46],[243,549,43],[332,548,43],[421,549,43],[265,642,66],[408,646,62],[206,725,45],[289,727,44],[371,726,44],[451,726,44],[331,807,74]],
 [[837,146,59],[742,238,46],[840,238,46],[934,238,45],[754,354,72],'twin',[704,461,44],[789,461,45],[878,462,45],[966,462,46],[747,549,45],[839,549,44],[932,549,44],[764,645,66],[918,647,68],[710,726,46],[796,726,45],[882,726,45],[966,726,45],[838,807,72]],
 [[1355,145,57],[1259,238,46],[1358,238,46],[1453,238,44],[1283,354,70],'mask',[1220,460,45],[1310,461,45],[1398,461,44],[1487,461,46],[1265,550,45],[1355,551,45],[1447,550,45],[1279,644,68],[1438,646,67],[1224,727,44],[1312,727,45],[1395,727,44],[1483,727,46],[1354,807,73]]
]
const tints: Record<string,string> = {
 drop:'<path fill="#f2e5ce" d="M32 3Q40 18 49 29C68 67-4 67 15 29Z"/><path fill="#de0f21" d="M31 12Q36 23 44 31C58 58 7 60 20 32Z"/><path fill="#fff4d7" d="M25 29Q15 49 34 49Q21 46 25 29Z"/>',
 twin:'<path fill="#f8ead0" d="M5 34L23 7 39 29 21 55ZM27 34L45 9 61 30 43 57Z"/><path fill="#061820" d="M11 34L23 14 34 29 21 48ZM33 34L45 16 55 30 43 50Z"/><path fill="#ea1627" d="M31 12L35 27 45 32 35 35 30 51 27 35 16 32 27 28Z"/>',
 mask:'<path fill="#f0e6ce" d="M2 13L24 16 32 23 40 16 62 13 54 39 32 54 10 39Z"/><path fill="#0a1719" d="M10 23L28 30 23 35 15 32ZM54 23L36 30 41 35 49 32Z"/><path fill="#df1427" d="M32 24L36 33 32 48 28 33Z"/>'
}
const square='<svg class="rim" viewBox="0 0 60 60"><path fill="#00090c" stroke="currentColor" stroke-width="1.8" d="M5 5L31 6 55 4 54 38 55 55 29 54 5 55 6 23Z"/><path class="accent" d="M0 0L10 5 16 2 12 7 7 9 5 16 4 9ZM60 0L56 9 55 14 51 8 44 4 52 5ZM0 60L5 51 4 45 9 52 18 55 9 55ZM60 60L51 55 44 56 51 51 56 43 55 52ZM26 4L33 2 31 6ZM3 21L7 27 5 34Z" fill="currentColor"/></svg>'
const diamond='<svg class="rim" viewBox="0 0 94 72"><path fill="#00090c" stroke="currentColor" stroke-width="2" d="M47 4L86 36 48 68 7 37Z"/><path d="M47 8L80 36 48 64 13 37Z" fill="none" stroke="currentColor" stroke-width=".9"/><path class="accent" fill="currentColor" d="M47 0L55 5 49 4 47 9 45 4 39 5ZM0 36L12 32 8 36 12 41ZM94 36L81 41 86 36 81 32ZM47 72L41 64 47 66 53 64ZM21 26L16 16 27 21ZM68 52L79 57 73 47ZM22 47L17 58 28 53ZM66 20L78 14 73 25Z"/></svg>'
const cross='<svg class="x" viewBox="0 0 80 72"><path fill="currentColor" d="M7 1 21 13 20 9 42 31 62 10 60 15 76 0 67 14 71 11 48 38 72 65 61 57 65 64 40 43 9 71 18 57 8 65 34 36 11 12 16 13ZM32 26 41 33 51 21 40 38Z"/></svg>'

const horizontal = [50,22,50,78,26,74,12.5,37.5,62.5,87.5,22,50,78,26,74,12.5,37.5,62.5,87.5,50]
function pict(b: number, i: number) {
  const glyph = centres[b]![i]!
  if (typeof glyph === 'string') return '<span class="pict crafted"><svg viewBox="0 0 64 64">'+tints[glyph]+'</svg></span>'
  const [x,y,w] = glyph
  return `<span class="pict" style="background-size:${167200/w}% ${94100/w}%;background-position:${100*(x-w/2)/(1672-w)}% ${100*(y-w/2)/(941-w)}%"></span>`
}
function paths(p: Profile, b: number, pick: number) {
  const nodes = tree[b]!
  const threads: string[] = []
  const buttons = nodes.map(([name,description], i) => {
    const root = lit(p,b,i), forbidden = blocker(p,b,i)
    const x = horizontal[i]!, y = 50 + 100 * floors[i]!
    for (const from of needs(b,i)) {
      const prev = 50 + 100 * floors[from]!
      const a = horizontal[from]! * 4
      const stain = !lit(p,b,from) || forbidden ? 'ash' : root ? 'lit' : 'ready'
      threads.push(`<path d="M${a} ${prev} C${a} ${prev+56} ${x*4} ${y-56} ${x*4} ${y}" class="${stain}"/>`)
    }
    const special = fork(i) || i === 19
    const status = root ? 'lit' : forbidden ? 'barred' : reachable(p,b,i) ? 'ready' : 'dim'
    const mark = root ? '<i>✓</i>' : forbidden ? cross : ''
    return `<button class="oath-node ${status} ${special?'knot':''} ${pick===i?'picked':''}" data-do="node ${b} ${i}" aria-label="${name} · ${description}" aria-pressed="${pick===i}" style="left:${x}%;top:${y/8}%"><span class="token">${special?diamond:square}${pict(b,i)}${mark}</span>${special?'<small>'+name+'</small>':''}</button>`
  })
  return `<article class="oath-path ${pick>=0?'selected':''}"><h3>${branches[b]}</h3>
    <nav><svg class="threads" viewBox="0 0 400 800" preserveAspectRatio="none" aria-hidden="true">${threads.join('')}</svg>${buttons.join('')}</nav></article>`
}
export function starMap(p: Profile, branch: number, index: number) {
  const [name,text] = tree[branch]![index]!
  const price = nodeCost(index), deny = blocker(p,branch,index)
  const requirement = needs(branch,index).map(j => tree[branch]![j]![0]).join(' 或 ')
  const disabled = p.active ? '本局结束后可点亮' : lit(p,branch,index) ? '已点亮' : deny ? '已封锁' :
    !reachable(p,branch,index) ? '前置未点亮' : price > p.crystal ? '还需 ' + (price-p.crystal) + ' 水晶' : ''
  const tip = deny ? '已选「'+deny+'」，免费重置后可改选' : index === 19 ? '全树只能点亮一项终极天赋' :
    fork(index) ? '与「'+tree[branch]![index + (index===4||index===13?1:-1)]![0]+'」互斥' : ''
  return watchers + fallenLeaves + `<section class="atlas-wrap oaths">
    <header>${btn('‹ 庭园','home')}<b>${chronicleIcon('crystal')} ${p.crystal}</b><h1>天赋星图</h1>
      ${btn('免费重置 · '+spent(p),'respec','',!!p.active || !spent(p))}</header>
    <div class="tree-tabs">${branches.map((name,b)=>btn(name,'branch '+b,branch===b?'current':'')).join('')}</div>
    <div class="oath-garden">${tree.map((_,b)=>paths(p,b,b===branch?index:-1)).join('')}
      <aside><div class="oath-emblem">${pict(branch,index)}</div>
        <small>${index===19?'终极天赋':fork(index)?'互斥誓约':branches[branch]} · ${price} 水晶</small>
        <h2>${name}</h2>${rule}<strong>${text}</strong>
        <span>${requirement?'前置 · '+requirement:'起始星位'}</span>
        <em>${tip}</em>${btn(disabled || '点亮　'+price+' 水晶', 'invest '+branch+' '+index, 'light-oath', !!disabled)}
      </aside>
    </div>
    <footer><span>✓ 已点亮　◇ 互斥誓约　✕ 已封锁</span><span>正式战役生效 · 重置返还全部水晶</span></footer>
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
