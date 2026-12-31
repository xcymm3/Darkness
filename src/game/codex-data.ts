import { boosts, gears, elements, routes, EMPRESS_BARS, bossMaxHP } from './state.ts'
import { modeText, patternText, rarities, rolledTrait, schools, traitPool, traitText } from './growth.ts'
import { traitNames } from './choice-art.ts'
import { families, mushroomRadius, type Tier } from './monster-tiers.ts'
import { bellRadius, splitOffsets } from './elites.ts'
import { baseCoreHP, coreTitles, guardPerCore } from './empress.ts'
import { specifications } from './evolution.ts'

export const chapters = ['怪物', '元素', '强化', '装备', '词条'] as const
export const pageSize = 9
export type Portrait =
  | { kind: 'mob'; family: number; tier: Tier }
  | { kind: 'lord' | 'queen'; phase: number }
  | { kind: 'core' | 'spell' | 'trait'; id: number }
  | { kind: 'gear' | 'boost'; id: string }
export interface Folio {
  name: string
  art: Portrait
  tag: string
  facts: [string, string]
  caption: string
  text: string
  note: string
  quality?: number
  // Zero-based positions in the same chapter, not additional unlocks.
  related?: number[]
}
const three = [0, 1, 2] as const
const tierName = ['基础', '进阶', '高等']
const phaseName = ['第一阶段', '第二阶段', '第三阶段']
const creatures = [0, 1, 2, 3, 4, 5, 6, 7, 9]
function habits(k: number, t: Tier): [string, string] {
  switch (k) {
    case 0:
      return ['扑咬', '沿最短路线追向魔女，贴身时连续撕咬。绕向队伍侧翼，别让花群封住退路。']
    case 1:
      return [
        '俯冲',
        t
          ? '接近魔女时突然加速，掠过后短暂休整。向侧面错开第一轮扑击。'
          : '从怪群两侧快速逼近，直扑魔女。提前留出转向空间，避开它的飞行路线。',
      ]
    case 2:
      return ['铁甲冲撞', '披着厚实的苔甲缓慢迫近。精英个体还带有护盾，适合拉开距离集中火力。']
    case 3:
      return [
        '冲锋',
        [
          '低头蓄力后沿直线冲刺。等它锁定方向再横向避让。',
          '冲刺结束后向正前方挥角。躲开冲刺后不要立即折返。',
          '冲刺后甩动巨角，横扫前方与两侧。绕到身后避开第二击。',
        ][t]!,
      ]
    case 4:
      return [
        '弓弦伏击',
        [
          '停步瞄准后射出一支箭。沿着与箭路垂直的方向移动。',
          '首箭离弦后还会追加一轮射击，闪过第一箭后保持移动。',
          '一次射出三支呈扇形散开的箭矢。拉远距离，从箭矢间穿过。',
        ][t]!,
      ]
    case 5:
      return ['烬火自爆', `贴近时点燃菌盖，短暂蓄力后在半径 ${mushroomRadius(t)} 内爆炸。看到预警立刻远离。`]
    case 6:
      return [
        '荚果分裂',
        `死亡时裂成 ${splitOffsets(false, t).length} 只${families[9]![t].name}。精英会额外分裂出两只，小心身后冒出的新芽。`,
      ]
    case 7:
      return [
        '风铃祝祷',
        `摇响花铃，使半径 ${bellRadius({ elite: false, tier: t })} 内的同伴加速。优先击破铃声的源头。`,
      ]
    default:
      return ['萌生', `从${families[6]![t].name}的残壳里钻出，成群追逐魔女。击破荚果时记得留出撤退空间。`]
  }
}
const monsters: Folio[] = three.flatMap((t) =>
  creatures.map((k, col): Folio => {
    const { name, hp, speed } = families[k]![t],
      [caption, text] = habits(k, t)
    return {
      name,
      art: { kind: 'mob', family: k, tier: t },
      tag: tierName[t]! + '形态',
      facts: ['基础生命 ' + hp, '移速 ' + speed],
      caption,
      text,
      note: '同族形态',
      related: three.map((i) => i * 9 + col),
    }
  }),
)
const lordText = [
  '沿直线穿庭，月刃随后扫过战场。避开正面的突进，留意地上的月纹。',
  '半血后冲锋会折返，月刃的攻击范围随之扩大。避开来路再追击。',
]
const queenText = [
  '借星门召来侍从，以星矢和陨星封锁走位。留意门的位置，别让援军包围魔女。',
  '唤醒四枚星核。每枚使女皇受到的伤害降低 ' + guardPerCore * 100 + '%，逐一击碎星核可解除庇护。',
  '失去星核庇护后，女皇以星舞、星落与新星轮番进攻，施法时仍会召来侍从。',
]
for (const [kind, skills] of [
  ['lord', lordText],
  ['queen', queenText],
] as const) {
  const lord = kind === 'lord',
    first = monsters.length
  skills.forEach((text, i) =>
    monsters.push({
      name: lord ? '月蚀庭主' : '星葬女皇',
      art: { kind, phase: i + 1 },
      tag: '首领 · ' + phaseName[i],
      facts: lord
        ? ['第 10 波', '总生命 ' + bossMaxHP({ mode: 'campaign' }, 10)]
        : ['第 20 波', '阶段生命 ' + EMPRESS_BARS[i + 1]],
      caption: (lord ? ['穿庭', '月影折返'] : ['星门敕令', '四核庇护', '终焉星舞'])[i]!,
      text,
      note: '首领阶段',
      related: skills.map((_, j) => first + j),
    }),
  )
}
const firstCore = monsters.length
const coreText = [
  '提高召唤物的移动速度。',
  '提高召唤物的生命值。',
  '每隔 5 秒尝试向魔女发射一轮星矢。',
  '使女皇的常规召唤额外出现两名侍从。',
]
coreTitles.forEach((title, id) =>
  monsters.push({
    name: title + '星核',
    art: { kind: 'core', id },
    tag: '星葬女皇 · 第二阶段',
    facts: ['第 20 波', '生命 ' + baseCoreHP],
    caption: '星核共鸣',
    text: coreText[id] + '击碎后解除此效果。四核全灭后，女皇易伤 3 秒。',
    note: '四枚星核',
    related: coreTitles.map((_, i) => firstCore + i),
  }),
)
const elementsBook: Folio[] = []
const starting = [
  '向敌人发射一枚直线飞行的火弹',
  '两枚冰球绕身旋转，对接触的敌人造成伤害',
  '瞬间以光束击中射程内的目标',
  '抛出毒瓶，落地后留下持续伤害的毒区',
  '连续发射高速追踪的风刃',
  '召唤黑猫使魔，向敌人发射暗弹',
]
const effects = ['燃烧', '寒冷', '麻痹', '中毒', '击退', '侵蚀']
schools.forEach((school, t) =>
  school.forEach(({ base, paths }, q) => {
    const [metric, ...values] = specifications[t]![q]!
    const start = elementsBook.length
    ;[base, ...paths].forEach(({ name, mode, route, advanced, pattern }, i) => {
      const attack =
        patternText[pattern] ||
        (mode === 'hunt'
          ? '火弹可转向并重新索敌'
          : route < 0
            ? starting[t]
            : routes[t * 4 + route]![advanced ? 3 : 2])
      elementsBook.push({
        name,
        art: { kind: 'spell', id: start + i },
        quality: q,
        tag: elements[t] + '系 · ' + rarities[q],
        facts: [i ? '进化 ' + (i === 1 ? 'Ⅰ' : 'Ⅱ') : '初始形态', '异常 · ' + effects[t]],
        caption: metric + '  ' + values[i],
        text: [attack, modeText[mode]].filter(Boolean).join('，').replace(/。?$/, '。'),
        note: '形态对照',
        related: three.map((j) => start + j),
      })
    })
  }),
)
// Only substitute variable numbers. Fixed thresholds (e.g. lost health) must stay intact.
function traitRange(id: number) {
  const low = traitText(rolledTrait(id, () => 0)),
    high = traitText(rolledTrait(id, (n) => n - 1))
  const numbers = /\d+(?:\.\d+)?/g,
    upper = high.match(numbers) ?? []
  let at = 0
  return low.replace(numbers, (n) => {
    const end = upper[at++]
    return n === end ? n : n + '～' + end
  })
}
export const library: Folio[][] = [
  monsters,
  elementsBook,
  Object.entries(boosts).map(([id, b]) => ({
    name: b.name,
    art: { kind: 'boost', id },
    tag: '塔罗强化',
    facts: [b.gold ? '金色' : '白色', '本局生效'],
    caption: '牌面效果',
    text: b.desc,
    note: '在战备时选择强化，效果持续至本局结束。',
  })),
  Object.entries(gears).map(([id, g]) => ({
    name: g.name,
    art: { kind: 'gear', id },
    tag: '商店装备',
    facts: [g.price + ' 金币', '唯一装备'],
    caption: '装备效果',
    text: g.desc,
    note: '战备商店购入，同名装备只能持有一件。',
  })),
  traitPool.flatMap((group, q) =>
    group.map(
      (id): Folio => ({
        name: traitNames[id]!,
        art: { kind: 'trait', id },
        tag: '元素词条',
        quality: q,
        facts: [rarities[q] + '词条', traitRange(id).includes('～') ? '浮动数值' : '固定效果'],
        caption: '铭刻效果',
        text: traitRange(id),
        note: '获得元素或升级时可出现，最多保留十条。',
      }),
    ),
  ),
]
export type Reading = { chapter: number; index: number }
export const leaf = (r: Reading) => Math.floor(r.index / pageSize)
export const leafCount = (r: Reading) => Math.ceil(library[r.chapter]!.length / pageSize)
export const visibleEntries = (r: Reading) =>
  library[r.chapter]!.slice(leaf(r) * pageSize, (leaf(r) + 1) * pageSize)
export const selected = (r: Reading) => library[r.chapter]![r.index]!
export function turn(r: Reading, direction: number): Reading {
  const p = leaf(r) + direction
  return p < 0 || p >= leafCount(r) ? r : { chapter: r.chapter, index: p * pageSize }
}
