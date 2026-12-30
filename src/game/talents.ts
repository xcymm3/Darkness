import type { Profile } from './state.ts'
import { qualityRates, traitRates } from './growth.ts'

const oldCosts = [3, 5, 8, 12, 16, 22, 30, 40, 50, 64]
type LegacyTalents = [number,number,number] | [number, number, number, number]
type Stars = { version: 2; paths: [number,number,number] }
export type Talents = Stars | LegacyTalents
export const unlit = (): Stars => ({ version:2, paths:[0,0,0] })
type Holder = { talents?: Talents; cards?: string[] }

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
    ['不屈','最大生命值 +100。'],
    ['破晓','所有元素伤害 +10%。'], ['残月','所有元素暴击率 +5 个百分点。'],
    ['第四星位','出战位从 3 个增加至 4 个。'],
    ['轻羽','移动速度 +10%。'], ['映月','金币和回复道具的吸收范围 +25%。'],
    ['第五星位','出战位从 4 个增加至 5 个。'],
    ['第六星位','出战位从 5 个增加至 6 个。'],
    ['守护','每波开场获得最大生命 25% 的护盾。每波首次破盾时，清除屏内敌方飞弹。'],
  ], [
    ['微光','解锁传奇元素与传奇词条，基础出现率各为 0.6%。'],
    ['观星','每枚元素独立有 5% 概率获得双重初始词条。'],
    ['荧尘','史诗和传奇元素必定获得双重初始词条。'],
    ['辉光','史诗元素出现率提升至 3%，传奇元素提升至 1%。'],
    ['月读','每次升级可免费重抽一次候选词条。Ⅱ 级保留进化方向。'],
    ['汲取','吞噬时，每枚史诗或传奇材料额外提供 1 点经验。'],
    ['耀光','史诗词条出现率提升至 3%，传奇词条提升至 1%。'],
    ['辉日','传奇元素出现率翻倍，提升至 2%。'],
    ['满月','传奇词条出现率翻倍，提升至 2%。'],
  ], [
    ['启程','开局额外获得 15 金币。'],
    ['改命','每局可刷新两次塔罗强化，重新抽取整组候选。'],
    ['巧手','本局首次选择塔罗强化时，至少出现 1 项金色强化。'],
    ['馈赠','每次通过一波，额外获得 10 金币。'],
    ['愚者','每波出战时，每持有 20 金币获得 5 金币，单波最多 50 金币。'],
    ['初占','开局进入战备前，额外选择一次塔罗强化。'],
    ['先知','击败每位首领额外获得 100 金币。'],
    ['倒悬','可从牌匣上方将整列向上微调，底部补牌。费用与向下相同。'],
    ['镜月','商店装备降价 25%。'],
  ],
]
export const branches = ['战斗本能', '元素品质', '塔罗牌匣'] as const
export const floors = [0,1,1,2,3,3,4,5,5]
export const cost = [10,25,45,80,120,160]
export const nodeCost = (i:number) => cost[floors[i]!]!
const pairs = [-1,2,1,-1,5,4,-1,8,7]
export const fork = (i:number) => (pairs[i] ?? -1) >= 0
export const rival = (i:number) => pairs[i]!
const parents = [[],[0],[0],[1,2],[3],[3],[4,5],[6],[6]]
export const needs = (_b:number,i:number) => parents[i]!
export function lit(p:Holder,b:number,i:number) {
  const a = p.talents
  return !!a && !Array.isArray(a) && !!(a.paths[b]! & (1 << i))
}
export function blocker(p:Holder,b:number,i:number) {
  const j = rival(i)
  return fork(i) && lit(p,b,j) ? tree[b]![j]![0] : undefined
}
export function reachable(p:Holder,b:number,i:number): boolean {
  return !!tree[b]?.[i] && !blocker(p,b,i) && (i === 0 || needs(b,i).some(j=>lit(p,b,j)))
}
export function validTree(v: unknown): v is Talents {
  if (Array.isArray(v)) return validLegacy(v)
  const t = v as Stars
  if (t?.version !== 2 || !Array.isArray(t.paths) || t.paths.length !== 3 ||
     ![...t.paths].every(n => Number.isInteger(n) && n >= 0 && n < 512)) return false
  const p = {talents:t}
  return tree.every((path,b) => path.every((_,i) => !lit(p,b,i) || reachable(p,b,i)))
}
export function invest(p: Profile, b:number, i:number) {
  const t = p.talents ?? unlit()
  if (p.active || Array.isArray(t) || !Number.isInteger(b) || !Number.isInteger(i) ||
      !reachable(p,b,i) || lit(p,b,i) || p.crystal < nodeCost(i)) throw Error('无法点亮此星位')
  p.crystal -= nodeCost(i)
  t.paths[b] = t.paths[b]! | (1 << i)
  p.talents = t
}
export function spent(p: Holder) {
  if (Array.isArray(p.talents)) return legacySpent(p.talents)
  return tree.reduce((total,path,b)=>total+path.reduce((sum,_,i)=>sum+(lit(p,b,i)?nodeCost(i):0),0),0)
}
export function respec(p: Profile) {
  if (p.active) throw Error('本局结束后可重置天赋')
  p.crystal += spent(p)
  p.talents = unlit()
}

