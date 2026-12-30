import { syncForm } from './growth.ts'
import { gears } from './state.ts'
import type { Run, Gem } from './state.ts'
import { buy, choose, beginPrep, depart, evolve, merge, nudge, price, refill, refund, sell, spin } from './prep.ts'
import { collect, moveGem, type Bench } from './inventory.ts'

const first = ['spin', 'collect', 'inspect', 'read', 'equip', 'go', 'move'] as const
const feed = ['spin', 'collect', 'nudge', 'collect', 'main', 'fire', 'ice'] as const
const second = ['evolve', 'result', 'go', 'move'] as const
const third = ['spin', 'collect', 'equip', 'go', 'move'] as const
const path = [
  ...first,
  'choose',
  ...feed,
  'evolve', 'result', 'buyArrow', 'go', 'move',
  'spin', 'collect', 'equip',
  'refresh', 'inspectEye', 'startSale', 'selectArrow', 'sellArrow', 'buyEye',
  'go', 'move',
] as const
// Existing runs keep their original cursor, gear and teaching grants.
const stonePath = [
  ...first,
  'choose',
  ...feed,
  ...second,
  'refresh',
  'inspectGear',
  'buy',
  'sale',
  ...third,
] as const

// A pre-v0.19 save has a numeric cursor and may have paid for the shop already.
// Finish the old sequence with its own grants; never reinterpret a purchase as a draw.
const earlierPath = [
  ...first,
  'choose',
  'refresh',
  'buy',
  'sale',
  ...feed,
  'legacyConfirm',
  ...second,
  ...third,
] as const
type Step = (typeof path)[number] | (typeof stonePath)[number] | (typeof earlierPath)[number]
const route = (s: Run) => s.guide?.version === 3 ? path : s.guide?.version === 2 ? stonePath : earlierPath
// Zero pickups: 10 + 25 for the first purchase, then 10 + 40 minus the 5 gold sale.
const grants = (s: Run) => s.guide?.version === 3 ? [0, 35, 50 - refund(s.owned.find(o=>o.id==='C1')?.paid ?? 25,s)] : s.guide?.version === 2 ? [0, 15, 40] : [0, 45, 10]

// The guided prologue fixes the first three boards, then continues with the same run and RNG.
const boards = [
  [0, 0, 0, 0, 1, 0, 2, 3, 4],
  [2, 1, 4, 1, 3, 1, 0, 0, 0],
  [2, 2, 2, 0, 3, 1, 5, 1, 4],
]
const fire = { kind: 0, q: 0, bind: -1, v: 8 }
const ice = { kind: 2, q: 0, bind: -1, v: 5 }
const speed = { kind: 1, q: 0, bind: -1, v: 8 }

