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
  // 聚财 · 钱袋
  'M5 1 10 2 14 0 19 1 16 6H8ZM8 8H16C26 17 24 23 12 23S-2 17 8 8ZM12 11 8 15 12 20 16 15Z',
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
  // 饲料 · 碗上一至三枚谷粒
  'M12 0Q21 9 12 12Q3 9 12 0ZM0 14H24Q22 19 17 21V23H7V21Q2 19 0 14Z',
  'M2 1Q12 2 11 12Q2 12 2 1ZM22 1Q12 2 13 12Q22 12 22 1ZM0 14H24Q22 19 17 21V23H7V21Q2 19 0 14Z',
  'M12 0Q19 6 12 11Q5 6 12 0ZM0 5Q7 5 9 12Q1 13 0 5ZM24 5Q17 5 15 12Q23 13 24 5ZM0 14H24Q22 19 17 21V23H7V21Q2 19 0 14Z',
  // 淘金 · 鹤嘴镐
  'M1 1Q8 0 15 5L19 1 23 5 19 9Q24 16 23 23L15 12 4 24 0 20 12 9Z',
  // 金辉 · 冠冕金币
  'M1 1 8 4 12 0 16 4 23 1 20 8H4ZM5 10H19A8 8 0 1 1 5 10ZM12 11 8 15 12 20 16 15Z',
  // 汲血 · 血滴
  'M12 0C10 4 3 10 3 15A9 9 0 0 0 21 15C21 10 14 4 12 0ZM8 10Q8 17 14 19Q5 21 8 10Z',
  // 血牙 · 獠牙
  'M0 2Q12 6 24 2L21 14 16 23 15 9 12 13 9 9 8 23 3 14Z',
  // 血契 · 祭杯
  'M1 2H23L20 10Q18 14 14 15V19L20 21V23H4V21L10 19V15Q6 14 4 10ZM5 5 7 10Q10 7 18 8L19 5Z',
  // 伏击 · 猎箭
  'M9 5 24 0 19 15 16 11 10 17V21L1 24 3 17 0 14 7 14 13 8Z',
  // 猎心 · 贯心箭
  'M1 6Q5 0 11 6L7 11 17 5 14 2 24 0 22 10 19 7 13 17 19 13 12 23Q0 15 1 6Z',
  // 溢能 · 双电弧
  'M8 1H15L8 9H13L1 23 5 13H0ZM19 1H24L19 9H24L9 24 16 12H12Z',
  // 蚀痕 · 虫蚀残月
  'M16 1Q4 11 14 17Q20 19 24 13A12 12 0 1 1 16 1ZM19 2 21 6 24 7 21 9 19 13 17 9 13 7 17 6Z',
  // 催化 · 药瓶
  'M6 1H18V4H16V9L23 19Q25 23 20 23H4Q-1 23 1 19L8 9V4H6ZM11 4V10L7 16Q10 13 17 15L13 10V4ZM6 19A2 2 0 1 0 10 19A2 2 0 1 0 6 19Z',
  // 灾厄 · 爆裂日轮
  'M12 0 15 6 21 3 18 9 24 12 18 15 21 21 15 18 12 24 9 18 3 21 6 15 0 12 6 9 3 3 9 6ZM7 12A5 5 0 1 0 17 12A5 5 0 1 0 7 12M12 9 14 12 12 15 10 12Z',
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