// Keep pre-0.40 runs playable without interpreting old bit positions as new talents.
export function legacyLit(p:Holder,b:number,i:number) {
  const a = p.talents
  return Array.isArray(a) && a.length === 3 && !!(a[b]! & (1 << i))
}

function legacySpent(t: LegacyTalents) {
  if (t.length === 4) return t.reduce((v,n) => v + oldCosts.slice(0,n).reduce((a,b)=>a+b,0),0)
  const prices = [4,6,6,6,14,14,18,18,18,18,28,28,28,40,40,52,52,52,52,100]
  return t.reduce((sum,mask)=>sum+prices.reduce((v,n,i)=>v+((mask & (1<<i))?n:0),0),0)
}
function validLegacy(t:unknown[]): t is LegacyTalents {
  if (t.length === 4) return [...t].every(n => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= 10)
  if (t.length !== 3 || ![...t].every(n=>Number.isInteger(n) && Number(n)>=0 && Number(n)<(1<<20))) return false
  const paths = t as [number,number,number]
  if (paths.filter(n=>n & (1<<19)).length > 1) return false
  const previous = [[],[0],[0],[0],[1,2],[2,3],[4],[4],[5],[5],[6,7,8,9],[6,7,8,9],[6,7,8,9],[10,11],[11,12],[13],[13],[14],[14],[15,16,17,18]]
  return paths.every((mask,b)=>{
    const active = (i:number) => !!(mask & (1<<i))
    if ((active(4)&&active(5)) || (active(13)&&active(14))) return false
    return previous.every((req,i)=> !i || !active(i) ||
      (b === 0 && (i === 13 || i === 14) ? active(11) : req.some(active)))
  })
}
export function talentStats(s: Holder) {
  const sum: Record<Bonus, number> = {
    rare: 0, epic: 0, legend: 0, hp: 0, damage: 0, speed: 0, slots: 3,
    opening: 0, wild: 0, discount: 0, gold: 0, draft: 0, traitRare: 0, traitEpic: 0, traitLegend: 0, pair: 0,
  }
  const a = s.talents
  if (a && !Array.isArray(a)) {
    sum.damage = lit(s,0,1) ? 10 : 0
    sum.slots += Number(lit(s,0,3)) + Number(lit(s,0,6)) + Number(lit(s,0,7))
    sum.pair = lit(s,1,1) ? 5 : 0
    sum.opening = lit(s,2,0) ? 15 : 0
    sum.draft = Number(lit(s,2,5))
  } else if (a?.length === 3) {
    const c = (i: number) => Number(legacyLit(s,0,i))
    const q = (i: number) => Number(legacyLit(s,1,i))
    const t = (i: number) => Number(legacyLit(s,2,i))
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
  } else a?.forEach((rank, b) => {
    for (let i = 0; i < rank; i++) {
      const [, key, n] = legacy[b]![i]!
      sum[key] += n
    }
  })
  return { ...sum, damage: sum.damage / 100, speed: sum.speed / 100 }
}

export const legendaryUnlocked = (s:Holder) => lit(s,1,0) || Array.isArray(s.talents)
export function rarityWeights(s: Holder, trait: boolean) {
  const base = talentWeights(s, trait)
  if (!s.cards?.includes(trait ? 'P6' : 'P5')) return base
  const [common, rare, epic, legend] = base as [number,number,number,number]
  return [Number((common - epic - legend).toFixed(1)), rare, epic * 2, legend * 2]
}
function talentWeights(s: Holder, trait: boolean) {
  if (Array.isArray(s.talents)) {
    const a = talentStats(s)
    const base = trait ? [70,22,7,1] : [87,9,3,1]
    const inc = trait ? [a.traitRare,a.traitEpic,a.traitLegend] : [a.rare,a.epic,a.legend]
    return [base[0]! - inc[0]! - inc[1]! - inc[2]!, ...inc.map((n,i)=>base[i+1]!+n)]
  }
  if (lit(s,1,trait ? 8 : 7)) return [86,9,3,2]
  if (lit(s,1,trait ? 6 : 3)) return [87,9,3,1]
  if (lit(s,1,0)) return [88.4,9,2,0.6]
  return trait ? traitRates : qualityRates
}
// Inputs are uniform integers in [0,1000). Cumulative thresholds stay integral.
export function improvedRoll(s:Holder, roll:number, trait:boolean) {
  return rarityWeights(s,trait).findIndex(rate => (roll -= Math.round(rate*10)) < 0)
}