export class Lesson {
  readonly run: Run
  constructor(run: Run) {
    this.run = run
  }
  get step(): Step {
    return route(this.run)[this.run.guide!.cursor]!
  }
  get bench(): Bench {
    return this.run.guide!.bench
  }
  set bench(value: Bench) {
    this.run.guide!.bench = value
  }
  get benchIndex() {
    return this.staging ? 1 : -1
  }
  get staging() {
    return this.step === 'main' || this.step === 'fire' || this.step === 'ice'
  }
  get selling() {
    return this.step === 'sellArrow' ? 'C1' : this.step === 'selectArrow' ? '' : null
  }
  acceptsDrop(id: number, index: number) {
    return this.staging && this.benchIndex === index && this.target?.id === id
  }
  get target(): Gem | undefined {
    const s = this.run
    switch (this.step) {
      case 'collect':
        return s.tray[0]
      case 'main':
      case 'result':
        return s.slots[0]!
      case 'ice':
        return s.bag[1]!
      case 'inspect':
      case 'read':
      case 'fire':
      case 'equip':
        return s.bag[0]!
      default:
        return undefined
    }
  }
  get command() {
    switch (this.step) {
      case 'spin':
        return 'pay'
      case 'collect':
        return 'collect ' + this.target!.id
      case 'inspect':
        return 'inspect ' + this.target!.id
      case 'inspectGear':
      case 'inspectEye':
        return 'inspectGear'
      case 'startSale':
        return 'toggleSale'
      case 'selectArrow':
      case 'sellArrow':
        return 'sell C1'
      case 'legacyConfirm':
      case 'read':
      case 'sale':
      case 'result':
        return 'lessonNext'
      case 'equip':
        return 'gem ' + this.target!.id
      case 'nudge':
        return 'nudge 1'
      case 'main':
      case 'fire':
      case 'ice':
        return 'stagePrize ' + this.target!.id
      case 'evolve':
        return 'evolve 0'
      case 'choose':
        return 'choose E3'
      case 'buy':
      case 'buyArrow':
      case 'buyEye':
        return 'buy 0'
      case 'move':
        return ''
      default:
        return this.step
    }
  }
  get selector() {
    if (this.command === 'inspectGear') return '[data-do="buy 0"]'
    if (this.step === 'legacyConfirm') return '[data-zone="bench"][data-index="1"]'
    if (this.step === 'sale') return '[data-do="sell G1"]'
    if (this.target && this.step !== 'collect') {
      const zone = this.step === 'main' || this.step === 'result' ? 'slots' : 'bag'
      return '[data-zone="' + zone + '"][data-id="' + this.target.id + '"]'
    }
    return '[data-do="' + this.command + '"]'
  }
  accepts(input: string) {
    return !!input && input === this.command
  }
  act(input: string) {
    if (!this.accepts(input)) return false
    const s = this.run
    const step = this.step
    switch (step) {
      case 'spin':
        spin(s, boards[s.done]!)
        this.reward(s.done === 2 ? 1 : 0, [s.done === 1 ? speed : fire])
        break
      case 'collect':
        collect(s, this.target!.id)
        break
      case 'equip':
        moveGem(s, this.target!.id, 'slots', s.slots.indexOf(null))
        break
      case 'nudge':
        nudge(s, 1, 5)
        this.reward(0, [ice])
        break
      case 'main':
        this.bench = [0, this.target!.id, 0]
        break
      case 'fire':
        merge(s, this.bench[1], [this.target!.id])
        break
      case 'ice': {
        // Old saves can already have the fire material staged but not consumed.
        const [staged, owner] = this.bench
        merge(s, owner, staged ? [staged, this.target!.id] : [this.target!.id])
        this.bench = [0, 0, 0]
        if (!s.guide!.version) s.guide!.cursor++ // skip the obsolete merge prompt
        break
      }
      case 'legacyConfirm':
        merge(s, this.bench[1], [this.bench[0], this.bench[2]])
        this.bench = [0, 0, 0]
        break
      case 'evolve':
        evolve(s, 0)
        break
      case 'go':
        depart(s)
        break
      case 'choose':
        choose(s, 'E3')
        s.stock = [s.guide!.version === 3 ? 'C1' : 'F2', 'G2', 'B1']
        break
      case 'refresh':
        refill(s)
        s.stock = s.guide!.version === 3 ? ['G3', 'G1', 'F1'] : ['G1', 'G3', 'F1']
        break
      case 'sellArrow':
        sell(s, 0)
        break
      case 'buy':
      case 'buyArrow':
      case 'buyEye':
        buy(s, 0)
        break
    }
    if ((step === 'spin' || step === 'nudge') && s.done) s.waves.at(-1)!.spins++
    s.guide!.cursor++
    return true
  }
  private reward(quality: number, aff: Gem['aff']) {
    const g = this.run.tray[0]!
    g.quality = quality
    syncForm(g)
    g.aff = aff.map((a) => ({ ...a }))
  }
}

// Called after the normal battle settlement has recorded the report, gold and uncollected coins.
export function finishGuidance(s: Run) {
  const guide = s.guide!
  guide.cursor++
  if (s.done === 3) {
    delete s.guide
    return
  }
  const report = s.waves.at(-1)!
  report.clearGold = grants(s)[s.done]!
  s.gold += report.clearGold
  report.income += report.clearGold
  if (s.done === 1) {
    s.options = ['E3', 'E2', 'W2']
    s.phase = 'choose'
  } else {
    beginPrep(s)
    s.stock = ['G2', 'B1', 'T1']
  }
}

