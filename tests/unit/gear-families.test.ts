import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../../src/game/battle.ts'
import { battleReadout } from '../../src/game/battle-hud.ts'
import { gearStatus } from '../../src/game/gear-status.ts'
import { rolledTrait } from '../../src/game/growth.ts'
import { facts } from '../../src/game/inspect.ts'
import { Panel } from '../../src/game/pages.ts'
import { buy, sell, refill } from '../../src/game/prep.ts'
import { validate } from '../../src/game/save.ts'
import { build, empty, gears, make, seq, start } from '../../src/game/state.ts'
import { damageText, groupHits } from '../../src/game/impact-feedback.ts'
import { waveIncome } from '../../src/game/station.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)
const trait = (kind: number) => rolledTrait(kind, () => 0)
function team(ids: string[], schools = [0], rank = 0) {
  const s = start(3751, 'gear', 'campaign', 0, [0, rank, 0, 0])
  s.done = 3
  s.gold = 250
  s.owned = ids.map(id => ({ id, wave: 1, paid: gears[id]!.price }))
  schools.forEach((t, i) => {
    const g = s.slots[i] = make(s, t, { quality: 0 })
    g.aff = []
  })
  return s
}

test('30 件装备保留内部分组，商店和购入前后的详情只展示效果与交易信息', () => {
  const families: Record<string, number> = {}
  const pool = new Set<string>()
  for (const { family } of Object.values(gears)) families[family] = (families[family] ?? 0) + 1
  assert.deepEqual(families, { 纯系流: 8, 暴击流: 4, 坦克流: 4, 经济流: 5, 通用型: 6, 异常状态流: 3 })
  const s = team([])
  s.slots[0]!.aff = [trait(0)]
  for (let i = 0; i < 500; i++) {
    s.done = 1 + i % 19
    refill(s, false)
    assert.equal(new Set(s.stock).size, 3)
    for (const [slot, id] of s.stock.entries()) {
      assert.ok(id)
      if (pool.has(id)) continue
      pool.add(id)
      const item = gears[id]!
      const shelf = new Panel().prep(s)
      const preview = facts(s, { gear: id })
      assert.ok(shelf.includes('<strong>' + item.name + '</strong>'))
      assert.ok(shelf.includes(`aria-label="${item.name}，${item.price}金币`))
      assert.ok(preview.includes(gearStatus(s, id).detail) && preview.includes('唯一'))
      assert.ok(!shelf.includes(item.family) && !preview.includes(item.family))
      const copy = structuredClone(s)
      buy(copy, slot)
      const saved = validate({ ...empty(), active: structuredClone(copy) }).active!
      const equipped = facts(saved, { gear: id })
      assert.ok(!equipped.includes(item.family) && equipped.includes(gearStatus(saved, id).detail))
      assert.match(equipped, /已装备[\s\S]*售出返/)
      assert.deepEqual(saved.owned, [{ id, wave: s.done, paid: item.price }])
      assert.equal(saved.gold, 250 - item.price)
      assert.equal(saved.stock[slot], null)
    }
  }
  assert.deepEqual([...pool].sort(), Object.keys(gears).sort())
})

test('同心结分别按同系数量加速，圣印按类型增伤，棱镜只在三系激活', () => {
  for (const t of seq(6)) {
    const s = team(['P1','P2','T1','T3'],[t,t,(t+1)%6])
    const [main,,other] = s.slots
    close(build(s,main!).interval,main!.stats[1] / 1.2)
    close(build(s,other!).interval,other!.stats[1] / 1.1)
    close(build(s,main!).damage,0.4)
    assert.match(gearStatus(s,'P1').detail,/攻速 \+20%.+攻速 \+10%/)
    assert.match(gearStatus(s,'P2').detail,/伤害 \+40%/)
    s.slots[1]!.t=(t+2)%6
    close(build(s,main!).damage,1)
    close(build(s,main!).interval,main!.stats[1]/1.3)
  }
  const six=team(['P1','P2'],Array(6).fill(0),10)
  const leader=six.slots[0]!
  close(build(six,leader).damage,0.2+0.14)
  close(build(six,leader).interval,leader.stats[1]/(1+.6+.12))
  const rainbow = team(['T1','T3'],seq(6),10)
  close(build(rainbow,rainbow.slots[0]!).damage,.14)
  assert.equal(gearStatus(rainbow,'T1').state,'inactive')
  assert.match(gearStatus(rainbow,'T3').detail,/易伤 \+180%/)
  assert.doesNotMatch(gearStatus(rainbow,'T3').detail,/减速/)
  const b = new Battle(rainbow)
  const mob = b.spawn(0, b.player)
  mob.hp = mob.max = 2000
  mob.marks = Object.fromEntries(seq(6).map(i => [i, 1]))
  b.damage(mob, 100, { b: b.builds[5]!, slot: 5, n: 100, round: 1 })
  close(b.report.damage[5]!, 100 * (1 + 1.8 + 0.2))
})

