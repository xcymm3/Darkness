import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { battleField, battleReadout } from '../../src/game/battle-hud.ts'
import { empty, end, make, build, start, crystals, type Profile } from '../../src/game/state.ts'
import { openRun, equip, depart, offer, choose, merge, evolve, spin, nudgePreview, spinCost } from '../../src/game/prep.ts'
import { validImprints, learnedLevel } from '../../src/game/growth.ts'
import { moveGem } from '../../src/game/inventory.ts'
import { validate, verifyWrite } from '../../src/game/save.ts'
import { talentStats, invest, cost, spent, respec, rarityWeights, type Talents, tree } from '../../src/game/talents.ts'
import { damageBySkill, resultsPage } from '../../src/game/chronicle.ts'
import { achievements } from '../../src/game/achievements.ts'
import { starMap, awardsPage } from '../../src/game/star-map.ts'
import { arrivalFrame, arrivalTitle } from '../../src/game/arrival.ts'
import { preferences } from '../../src/game/preferences.ts'
import { Panel } from '../../src/game/pages.ts'
import { facts } from '../../src/game/inspect.ts'
import { boostProgress } from '../../src/game/station.ts'
import { rankSettlement } from '../../src/game/leaderboard.ts'

const full: Talents = [10,10,10,10]
const restore = (p: Profile) => validate(JSON.parse(JSON.stringify(p)))

test('三棵树六层互斥分支，每系可选一个终极，重置与旧版退款均不重复', () => {
  const p = empty()
  assert.equal(tree.length, 3)
  assert.ok(tree.every(b => b.length === 9))
  assert.ok(cost.every((n,i) => n > (cost[i-1] ?? 0)))
  assert.throws(() => invest(p,0,0))
  p.crystal = 1320
  assert.throws(() => invest(p,0,1))
  assert.throws(() => invest(p,-1,0))
  for (const b of [0,1,2]) {
    for (const index of [0,2,3,4,6]) {
      const current = restore(p)
      invest(p,b,index)
      p.rev++
      assert.ok(verifyWrite(current,p))
      assert.throws(() => invest(p,b,index))
      const ui = starMap(p,b,index,0)
      assert.ok(ui.includes(tree[b]![index]![0]))
      assert.doesNotMatch(ui,/NaN|undefined/)
    }
    assert.throws(() => invest(p,b,5))
    assert.throws(() => invest(p,b,1))
  }
  assert.equal(talentStats(p).slots,5)
  for (const b of [0,1,2]) {
    invest(p,b,7)
    assert.throws(() => invest(p,b,8))
  }
  assert.equal(talentStats(p).slots,6)
  assert.equal(p.crystal,0)
  assert.equal(spent(p),1320)
  const legacy = restore({...empty(),talents:full})
  assert.equal(restore(legacy).crystal,1000)
  assert.equal(spent(legacy),0)
  assert.deepEqual(rarityWeights(p,false),[86,9,3,2])
  assert.deepEqual(rarityWeights(p,true),[87,9,3,1])
  p.active = openRun(5,'lock','campaign',0,p.talents)
  assert.throws(() => respec(p))
  assert.throws(() => invest(p,0,0))
  end(p,'放弃',1)
  respec(p)
  respec(p)
  assert.equal(p.crystal,1320)
  assert.equal(spent(restore(p)),0)
  assert.throws(() => validate({...p,talents:[1,-1,0,0]}))
  assert.throws(() => validate({...p,talents:[1,11,0,0]}))
  assert.ok(Array.from({length:20},(_,i)=>crystals(i+1)>crystals(i)).every(Boolean))
})

