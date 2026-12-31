// node scripts/talent-balance.ts             品质、双词条、特殊奖励和愚者
// node scripts/talent-balance.ts combat 60   每组相同种子的自动对战
import { Worker, isMainThread, workerData } from 'node:worker_threads'
import { start, make, empty, GOLD_REWARD_COST } from '../src/game/state.ts'
import { invest, unlit } from '../src/game/talents.ts'
import { departureBonus, goldRuleRewards } from '../src/game/prep.ts'
import { prepare } from './shopping.ts'
import { play } from './play.ts'

function path(battle = '', quality = '', tarot = '') {
  const p = empty()
  p.crystal = 1320
  p.talents = unlit()
  for (const [branch, route] of [battle,quality,tarot].entries())
    for (const node of route) invest(p,branch,Number(node))
  return p.talents
}
const routes = {
  none: path(),
  six: path('013467'),
  ward: path('013468'),
  elements: path('', '023567'),
  tarot: path('', '', '013468'),
  full: path('013467','023567','013468'),
  defense: path('023568','013468','023567'),
  hard: path('013467','023567','013468'),
}
type Route = keyof typeof routes

function samples() {
  const rolls=100000
  for (const route of ['', '0', '013', '01346', '013467', '013468', '023567']) {
    const s = start(701,'q','campaign',0,path('',route))
    const elements = [0,0,0,0], affixes = [0,0,0,0]
    let pairs = 0
    for (let i=0;i<rolls;i++) {
      const g = make(s,i%6)
      elements[g.quality]!++
      affixes[g.aff[0]!.q]!++
      if (g.aff.length === 2) pairs++
    }
    console.log(route || '初始', '元素',elements,'首词条',affixes,'双词条',pairs)
  }
  for (const route of ['', '0']) {
    const s = start(7345,'e5','campaign',0,path('',route))
    s.cards=['E5']
    const counts=[0,0,0,0]
    for(let i=0;i<rolls;i++) counts[goldRuleRewards(s,GOLD_REWARD_COST)[0]!.quality]!++
    console.log('黄金法则',route ? '微光' : '初始',counts)
  }
  const s = start(22,'fool','campaign',0,routes.tarot)
  s.gold=100
  for (let i=1;i<=20;i++) {
    s.gold+=departureBonus(s)
    if (i%5 === 0) console.log('愚者',i,s.gold)
  }
}

function fight(route:Route, n:number) {
  const captures=[5,10,15,20]
  const cleared=captures.map(()=>0)
  for (let seed=1;seed<=n;seed++) {
    const report=play(seed,false,'campaign',route==='hard'?5:0,{
      reactionFrames:8, prepare:s=>prepare(s,true,45),
    },routes[route])
    captures.forEach((wave,i)=>{if (report.done>=wave) cleared[i]!++})
  }
  console.log(route,n,'局，通过第 5 / 10 / 15 / 20 波',cleared)
}

if (!isMainThread) {
  const {route,count} = workerData as {route: Route; count: number}
  fight(route,count)
} else if (process.argv[2] === 'combat') {
  const count=Number(process.argv[3] ?? 60)
  if (!Number.isSafeInteger(count) || count < 1) throw Error('每组局数需为正整数')
  const pending = Object.keys(routes)
  const next = () => {
    const route = pending.shift()
    if (route) new Worker(new URL(import.meta.url), {workerData:{route,count}}).once('exit',next)
  }
  for(let i=0;i<4;i++) next()
} else samples()
