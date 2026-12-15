// 独立的第九次战备样本，刷新即清空。与游戏存档和随机数流隔离。
const types = ['火','冰','电','毒']
const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
const double = [0,0,0,1,0,2,2,0,3]
const pick = n => Math.floor(Math.random()*n)
const hits = board => lines.filter(line=>line.every(i=>board[i]===board[line[0]]))
const range = n => Array.from({length:n},(_,i)=>i)
const lv = ['','Ⅰ','Ⅱ','Ⅲ','Ⅳ']
const forms = e => e.l<3 ? types[e.t]+'元素' : catalog.routes[e.t*3+e.route][e.l-3]
const identity = e => e ? forms(e)+' '+lv[e.l] : '空'
const count = a => a.filter(Boolean).length
const cost = s => 10+5*s.paid
const refreshCost = s => 3+s.refresh*2
const locationOf = (s,e) => s.slots.includes(e) ? s.slots : s.bag
const usable = (a,t) => a.bind===null || a.bind===t
const quality = e => Math.max(...e.aff.map(a=>a.q))
function make(s,t,l=1,q=0){
  const id = ++s.serial
  const aff = range(3**(l-1)).map((_,i)=>{
    const rank = i ? 0 : q
    if(rank===3)return {bind:null,q:rank,label:'自身每轮 10% 额外施放'}
    return (i+id)%3 ? {bind:t,q:rank,label:types[t]+'系伤害 +'+[4,8,12,12][rank]+'%'}
      : {bind:null,q:rank,label:'自身攻速 +'+[2,5,8,8][rank]+'%'}
  })
  return {id,t,l,route:id%3,locked:false,aff,stats:[9+pick(7),((16+pick(9))/10).toFixed(1),5+pick(16),140+pick(61)]}
}
function sample(size=16){
  const s={gold:286,paid:0,total:40,tickets:1,refresh:0,serial:0,spins:0,
    board:[0,2,3,1,0,1,3,1,2],won:[],fresh:[],reward:'',boost:-1,
    bag:Array(36).fill(null),slots:[],stock:[0,6,9,12],locks:[false,false,false,false],owned:[]}
  s.slots=[make(s,0,2),make(s,1,2),make(s,2)]
  s.slots[0].locked=true
  range(size).forEach(i=>{
    const t=[0,0,1,2,3,1,3,0,0,2,1,3][i%12]
    s.bag[i]=make(s,t,i<3?2:i===4||i===10?3:1,i===3?2:0)
  })
  s.bag[5].locked=true
  return s
}
function spin(s,free=false){
  if(free ? !s.tickets : s.gold<cost(s)) return false
  if(free) s.tickets--
  else { s.gold-=cost(s); s.paid++; s.total++ }
  do {
    s.board = s.spins===0 ? [...double] : range(9).map(()=>pick(4))
    s.won = hits(s.board)
  } while(!free && s.total%5===0 && !s.won.length)
  s.spins++
  const rolls=s.won.map(line=>s.board[line[0]])
  const n=rolls.length
  if(s.boost===4) range(9).filter(i=>s.won.filter(l=>l.includes(i)).length>=2).forEach(i=>rolls.push(s.board[i]))
  if(s.boost===0||s.boost===1) s.won.filter(line=>line[1]-line[0]===(s.boost===0?1:3)).forEach(l=>rolls.push(s.board[l[0]]))
  if(n===2) s.gold+=3
  const lost=[0,0,0,0]
  s.fresh=[]
  rolls.forEach((t,i)=>{
    const pos=s.bag.indexOf(null)
    if(pos<0){ lost[t]++; return }
    const e=make(s,t,1,n===8&&!i?3:n>=4||n===3&&!i?1:0)
    s.bag[pos]=e
    s.fresh.push(e.id)
  })
  const loss=lost.map((v,i)=>v?types[i]+'×'+v:'').filter(Boolean).join(' ')
  s.loss=loss
  s.reward=n ? n+' 线 · 入库 '+s.fresh.length+(n===2?' · +3 金币':'')+(loss?' · 损失 '+loss:'') : '未连线 · 无奖励'
  return true
}
function eligible(s,base,e){
  return !!base && !!e && e!==base && base.l<4 && e.l===base.l && !e.locked && s.bag.includes(e)
}
function fill(s,base,selected,filter=-1){
  const priority=e=>e.t!==base.t?2:e.aff.every(a=>usable(a,base.t))?0:1
  const extra=s.bag.filter(e=>eligible(s,base,e) && !selected.includes(e) && (filter<0||filter===e.t)
    && quality(e)<2 && (e.t===base.t||e.aff.every(a=>usable(a,base.t))))
  extra.sort((a,b)=>priority(a)-priority(b)||quality(a)-quality(b)||a.id-b.id)
  return [...selected,...extra].slice(0,2)
}
function merge(s,base,mats){
  const list=locationOf(s,base)
  if(!base || !list.includes(base) || mats.length!==2 || new Set(mats).size!==2 ||
     !mats.every(e=>eligible(s,base,e))) return null
  const product={...base,id:++s.serial,l:base.l+1,aff:[base,...mats].flatMap(e=>e.aff)}
  if(product.l===3) product.route=null
  list[list.indexOf(base)]=product
  mats.forEach(e=>{s.bag[s.bag.indexOf(e)]=null})
  return product
}
function exchange(s,e,i){
  if(!e || i<0 || i>2) return false
  const list=locationOf(s,e), from=list.indexOf(e)
  if(from<0 || list===s.slots && (!s.slots[i] || from===i)) return false
  list[from]=s.slots[i]
  s.slots[i]=e
  return true
}
const price=i=>[45,90,150,230][['普通','稀有','史诗','传说'].indexOf(catalog.gear[i][2])]
function buy(s,i){
  const id=s.stock[i]
  if(id===null || s.gold<price(id))return false
  s.gold-=price(id)
  s.owned.push(id)
  s.stock[i]=null
  s.locks[i]=false
  return true
}
function restock(s){
  if(s.locks.every(Boolean)||s.gold<refreshCost(s))return false
  s.gold-=refreshCost(s)
  s.refresh++
  s.stock=s.stock.map((id,i)=>s.locks[i]?id:null)
  s.stock.forEach((id,i)=>{
    if(id!==null)return
    const r=pick(100), tier=r<21?45:r<53?90:r<83?150:230
    // 样机从无需干预的战斗装备中选取。
    const pool=range(24).filter(x=>price(x)===tier && (catalog.gear[x][3]!=='唯一'||![...s.owned,...s.stock].includes(x)))
    s.stock[i]=pool.length?pool[pick(pool.length)]:0
  })
  return true
}