test('新战役先知选项在读档时固定且不会开放商店，其他关卡和无天赋局保持旧序列', () => {
  const p = empty()
  const talents: Talents = [...full]
  p.active = openRun(42, 'first', 'campaign', 0, talents)
  talents.fill(0)
  const s = restore(p).active!
  assert.equal(s.phase,'choose')
  assert.deepEqual(s.options,p.active.options)
  assert.match(new Panel().choose(s),/开局占卜/)
  assert.equal(s.gold,45)
  assert.equal(spinCost(s),7)
  assert.equal(s.slots.length,6)
  assert.ok(s.stock.every(k => !k))
  assert.match(facts(s,{type:'0'}),/68%/)
  assert.match(boostProgress(s),/32%/)
  choose(s,s.options[0]!)
  assert.equal(s.phase,'prep')
  assert.ok(s.stock.every(k => !k))
  assert.deepEqual(s,restore({...p,active:s}).active)
  for(let i=0;i<3;i++) spin(s)
  assert.ok(s.tray.length)
  assert.equal(s.spins,3)
  for (let i=1;i<=19;i+=2) {
    s.done = i
    offer(s)
    choose(s,s.options[0]!)
  }
  assert.equal(new Set(s.cards).size,11)
  assert.deepEqual(openRun(42,'same','prologue',0,full),start(42,'same','prologue'))
  assert.deepEqual(openRun(42,'same','campaign',0,[0,0,0,0]),start(42,'same','campaign'))
  const basic = openRun(42,'same','campaign',0,[0,0,1,0])
  assert.equal(basic.gold,25)
  spin(basic)
  spin(basic)
  assert.equal(basic.spins,2)
  s.board=[6,6,6,2,3,4,1,2,3]
  s.cards=[]
  assert.ok(!nudgePreview(s,0).certain.some(row=>row[0]===0 && row[1]===1))
})

test('双词条不挤占二选一和后续铭刻，跨级存读与互斥规则均有效', () => {
  let doubles = 0
  for (let seed=1;seed<=800;seed++) {
    const p = empty()
    const s = p.active = openRun(seed,'pair','campaign',0,[0,0,0,10])
    const g = s.bag[0] = make(s,seed%6)
    if (!g.bonusTrait) continue
    doubles++
    assert.equal(g.aff.length,2)
    assert.equal(learnedLevel(g),1)
    assert.notEqual(g.aff[0]!.kind,g.aff[1]!.kind)
    assert.ok(validImprints(g.aff, []))
    const ids = Array.from({length:10},(_,i) => (s.bag[i+1] = make(s,1)).id)
    restore(p)
    merge(s,g.id,ids)
    assert.equal(s.evolution?.choices.length,2)
    while(s.evolution) {
      assert.deepEqual(restore(p).active!.evolution,s.evolution)
      evolve(s,0)
    }
    assert.ok(g.l>=3)
    assert.equal(g.aff.length,g.l+1)
    assert.equal(learnedLevel(g),g.l)
    restore(p)
    delete g.bonusTrait
    assert.throws(() => restore(p))
  }
  assert.ok(doubles>120 && doubles<210)
})

