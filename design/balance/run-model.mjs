// Run with Node 22+. Offline GDD model, no imports from the game.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const runs = Number(process.argv[2] ?? 5000)
assert(Number.isSafeInteger(runs) && runs > 0)
const read = name => readFileSync(new URL('../gdd/' + name + '.md', import.meta.url), 'utf8')
const rows = name => read(name).split(/\r?\n/).filter(s => s.startsWith('|')).map(s => s.split('|').slice(1,-1).map(v => v.trim()))
const gear = rows('gold-and-equipment-shop')
const odds = gear.filter(r => /^[1-9]$/.test(r[0]) && r.length === 5).map(r => r.slice(1).map(Number))
const tiers = ['普通','稀有','史诗','传说']
const prices = [45,90,150,230]
const pools = tiers.map(t => gear.filter(r => r[2] === t).map(r => r[0]))
const unique = new Set(gear.filter(r => r[3] === '唯一').map(r => r[0]))
const tier = Object.fromEntries(pools.flatMap((p,i) => p.map(id => [id,i])))
const want = new Set('F1 F3 F5 F7 F9 F11 X1 T1 T2 T3 T4 T5 T6'.split(' '))
const priority = 'M1 M2 R3 C1 C2 L4 L3 L1 L2 R2 R1 E1 L6 L5 E5 C5 L7 R4 R5 Q5'.split(' ')
const cards = rows('slot-machine').filter(r => /^[LCEMQR]\d$/.test(r[0]) && r.length === 4)
const targets = rows('enemies-and-waves').filter(r => /^[1-9]$/.test(r[0]) && r.length===6 && /^\d+$/.test(r[1])).map(r => +r[2])
const sum = a => a.reduce((x,y) => x+y,0)
assert(odds.length===9 && odds.every(r=>sum(r)===100) && sum(targets)===630)
assert(cards.length===32 && unique.size===9 && pools.flat().length===36)
function rng(seed) {
  let x = seed >>> 0
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}
const pick = (a,r) => a[Math.floor(r()*a.length)]
const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
function scan(b) {
  const hits=[]
  for(let i=0;i<8;i++) {
    const [x,y,z] = lines[i]
    if(b[x]===b[y] && b[y]===b[z]) hits.push(i)
  }
  return hits
}
function refill(b, hits, cell) {
  for(const i of hits) for(const k of lines[i]) b[k]=-1
  for(let c=0;c<3;c++) {
    let dst=c+6
    for(let k=c+6;k>=c;k-=3) if(b[k]>=0) { b[dst]=b[k]; dst-=3 }
    while(dst>=c) { b[dst]=cell(); dst-=3 }
  }
}
function bundle(b,h,c,round,streak) {
  const out=h.map(i=>b[lines[i][0]])
  for(let j=1;j<=4;j++) if(c['L'+j]) for(const i of h) {
    if(j===4 ? lines[i].includes(4) : Math.floor(i/3)===j-1) {
      out.push(b[lines[i][0]])
      if(j===3) out.push(b[lines[i][0]])
    }
  }
  if(c.L5 && h.length>1) {
    const visits=Array(9).fill(0)
    for(const i of h) for(const k of lines[i]) visits[k]++
    visits.forEach((n,k)=>{ if(n>=2) out.push(b[k]) })
  }
  if(c.L6 && h.length>=2) for(const i of h) out.push(b[lines[i][0]])
  if(c.C2) for(const i of h) for(let j=1;j<round;j++) out.push(b[lines[i][0]])
  for(let j=0;j<streak;j++) out.push(out[0])
  return out
}
const matrix = rows('elements-and-affixes').filter(r=>['专属','自身','全局'].includes(r[0]) && r.length===6)
  .map(r=>r.slice(2).map(v=>parseFloat(v)/100))
