// 在仓库根执行 node design/ux/preview/verify.mjs，无需浏览器或依赖。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const context={assert}
runInNewContext(read('catalog.js')+'\n'+read('model.js')+'\n('+checks.toString()+')()',context)
function checks(){
  assert.equal(4+catalog.routes.length*2+catalog.gear.length+catalog.boosts.length+catalog.enemies.length,105)
  assert.equal(catalog.talents.length,24)
  for(const pool of [catalog.gear,catalog.boosts]) assert.equal(new Set(pool.map(e=>e[0])).size,pool.length)
  assert.equal(hits(double).length,2)
  assert.equal(hits(Array(9).fill(0)).length,8)
  assert.equal(hits([1,2,3,0,1,2,3,0,1]).length,1)
  const s=sample()
  spin(s)
  assert.equal(s.gold,279)
  assert.equal(s.fresh.length,2)
  assert.equal(cost(s),15)
  spin(s,true)
  assert.equal(s.total,41)
  assert.equal(cost(s),15)
  assert.equal(spin(s,true),false)
  // 强制一次保底空盘，再给九枚同色，检查只扣一次。
  s.total=44
  const old=Math.random
  const choices=[0,1,2,3,1,2,1,2,3,...Array(9).fill(0)]
  assert.equal(hits(choices.slice(0,9)).length,0)
  Math.random=()=>choices.length?choices.shift()/4:0
  const before=s.gold
  spin(s)
  Math.random=old
  assert.equal(s.won.length,8)
  assert.equal(s.gold,before-15)
  assert.equal(s.total,45)
  const full=sample(35)
  full.boost=4
  spin(full)
  assert.equal(full.loss,'火×2')
  assert.equal(count(full.bag),36)
  assert.equal(full.fresh.length,1)
  assert.equal(full.serial,39)
  const a=sample(), b=a.slots[0]
  const list=fill(a,b,[])
  assert.equal(list.length,2)
  assert.equal(fill(a,b,[],3).length,0)
  assert.equal(merge(a,b,[list[0],list[0]]),null)
  assert.equal(merge(a,b,[a.slots[1],list[1]]),null)
  list[0].locked=true
  assert.equal(merge(a,b,list),null)
  list[0].locked=false
  const c=merge(a,b,list)
  assert.equal(c,a.slots[0])
  assert.equal(c.stats,b.stats)
  assert.equal(c.aff.length,9)
  assert.equal(c.locked,true)
  assert.equal(c.route,null)
  assert.equal(merge(a,b,list),null)
  c.route=1
  const d=merge(a,c,[a.bag[4],a.bag[10]])
  assert.equal(d.aff.length,27)
  assert.equal(forms(d),'末日陨星')
  assert.equal(count(a.bag),12)
  assert.equal(fill(a,d,[]).length,0)
  const x=sample()
  const e=x.slots[2], epic=x.bag[3]
  assert.equal(quality(epic),2)
  assert(!fill(x,e,[]).includes(epic))
  assert.equal(fill(x,e,[epic])[0],epic)
  assert(!fill(x,e,[]).includes(x.bag[5]))
  const item=full.bag[0]
  assert(exchange(full,item,2))
  assert.equal(full.slots[2],item)
  assert.equal(count(full.bag),36)
  const sh=sample()
  sh.locks[0]=true
  assert(buy(sh,1))
  assert.equal(sh.gold,196)
  assert(!buy(sh,1))
  assert(restock(sh))
  assert.equal(sh.gold,193)
  assert.equal(sh.stock[0],0)
  assert.notEqual(sh.stock[1],null)
  assert.equal(refreshCost(sh),5)
  sh.locks.fill(true)
  assert.equal(restock(sh),false)
  sh.gold=0
  assert.equal(spin(sh),false)
  assert.equal(buy(sh,0),false)
}
console.log('OK · 图鉴、八线、扣费、保底、爆仓、材料保护、形态继承、换装和商店')

// 用最小输出对象校验页面命令与状态的衔接，不依赖系统窗口或设备事件。
function screen(){
  return {
    innerHTML:'', dataset:{},style:{setProperty(){}},
    querySelector(){return null},focus(){},
    close(){this.open=false},showModal(){this.open=true}
  }
}
const elements={app:screen(),overlay:screen(),symbols:screen(),notice:screen()}
const output={
  assert,location:{hash:''},matchMedia:()=>({matches:true}),
  document:{body:{},documentElement:screen(),getElementById:id=>elements[id],addEventListener(){}},
  window:{addEventListener(){}},cancelAnimationFrame(){},clearTimeout(){},setTimeout(){}
}
runInNewContext(['catalog.js','model.js','garden.js'].map(read).join('\n;\n')+'\n;('+flow.toString()+')()',output)
function flow(){
  const html=()=>app.innerHTML
  assert.match(html(),/继续战备/)
  action('prep')
  action('pay')
  assert.match(html(),/金币 279/)
  action('work')
  action('forge')
  action('fill')
  action('merge')
  assert.match(modal.innerHTML,/流星火雨/)
  action('route 1')
  assert.match(html(),/流星火雨/)
  action('forge')
  action('item 4')
  action('item 10')
  action('merge')
  assert.match(html(),/末日陨星/)
  assert.equal(page,'work')
  action('prep')
  action('shop')
  action('quote 0')
  action('buy 0')
  assert.match(html(),/售罄/)
  action('party')
  action('sell 0')
  action('sold 0')
  assert.equal(s.gold,256)
  action('talent')
  action('node 0')
  action('learn 0')
  assert.equal(crystal,89)
  action('zero')
  assert.equal(crystal,90)
  action('book')
  action('entry 20')
  assert.match(html(),/未发现/)
  action('report')
  action('toggle')
  assert.match(html(),/仅首领本体/)
  action('sample 35')
  action('pay')
  assert.match(html(),/损失 火×1/)
  action('pay')
  assert.match(modal.innerHTML,/仓库已满/)
  assert.equal(s.gold,279)
}
console.log('OK · 交互样例跨页状态')
