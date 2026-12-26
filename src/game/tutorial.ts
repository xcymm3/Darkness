import { syncForm } from './growth.ts'
import { gears } from './state.ts'
import type { Run, Gem } from './state.ts'
import { buy, choose, beginPrep, depart, evolve, merge, nudge, price, refill, spin } from './prep.ts'
import { collect, moveGem, stageGem, type Bench } from './inventory.ts'

const path = [
  'spin',
  'collect',
  'inspect',
  'read',
  'equip',
  'go',
  'move',
  'choose',
  'refresh',
  'buy',
  'sale',
  'spin',
  'collect',
  'nudge',
  'collect',
  'main',
  'fire',
  'ice',
  'merge',
  'evolve',
  'result',
  'go',
  'move',
  'spin',
  'collect',
  'equip',
  'go',
  'move',
] as const
type Step = (typeof path)[number]

// The guided prologue fixes the first three boards, then continues with the same run and RNG.
const boards = [
  [0, 0, 0, 0, 1, 0, 2, 3, 4],
  [2, 1, 4, 1, 3, 1, 0, 0, 0],
  [2, 2, 2, 0, 3, 1, 5, 1, 4],
]
const fire = { kind: 0, q: 0, bind: -1 }
const ice = { kind: 2, q: 0, bind: -1 }
const speed = { kind: 1, q: 0, bind: -1 }
const grants = [0, 45, 10] as const

export class Lesson {
  readonly run: Run
  constructor(run: Run) {
    this.run = run
  }
  get step(): Step {
    return path[this.run.guide!.cursor]!
  }
  get bench(): Bench {
    return this.run.guide!.bench
  }
  set bench(value: Bench) {
    this.run.guide!.bench = value
  }
  get benchIndex() {
    return this.step === 'main' ? 1 : this.step === 'fire' ? 0 : this.step === 'ice' ? 2 : -1
  }
  get staging() {
    return this.benchIndex >= 0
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
        return 'buy 0'
      case 'move':
        return ''
      default:
        return this.step
    }
  }
  get selector() {
    if (this.step === 'sale') return '[data-do="sell 0"]'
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
    switch (this.step) {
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
      case 'fire':
      case 'ice':
        this.bench = stageGem(s, this.bench, this.target!.id)
        break
      case 'merge':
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
        s.stock = ['F2', 'G2', 'B1']
        break
      case 'refresh':
        refill(s)
        s.stock = ['G1', 'G3', 'F1']
        break
      case 'buy':
        buy(s, 0)
        break
    }
    if ((this.step === 'spin' || this.step === 'nudge') && s.done) s.waves.at(-1)!.spins++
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
  report.clearGold = grants[s.done]!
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
    !path[g.cursor] ||
    !Array.isArray(g.bench) ||
    g.bench.length !== 3
  )
    return false
  const l = new Lesson(s)
  const phase = l.step === 'move' ? 'fight' : l.step === 'choose' ? 'choose' : 'prep'
  if (
    s.phase !== phase ||
    (l.step === 'evolve') !== !!s.evolution ||
    path.slice(0, g.cursor).filter((step) => step === 'move').length !== s.done ||
    s.waves.length !== s.done
  )
    return false
  if (['collect', 'inspect', 'read', 'equip', 'main', 'fire', 'ice', 'result'].includes(l.step) && !l.target)
    return false
  const expected = [
    l.step === 'ice' || l.step === 'merge' ? s.bag[0]?.id : 0,
    ['fire', 'ice', 'merge'].includes(l.step) ? s.slots[0]?.id : 0,
    l.step === 'merge' ? s.bag[1]?.id : 0,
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
          `收到 ${grants[2]} 金教学补助。点击右侧铜环抽奖，本次固定获得稀有连锁闪电。`,
        ][s.done]!,
      ]
    case 'collect':
      return [
        '收下' + ['火弹', lesson.target!.t === 1 ? '环绕冰球' : '普通火弹', '连锁闪电'][s.done]!,
        '点亮起的落地元素收入仓库。' +
          (s.done === 1
            ? '自由战备时也可右键或长按落地元素送入工作台。'
            : '元素品质决定技能，词条品质单独随机。'),
      ]
    case 'inspect':
      return ['查看词条', '鼠标悬停在仓库的火弹上，或在手机上按住约半秒，查看它的初始词条。']
    case 'read':
      return [
        '读懂这枚火弹',
        '这枚火弹的词条使它的伤害提高 8%。「自身」只强化这枚元素，「全体」影响所有出战元素。',
      ]
    case 'equip':
      return ['放入出战栏', '点仓库里的元素上阵。最多同时出战三枚，各自自动攻击。']
    case 'go':
      return s.done === 2
        ? ['迎战庭主幻影', '点击「挑战首领」。躲开红色预警，击败幻影后保留所有收获，进入第 4 波。']
        : [
            '进入第 ' + (s.done + 1) + ' 波',
            '点「出发」，移动后开始计时。靠近金币自动拾取，序章前三波最低保留 1 点生命。',
          ]
    case 'choose':
      return ['选择精打细算', `收到 ${grants[1]} 金教学补助。点「确认选择」。每轮前两次微调免费，仍会涨价。`]
    case 'refresh':
      return ['刷新装备商店', '守住第一波后商店开放。点「刷新」花 10 金换一批商品，本轮下次刷新涨至 15 金。']
    case 'buy':
      return ['买下磨刀石', `点击磨刀石，花 ${price(s, 'G1')} 金。${gears.G1!.desc}装备自动生效。`]
    case 'sale':
      return ['出售装备', '自由战备时点已购装备可确认出售，通常返还实付价的 20%。本次保留磨刀石。']
    case 'nudge':
      return [
        '移动中列，凑齐三冰',
        '悬停或按住中列箭头预览，松开微调，移出取消。实线必中，虚线可能中，只奖新连线。这次免费，抽价仍从 15 涨到 20 金。',
      ]
    case 'main':
      return ['放入吞噬主体', '把出战栏的火弹拖到工作台中间，或右键送入。主体决定系别、品质和技能。']
    case 'fire':
      return [
        '吞噬获得经验',
        '将另一枚火弹拖到左侧材料格，或右键送入。一级材料提供 1 点经验，材料词条不会转移。',
      ]
    case 'ice':
      return ['放入异系材料', '把环绕冰球拖到右侧，或右键送入。任何系别、品质都能提供经验。']
    case 'merge':
      return ['升至二级', '点击「吞噬」。两枚材料提供 2 点经验，主体将迎来唯一一次进化。']
    case 'evolve':
      return ['选择三重火弹', '选择方向会一起获得卡片上的第二条词条。这次选左边的三重火弹。']
    case 'result':
      return [
        '核对进化结果',
        '主体留在出战位，保留原词条并新增攻速。三级、四级只提升数值，满级后每 10 点经验再增伤 5%。',
      ]
    default:
      return ['', '']
  }
}
