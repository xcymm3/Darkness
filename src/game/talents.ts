import type { Profile } from './state.ts'
import { qualityRates, traitRates } from './growth.ts'

const oldCosts = [3, 5, 8, 12, 16, 22, 30, 40, 50, 64]
export type Talents = [number,number,number] | [number, number, number, number]
export const unlit = (): Talents => [0, 0, 0]
type Holder = { talents?: Talents }

// Legacy runs keep their unlocked battle effects until their next settlement.
type Bonus = 'rare' | 'epic' | 'legend' | 'hp' | 'damage' | 'speed' | 'slots'
  | 'opening' | 'wild' | 'discount' | 'gold' | 'draft' | 'traitRare' | 'traitEpic' | 'traitLegend' | 'pair'
type Node = [string, Bonus, number]
const legacy: Node[][] = [
  [
    ['微光', 'rare', 2], ['银露', 'rare', 2], ['星尘', 'epic', 1], ['夜露', 'rare', 2],
    ['彗星', 'legend', 1], ['幽光', 'epic', 1], ['星河', 'rare', 3], ['极光', 'epic', 2],
    ['月桂', 'rare', 3], ['日蚀', 'legend', 2],
  ],
  [
    ['血芽', 'hp', 10], ['锋芒', 'damage', 6], ['战鼓', 'speed', 5], ['第四星位', 'slots', 1],
    ['铁心', 'hp', 15], ['利刃', 'damage', 8], ['第五星位', 'slots', 1], ['狂热', 'speed', 7],
    ['不屈', 'hp', 15], ['第六星位', 'slots', 1],
  ],
  [
    ['启程', 'opening', 15], ['初占', 'discount', 1], ['逆位', 'wild', 1], ['金边', 'gold', 3],
    ['先知', 'draft', 1], ['星币', 'opening', 20], ['读心', 'discount', 2], ['镜面', 'wild', 1],
    ['黄昏', 'gold', 4], ['命运之轮', 'wild', 2],
  ],
  [
    ['细笔', 'traitRare', 3], ['刻痕', 'traitEpic', 1], ['复写', 'pair', 5], ['秘墨', 'traitRare', 4],
    ['金印', 'traitLegend', 1], ['双月', 'pair', 5], ['符文', 'traitEpic', 3], ['真名', 'traitRare', 5],
    ['圣印', 'traitLegend', 2], ['重奏', 'pair', 10],
  ],
]
export const tree: [string,string][][] = [
[
['双刃','全体伤害 +3%。'],
['疾爪','全体攻击速度 +5%。'],['血芽','生命上限 +10%。'],['守夜','每波第一次受伤减少 25 点，最低为 0。'],
['赤瞳','首次命中满血敌人时必定暴击。'],['血契','直接命中时回复最大生命的 2%，每 2 秒一次。'],
['破甲','暴击伤害 +20%。'],['追猎','暴击击杀后，攻速提高 8%，持续 3 秒。再次触发刷新持续时间。'],
['尖牙','血契冷却缩短至 1.5 秒。'],['血衣','血契的溢出治疗转为护盾，最多为生命上限的 10%，换波清空。'],
['铁臂','全体伤害 +5%。'],['第四星位','常规出战上限从 3 枚增加至 4 枚。'],['铁心','生命上限 +15%。'],
['孤月','解锁第五星位。首位元素每 3 次主攻击，额外施放一次。'],['群星','解锁第五星位。每枚出战元素使全队伤害 +2%。'],
['破晓','孤月的额外施放伤害提高 25%。'],['急咒','首位元素攻击速度 +10%。'],
['同辉','每枚出战元素使全队暴击伤害 +5%。'],['共鸣','每上阵一种不同系别的元素，全体攻速 +2%，最多 +12%。'],
['第六星位','解锁第六个出战位。无法再选择日蚀或命运之轮。']
],[
['微光','获得稀有元素的概率增加 2 个百分点。'],
['凝晶','获得稀有元素的概率增加 2 个百分点。'],['星尘','获得史诗元素的概率增加 1 个百分点。'],['铭刻','获得稀有词条的概率增加 3 个百分点。'],
['升华','牌匣每产出 5 枚元素，第 5 枚至少为稀有品质。'],['双生','牌匣每产出 3 枚元素，第 3 枚带两条初始词条。'],
['淬炼','升华触发时，有 25% 概率将保底品质提高到史诗。'],['初雪','每波战备第一次从牌匣获得普通元素时，升华计数额外 +1。'],
['日刻','双生附加的第二条词条至少为稀有品质。'],['滴墨','每波战备的第一枚牌匣元素额外推进 1 次双生计数。'],
['秘典','获得史诗词条的概率增加 2 个百分点。'],['细笔','获得传奇词条的概率增加 1 个百分点。'],['映照','获得传奇元素的概率增加 1 个百分点。'],
['改写','每波战备有一次机会，刷新 III 级起升级时的三条候选词条。'],['拓印','升至 III 级及以上时，可将最后一枚材料的首条词条替换进第三个候选。'],
['余烬','每波战备的改写次数从 1 次提升到 2 次。'],['精校','改写后至少出现一个稀有及以上词条。'],
['双录','拓印时，可从最后一枚材料的前两条词条中指定一条。'],['留香','选中拓印词条后，返还 1 点吞噬经验。每枚元素每波限一次。'],
['日蚀','每波战备第一次进化或升级选词条时，至少出现一个史诗及以上词条。']
],[
['启程','开局额外获得 15 金币。'],
['零钱','每波战备第一次商店刷新少花 3 金币。'],['天平','每轮战备首抽少花 1 金币。'],['偏骰','每格额外获得 1% 的万能牌概率。'],
['正位','每轮首抽中央必为万能。已有中心舞台时，额外将一张非万能角牌变为万能。'],['逆位','每轮第一次微调补入的顶牌必为万能。'],
['满手','首抽每条中奖线额外获得 3 金币。'],['晨昏','首抽同时命中两条或更多线时，下一次整盘抽奖少花 5 金币。'],
['窥星','第二次微调补入的顶牌也必为万能。'],['钥匙','微调命中两条或更多线时，返还 5 金币。每轮限一次。'],
['金边','金色强化出现概率增加 3 个百分点。'],['星隅','每次整盘抽奖有 15% 概率使随机一张非万能角牌变为万能。'],['回盘','每轮首次未中奖时，返还实付金币的 20%，与其他返还合计不超过实付。'],
['连庄','同一轮连续两次中奖时，额外获得本次第一条中奖线的同系元素。触发后重新计数。'],['翻盘','每轮第一次未中奖后，下一次整盘抽奖免费，仍然推进价格。'],
['添彩','触发连庄时再获得 5 金币。'],['余响','每轮首次未中奖不会中断连庄计数。'],
['补偿','触发翻盘的免费整盘抽奖至少命中一条线。'],['回旋','翻盘的免费整盘抽奖若中奖，额外获得 5 金币。'],
['命运之轮','每次开局先从三项牌匣强化中任选一项，再进入首次战备。']
]]
export const branches = ['战斗能力', '元素品质', '塔罗牌匣'] as const
export const floors = [0,1,1,1,2,2,3,3,3,3,4,4,4,5,5,6,6,6,6,7]
export const cost = [4,6,14,18,28,40,52,100]
const dependencies = [[],[0],[0],[0],[1,2],[2,3],[4],[4],[5],[5],[6,7,8,9],[6,7,8,9],[6,7,8,9],[10,11],[11,12],[13],[13],[14],[14],[15,16,17,18]]
export function needs(branch: number, index: number) {
  return branch === 0 && (index === 13 || index === 14) ? [11] : dependencies[index]!
}
export const fork = (index: number) => [4, 5, 13, 14].includes(index)
export const nodeCost = (index: number) => cost[floors[index]!]!
export function lit(p: Holder, branch: number, index: number) {
  return p.talents?.length === 3 && !!(p.talents[branch]! & 1 << index)
}
export function blocker(p: Holder, b: number, i: number): string | undefined {
  if (i === 19) return tree.find((_, col) => col !== b && lit(p, col, 19))?.[19]?.[0]
  if (fork(i)) {
    const other = i + (i === 4 || i === 13 ? 1 : -1)
    if (lit(p, b, other)) return tree[b]![other]![0]
  }
  const req = needs(b, i)
  if (req.length === 1 && fork(req[0]!)) return blocker(p, b, req[0]!)
}
export function reachable(p: Holder, b: number, i: number) {
  return !!tree[b]?.[i] && !blocker(p,b,i) && (i === 0 || needs(b,i).some(j => lit(p,b,j)))
}
export function validTree(v: unknown): v is Talents {
  if (!Array.isArray(v)) return false
  if (v.length === 4) return [...v].every(n => Number.isInteger(n) && n >= 0 && n <= 10)
  if (v.length !== 3 || ![...v].every(n => Number.isInteger(n) && n >= 0 && n < 1 << 20)) return false
  const p = { talents: v as Talents }
  return tree.every((path,b) => path.every((_,i) => !lit(p,b,i) || reachable(p,b,i)))
}

