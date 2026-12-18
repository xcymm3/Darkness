import { start, type WaveStats } from './state.ts'
import { buy, choose, depart, merge, nudge, spin } from './prep.ts'
import { collect, moveGem, stageGem, type Bench } from './inventory.ts'

export const DRILL_SECONDS = 10

// The fixed seed supplies a gold triple fireball, then a white fireball.
// No award, receipt, RNG state or battle report leaves this rehearsal.
export class Lesson {
  run = start(2, 'practice')
  bench: Bench = [0, 0, 0]
  auto = false
  constructor(auto = false) {
    this.auto = auto
    this.run.gold = 25
  }
  get step() {
    const s = this.run
    if (s.phase === 'fight') return 'move'
    if (s.phase === 'choose') return 'choose'
    if (s.done) return s.owned.length ? 'complete' : 'buy'
    if (!s.spins) return 'spin'
    if (!s.slots[0]) return s.bag[0] ? 'equip' : 'collect'
    if (s.slots[0].l === 2) return 'go'
    if (s.spins === 1) return 'nudge'
    if (!this.bench[1]) return 'main'
    return this.bench[0] ? 'merge' : 'material'
  }
  get target() {
    const s = this.run
    switch (this.step) {
      case 'collect':
      case 'material':
        return s.tray[0]!.id
      case 'equip':
        return s.bag[0]!.id
      case 'main':
        return s.slots[0]!.id
      default:
        return 0
    }
  }
  get selector() {
    switch (this.step) {
      case 'spin':
        return '[data-do="pay"]'
      case 'collect':
      case 'material':
        return '[data-prize]'
      case 'main':
      case 'equip':
        return `[data-id="${this.target}"]`
      case 'nudge':
        return '[data-do="nudge 1"]'
      case 'merge':
        return '[data-do="merge"]'
      case 'go':
        return '[data-do="go"]'
      case 'buy':
        return '[data-do="buy 0"]'
      default:
        return ''
    }
  }
  accepts(input: string) {
    const id = this.target
    switch (this.step) {
      case 'spin':
        return input === 'pay'
      case 'collect':
        return input === 'collect ' + id
      case 'equip':
        return input === 'gem ' + id || input === 'deploy'
      case 'nudge':
        return input === 'nudge 1'
      case 'main':
      case 'material':
        return input === 'stagePrize ' + id || input === 'lessonStage'
      case 'merge':
        return input === 'merge'
      case 'go':
        return input === 'go'
      case 'choose':
        return this.run.options.some((k) => input === 'choose ' + k)
      case 'buy':
        return input === 'buy 0'
      default:
        return false
    }
  }
  act(input: string) {
    if (!this.accepts(input)) return false
    const s = this.run
    switch (this.step) {
      case 'spin':
        spin(s, [0, 0, 0, 0, 1, 0, 2, 3, 4])
        break
      case 'collect':
        collect(s, this.target)
        break
      case 'equip':
        moveGem(s, this.target, 'slots', 0)
        break
      case 'nudge':
        nudge(s, 1)
        break
      case 'main':
      case 'material':
        this.bench = stageGem(s, this.bench, this.target)
        break
      case 'merge':
        merge(s, this.bench[1], [this.bench[0]])
        this.bench = [0, 0, 0]
        break
      case 'go':
        depart(s)
        break
      case 'choose':
        choose(s, input.split(' ')[1]!)
        s.stock = ['G1', 'G2', 'B1']
        break
      case 'buy':
        buy(s, 0)
        break
    }
    return true
  }
  finishDrill(report: WaveStats) {
    if (this.step !== 'move') return
    const s = this.run
    s.waves.push({ ...report, time: DRILL_SECONDS, income: 20, vouchers: 3 })
    s.done = 1
    s.gold = 20
    s.vouchers = 3
    s.options = ['W2', 'E2', 'Q2']
    s.phase = 'choose'
  }
}

export const instructions = {
  spin: [
    '拉动摇杆',
    '点「旋转」或拉杆。横、竖、斜三连都能赢。',
    '演练专用 25 金。正式开局 10 金，每轮首抽必中。',
  ],
  collect: [
    '收下金色火球',
    '点机台下方的金色火球，收入仓库。',
    '金色自带特殊攻击和两条词条。悬停可看详情。',
  ],
  equip: ['让火球出战', '点仓库里的火球，将它放入出战栏。', '最多同时上阵三枚。再点出战元素可卸下。'],
  nudge: [
    '让三团火连线',
    '中排只缺一团火。点中列下方的「微调」，把上面的火移下来。',
    '只动一列。顶部随机补入，价格与旋转相同。',
  ],
  main: [
    '先放金色主体',
    '右键点出战栏的金色火球，手机长按。',
    '先放的进中间。主体决定系别、品质和技能。',
  ],
  material: ['一金加一白', '右键点地上的普通火球，手机长按。', '同级凑三份。金色抵两份，只差一个副材。'],
  merge: [
    '保留三重火球',
    '看合成按钮上的结果，再点「合成」。',
    '副材会消耗。通用和同系词条相加，异系专属消失。',
  ],
  go: [
    '试试新火力',
    '点右上角「出发」，移动后试战 10 秒。',
    '升级后仍在原出战位。金色升至四级会自动进阶。',
  ],
  buy: [
    '用券买装备',
    '点左侧「磨刀石」，用 2 券提升全体攻击力。',
    '守住普通波得 3 券。金币用来旋转，兑换券用来买装备和刷新。',
  ],
  complete: [
    '准备就绪',
    '正式对局有九波生存战，每波 60 秒。第十波击败庭主即可获胜。',
    '演练的金币、元素与装备仅供练习。正式对局独立保存。',
  ],
} as const
