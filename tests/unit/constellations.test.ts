import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, PICKUP_RADIUS } from '../../src/game/battle.ts'
import { boosts, build, empty, GOLD_REWARD_COST, WAVE_REWARD, gears, make, maxHealth, type Run } from '../../src/game/state.ts'
import { unlit, invest, improvedRoll, rarityWeights, spent, validTree, talentStats } from '../../src/game/talents.ts'
import { validate } from '../../src/game/save.ts'
import { choose, depart, departureBonus, evolve, goldRuleRewards, materialGain, merge, nudge, nudgePreview, offer, openRun, price, redraw, refreshes, rewrite, rewrites, spin, spinCost } from '../../src/game/prep.ts'
import { feedProjection } from '../../src/game/feeding.ts'
import { yieldXP } from '../../src/game/growth.ts'
import { evolutionPage, Panel } from '../../src/game/pages.ts'

function stars(b: number, digits: string) {
  const p = empty()
  p.crystal = 1320
  p.talents = unlit()
  for (const d of digits) invest(p,b,Number(d))
  return p.talents
}
function run(b:number,digits:string,seed=345) {
  return openRun(seed,'stars','campaign',0,stars(b,digits))
}
function resume(s: Run) {
  return validate(structuredClone({...empty(),active:s})).active!
}
test('三系各八条合法路线，六层消耗相同，所有互斥分支与非法前置均受校验',()=>{
  for (let b=0;b<3;b++) for (const x of [1,2]) for (const y of [4,5]) for (const z of [7,8]) {
    const talents = stars(b,'0'+x+'3'+y+'6'+z)
    assert.ok(validTree(talents))
    assert.equal(spent({talents}),440)
    assert.equal(talentStats({talents}).slots,b === 0 ? z===7 ? 6 : 5 : 3)
    for(const i of [3-x,9-y,15-z,9]){
      const bad=structuredClone(talents)
      bad.paths[b] = bad.paths[b]! | 1<<i
      assert.ok(!validTree(bad))
    }
    talents.paths[b] = talents.paths[b]! & ~(1<<3)
    assert.ok(!validTree(talents))
  }
  const old = run(0,'0')
  old.talents = [7,0,0]
  const converted=validate({...empty(),talents:[7,0,0],active:old})
  assert.equal(converted.crystal,16)
  assert.deepEqual(converted.talents,unlit())
  assert.equal(validate(converted).crystal,16)
  assert.deepEqual(converted.active!.talents,[7,0,0])
  assert.equal(maxHealth(converted.active!),330)
})
test('千分位穷举元素与词条的独立阈值，微光 0.6%，辉日与满月仅改变所属品质',()=>{
  const init = [890,90,20,0], glint=[884,90,20,6],glow=[870,90,30,10],sun=[860,90,30,20]
  for (const [path,q,t] of [
    ['',init,init],['0',glint,glint],['013',glow,glint],['01346',glow,glow],
    ['013467',sun,glow],['013468',glow,sun],
  ] as const) {
    const s=run(1,path)
    for (const trait of [false,true]) {
      const bins=[0,0,0,0]
      for(let i=0;i<1000;i++) bins[improvedRoll(s,i,trait)]!++
      assert.deepEqual(bins,trait?t:q)
      assert.deepEqual(rarityWeights(s,trait),bins.map(n=>n/10))
    }
  }
})
test('荧尘与观星互斥，随机、黄金法则奖励和读档都遵守双词条与微光',()=>{
  for(const path of ['','01','02']){
    const s=run(1,path)
    s.cards=['E5']
    const samples=Array.from({length:3000},()=>goldRuleRewards(s,GOLD_REWARD_COST)[0]!)
    assert.equal(samples.some(g=>g.quality===3),!!path)
    const extra=samples.filter(g=>g.aff.length===2)
    if (path==='01') assert.ok(extra.length>95 && extra.length<205)
    else assert.ok(samples.every(g=>g.aff.length===(path==='02'&&g.quality>=2?2:1)))
    s.bag[0]=samples.find(g=>g.quality===2)!
    assert.deepEqual(resume(s).bag[0],s.bag[0])
  }
})
test('月读跨级时每级独立重抽，进化路线不变，重进存档不会再获次数',()=>{
  let s=run(1,'0134')
  const base=s.slots[0]=make(s,0)
  const parts=Array.from({length:8},(_,i)=>s.bag[i]=make(s,2))
  merge(s,base.id,parts.map(g=>g.id))
  for(let level=2;level<=3;level++){
    assert.equal(s.evolution!.choices.length,level)
    assert.match(evolutionPage(s),/月读/)
    const rng=structuredClone(s.rng)
    rewrite(s)
    assert.notDeepEqual(s.rng,rng)
    s=resume(s)
    assert.equal(rewrites(s),0)
    assert.throws(()=>rewrite(s))
    evolve(s,1)
    assert.equal(s.slots[0]!.evolution,1)
  }
  assert.equal(s.evolution,undefined)
  assert.equal(s.slots[0]!.aff.length,3)
})
test('汲取逐枚计算，预览与实际经验相同，稀有及以下不增加',()=>{
  const s=run(1,'0235'), base=s.slots[0]=make(s,3,{quality:0})
  const parts=[0,1,2,3].map((quality,i)=>s.bag[i]=make(s,1,{quality}))
  for(const g of parts) assert.equal(materialGain(s,g),yieldXP(g)+Number(g.quality>=2))
  const preview=feedProjection(base,parts,s)
  assert.equal(preview.extra,2)
  merge(s,base.id,parts.map(g=>g.id))
  assert.deepEqual([base.l,base.xp],[preview.result.l,preview.result.xp])
})
test('不屈、伤害和暴击加成与两种移动天赋按选中路径生效',()=>{
  const a=run(0,'0134'), b=run(0,'0235'), g=make(a,0)
  const baseline=build(run(0,''),g)
  assert.equal(maxHealth(a),400)
  assert.ok(Math.abs(build(a,g).damage-baseline.damage-.1)<1e-8)
  assert.ok(Math.abs(build(b,g).crit-baseline.crit-.05)<1e-8)
  const testWalk=(s: Run)=>{
    const z=new Battle(s)
    z.mobs=[]; z.schedule=[]
    z.hp=100
    z.blood.push({...z.player,x:z.player.x+96})
    z.coins.push({...z.player,x:z.player.x+PICKUP_RADIUS*1.2,box:false,pulled:false})
    z.advance(1,0)
    return z
  }
  const fast=testWalk(a),far=testWalk(b)
  assert.ok(Math.abs(fast.travel/far.travel-1.1)<1e-6)
  assert.equal(fast.hp,100)
  assert.equal(far.hp,180)
  assert.ok(!fast.coins[0]!.pulled && far.coins[0]!.pulled)
})
test('守护每波按最大生命重新计算，破盾只清除已出现在视野内的敌方弹幕',()=>{
  const s=run(0,'013468')
  const b=new Battle(s)
  assert.equal(b.barrier,100)
  b.mobs=[]; b.schedule=[];b.barrier=1
  const target={...b.player,x:b.player.x+80}
  const shot = {...target,theta:0,until:2,t:6,hostile:'arrow' as const,source:'灯弓偶',harm:10,speed:10,target:null,apply(){}}
  b.shots.push(shot,{...shot,x:3})
  const shard={...target,kind:'黑潮' as const,theta:0,vx:1,vy:0,radius:1,start:0}
  b.omens.shots.push(shard,{...shard,start:1})
  b.spawn(0,b.player)
  b.advance(0,0)
  assert.equal(b.barrier,0)
  assert.ok(b.hp<400)
  assert.equal(b.shots.length,1)
  assert.ok(!b.visible(b.shots[0]!))
  assert.deepEqual(b.omens.shots.map(x=>x.start),[1])
  s.done=1
  assert.equal(new Battle(s).barrier,100)
})
test('初占和巧手的首组选项有金色强化，改命整组换新，局内最多两次且不复制强化',()=>{
  for(let i=1;i<=80;i++){
    const s=run(2,'0235',i)
    assert.ok(s.options.some(x=>boosts[x]!.gold))
    assert.equal(s.gold,25)
  }
  let s=run(2,'0135')
  for(let k=2;k>0;k--){
    assert.equal(refreshes(s),k)
    const old=s.options.slice()
    redraw(s)
    assert.ok(s.options.every(id=>!old.includes(id)))
    s=resume(s)
    assert.equal(new Set(s.options).size,3)
  }
  assert.throws(()=>redraw(s))
  choose(s,s.options[0]!)
  s.done=1
  offer(s)
  assert.equal(refreshes(s),0)
  assert.equal(s.cards.length,1)
})
test('愚者按出战前余额结算一次且上限 50，开市不影响镜月折扣',()=>{
  const s=run(2,'013468')
  s.slots[0]=make(s,1)
  for(const [gold,n] of [[19,0],[20,5],[199,45],[300,50]] as const) {
    s.gold=gold
    assert.equal(departureBonus(s),n)
  }
  depart(s)
  assert.equal(resume(s).gold,350)
  assert.throws(()=>depart(s))
  const b=new Battle(resume(s))
  b.over=b.win=true
  b.finish({...empty(),active:s})
  assert.equal(b.report.income,WAVE_REWARD+10+50)
  assert.equal(b.run.gold,350+WAVE_REWARD+10)
  assert.equal(b.run.departureGold,undefined)
  s.cards=['E6']
  for(const [key,gear] of Object.entries(gears)) assert.equal(price(s,key),Math.round(gear.price*.75))
})
test('馈赠和先知在普通波与两位首领结算时各奖励一次',()=>{
  for(const wave of [1,10,20]){
    const s=run(2,'01346')
    s.done=wave-1
    s.slots[0]=make(s,0)
    depart(s)
    const p={...empty(),active:s}
    const b=new Battle(s)
    b.over=b.win=true
    b.finish(p)
    const base=wave===1 ? WAVE_REWARD : wave===10 ? 80 : 0
    assert.equal(b.report.clearGold,base+(wave===1?10:110))
    const gold=b.run.gold
    b.finish(p)
    assert.equal(b.run.gold,gold)
  }
})
test('倒悬向上补底牌，预览不改随机流，与向下共用定价和免费次数',()=>{
  const s=run(2,'013467')
  s.gold=200
  spin(s,[0,0,0,1,2,3,5,4,0])
  s.board=[0,2,0,1,0,4,5,2,5]
  s.cards=['E3']
  const rng=structuredClone(s.rng)
  const predicted=nudgePreview(s,1,true)
  assert.deepEqual(predicted.board,[0,0,0,1,2,4,5,-1,5])
  assert.deepEqual(s.rng,rng)
  assert.equal((new Panel().prep(s).match(/data-do="nudge . up"/g)??[]).length,3)
  const gold=s.gold, priceBefore=spinCost(s)
  nudge(s,1,5,true)
  assert.ok(s.rounds[0]!.lines.length>=2)
  assert.equal(s.gold,gold+3) // Two lines pay 3 gold, even on a free nudge.
  assert.equal(spinCost(s),priceBefore+5)
  nudge(s,1,0)
  assert.equal(s.gold,gold+3+s.rounds[0]!.coins)
  const previous=s.gold, charge=spinCost(s)
  nudge(s,1,1,true)
  assert.equal(s.gold,previous-charge+s.rounds[0]!.coins)
  const plain=run(2,'0')
  spin(plain)
  assert.throws(()=>nudge(plain,1,0,true))
})