assert(matrix.length===12 && matrix.flat().every(Number.isFinite))
const part = (e,q,type,scope) => ({e,q,type,scope})
const base = (e,a,t,c,m,traits) => ({e,a,t,c,m,traits,raw:a/t*(1+c*(m-1))})
const starter = () => base(0,12,2,.12,1.70,[part(0,0,0,0)])
const power = [1,2.2,5,12]
// Isolated expected primary-segment DPS. Every slot receives each active global once.
function output(team,boss=null,top=12) {
  const global = [0,0,0,0,0]
  const stats = team.map(({x})=>{
    const v=[0,0,0,0,0]
    for(const t of x.traits) {
      if(!t.scope && x.e!==t.e) continue
      const to=t.scope===2 ? global : v
      if(t.q===4) to[4]+=[.15,.10,.05][t.scope]
      else if(t.type===4) to[0]+=[.16,.10,.06][t.scope]
      else to[t.type]+=matrix[4*t.scope+t.type][t.q]
    }
    return v
  })
  return sum(team.map(({x,l},i)=>{
    const [d,s,c,m,extra]=stats[i].map((a,j)=>a+global[j])
    let damage=d, speed=s, k=1
    if(boss) {
      // Fixed routes by element: burst, spear, judgement, pool.
      const kinds=new Set(team.map(slot=>slot.x.e))
      const same=team.filter(slot=>slot.x.e===x.e).length
      k=(l<2?[1,.95,1.02,1.10]:l===2?[1.3,1.05,1.38,1.2]:[1.8,1.25,1.68,1.32])[x.e]
      damage+=(boss.T1||0)*.15/3+(boss.T2||0)*.18/3
      if(kinds.size===3) damage+=(boss.T4||0)*.20
      if(same>=2) speed+=(boss.T3||0)*.18
    }
    return x.a/x.t*(1+(x.c+c)*(x.m+m-1))*(1+damage)*(1+speed)*(1+extra)*(l===3?top:power[l])*k
  }))
}
function run(id,opt) {
  // Independent streams for income, draft, spins, traits, shelves and interventions.
  const streams=Array.from({length:6},(_,k)=>rng(20261215+Math.imul(1+id*6+k,0x9e3779b1)))
  const [income,draft,spin,roll,shelf,action]=streams
  const c={},owned={}, families=new Set()
  const levels=[[starter()],[],[],[]]
  let gold=0, locked=null, P=0, tickets=0, pity=0, streak=0, wins=0, last=null
  let total=1, room, low, high, charge, w
  const m={income:0,bonus:0,cost:0,shop:0,refresh:0,paid:0,free:0,buy:0,first5:0,
    due:0,lost:0,overflow:0,peak:0,craft:0,full3:0,first3:10,two:0,blank:0,rareAt:0,legendAt:0,rare:0,legend:0,bank:0,rounds:[]}
  function drawGear(exclude) {
    const legal=pools.map(p=>p.filter(x=>!unique.has(x)||(!owned[x]&&!exclude.includes(x))))
    const weights=odds[w].map((v,i)=>legal[i].length?v:0)
    let n=shelf()*sum(weights)
    for(let i=0;i<4;i++) if((n-=weights[i])<0) return pick(legal[i],shelf)
    throw Error('empty tier')
  }
  function choose() {
    const pool=cards.filter(([x,,need])=>!c[x]&&(need==='无'||(x==='L7'?families.has('L'):c[need]))).map(r=>r[0])
    const take=fn=>{
      const sub=pool.filter(fn)
      return pool.splice(pool.indexOf(pick(sub.length?sub:pool,draft)),1)[0]
    }
    const a=take(x=>w?families.has(x[0]):x[1]==='1')
    const b=take(()=>true)
    const d=take(x=>x[0]!==a[0] && x[0]!==b[0])
    const three=[a,b,d]
    const random=pick(three,draft)
    const selected=(opt.volume && priority.find(x=>three.includes(x)))||random
    if(!opt.plain) { c[selected]=true; families.add(selected[0]) }
  }
  function trait(e,floor=0) {
    const u=roll()*100, v=roll()
    const q=Math.max(floor,u<55-(c.Q1?10:0)-(c.Q4?2:0)?0:u<80-(c.Q4?2:0)?1:u<93-(c.Q4?2:0)?2:u<99-(c.Q4?2:0)?3:4)
    return part(e,q,Math.floor(roll()*(q===3?5:4)),v<.55?0:v<.9?1:2)
  }
  function newItem(e,floor) {
    const first=trait(e,floor)
    const t=[first]
    if(c.Q3 && roll()<.25) t.push(trait(e))
    return base(e,9+Math.floor(roll()*7),(16+Math.floor(roll()*9))/10,
      (5+Math.floor(roll()*16))/100,(140+Math.floor(roll()*61))/100,t)
  }
  function deliver(x) {
    m.due++
    if(room<=0) { m.lost++;return }
    room--
    total++
    levels[0].push(x)
    if(!m.rareAt && x.traits[0].q>=2) m.rareAt=w+1
    if(!m.legendAt && x.traits[0].q===4) m.legendAt=w+1
    if(x.traits[0].q>=2) m.rare++
    if(x.traits[0].q===4) m.legend++
  }
  function merge() {
    // Select the best raw body at each tier. Prefer same-colour fodder, then weakest.
    for(let l=0;l<3;l++) {
      const pool=levels[l]
      while(true) {
        const need=(l===0 && low || l===1 && high)?2:3
        if(pool.length<need || (!opt.greedy && total-need+1<3)) break
        if(opt.noFourth && l===2) break
        if(opt.protect && l===2 && pool.length+levels[3].length-2<3) break
        if(need===2) { if(l===0) low=false; else high=false }
        const core=pool.splice(opt.first?0:pool.indexOf(pool.reduce((a,b)=>a.raw>=b.raw?a:b)),1)[0]
        if(!opt.first) pool.sort((a,b)=>Number(a.e!==core.e)-Number(b.e!==core.e)||a.raw-b.raw)
        const mats=pool.splice(0,need-1)
        for(const x of mats) core.traits.push(...x.traits)
        if(c.M4) for(const t of core.traits) if(!t.scope && t.e!==core.e && roll()<.3) t.e=core.e
        if(c.M5) {
          const eligible=core.traits.filter(t=>t.q<2)
          if(eligible.length) pick(eligible,roll).q++
        }
        if(c.M3 && need===3 && mats.every(x=>x.e===core.e)) core.traits.push(trait(core.e))
        levels[l+1].push(core)
        total-=need-1
        if(need===2) m.two++
        m.craft++
        if(l===1) m.first3=Math.min(m.first3,w+1)
      }
    }
    assert(total===sum(levels.map(a=>a.length)))
  }
  function pull(free,price) {
    const start=m.due
    room=36-Math.max(0,total-3)
    if(free) { tickets--;m.free++ } else { P++;gold-=price;m.cost+=price }
    const guaranteed=!free && P%5===0
    const bias=charge.S2>0, lockedCentre=charge.S1>0 && last!==null
    if(bias) charge.S2--
    if(lockedCentre) charge.S1--
    const cell=()=>Math.max(0,Math.floor(spin()*(bias?5:4))-(bias?1:0))
    function judge(b) {
      if(c.R5) for(let e=0;e<4;e++) if(b.filter(x=>x===e).length>=7) { b.fill(e);break }
      return scan(b)
    }
    let b,h
    function reroll() {
      b=Array.from({length:9},cell)
      if(lockedCentre) b[4]=last
      h=judge(b)
    }
    do { reroll() } while(guaranteed&&!h.length)
    if(!h.length) {
      // Best visible single change, never more than one rescue.
      for(const key of ['S5','S4','S3']) if(charge[key]) {
        if(key==='S3') { charge[key]--;reroll();break }
        let best=b
        for(let i=0;i<9;i++) for(let j=key==='S5'?0:i+1;j<(key==='S5'?4:9);j++) {
          const trial=b.slice()
          if(key==='S5') trial[i]=j
          else [trial[i],trial[j]]=[trial[j],trial[i]]
          const hits=judge(trial)
          if(hits.length>h.length) { best=trial;h=hits }
        }
        if(h.length) { charge[key]--;b=best;break }
      }
    }
    last=b[4]
    if(!h.length) {
      if(!free && c.E3) { gold+=Math.floor(price/2);m.bonus+=Math.floor(price/2) }
      if(!free && c.R4) streak=Math.min(3,streak+1)
      return
    }
    if(!free && c.E5 && ++wins%5===0) tickets++
    const mult=(guaranteed&&c.R1?2:1)*(!free&&c.R3?2:1)*(c.R2 && action()<(opt.chance??.08)?(opt.mult??3):1)
    let copied=false
    for(let round=1;h.length;round++) {
      last=b[4]
      const n=h.length
      const bonus=(n===2?3:0)+(c.C3&&round>1?3:0)+(c.E4?2*n:0)
      gold+=bonus
      m.bonus+=bonus
      const seq=bundle(b,h,c,round,free?0:streak)
      if(!free) streak=0
      const count=seq.length*mult*(c.L7&&n>=3?2:1)
      for(let i=0;i<count;i++) {
        let floor=n>=4||n===3&&i===0||round>=3&&c.C4?2:0
        if(c.Q2 && ++pity%5===0) floor=2
        if(n===8 && i===0) floor=4
        const x=newItem(seq[i%seq.length],floor)
        deliver(x)
        if(!copied && c.Q5 && x.traits[0].q===4) {
          deliver({...x,traits:x.traits.map(t=>({...t}))})
          copied=true
        }
      }
      if(!c.C1 || round===(c.C5?10:5)) break
      refill(b,h,cell)
      h=judge(b)
    }
    last=b[4] // The last refill may itself be a miss.
    m.peak=Math.max(m.peak,m.due-start)
    if(!opt.hold) merge()
  }
  for(w=0;w<9;w++) {
    const kills=opt.poor?Math.floor(targets[w]*.7):targets[w]
    let amount=20+2*kills+2*Math.floor(kills/10)*(owned.B2||0)+(owned.B4?Math.min(20,Math.floor(gold/10)):0)
    for(let k=0;k<kills;k++) {
      const u=income()
      if(u<.05 && income()<.8) amount+=(u<.04?5:u<.049?20:100)+2*(owned.B1||0)
    }
    const gifts=[]
    for(let i=0;i<2;i++) if(income()<(opt.poor ? .35:.5)) {
      const z=income()
      if(z<.9) amount+=z<.55?20:z<.8?40:80
      else gifts.push(drawGear(gifts))
    }
    for(const x of gifts) { owned[x]=(owned[x]||0)+1; if(unique.has(x)&&locked===x) locked=null }
    m.income+=amount
    gold+=amount
    choose()
    low=c.M1;high=c.M2
    charge=Object.fromEntries([3,2,2,1,1].map((n,k)=>['S'+(k+1),owned['S'+(k+1)]?n:0]))
    if(c.E1) tickets++
    if(!opt.hold) merge()
    let p=0
    while(true) {
      if(tickets) { pull(true,0);continue }
      const cost=Math.ceil((10+5*(c.E2?Math.floor(p/2):p))*(c.R3?1.5:1))
      if(gold<cost || p>=(opt.goal??5)) break
      pull(false,cost)
      p++
    }
    if(opt.hold) merge()
    if(!w && p>=5) m.first5=1
    for(let r=0;r<=2;r++) {
      const fee=2*r+1
      if(r) {
        if(gold<fee+45) break
        gold-=fee
        m.refresh+=fee
      }
      const goods=locked?[locked]:[]
      while(goods.length<4) goods.push(drawGear(goods))
      locked=null
      goods.sort((a,b)=>tier[b]-tier[a])
      for(const x of goods) {
        if(!(want.has(x)||opt.tools&&x[0]==='S') || owned[x]&&!opt.repeat) continue
        const price=Math.ceil(prices[tier[x]]*(owned.B3 ? .9:1))
        if(gold<price) { locked??=x;continue }
        owned[x]=(owned[x]||0)+1
        gold-=price
        m.shop+=price
        m.buy++
      }
    }
    const team=levels.flatMap((arr,l)=>arr.map(x=>({x,l}))).sort((a,b)=>b.l-a.l||b.x.raw-a.x.raw).slice(0,3)
    if(!w && !m.due) m.blank=1
    m.rounds.push(output(team))
    if(w===8) {
      const seconds=3400*(1/.82+1/.62)/output(team,owned)
      m.boss=seconds
      m.reduced=3400*(1/.82+1/.62)/output(team,owned,8)
      m.fastBoss=Number(seconds<30)
    }
    assert(gold>=0 && gold===m.income+m.bonus-m.cost-m.shop-m.refresh)
  }
  assert(total<=39 && m.lost<=m.due && P%1===0 && tickets===0)
  assert(1+m.due-m.lost-2*m.craft+m.two===total)
  m.atBudget=Number(m.buy>=7&&m.buy<=10)
  m.gotLegend=Number(m.legend>0)
  m.bank=gold
  m.paid=P/9
  m.overflow=Number(m.lost>0)
  m.lv4=levels[3].length
  m.full3=Number(levels[2].length+m.lv4>=3)
  m.basic=Number(m.lv4===1||m.lv4===2)
  m.strong=Number(m.lv4>=3&&m.lv4<=5)
  m.burst=Number(m.lv4>=6)
  m.slots=Math.min(total,3)
  return m
}

