// Single-target reference values and a two-phase sensitivity analysis.
// No player controller or inference about human win rates.
import assert from 'node:assert/strict'
const round=x=>Number(x.toFixed(2))
const basic=[1,.95,1.02,1.1]
// One isolated target. Ring uses a fixed distance of 40, initial angle sampled.
// For piercing ice count one central spear and one spike only.
function orbit(distance) {
  let total=0
  for(let phase=0;phase<360;phase++) {
    const hit=new Set()
    for(let i=0;i<=720;i++) {
      const r=40+30*(1-Math.abs(i/360-1))
      for(let j=0;j<6;j++) {
        const angle=(phase+j*60+i/2)*Math.PI/180
        if(r*r+distance*distance-2*r*distance*Math.cos(angle)<=529+1e-8) hit.add(j)
      }
    }
    total+=hit.size
  }
  return total/360
}
const ring=[16,17,25,40,55,70,90,94].map(d=>[d,d>=17&&d<=63?3:0,orbit(d)])
assert(ring[0][2]===0 && ring[7][2]===0)
// k3, k4. Rain centre hits at start/end only. Poison pool excludes edge pools.
// Dose assumes continuous attacks every 2 s and 3 hits per volley after buildup.
const routes=[
  ['爆裂火球',1.30,1.30+2*.25],
  ['流星火雨',2*.36,2*.30+.78],
  ['环绕火焰',3*.40,orbit(40)*.24],
  ['寒冰长矛',1.05,.90+.35],
  ['暴风雪',4*.24,6*.20],
  ['寒冰新星',.85,3*.36],
  ['连锁闪电',.80,.85],
  ['雷霆审判',3*.46,6*.28],
  ['雷电浮游炮',2*.55,4*.30+.75/3],
  ['腐蚀毒池',6*.20,6*.22],
  ['剧毒飞弹',3*(.18+3*.08),3*(.20+3*.08)+.60],
  ['瘟疫孢子',3*(.16+3*.06),3*(.20+3*.07)]
]
const dps=routes.map(([name,a,b])=>{
  const v=[12/2*1.084*5*a,12/2*1.084*12*b]
  return [name,...v.map(round),...v.map(d=>round(6800/d))]
})
const base=basic.map(k=>[1,2.2].map(level=>round(6*1.084*k*level)))
// Compare three full 3-slot mid-roll loadouts and one control.
// Nine actual traits per Lv.3: +4% each x2, +3% speed, +3pp crit,
// +15pp crit damage and four inactive foreign traits. T1, F3, B1 owned.
// T1 active for 1/3 of hits. B1 adds no damage. F3 assumed diverted to adds.
const groups={single:[7,10,0],area:[1,4,9],mixed:[0,3,7],weak:[0,3,7]}
const results={}
for(const [key,slots] of Object.entries(groups)) {
  const unit=key==='weak'?6*1.084*2.2:6*5*1.03*(1+.15*.85)*(1+.08+.15/3)
  const rate=slots.reduce((a,i)=>a+routes[i][1]*unit,0)
  // Retained DPS, including loss of screen time, missed ground ticks and diversion.
  const time=(hp,p1,p2)=>hp/2*(1/p1+1/p2)/rate
  results[key]={rate:round(rate),seconds:[5600,6800,8000].map(hp=>round(time(hp,.82,.62))),
    fast:round(time(6800,.95,.85)),slow:round(time(6800,.65,.45))}
}
// Death on initial contact and recoveries use the same ordering as 05.
// Controlled exposure test: 0.3 s contact per 5 s, a 15 damage hit every 15 s.
function exposure(contact,hit) {
  let hp=100
  for(let tick=1;tick<=900;tick++) {
    if((tick-1)%50<contact) hp-=2
    if(tick%150===0) hp-=hit
    if(hp<=0) return {death:tick/10}
    if(tick%10===0) hp=Math.min(100,hp+1)
  }
  return {remaining:hp}
}
assert(exposure(50,0).death===5.3)
function infection(generations) {
  let frontier=[0]
  const seen=new Set(frontier)
  const sizes=[1]
  for(let i=0;i<generations;i++){
    const next=[]
    for(const origin of frontier) {
      const targets=Array.from({length:12},(_,j)=>j)
        .filter(j=>!seen.has(j)&&Math.abs(origin-j)*10<=110)
        .sort((a,b)=>Math.abs(origin-a)-Math.abs(origin-b)||a-b)
      for(const j of targets.slice(0,2)) { next.push(j);seen.add(j) }
    }
    sizes.push(next.length)
    frontier=next
  }
  return sizes
}
assert.deepEqual(infection(2),[1,2,4])
const waves=Array.from({length:11},(_,n)=>Array.from({length:Math.min(n,9)},(_,i)=>Math.ceil((i+1)/2)).reduce((a,b)=>a+b,0)+(n===10?15:0))
assert.equal(waves[10]*23+50,970)
console.log(JSON.stringify({base,dps,ring,results,exposure:[1,2,3,4].map(t=>exposure(t,15)),spread:infection(2),waves}))