export function validGuide(s: Run) {
  const g = s.guide
  if (!g) return s.mode !== 'prologue' || s.done >= 3
  if (
    s.mode !== 'prologue' ||
    !Number.isInteger(g.cursor) ||
    (g.version !== undefined && g.version !== 2 && g.version !== 3) ||
    !route(s)[g.cursor] ||
    !Array.isArray(g.bench) ||
    g.bench.length !== 3
  )
    return false
  const l = new Lesson(s)
  const phase = l.step === 'move' ? 'fight' : l.step === 'choose' ? 'choose' : 'prep'
  if (
    s.phase !== phase ||
    (l.step === 'evolve') !== !!s.evolution ||
    route(s)
      .slice(0, g.cursor)
      .filter((step) => step === 'move').length !== s.done ||
    s.waves.length !== s.done
  )
    return false
  if (['collect', 'inspect', 'read', 'equip', 'main', 'fire', 'ice', 'result'].includes(l.step) && !l.target)
    return false
  const pendingFire = l.step === 'ice' && !g.version && !!s.bag[0]
  if (l.step === 'ice' && !pendingFire && (s.bag[0] || s.slots[0]?.xp !== 1)) return false
  if (l.step === 'fire' && (!s.bag[1] || s.slots[0]?.xp !== 0)) return false
  if ((l.step === 'inspectGear' || l.step === 'buy') && s.stock[0] !== 'G1') return false
  if (g.version === 3) {
    const after = (step: (typeof path)[number]) => g.cursor > path.indexOf(step)
    const held = after('buyEye') ? 'G3' : after('buyArrow') && !after('sellArrow') ? 'C1' : null
    if (s.owned.length !== Number(!!held) || (held && s.owned[0]?.id !== held)) return false
    if (l.step === 'buyArrow' && s.stock[0] !== 'C1') return false
    if (after('refresh') && !after('buyEye') && s.stock[0] !== 'G3') return false
  }
  const expected = [
    pendingFire || l.step === 'legacyConfirm' ? s.bag[0]?.id : 0,
    ['fire', 'ice', 'legacyConfirm'].includes(l.step) ? s.slots[0]?.id : 0,
    l.step === 'legacyConfirm' ? s.bag[1]?.id : 0,
  ]
  return expected.every((id, i) => id !== undefined && g.bench[i] === id)
}

