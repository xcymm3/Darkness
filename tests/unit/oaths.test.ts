import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle, bloodRoll } from '../../src/game/battle.ts'
import { empty, make, levelPower, WILD, type Run, type Profile } from '../../src/game/state.ts'
import { invest, legacyLit as lit, validTree, respec, spent, talentStats } from '../../src/game/talents.ts'
import { arrange, dismantle } from '../../src/game/inventory.ts'
import { feedOne } from '../../src/game/feeding.ts'
import { costFor, growth, rolledTrait, roman } from '../../src/game/growth.ts'
import { beginPrep, copiesAvailable, evolve, merge, nudge, nudgeCost, nudgePreview, openRun, rewrites,
  rewrite, spin, spinCost, trace } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'

function profile(branch: number, route: number[]) {
  const p = empty()
  const masks: [number, number, number] = [0,0,0]
  masks[branch] = route.reduce((v,i)=>v | (1<<i),0)
  p.talents = masks
  p.crystal = 2000 - spent(p)
  return p
}
function opening(b: number, route: number[]) {
  return openRun(431,'oaths','campaign',0,profile(b,route).talents)
}
const saved = (s: Run) => validate(structuredClone({ ...empty(), active: s })).active!

test('旧版三系天赋存档可退回全部水晶，既有对局保留原有效果', () => {
  for (let b = 0; b < 3; b++) for (const a of [4,5]) for (const c of [13,14]) {
    const p = profile(b,[0,1,2,3,a,...(a === 4 ? [6,7] : [8,9]),10,11,12,c,...(c===13?[15,16]:[17,18]),19])
    assert.ok(validTree(p.talents))
    assert.ok(lit(p,b,19))
    assert.equal(talentStats(p).slots, b===0 ? 6 : 3)
    assert.equal(talentStats(p).draft, Number(b === 2))
    assert.throws(() => invest(p,b,a === 4 ? 5 : 4))
    const s = openRun(12,'next','campaign',0,p.talents)
    respec(p)
    assert.equal(p.crystal,2000)
    assert.ok(lit(s,b,19))
    if (b === 2) assert.equal(saved(s).phase,'choose')
  }
  assert.ok(!validTree([1<<19,0,0]))
  assert.ok(!validTree([1,0,1<<20]))
})

test('逆位和窥星的实线预览与前两次微调一致，翻盘免费只抵整盘且推进价格', () => {
  const s = opening(2,[0,2,5,8,11,14,17])
  s.gold = 300
  spin(s,[0,0,0,1,2,3,4,5,1])
  for (let i=0;i<2;i++) {
    const preview = nudgePreview(s,1)
    assert.equal(preview.board[1], WILD)
    nudge(s,1,5)
    assert.equal(s.board[1], WILD)
    assert.deepEqual(s.rounds[0]!.lines,preview.certain)
  }
  const blank = [0,1,2,3,4,5,1,2,3]
  spin(s,blank)
  assert.equal(spinCost(s),0)
  assert.ok(nudgeCost(s)>0)
  const restored = saved(s)
  const bank = restored.gold
  spin(restored, blank)
  assert.ok(restored.rounds[0]!.lines.length)
  assert.ok(restored.gold>=bank)
  assert.ok(spinCost(restored)>0)
})

test('升华与双生跨波计数，追加词条不能突破十条，满级主体不会消耗材料', () => {
  const q = opening(1,[0,2,4])
  for (let i=0;i<4;i++) make(q,0,{quality:0})
  beginPrep(q)
  assert.equal(make(q,0,{quality:0}).quality,1)
  const s = opening(1,[0,2,5,8])
  for (let i=0;i<2;i++) make(s,0,{quality:0})
  const g = s.slots[0] = make(s,0,{quality:0})
  assert.equal(g.aff.length,2)
  assert.ok(g.aff[1]!.q>=1)
  s.tray = Array.from({length:220},()=>make(s,2))
  merge(s,g.id,s.tray.map(x=>x.id))
  while (s.evolution) evolve(s,0)
  assert.deepEqual([g.l,g.xp,g.aff.length],[10,0,10])
  assert.equal(saved(s).slots[0]!.aff.length,10)
  const x = s.bag[0] = make(s,3)
  feedOne(s,g.id)
  assert.throws(()=>feedOne(s,x.id))
  assert.ok(s.bag.includes(x))
})

