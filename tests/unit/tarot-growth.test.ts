import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boosts, empty, find, make, start, type Run, WILD } from '../../src/game/state.ts'
import { beginPrep, evolve, feedOutcome, fill, goldRuleRewards, merge, nudge, payoutText, refill, refreshesLeft, rewrite, spin } from '../../src/game/prep.ts'
import { confirmFeed, feedOne, feedPreview, fillDraft, withdraw } from '../../src/game/feeding.ts'
import { batchPanel, batchSummary, feedPanel, fillPanel } from '../../src/game/feed-panel.ts'
import { improvedRoll, rarityWeights } from '../../src/game/talents.ts'
import { validate } from '../../src/game/save.ts'
import { Panel, cards } from '../../src/game/pages.ts'
import { boostProgress } from '../../src/game/station.ts'
import { rolledTrait, syncForm } from '../../src/game/growth.ts'

function setup(...ids:string[]){
  const s=start(9881,'cards','campaign')
  s.cards=ids
  s.gold=1000
  s.done=1
  s.slots[0]=make(s,0,{quality:0})
  s.slots[0].aff=[{kind:0,q:0,v:10,bind:-1}]
  beginPrep(s)
  return s
}
function material(s:Run,t=0){
  const g=make(s,t,{quality:0})
  g.aff=[{kind:1,q:0,v:10,bind:-1}]
  s.tray.push(g)
  return g.id
}
const resume=(s:Run)=>validate(structuredClone({...empty(),active:s})).active!
test('头号赢家只结算首赢，8 线叠两种加法和两种乘法，共 72 枚且金额与消费奖独立',()=>{
  const s=setup('W5','W6','W9','W10','E5','E8')
  s.netSpent=90
  spin(s,Array(9).fill(2))
  const restored=resume(s)
  const r=restored.rounds[0]!
  assert.deepEqual([r.lines.length,r.amount,r.coins,r.factor,restored.fresh.length],[8,72,64,8,73])
  assert.match(payoutText(restored,r),/× 2 超级加倍 × 2 头号赢家/)
  assert.ok(restored.tray.slice(1).every(g=>g.t===2))
  assert.equal(new Panel().prep(restored,true).match(/data-do="collect /g)?.length,73)
  spin(restored,Array(9).fill(0))
  assert.equal(restored.rounds[0]!.amount,36)
  assert.doesNotMatch(payoutText(restored,restored.rounds[0]!),/头号赢家/)
  beginPrep(restored)
  spin(restored,Array(9).fill(0))
  assert.equal(restored.rounds[0]!.amount,72)
})
test('开市可免费刷新三次，用完禁用，开局商店仍锁定',()=>{
  const s=setup('E6')
  for(const expected of [3,2,1]){
    assert.equal(refreshesLeft(s),expected)
    const old=s.gold
    refill(s)
    assert.equal(s.gold,old)
  }
  assert.throws(()=>refill(s))
  assert.equal(refreshesLeft(s),0)
  beginPrep(s)
  assert.equal(refreshesLeft(s),3)
  s.done=0
  assert.throws(()=>refill(s))
})
test('养育和饕餮按确认结算，手选仓库和地面材料，可撤回，重复预览和存档不提前消耗',()=>{
  const s=setup('P1','P2','P3')
  const base=s.slots[0]!
  feedOne(s,base.id)
  const ids=Array.from({length:6},()=>material(s))
  s.tray[5]!.lock=true
  s.bag[0]=s.tray.shift()!
  const before=structuredClone(s)
  assert.match(fillPanel(s),/手选材料/)
  assert.equal(batchPanel(s).match(/data-do="pickPart /g)?.length,5)
  assert.match(batchSummary(s,ids.slice(0,5)),/9 经验.*养育.*饕餮/)
  assert.deepEqual(fill(s,base,[]),[ids[0]])
  assert.throws(()=>feedPreview(s,ids))
  assert.deepEqual(s,before)
  fillDraft(s,'all')
  withdraw(s)
  s.feeding!.parts=ids.slice(0,5)
  assert.match(feedPanel(s).body,/养育.*饕餮/)
  withdraw(s,ids[4])
  assert.equal(feedPreview(s,s.feeding!.parts).gain,8)
  assert.equal(feedPreview(s,s.feeding!.parts.slice(0,3)).gain,5)
  s.feeding!.parts.push(ids[4]!)
  const r=resume(s)
  assert.equal(confirmFeed(r,base.id,ids.slice(0,5)),9)
  assert.deepEqual([r.slots[0]!.l,r.slots[0]!.xp],[3,1])
  assert.deepEqual(r.fortunes,[0])
  assert.throws(()=>confirmFeed(r,base.id,ids.slice(0,5)))
  assert.ok(find(r,ids[5]!)!.lock)
  while(r.evolution)evolve(r,0)
  const ten=Array.from({length:10},()=>find(r,material(r))!)
  assert.equal(feedOutcome(r.slots[0]!,ten,r).gain,12)
  beginPrep(r)
  assert.equal(feedOutcome(r.slots[0]!,ten,r).gain,14)
})
test('转运以主体为准，微调不消耗，支持跨波排队，保留首抽中心万能且不保连线',()=>{
  const s=setup('P3','W2','W3','W7')
  spin(s)
  merge(s,1,[material(s,4)])
  nudge(s,1,0)
  assert.deepEqual(resume(s).fortunes,[0])
  beginPrep(s)
  const other=s.slots[1]=make(s,3)
  merge(s,other.id,[material(s)])
  const r=resume(s)
  assert.deepEqual(r.fortunes,[0,3])
  spin(r)
  assert.equal(r.board[4],WILD)
  assert.ok(r.board.filter(x=>x===0).length>=3)
  assert.ok(r.rounds[0]!.lines.length)
  spin(r)
  assert.ok(r.board.filter(x=>x===3).length>=3)
  assert.equal(r.fortunes,undefined)
  let miss=false
  for(let seed=1;seed<=100;seed++){
    const a=start(seed)
    a.spins=1
    a.gold=50
    a.cards=['P3']
    a.fortunes=[2]
    spin(a)
    assert.ok(a.board.filter(x=>x===2).length>=3)
    if(!a.rounds[0]!.lines.length)miss=true
  }
  assert.ok(miss)
})
test('纯洁无瑕按整级判定，跨波保留混合记录，后续纯净经验可跨级，月读重抽不丢保底',()=>{
  const s=setup('P4')
  s.talents={version:2,paths:[0,0b11011,0]}
  merge(s,1,[material(s,1)])
  beginPrep(s)
  let r=resume(s)
  assert.equal(r.slots[0]!.mixedFeed,true)
  merge(r,1,Array.from({length:7},()=>material(r)))
  assert.equal(r.evolution!.pureFrom,3)
  const initialChoices = r.evolution!.choices
  assert.equal(initialChoices.length,2)
  evolve(r,0)
  r=resume(r)
  const nextChoices = r.evolution!.choices
  assert.equal(nextChoices.length,3)
  assert.ok(nextChoices.every(a=>a.q>=2))
  rewrite(r)
  assert.ok(resume(r).evolution!.choices.every(a=>a.q>=2))
  evolve(r,0)
  assert.equal(r.slots[0]!.mixedFeed,undefined)
  merge(r,1,Array.from({length:16},(_,i)=>material(r,Number(!i))))
  assert.equal(r.slots[0]!.mixedFeed,true)
  assert.equal(r.evolution!.pureFrom,undefined)
})
test('纯系批量直升到Ⅹ，无微光时所有候选均史诗，保留每轮不重样和十条上限',()=>{
  let s=setup('P4')
  merge(s,1,Array.from({length:218},()=>material(s)))
  for(let l=2;l<=10;l++){
    s=resume(s)
    const offer=s.evolution!.choices
    assert.equal(offer.length,l===2?2:3)
    assert.equal(new Set(offer.map(a=>a.kind)).size,offer.length)
    assert.ok(offer.every(a=>a.q===2))
    evolve(s,0)
  }
  assert.equal(s.evolution,undefined)
  assert.equal(resume(s).slots[0]!.aff.length,10)
})
test('仅运气爆棚提高掉落品质，最佳搭档不改变词条概率，黄金法则同池',()=>{
  for(const trait of [true,false]){
    const s=setup(trait?'P6':'P5')
    assert.deepEqual(rarityWeights(s,!trait),[89,9,2,0])
    assert.deepEqual(rarityWeights(s,trait),trait?[89,9,2,0]:[87,9,4,0])
    s.talents={version:2,paths:[0,1,0]}
    assert.deepEqual(rarityWeights(s,trait),trait?[88.4,9,2,.6]:[85.8,9,4,1.2])
    s.talents.paths[1]=0b1011011|(trait?256:128)
    const bins=[0,0,0,0]
    for(let i=0;i<1000;i++)bins[improvedRoll(s,i,trait)]!++
    assert.deepEqual(bins,trait?[860,90,30,20]:[810,90,60,40])
  }
  const s=setup('P5','P6','E5')
  const control=structuredClone(s)
  const drops=goldRuleRewards(s,100*150)
  for(const g of drops)assert.deepEqual(g,make(control,g.t))
  assert.ok(drops.some(g=>g.quality===0) && drops.some(g=>g.quality===2))
  assert.ok(drops.every(g=>g.quality!==3 && g.aff[0]!.q!==3))
})
test('原物奉还退出抽选，已持有和待选的旧卡原位补白卡，不重复也不改动随机流', () => {
  assert.equal(boosts.E4, undefined)
  for (const held of [true, false]) {
    const s = setup(...(held ? ['E4','W1'] : ['E6','W1']))
    s.phase = 'choose'
    s.options = [held ? 'W5' : 'E4', 'E7', 'P6']
    const r = resume(s)
    assert.deepEqual(r.cards, ['E6','W1'])
    assert.deepEqual(r.options, [held ? 'W5' : 'E3', 'E7', 'P6'])
    assert.equal(r.gold, s.gold)
    assert.deepEqual(r.rng, s.rng)
    assert.deepEqual(resume(r), r)
  }
})

test('最佳搭档逐级计数，批量跨级、跨波与换主体共享第六、十二和十八次保底', () => {
  let s = setup('P6','P4')
  for (let slot = 0; slot < 2; slot++) {
    if (slot) {
      beginPrep(s)
      s.slots[1] = make(s, 0, { quality: 0 })
    }
    const id = s.slots[slot]!.id
    const parts = Array.from({length:218}, () => material(s))
    merge(s, id, parts)
    for (let i = 1; i <= 9; i++) {
      const n = slot * 9 + i
      const pending = s.evolution!
      assert.equal(s.partnerProgress ?? 0, (n-1)%6)
      assert.equal(pending.choices.filter(a => a.q === 3).length, Number(n%6===0))
      assert.ok(pending.choices.every(a => a.q >= 2))
      assert.equal(new Set(pending.choices.map(a => a.kind)).size, pending.choices.length)
      const restored = resume(s)
      assert.deepEqual(restored.evolution, pending)
      s = restored
      // Passing on the legendary is still one completed upgrade.
      evolve(s, pending.choices.findIndex(a => a.q === 2))
      assert.equal(s.partnerProgress, n%6)
    }
    assert.equal(s.evolution, undefined)
  }
})

test('最佳搭档五次后跨波可用于Ⅱ级，月读重抽和读档均保留传奇候选', () => {
  let s = setup('P6')
  merge(s, 1, Array.from({length:68}, () => material(s)))
  while (s.evolution) evolve(s, 0)
  assert.equal(s.partnerProgress, 5)
  assert.match(boostProgress(s), /下次升级保底传奇/)
  assert.match(cards(s), /5\/5/)
  beginPrep(s)
  const next = s.slots[1] = make(s, 1, {quality:0})
  merge(s, next.id, [material(s), material(s)])
  assert.equal(s.evolution!.choices.length, 2)
  assert.ok(s.evolution!.choices.some(a => a.q === 3))
  s.talents = { version: 2, paths: [0,0b11011,0] }
  rewrite(s)
  s = resume(s)
  assert.equal(s.partnerProgress, 5)
  const pick = s.evolution!.choices.findIndex(a => a.q === 3)
  assert.ok(pick >= 0)
  evolve(s, pick)
  assert.equal(s.partnerProgress, 0)
  assert.equal(resume(s).slots[1]!.aff[1]!.q, 3)
  for (const value of [-1, 0.5, 6, 7, 8]) assert.throws(() => resume({...s, partnerProgress:value}))
})

test('旧版最佳搭档进度超过新上限时保留下次保底，读档不改已有候选', () => {
  for (const count of [4, 5, 6, 7]) {
    const s = setup('P6')
    s.boostVersion = 2
    s.partnerProgress = count
    const r = resume(s)
    assert.equal(r.boostVersion, 3)
    assert.equal(r.partnerProgress, Math.min(count,5))
    assert.deepEqual(resume(r), r)
    merge(r, 1, [material(r), material(r)])
    assert.equal(r.evolution!.choices.some(a => a.q === 3), count >= 5)
  }
  const s = setup('P6')
  merge(s, 1, [material(s),material(s)])
  s.boostVersion = 2
  s.partnerProgress = 6
  const r = resume(s)
  assert.deepEqual(r.evolution, s.evolution)
  evolve(r,0)
  assert.equal(r.partnerProgress,5)
  merge(r,1,Array.from({length:6},()=>material(r)))
  assert.ok(r.evolution!.choices.some(a=>a.q===3))
})

test('双初始词条到Ⅹ级没有空位时仍计算升级，奖励顺延到下一枚', () => {
  for(const split of [true, false]){
    const s=setup('P6')
    const g=s.slots[0]!
    g.bonusTrait=true
    g.aff.push(rolledTrait(1, () => 0))
    // Reach V on the counter as soon as IX has been imprinted.
    s.partnerProgress=3
    for(const amount of (split ? [173,45] : [218])){
      merge(s,g.id,Array.from({length:amount},()=>material(s)))
      while(s.evolution)evolve(s,0)
    }
    assert.equal(g.l,10)
    assert.equal(g.aff.length,10)
    assert.equal(s.partnerProgress,5)
    const next=s.slots[1]=make(s,1,{quality:0})
    merge(s,next.id,[material(s),material(s)])
    assert.ok(s.evolution!.choices.some(a=>a.q===3))
  }
})

test('无可选传奇时不重复已有词条，保底保留给下一枚可用的元素', () => {
  const s = setup('P6')
  s.partnerProgress = 5
  const g = s.slots[0]!
  g.l = 5
  g.evolution = 0
  syncForm(g)
  g.aff.push(...[11,20,21,22].map(k => rolledTrait(k, () => 0)))
  merge(s, g.id, Array.from({length:25}, () => material(s)))
  assert.ok(s.evolution!.choices.every(a => a.q !== 3))
  evolve(s, 0)
  assert.equal(s.partnerProgress, 5)
  const next = s.slots[1] = make(s, 1, {quality:0})
  merge(s, next.id, [material(s), material(s)])
  assert.ok(s.evolution!.choices.some(a => a.q === 3))
})

test('旧强化与未选择的候选只映射一次，不重新发奖',()=>{
  const s=setup('W10','E9','E10')
  delete s.boostVersion
  s.phase='choose'
  s.options=['W6','E3','W4']
  const r=resume(s)
  assert.deepEqual(r.cards,['W6','P1','P5'])
  assert.deepEqual(r.options,['W10','E3','W4'])
  assert.ok(r.cards.every(id=>!!boosts[id]))
  assert.deepEqual(resume(r),r)
})
