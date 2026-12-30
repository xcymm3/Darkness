// node scripts/boost-balance.ts [campaigns per arm] [controlled preps per arm]
// Same seed list in every arm. Never inject an item or alter enemy stats.
import { isMainThread, workerData, Worker } from 'node:worker_threads'
import { boosts, make, start, type Gem, type Run } from '../src/game/state.ts'
import { beginPrep, buy, evolve, feedOutcome, merge, nudge, nudgeCost, nudgePreview, price, refill, refreshesLeft, sell, spin, spinCost } from '../src/game/prep.ts'
import { play } from './play.ts'

const ids = ['base', ...Object.keys(boosts), 'P2save']
const campaigns = Number(process.argv[2] ?? 32)
const trials = Number(process.argv[3] ?? 5000)
const round = (x:number) => +x.toFixed(4)
const bestColumn = (s:Run) => [0,1,2].map(i => {
  const p = nudgePreview(s,i)
  return {i, score:p.certain.length * 10 + p.possible.length}
}).sort((a,b)=>b.score-a.score)[0]!

function controlled(id:string) {
  const sum = {refreshes:0,prizes:0, fire:0,lines:0, premium:0, traits:0, gold:0, gain:0, offered:0, extra:0}
  for(let seed=1;seed<=trials;seed++){
    const s=start(seed*113)
    s.cards = id==='base' ? [] : [id]
    s.done=3
    s.gold=200
    beginPrep(s)
    // One safe five-piece feed. Fix the starter affixes so every arm pays identical XP.
    const base=s.slots[0]=make(s,0,{quality:0})
    for(let j=0;j<5;j++){
      const g=make(s,0,{quality:0})
      g.aff=[{q:0,kind:0,v:8,bind:-1}]
      s.tray.push(g)
    }
    sum.gain+=feedOutcome(base,s.tray,s).gain
    merge(s,base.id,s.tray.map(g=>g.id))
    sum.offered+=Number(s.evolution!.choices.some(a=>a.q>=2))
    while(s.evolution)evolve(s,0)
    // Sell a 40-gold item from last wave. Use all free shop refreshes.
    s.owned=[{id:'G3',wave:2,paid:40}]
    if (id==='E5') s.netSpent=60
    sell(s,0)
    while(refreshesLeft(s))refill(s)
    sum.refreshes+=s.refresh
    for(let i=0;i<4;i++){
      if(i%2)nudge(s,bestColumn(s).i)
      else spin(s)
      sum.lines+=s.rounds[0]!.lines.length
      sum.prizes+=s.rounds[0]!.amount
    }
    sum.extra+=s.tray.length
    sum.fire+=s.tray.filter(g=>g.t===0).length
    sum.premium+=s.tray.filter(g=>g.quality>=2).length
    sum.traits+=s.tray.filter(g=>g.aff[0]!.q>=2).length
    sum.gold+=s.gold
  }
  return Object.fromEntries(Object.entries(sum).map(([k,v])=>[k,round(v/trials)]))
}

function campaign(id:string,seed:number) {
  let draws=0,prizes=0,experience=0,feasts=0,epics=0,sales=0,rerolls=0,queued=0
  const r=play(seed,false,'campaign',0,{reactionFrames:8,
    prepare(s) {
      // Replace every scheduled choice with a single experimental card from wave 1 onward.
      if(s.done===1 && id!=='base')s.cards=[id==='P2save'?'P2':id]
      if(s.phase==='choose')beginPrep(s)
      const priority=['C3','B7','H2','H3','T1','B3','G2','G5','C2','G1','H1','T3','F1','G4','B9','B1','P2','C1']
      const best=()=>priority.find(k=>s.stock.includes(k)&&price(s,k)+30<=s.gold)
      while(refreshesLeft(s) && !best()){refill(s);rerolls++}
      const item=best()
      if(item) {
        if(s.owned.length===6){
          const weakest=s.owned.map(o=>priority.indexOf(o.id))
          if(priority.indexOf(item)<Math.max(...weakest)){
            sell(s,weakest.indexOf(Math.max(...weakest))); sales++
          }
        }
        if(s.owned.length<6)buy(s,s.stock.indexOf(item))
      }
      while(s.gold>=spinCost(s)||s.spins&&nudgeCost(s)===0){
        const col=s.spins?bestColumn(s):null
        if(col && (col.score>=10 || s.spins===2 || s.gold<spinCost(s)))nudge(s,col.i)
        else spin(s)
      }
      draws+=s.spins
      prizes+=s.tray.length
    },
    feed(s){
      const targets=s.slots.filter((g):g is Gem=>!!g).sort((a,b)=>b.quality-a.quality)
      const parts=s.bag.filter((g):g is Gem=>!!g)
      const use=(g:Gem, group:Gem[])=>{
        if(group.length>=5)feasts++
        experience+=feedOutcome(g,group,s).gain
        merge(s,g.id,group.map(x=>x.id))
        while(s.evolution){
          const choices=s.evolution.choices
          const best=choices.reduce((a,b)=>a.q>=b.q?a:b)
          epics+=Number(best.q>=2)
          evolve(s,choices.indexOf(best))
        }
      }
      while(parts.length){
        const g=targets.filter(g=>g.l<10).sort((a,b)=>a.l-b.l)[0]
        if(!g)break
        const i=parts.findIndex(p=>p.t===g.t)
        if(g.l>=2 && parts.length>=5)use(g,parts.splice(0,5))
        else if(id==='P2save' && g.l>=2 && parts.length<5 && s.done!==9 && s.done<19){
          queued+=parts.length
          break
        } else use(g,parts.splice(Math.max(0,i),1))
      }
    }
  })
  return {done:r.done, boss:Number(r.done>=10), draws, prizes, experience, epics, sales, rerolls, feasts, queued,
    boxGold:r.waves.reduce((n,w)=>n+(w.boxGold??0),0)}
}
function run(id:string){
  const micro=trials && id!=='P2save'?controlled(id):{}
  const sample=Array.from({length:campaigns},(_,i)=>campaign(id, 41701+i*193))
  const avg=Object.fromEntries(Object.keys(sample[0]??{}).map(k=>[k,round(sample.reduce((n,r)=>n+r[k as keyof typeof r],0)/campaigns)]))
  console.log(JSON.stringify({id,name:id==='P2save'?'饕餮（囤料）':boosts[id]?.name??'无强化',micro,avg,done:sample.map(s=>s.done)}))
}
if(isMainThread){
  const count=2
  for(let i=0;i<count;i++)new Worker(new URL(import.meta.url),{workerData:ids.filter((_,j)=>j%count===i),argv:process.argv.slice(2)})
}else for(const id of workerData as string[])run(id)