export function guidance(lesson: Lesson): [string, string] {
  const s = lesson.run
  switch (lesson.step) {
    case 'spin':
      return [
        ['第一枚元素', '抽取火系副材', '为首领战补充火力'][s.done]!,
        [
          '点击右侧铜环，花 10 金抽奖。每轮首抽必中，横、竖、斜三连都能领奖。下一次操作涨至 15 金。',
          '抽价每轮重置。点击右侧铜环抽取一枚普通火弹。抽奖和微调都会让下次价格增加 5 金。',
          (s.guide!.version === 2 ? '' : `收到 ${grants(s)[2]} 金教学补助。`) +
            '点击铜环，抽取一枚稀有的连锁闪电。',
        ][s.done]!,
      ]
    case 'collect':
      return [
        '收下' + ['火弹', lesson.target!.t === 1 ? '环绕冰球' : '普通火弹', '连锁闪电'][s.done]!,
        '点亮起的落地元素收入仓库。' +
          (s.done === 2
            ? '蓝框代表稀有元素，右下角白色图标代表普通词条。两种品质独立随机。'
            : s.done === 1
              ? '这枚元素将用来培养出战的火弹。'
              : '外框代表元素品质。右下角图标表示词条效果，颜色表示词条品质。'),
      ]
    case 'inspect':
      return ['查看词条', '鼠标悬停在仓库的火弹上，或在手机上按住约半秒，查看它的初始词条。']
    case 'read':
      return [
        '读懂这枚火弹',
        '右下角的短剑表示伤害提高 8%。「强攻」只强化这枚火弹。新获得的词条数值会不同。',
      ]
    case 'equip':
      return ['放入出战栏', '点仓库里的元素上阵。序章可出战三枚，正式战役可通过天赋扩展至六枚。']
    case 'go':
      return s.done === 2
        ? [
            '迎战庭主幻影',
            '点「挑战首领」。侧向躲开冲锋，离开红色预警区。胜利后保留构筑，从第 4 波起解除保护。',
          ]
        : [
            '进入第 ' + (s.done + 1) + ' 波',
            '点「出发」，移动后开始计时。靠近金币自动拾取，序章前三波最低保留 1 点生命。',
          ]
    case 'choose':
      return [
        '选择精打细算',
        `收到 ${grants(s)[1]} 金教学补助。点「精打细算」下方的「选择」。每轮前两次微调免费，仍会涨价。`,
      ]
    case 'refresh':
      return [
        '刷新装备商店',
        (s.guide!.version === 2 ? `收到 ${grants(s)[2]} 金教学补助。` : '') +
          '点「免费刷新」更换未锁定商品。每轮一次，用完不能花金币继续刷新。「开市」可额外刷新一次。',
      ]
    case 'inspectGear':
      return ['查看磨刀石', '鼠标悬停在磨刀石上，或在手机上按住约半秒，查看装备价格和效果。']
    case 'buy':
      return ['买下磨刀石', `点击磨刀石，花 ${price(s, 'G1')} 金。${gears.G1!.desc}装备自动生效。`]
    case 'sale':
      return ['出售装备', '自由战备时点「出售」，再点同一件装备两次即可出售。通常返还实付价的 20%。本次保留磨刀石。']
    case 'buyArrow':
      return ['买下破晓箭', `花 ${price(s,'C1')} 金买下破晓箭，全体暴击率提高 12%。装备买入后立即生效。`]
    case 'inspectEye':
      return ['看看猎人之眼', '悬停或长按查看。花 40 金换上它，暴击率加成从 12% 提高到 15%，暴击伤害再加 30%。']
    case 'startSale': {
      const gap = price(s, 'G3') - s.gold
      return ['换一件更强的装备', (gap > 0 ? `买猎人之眼还差 ${gap} 金。` : `卖掉破晓箭可以多留 ${refund(s.owned[0]!.paid,s)} 金。`) + '点装备栏右侧的「出售」。']
    }
    case 'selectArrow':
      return ['选中破晓箭', '点一下破晓箭，查看能收回多少金币。选中时还不会卖出。']
    case 'sellArrow':
      return ['再次点击出售', `再点一次破晓箭，收回 ${refund(s.owned[0]!.paid, s)} 金。通常返还实付价的 20%。`]
    case 'buyEye':
      return ['买下猎人之眼', '花 40 金买下猎人之眼，带着新的暴击加成迎战首领。']
    case 'nudge':
      return [
        '移动中列，凑齐三冰',
        '悬停或按住中列箭头预览，松开微调，移出取消。实线必中，虚线可能中，经过本列的连线都算，重复也中奖。这次免费，抽价仍从 15 涨到 20 金。',
      ]
    case 'main':
      return ['放入吞噬主体', '把出战的火弹拖到吞噬台。电脑也可右键送入。主体保留技能和词条。']
    case 'fire':
      return [
        '吞噬获得经验',
        '把仓库里的火弹拖到主体上，松手直接获得 1 点经验。材料词条不会转移。可在偏好设置中开启吞噬保护。',
      ]
    case 'ice':
      return [
        '放入异系材料',
        (lesson.bench[0] ? '已放入一枚火弹。' : '还差 1 点经验。') +
          '把环绕冰球拖到同一枚主体上，火弹将升至二级。跨系吞噬不会改变主体的系别。',
      ]
    case 'legacyConfirm':
      return [
        '确认已选材料',
        '上次选中的火弹与环绕冰球可提供 2 点经验。确认后将消耗这两枚材料，进入进化选择。',
      ]
    case 'evolve':
      return [
        '选择三重火弹',
        '进化方向与第二条词条一起获得，本局固定。选择三重火弹，下一波试试同时射出三枚火弹。',
      ]
    case 'result':
      return [
        '核对进化结果',
        '主体留在出战位，保留原词条并新增攻速。最高Ⅹ级，最多 10 条词条。Ⅲ级起升级时三选一，技能保持不变。',
      ]
    default:
      return ['', '']
  }
}