test('孤星之冠只计算解锁后的空位，每个增加55%伤害且不影响攻速', () => {
  for (const [rank, slots, count] of [
    [0,3,1], [0,3,2], [4,4,3], [7,5,4], [10,6,1], [10,6,4], [10,6,5], [10,6,6],
  ] as const) {
    const damage=55*(slots-count)
    const s = team(['G6'], seq(count), rank)
    assert.equal(s.slots.length, slots)
    const g = s.slots[0]!
    const before = build({ ...s, owned: [] }, g)
    const after = build(s, g)
    close(after.damage - before.damage, damage / 100)
    close(g.stats[1] / after.interval - g.stats[1] / before.interval, 0)
    if (damage) assert.ok(gearStatus(s, 'G6').detail.includes(`伤害 +${damage}%`))
    else assert.equal(gearStatus(s, 'G6').state, 'inactive')
  }
})

test('赤瞳面具翻倍最终暴伤，保留必暴词条的代价和红色暴击数字', () => {
  const s=team(['G3','C1','C2','C3'])
  const g=s.slots[0]!
  close(build(s,g).crit,.42)
  close(build(s,g).damage,0)
  g.aff=[trait(2),trait(11)]
  const b=new Battle(s)
  const stats=b.builds[0]!
  close(stats.crit,1)
  close(stats.mult,5.2)
  assert.equal(gearStatus(s,'C1').state,'inactive')
  assert.match(gearStatus(s,'C3').detail,/暴击率 100% · 暴伤 520%/)
  const e=b.spawn(0,{x:b.player.x+100,y:b.player.y})
  e.hp=e.max=1e8
  const cast={b:stats,slot:0,n:100,round:1}
  for(let i=0;i<10;i++){
    const before=e.hp
    b.damage(e,100,cast,{roll:9999})
    close(before-e.hp,520)
  }
  const labels=groupHits(b.visuals)
  assert.equal(labels.length,1)
  close(labels[0]!.total,5200)
  const text:string[]=[]
  damageText({save(){},restore(){}} as Parameters<typeof damageText>[0],b,6,[],(_x,_y,n,color)=>text.push(n+color),true)
  assert.deepEqual(text,['5200!#ff354a'])
  const before=e.hp
  b.damage(e,100,cast)
  close(before-e.hp,100)
})

test('赤瞳面具从基础170%翻倍到340%，满层王冠只加暴击率与伤害，不添加暴伤', () => {
  const plain = team(['C3'])
  close(build(plain, plain.slots[0]!).mult, 3.4)
  const s = team(['B7','C2','G3','C3'])
  s.gold = 750
  const b = new Battle(s)
  const stats = b.builds[0]!
  close(stats.mult, 5.6)
  close(stats.crit, 1)
  const e = b.spawn(0, b.player)
  e.hp = e.max = 10000
  const cast = { b: stats, slot: 0, n: 100, round: 1 }
  b.damage(e, 100, cast, { roll: 0 })
  close(e.max - e.hp, 560)
  b.damage(e, 100, cast, { roll: 9999 })
  close(e.max - e.hp, 1120)
})