test('解锁第 4/5/6 格，出战、预览、战斗、存档、主动结束和单局成就一致', () => {
  for (const [rank,size] of [[0,3],[4,4],[7,5],[10,6]] as const) {
    const p = empty()
    const s = p.active = openRun(8,'team','campaign',0,[0,rank,0,0])
    assert.equal(s.slots.length,size)
    for (let i=0; i<size; i++) {
      const g = s.bag[0] = make(s,0,{quality:0})
      assert.throws(() => equip(s,g.id,size))
      equip(s,g.id,i)
    }
    const last = s.slots[size-1]!
    moveGem(s,last.id,'bag',0)
    moveGem(s,last.id,'slots',size-1)
    const panel = new Panel()
    assert.equal(panel.prep(s).match(/data-zone="slots"/g)?.length,size)
    const restored = restore(p)
    restored.active!.slots.push(null)
    assert.throws(() => validate(restored))
    if (rank === 10) {
      const base = build({...s, talents:[0,0,0,0]},last)
      const now = build(s,last)
      assert.ok(Math.abs((now.damage-base.damage)-0.14)<1e-8)
      assert.ok(now.interval<base.interval)
    }
    s.done = 9
    depart(s)
    const b = new Battle(s)
    assert.equal(b.hp,300+3*talentStats(s).hp)
    assert.equal(battleReadout(b,false).life,100)
    assert.equal(battleField(b,false).match(/data-id="/g)?.length,size)
    for(let i=0; i<128; i++) b.advance(0,0)
    assert.ok(b.rounds.every(n=>n>0))
    assert.ok(b.report.damage.every(n=>n>0))
    assert.equal(b.report.boss.length,size)
    assert.ok(b.report.boss[size-1]!>0)
    const before = restore(p)
    assert.ok(!p.achievements)
    b.surrender(p)
    const r = p.reports[0]!
    assert.equal(r.waves[0]!.cause,'主动结束')
    assert.equal(r.end,'阵亡')
    assert.equal(r.done,9)
    assert.equal(p.crystal,crystals(9))
    assert.equal(!!r.unlocked?.includes('six'),size===6)
    assert.deepEqual(p.achievements,r.unlocked)
    rankSettlement(before,p)
    assert.equal(p.rankings?.best[0]?.done,9)
    const snapshot = restore(p)
    b.surrender(p)
    assert.deepEqual(p,snapshot)
  }
})

test('伤害前五聚合同名、区分进化、跨槽跨波，换下仍上榜，占比分母包含榜外', () => {
  const p = empty(), s = p.active = start(41)
  const w = new Battle(s).report
  s.waves=[
    {...w, slots:['致命毒素 #6','毒瓶 #10','火弹 #7'], damage:[50,5,4],boss:[0,0,0]},
    {...w, wave:2,slots:['火雨 #7','激光 #8','冰霜新星 #9','致命毒素 #12'], damage:[2,3,6,10],boss:[2,1,3,0]},
    {...w, wave:3,slots:['风刃 #13','环绕冰球 #15'], damage:[11,9],boss:[0,0]},
  ]
  s.done=2
  end(p,'阵亡',1)
  const r = p.reports[0]!
  assert.deepEqual(damageBySkill(r).map(x=>x.damage),[60,11,9,6,5,4,3,2])
  const html = resultsPage(r,false,'summary',false)
  assert.equal(html.match(/data-do="slotReport /g)?.length,5)
  assert.match(html,/致命毒素/)
  assert.match(html,/60\.0%/)
  assert.doesNotMatch(html,/火弹|火雨/)
  assert.match(resultsPage(r,false,0,true),/致命毒素 #6[\s\S]+致命毒素 #12/)
  assert.equal(damageBySkill(r,true)[0]!.name,'冰霜新星')
  for(let n=0;n<11;n++){
    p.active = start(100+n)
    p.active.done=2
    end(p,'放弃',n+2)
    assert.ok(!p.reports[0]?.unlocked)
  }
  assert.equal(p.reports.length,10)
  assert.equal(p.achievements?.filter(id=>id==='seed').length,1)
  assert.ok(awardsPage(restore(p)).includes('已解锁'))
  assert.equal(achievements.length,12)
})

test('入场顺序为字幕、血条、首领，主菜单和设置面板提供完整入口', () => {
  assert.equal(arrivalFrame(0).body,0)
  assert.equal(arrivalFrame(.2).subtitle,1)
  assert.equal(arrivalFrame(.2).gauge,0)
  assert.ok(arrivalFrame(.5).gauge>0)
  assert.equal(arrivalFrame(.5).body,0)
  assert.equal(arrivalFrame(.8).gauge,1)
  assert.ok(arrivalFrame(.8).body>0)
  assert.equal(arrivalFrame(1).body,1)
  assert.equal(arrivalFrame(1).shadow,0)
  for(const [w,name] of [[3,'庭主幻影'],[10,'月蚀庭主'],[20,'星葬女皇']] as const)
    assert.ok(arrivalTitle(w).includes(name))
  const page = new Panel().home(empty())
  for(const id of ['leaderboard','awards','settings']) assert.ok(page.includes('data-do="'+id+'"'))
  assert.doesNotMatch(page, /天赋星图|历次战报/)
  const html = preferences({hand:0,speed:2,scale:0,music:40,effects:80,silent:false,damageNumbers:true,protectFeed:false,skillOpacity:90})
  for(const key of ['hand 0','speed 2','scale 2','numbers','sound','protectFeed','exportLegacy']) assert.ok(html.includes('data-do="'+key+'"'))
  assert.equal(html.match(/type="range"/g)?.length,3)
})