test('改写次数在战备刷新，拓印只能复制最后材料且选中仅退一次经验', () => {
  for (const side of [13,14]) {
    const s = opening(1,[0,2,4,6,11,side,...(side===13?[15,16]:[17,18]),19])
    const g = s.slots[0] = make(s,0)
    g.aff = [rolledTrait(0,()=>0)]
    s.tray = Array.from({length:8},()=>({...make(s,1),aff:[rolledTrait(0,()=>0)]}))
    s.tray.at(-1)!.aff = [rolledTrait(22,()=>0)]
    merge(s,g.id,s.tray.map(x=>x.id))
    assert.ok(s.evolution!.choices[0]!.q>=2)
    evolve(s,0)
    if (side===13) {
      assert.equal(rewrites(s),2)
      rewrite(s)
      rewrite(s)
      assert.ok(s.evolution!.choices.some(x=>x.q>=1))
      assert.throws(()=>rewrite(s))
      evolve(s,1)
      beginPrep(s)
      assert.equal(rewrites(s),2)
    } else {
      assert.equal(copiesAvailable(s).length,1)
      trace(s,0)
      assert.equal(copiesAvailable(s).length,0)
      const after = saved(s)
      evolve(after,2)
      assert.equal(after.slots[0]!.xp,1)
      assert.equal(after.slots[0]!.aff.at(-1)!.kind,22)
    }
  }
})

test('生命回复掉落独立于抽牌流，满血不拾取，低于八成靠近按生命上限恢复', () => {
  const s = opening(0,[0,2])
  const b = new Battle(s)
  b.schedule=[]
  b.mobs=[]
  const rolls = Array.from({length:50000},(_,i)=>bloodRoll(431,1,i)).filter(n=>n<.01).length
  assert.ok(rolls>420 && rolls<580)
  const drop = b.spawn(0,{...b.player})
  while(bloodRoll(b.run.seed,1,drop.id)>=.01) drop.id++
  drop.hp = 0
  b.advance(0,0)
  assert.equal(b.blood.length,1)
  assert.equal(b.hp,330)
  b.hp = 264
  b.advance(0,0)
  assert.equal(b.hp,330)
  assert.equal(b.blood.length,0)
  b.hp=100
  for(let i=0;i<9;i++) b.advance(0,0)
  assert.equal(b.hp,100)
  b.advance(0,0)
  assert.equal(b.hp,101)
})

test('血契溢出生成有限护盾，命中伤害叠加且不同怪物接触计时独立', () => {
  const s = opening(0,[0,2,5,9])
  const g = s.slots[0] = make(s,0)
  g.aff = [rolledTrait(0,()=>0)]
  const b = new Battle(s)
  b.schedule=[]
  b.mobs=[]
  b.cool.fill(Infinity)
  const m = b.spawn(0,b.player)
  m.hp = m.max = 1000
  b.damage(m,1,{b:b.builds[0]!,n:1,round:1,slot:0})
  assert.ok(Math.abs(b.barrier-6.6)<1e-6)
  b.later(0,()=>{
    b.hurtBy(28,'弓箭')
    b.hurtBy(18,'扇射')
  })
  b.advance(0,0)
  assert.equal(b.hp,278.6)
  assert.equal(b.barrier,0)
  b.spawn(0,b.player)
  for(let i=0;i<5;i++) b.advance(0,0)
  assert.ok(Math.abs(b.hp-266.6)<1e-6)
  b.advance(0,0)
  assert.ok(Math.abs(b.hp-254.6)<1e-6)
  b.advance(0,0)
  assert.ok(Math.abs(b.hp-242.6)<1e-6)
})

test('罗马数字、经验台阶和递减成长，锁随元素排序且不受吞噬保护设置影响', () => {
  const s = opening(0,[])
  assert.deepEqual(Array.from({length:9},(_,i)=>costFor(i+1)),[2,6,15,20,25,30,35,40,45])
  assert.equal(Array.from({length:10},(_,i)=>roman(i+1)).join(''),'ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ')
  assert.ok(3*levelPower(2)>levelPower(3) && 3*levelPower(3)>levelPower(4))
  assert.ok(levelPower(4)-levelPower(3)>levelPower(5)-levelPower(4))
  const g=s.bag[5]=make(s,0,{quality:3})
  g.lock=true
  assert.deepEqual(growth(g,217),{l:9,xp:44})
  assert.deepEqual(growth(g,218),{l:10,xp:0})
  const base=s.bag[0]=make(s,1,{quality:0})
  arrange(s,'quality')
  assert.equal(s.bag[0],g)
  assert.throws(()=>dismantle(s,g.id))
  assert.throws(()=>merge(s,base.id,[g.id]))
  feedOne(s,base.id)
  assert.throws(()=>feedOne(s,g.id,false))
  assert.ok(saved(s).bag[0]!.lock)
})

test('旧版吸血词条和天赋点仅迁移一次，未完成对局仍保留六个出战位', () => {
  const old: Profile = {...empty(),talents:[0,10,0,0]}
  const s=old.active=openRun(405,'upgrade','campaign',0,old.talents)
  s.elementVersion=6
  const g=s.tray[0]=make(s,2)
  g.aff=[{kind:18,bind:-1,q:1,v:0.17}]
  const p=validate(structuredClone(old))
  assert.equal(p.crystal,250)
  assert.equal(p.active!.slots.length,6)
  assert.equal(p.active!.tray[0]!.aff[0]!.v,1.7)
  assert.deepEqual(validate(structuredClone(p)),p)
})