const rnd=n=>Number(n.toFixed(4))
function stats(data) {
  const out={}
  for(const k of Object.keys(data[0])) if(k!=='rounds') out[k]=rnd(sum(data.map(x=>x[k]))/runs)
  const q=(v,p)=>rnd(v.sort((a,b)=>a-b)[Math.ceil(p*v.length)-1])
  for(const key of ['rareAt','legendAt']) {
    const obtained=data.map(x=>x[key]).filter(Boolean)
    out[key]=obtained.length?rnd(sum(obtained)/obtained.length):null
  }
  out.dps=targets.map((_,i)=>q(data.map(x=>x.rounds[i]),.5))
  out.reducedMedian=q(data.map(x=>x.reduced),.5)
  out.bossSeconds=[.1,.5,.9].map(p=>q(data.map(x=>x.boss),p))
  out.peak99=q(data.map(x=>x.peak),.99)
  out.first3Median=q(data.map(x=>x.first3),.5)
  out.end=[.1,.5,.9].map(p=>q(data.map(x=>x.rounds[8]),p))
  return out
}
const board=[0,0,0,2,0,2,1,0,3]
const test={L1:true,L4:true,L5:true,C2:true}
assert.equal(bundle(board,scan(board),test,1,0).length,5)
const refillCells=[3,0,2,2,1]
refill(board,scan(board),()=>refillCells.shift())
assert.deepEqual(board,[3,2,1,2,2,2,1,0,3])
assert.equal(bundle(board,scan(board),test,2,0).length,4)
assert(Math.abs(output([{x:starter(),l:0}])-6.76416)<1e-8)
const policies={plain:{plain:true},few:{goal:3},normal:{},many:{goal:7},poor:{poor:true},
  volume:{volume:true},tools:{volume:true,tools:true},greedy:{greedy:true},hold:{hold:true},repeat:{repeat:true},
  first:{first:true},noFourth:{noFourth:true},firstNoFourth:{first:true,noFourth:true},
  protect:{protect:true},r2Odds:{volume:true,chance:.10},r2Factor:{volume:true,mult:5}}
const results={}
for(const [label,opt] of Object.entries(policies)) {
  results[label]=stats(Array.from({length:runs},(_,i)=>run(i,opt)))
}
console.log(JSON.stringify({runs,results},null,2))