test('坦克装与天赋共用生命上限，减伤和禁术乘算，满血、半血与每秒回复均按新上限结算', () => {
  const s = team(['H1', 'H3', 'G4'], [0], 10)
  s.slots[0]!.aff = [trait(6), trait(5), trait(17)]
  const b = new Battle(s)
  b.mobs = []
  b.schedule = []
  b.cool.fill(Infinity)
  const stats = b.builds[0]!
  const cast = { b: stats, slot: 0, n: 100, round: 1 }
  close(stats.received, 1.15 * 0.8)
  close(stats.damage, 0.14 + 0.5)
  assert.equal(battleReadout(b, false).health, '660 / 660')
  const e = b.spawn(0, { ...b.player, x: b.player.x + 100 })
  e.hp = e.max = 5000
  b.damage(e, 100, cast)
  close(b.report.damage[0]!, 130)
  b.hp = 330
  assert.equal(b.frenzy,false)
  assert.equal(battleReadout(b, false).life, 50)
  b.damage(e, 100, cast)
  close(b.report.damage[0]!, 260)
  b.later(0, () => b.hurtBy(5, '试验', 1))
  b.advance(0, 0)
  close(b.hp, 330 - 5 * 0.8 * 1.15)
  b.hp = 25
  b.report.kills = 14
  b.damage(e, e.hp, cast)
  assert.equal(b.hp, 25)
  assert.ok(b.frenzy)
  b.hp = 659.5
  assert.equal(b.frenzy,false)
  b.tick = 59
  b.advance(0, 0)
  assert.equal(b.hp, 660)
})

test('饮血蔷薇全队共享间隔，独立于每枚元素命中吸血', () => {
  const s = team(['H1', 'H2'], seq(6), 10)
  s.slots[5]!.aff = [trait(18)]
  const b = new Battle(s)
  const e = b.spawn(0, b.player)
  e.hp = e.max = 20000
  const cast = (slot: number) => ({ b: b.builds[slot]!, slot, n: 100, round: 1 })
  b.hp = 41
  e.ward = 500
  b.damage(e, 500, cast(5))
  assert.equal(b.hp, 41)
  b.damage(e, 1, cast(5))
  b.damage(e, 5000, cast(5))
  close(b.hp, 51.2)
  b.damage(e, 667, cast(0))
  close(b.hp, 51.2)
  assert.equal(battleReadout(b, false).siphon, '+10.2')
  b.tick = 15
  b.damage(e, 1, cast(0))
  close(b.hp, 56.3)
  b.tick = 60
  b.damage(e, 401, cast(5))
  close(b.hp, 66.5)
})

test('拾金袋只计实际怪物金币，空囊契约和圣杯按出战余额结算且首领战停发', () => {
  for (const [wave, gold, win] of [[4, 49, true], [4, 100, true], [4, 49, false], [10, 49, true]] as const) {
    const s = team(['B8', 'B9', 'B3'])
    s.phase = 'fight'
    s.done = wave - 1
    s.gold = gold
    s.carry = 10
    const b = new Battle(s)
    const p = { ...empty(), active: s }
    if (wave === 10) {
      assert.equal(gearStatus(s, 'B9').state, 'inactive')
      assert.equal(gearStatus(s, 'B8').state, 'inactive')
    } else {
      b.coins = seq(9).map(i => ({ ...b.player, box: i >= 4, pulled: false }))
      b.pickup()
      assert.equal(b.run.gold, gold + 19)
      assert.equal(b.report.items.B8, 1)
      b.coins = seq(65).map(() => ({ ...b.player, box: false, pulled: false }))
      b.pickup()
      assert.equal(b.run.gold, gold + 69 + 5 + 10 + 17)
      assert.equal(b.report.items.B8, 17)
    }
    b.win = win
    b.over = true
    b.finish(p)
    b.finish(p)
    const reward = wave === 4 && win && gold < 100 ? 20 : 0
    const interest = wave === 4 && win ? Math.floor(gold / 4) : 0
    assert.equal(b.report.items.B9 ?? 0, reward)
    assert.equal(b.report.interest, interest)
    const income = (wave === 4 ? 101 : 0) + (win ? wave === 4 ? 25 : 80 : 0) + interest + reward
    assert.equal(b.report.income, income)
    assert.equal(b.run.gold, gold + income)
    if (reward) assert.match(waveIncome(b.report).details, /拾金袋 \+17.*空囊契约 \+20.*利息 \+12/)
  }
})