export function talentStats(s: Holder) {
  const sum: Record<Bonus, number> = {
    rare: 0, epic: 0, legend: 0, hp: 0, damage: 0, speed: 0, slots: 3,
    opening: 0, wild: 0, discount: 0, gold: 0, draft: 0, traitRare: 0, traitEpic: 0, traitLegend: 0, pair: 0,
  }
  if (s.talents?.length === 3) {
    const c = (i: number) => Number(lit(s,0,i))
    const q = (i: number) => Number(lit(s,1,i))
    const t = (i: number) => Number(lit(s,2,i))
    sum.hp = c(2)*10 + c(12)*15
    sum.damage = c(0)*3 + c(10)*5
    sum.speed = c(1)*5
    sum.slots += c(11) + c(13) + c(14) + c(19)
    sum.rare = q(0)*2 + q(1)*2
    sum.epic = q(2)
    sum.legend = q(12)
    sum.traitRare = q(3)*3
    sum.traitEpic = q(10)*2
    sum.traitLegend = q(11)
    sum.opening = t(0)*15
    sum.discount = t(2)
    sum.wild = t(3)
    sum.gold = t(10)*3
    sum.draft = t(19)
  } else s.talents?.forEach((rank, b) => {
    for (let i = 0; i < rank; i++) {
      const [, key, n] = legacy[b]![i]!
      sum[key] += n
    }
  })
  return { ...sum, damage: sum.damage / 100, speed: sum.speed / 100 }
}
export function rarityWeights(s: Holder, trait: boolean) {
  const a = talentStats(s)
  const base = trait ? traitRates : qualityRates
  const inc = trait ? [a.traitRare, a.traitEpic, a.traitLegend] : [a.rare, a.epic, a.legend]
  return [base[0]! - inc[0]! - inc[1]! - inc[2]!, ...inc.map((n, i) => base[i + 1]! + n)]
}
export const improvedRoll = (s: Holder, n: number, trait: boolean) =>
  rarityWeights(s, trait).findIndex(rate => (n -= rate) < 0)

export function invest(p: Profile, branch: number, rank: number) {
  const price = nodeCost(rank)
  if (p.active || !Number.isInteger(branch) || !Number.isInteger(rank) ||
      p.talents?.length === 4 || !price || price > p.crystal || !reachable(p,branch,rank) ||
      lit(p,branch,rank)) throw Error('无法点亮此星位')
  p.crystal -= price
  const t = p.talents ?? unlit()
  t[branch] = t[branch]! | (1 << rank)
  p.talents = t
}
export function spent(p: Holder) {
  const t = p.talents
  if (t?.length === 4) return t.reduce((v,n) => v + oldCosts.slice(0,n).reduce((a,b) => a+b,0),0)
  return tree.reduce((v, path,b) => v + path.reduce((sum,_,i) => sum + (lit(p,b,i) ? nodeCost(i) : 0),0),0)
}
export function respec(p: Profile) {
  if (p.active) throw Error('本局结束后可重置天赋')
  p.crystal += spent(p)
  p.talents = unlit()
}
