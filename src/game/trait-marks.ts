import type { Gem, Trait } from './state.ts'

// Indexed by the trait kind in growth.ts. Cutouts reveal the backing plate,
// keeping the same silhouettes readable on a socket and on a larger card.
const cuts = [
  // 伤害 · 短剑
  'M23 1 21 9 11 16 15 18 13 21 8 18 4 23 1 20 6 16 3 11 6 9 8 13 15 3Z',
  // 攻速 · 双羽
  'M0 2 7 4 13 12 5 21 0 22 6 12ZM11 2 18 4 24 12 16 21 11 22 17 12Z',
  // 暴击率 · 准星
  'M10 0H14V3Q20 4 21 10H24V14H21Q20 20 14 21V24H10V21Q4 20 3 14H0V10H3Q4 4 10 3ZM6 12A6 6 0 1 0 18 12A6 6 0 1 0 6 12M12 8 15 12 12 16 9 12Z',
  // 暴击伤害 · 裂星
  'M12 0 15 7 22 3 18 10 24 13 17 15 20 23 12 18 5 24 7 16 0 14 6 10 2 2 9 7ZM12 7 9 12 12 16 15 12Z',
  // 全体伤害 · 三叉戟
  'M12 0 16 7H14V14L18 11 17 8 23 4 22 13 14 18V24H10V18L2 13 1 4 7 8 6 11 10 14V7H8Z',
  // 失血增伤 · 破心
  'M12 5Q6-2 2 5C-2 11 4 16 10 22L13 14 7 13ZM14 4Q21-1 23 7C25 13 18 19 12 23L18 11 12 10Z',
  // 满血增伤 · 愈心
  'M12 5C7-2 0 2 0 8Q0 14 12 23Q24 14 24 8C24 2 17-2 12 5ZM10 5H14V9H18V13H14V17H10V13H6V9H10Z',
  // 残血斩杀 · 颅骨
  'M2 10Q2 1 12 1Q23 1 22 12L20 17 17 18 16 23H8L7 18 3 16ZM5 8L11 11Q10 16 6 14ZM19 8L13 11Q14 16 18 14ZM12 14 10 19H14Z',
  // 同系共鸣 · 三晶
  'M12 0 17 7 12 14 7 7ZM5 10 10 17 5 24 0 17ZM19 10 24 17 19 24 14 17Z',
  // 异系疾风 · 风车
  'M12 11Q6 6 13 0Q20 2 21 8Q15 5 12 11ZM13 13Q22 9 24 17Q20 23 13 23Q19 17 13 13ZM10 13Q10 22 2 19Q-2 12 3 6Q3 13 10 13Z',
  // 重击 · 巨锤
  'M9 0 14 1 24 11 23 16 19 19 13 13 4 24 0 20 11 10 5 4Z',
  // 必定暴击 · 洞察之眼
  'M0 12Q11-6 24 12Q13 30 0 12ZM6 12A6 6 0 1 0 18 12A6 6 0 1 0 6 12M12 6 15 12 12 18 9 12Z',
  // 第三轮 · 三道爪痕
  'M0 21 3 6 8 3 4 18ZM6 24 10 4 16 0 11 20ZM15 22 19 6 24 2 20 18Z',
] as const

export function traitMark(a: Trait): string {
  return `<svg class="trait-mark q${a.q}" data-trait="${a.kind}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${cuts[a.kind]}"/></svg>`
}

export function traitGems(g: Gem) {
  // Keep this corner legible even for endlessly levelled gems. All details
  // (including stacked copies) remain in the inspection card.
  const count = g.aff.length
  const marks = count > 3 ? g.aff.slice(0, 2) : g.aff
  const more = count > 3 ? `<span class="trait-more">+${count - 2}</span>` : ''
  return `<span class="trait-gems" aria-hidden="true">${marks.map(traitMark).join('')}${more}</span>`
}