test('异常装备与催化、天灾及六系实际效果联动，冰电从效果结束后计算 1 秒同系冷却', () => {
  for (const [t, strength] of [0.075, 0.75, 0.75, 0.9, 45, 0.3].entries()) {
    const s = team(['A1', 'A2'], [t, t])
    const first = s.slots[0]!
    first.aff = [trait(4), trait(19)]
    close(build(s, first).statusChance, (0.15 + 0.05 + 0.2) * 2)
    first.aff.push(trait(20))
    s.slots[1]!.aff = [trait(20)]
    assert.equal(gearStatus(s, 'A1').state, 'inactive')
    const b = new Battle(s)
    const e = b.spawn(0, b.player)
    e.hp = e.max = 10000
    const cast = (slot: number) => ({ b: b.builds[slot]!, slot, round: 1, n: 10 })
    const stats = cast(0).b
    close(stats.status.strength, strength)
    const cooldown = t === 3 ? 0.5 : 1
    close(stats.status.cooldown, cooldown)
    assert.ok(facts(s, { id: String(first.id) }).includes(`冷却 ${cooldown} 秒`))
    b.hit(e, cast(0))
    const mark = e.marks[t]!
    const cd = cooldown + (t === 1 || t === 2 ? stats.status.duration : 0)
    b.time = cd - 1 / 60
    b.hit(e, cast(1))
    close(e.marks[t]!, mark)
    b.time = cd
    b.hit(e, cast(1))
    close(e.marks[t]!, mark + cd)
  }
})

test('手动出售旧件后重算生命、暴击和购入后余额，数值与成交一致且预览不改存档', () => {
  const s = team(['H1', 'G4', 'C1', 'G3', 'B9', 'B3'])
  s.gold = 195
  s.stock = ['H3', 'C3', 'T1']
  const snapshot = structuredClone(s)
  assert.match(facts(s, { gear: 'H3' }), /装备栏已满/)
  assert.deepEqual(s, snapshot)
  const armor = structuredClone(s)
  sell(armor, 0)
  assert.match(facts(armor, { gear: 'H3' }), /生命上限 450 点/)
  assert.match(gearStatus(armor, 'G4').detail, /生命低于 30%/)
  buy(armor, 0)
  assert.match(gearStatus(armor, 'B9').detail, /按 0 金出战，守住可得 20 金/)
  sell(s, 2)
  assert.match(facts(s, { gear: 'C3' }), /购入后暴击率 27% · 暴伤 400%/)
  buy(s, 1)
  assert.equal(s.gold, 0)
  assert.match(gearStatus(s, 'C3').detail, /当前暴击率 27% · 暴伤 400%/)
})

test('嗜血獠牙只加攻速移速，恰好三成生命、恢复和再次失血实时切换',()=>{
  const b=new Battle(team(['G4']))
  b.mobs=[]
  b.schedule=[]
  b.cool.fill(Infinity)
  const e=b.spawn(0,{...b.player,x:b.player.x+180})
  e.max=e.hp=10000
  const cast={b:b.builds[0]!,slot:0,n:100,round:1}
  for(const [hp,active] of [[150,false],[90,false],[89,true],[60,true],[90,false],[30,true]] as const){
    b.hp=hp
    const life=e.hp, x=b.player.x
    b.damage(e,100,cast)
    close(life-e.hp,100)
    b.cool[0]=0
    b.attack()
    close(b.cool[0]!-b.time,cast.b.interval/(active?2:1))
    b.advance(1,0)
    close(b.player.x-x,137/60*(active?1.25:1))
    b.tick+=360
  }
})

test('嗜血獠牙按扩展后的生命上限判断，和轻灵羽的攻速相加，召唤物也能加速', () => {
  const b = new Battle(team(['H3','G4','G2'], [0,5]))
  b.spawn(0, { ...b.player, x: b.player.x + 80 })
  b.hp = 135
  assert.equal(b.frenzy, false)
  b.hp--
  b.attack()
  for (const slot of [0,1]) close(b.cool[slot]!, b.builds[slot]!.g.stats[1] / 2.15)
})

test('古木与重铠按同一生命基础相加，每波满血出战，空囊契约严格以100金为界',()=>{
  const s=team(['H1','H3','B9'])
  const b=new Battle(s)
  assert.equal(b.maxHP,540)
  assert.equal(b.hp,b.maxHP)
  close(b.builds[0]!.received,.8)
  s.gold=99
  assert.match(gearStatus(s,'B9').detail,/20 金/)
  s.gold=100
  assert.equal(gearStatus(s,'B9').state,'inactive')
})
