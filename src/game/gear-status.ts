import { cashback, price } from './prep.ts'
import {
  armorPercent, build, crownStacks, elements, familiarBonus, formation, isBossWave,
  lowBalanceReward, maskPercent, maxHealth, own, type Run,
} from './state.ts'

type GearStatus = { state: 'active' | 'inactive' | 'conditional'; detail: string }
const active = (detail: string): GearStatus => ({ state: 'active', detail })
const inactive = (detail: string): GearStatus => ({ state: 'inactive', detail })
const conditional = (detail: string): GearStatus => ({ state: 'conditional', detail })

function range(values: number[]) {
  const min = Number(Math.min(...values).toFixed(2))
  const max = Number(Math.max(...values).toFixed(2))
  return (min === max ? min : min + '%～' + max) + '%'
}

// Preview both sides of a swap. The sale can change HP, critical chance or
// the balance that powers another item. Never spend, award a gem or roll RNG.
export function projectedGear(s: Run, id: string, balance?: number, sold?: string): Run {
  const cost = price(s, id)
  const paid = cost - cashback(s, cost)
  return {
    ...s,
    gold: balance ?? Math.max(0, s.gold - paid),
    owned: [...s.owned.filter(item => item.id !== sold), { id, wave: s.done, paid }],
  }
}

export function gearStatus(s: Run, id: string, balance?: number, sold?: string): GearStatus {
  const { team, colors, pure, evolved, knot, seal, vacantThirds } = formation(s)
  const count = team.length
  const bought = own(s, id) > 0
  const when = bought ? '当前' : '购入后'
  const boss = isBossWave(s.done + 1) || (!!s.guide && s.done === 2)
  const missing = inactive('尚未上阵元素')
  const choosing = !bought && s.owned.length >= 6 && sold === undefined
  const preview = () => bought ? s : projectedGear(s, id, balance, sold)
  if (id.startsWith('F')) {
    const school = Number(id.slice(1)) - 1
    const matching = team.filter((g) => g.t === school).length
    if (!matching) return inactive(`尚未上阵${elements[school]}系`)
    const applies = `${matching} 枚${elements[school]}系`
    switch (id) {
      case 'F1':
        return conditional(`${applies} · 每秒燃烧伤害上限从攻击的 3 倍升至 6 倍`)
      case 'F2':
        return conditional(`${applies} · 寒冷 2 → 4 秒`)
      case 'F3':
        return conditional(`${applies} · 命中时需 110 范围内有第二个目标`)
      case 'F4':
        return conditional(`${applies} · 中毒 4 → 8 秒，死亡至多感染 4 个目标`)
      case 'F5':
        return active(`${applies}享受攻速加成`)
      case 'F6': {
        const { count, percent } = familiarBonus(s)
        return active(`上阵使魔 ${count} 只 · ${when}伤害 +${percent}%`)
      }
    }
  }
  switch (id) {
    case 'P1':
    case 'P2': {
      if (!pure) return inactive(count < 2 ? '至少上阵 2 枚同系元素' : `已上阵 ${colors} 系，需全部同系`)
      const applies = `${count} 枚${elements[team[0]!.t]}系`
      if (id === 'P1') return active(`${applies} · 全体伤害 +${knot}%`)
      return seal ? active(`${applies}，其中二级以上 ${evolved} 枚 · 全体攻速 +${seal}%`)
        : inactive(`${applies}，尚无二级以上元素`)
    }
    case 'T1':
      return colors >= 3
        ? active(`已上阵 ${colors} 系 · 全体伤害 +35%，攻速 +20%`)
        : inactive(`已上阵 ${colors}/3 系`)
    case 'T2': {
      if (colors !== 2) return inactive(`已上阵 ${colors} 系，需恰好 2 系`)
      if (!s.slots[0]) return inactive('第一出战位为空，须指定主系')
      const main = s.slots[0].t,
        other = team.find((g) => g.t !== main)!.t
      return active(`主系${elements[main]} · 伤害 +60%<br>副系${elements[other]} · 伤害 −40%，攻速 +60%`)
    }
    case 'T3':
      return count
        ? conditional(
            `${colors} 系异常同时存在时易伤 +${colors * 20}%` +
              (colors >= 3 ? '，可触发减速' : '，不足 3 种不减速'),
          )
        : missing
    case 'B1':
      return boss
        ? inactive('下一波为首领战，无自然宝箱')
        : conditional('每 10 枚宝箱金币多得 3 金，零头跨箱累计')
    case 'B8':
      return boss ? inactive('下一波为首领战，无怪物金币') : conditional('拾取 60 枚怪物金币可得满额 12 金')
    case 'B3':
    case 'B9':
    case 'B7': {
      if (id === 'B3' && boss) return inactive('下一波为首领战，无利息')
      if (id === 'B9' && boss) return inactive('下一波为首领战，无契约奖励')
      if (!bought && balance === undefined) {
        if (choosing) return conditional('选择替换装备后按新余额计算')
        if (s.gold < price(s, id)) return conditional('余额不足，需先付清售价')
      }
      const after = preview()
      const gold = balance ?? after.gold
      if (id === 'B3') {
        const interest = Math.min(40, Math.floor(gold / 5))
        return conditional(`按 ${gold} 金出战，守住可得 ${interest} 金利息`)
      }
      if (id === 'B9') {
        const reward = lowBalanceReward(gold)
        return reward ? conditional(`按 ${gold} 金出战，守住可得 ${reward} 金`)
          : inactive(`余额 ${gold} 金，出战时需低于 50 金`)
      }
      const stacks = crownStacks({ ...after, gold })
      const line = `${when}伤害 +${stacks * 2}%　暴伤 +${stacks * 10}%`
      return stacks ? active(line) : conditional(line + ' · 满 15 金起效')
    }
    case 'G1':
      return count ? active(`全体 ${count} 枚元素攻击力 +20%`) : missing
    case 'G2':
      return active(`移速 +10% · ${count} 枚元素攻速 +15%`)
    case 'G3':
    case 'C1':
    case 'C2':
    case 'C3':
    case 'A1':
    case 'A2':
    case 'H2': {
      if (!count) return missing
      if (choosing) return conditional('选择替换装备后按新组合计算')
      const after = preview()
      const stats = team.map(g => build(after, g))
      if (id === 'C2') return active(`${when}暴击伤害 ${range(stats.map(b => b.mult * 100))}`)
      if (id === 'H2') return active(`${when}吸血 ${range(stats.map(b => b.leech * 100))} · 每枚独立计时`)
      if (id === 'C3') return active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))} · 伤害 +${range(stats.map(b => maskPercent(b.crit)))}`)
      if (id === 'G3') return active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))} · 暴伤 ${range(stats.map(b => b.mult * 100))}`)
      const without = { ...after, owned: after.owned.filter(item => item.id !== id) }
      const before = team.map(g => build(without, g))
      if (id === 'C1') return before.every(b => b.crit === 1) ? inactive('全体暴击率已满')
        : active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))}`)
      if (id === 'A1') return before.every(b => b.statusChance === 1) ? inactive('全体异常触发率已满')
        : active(`${when}异常触发率 ${range(stats.map(b => b.statusChance * 100))}`)
      const affected = stats.filter((b, i) => b.status.strength > before[i]!.status.strength).length
      return affected ? active(`${affected} 枚元素的异常效果增强`) : inactive('全体异常效果已达上限')
    }
    case 'G4':
      if (choosing && own(s, 'H1')) return conditional('选择替换装备后按新生命上限计算')
      return conditional(`每波重新累计，生命低于 ${maxHealth(preview()) / 2} 时回复 6 点`)
    case 'H1':
      return active(`${when}生命上限 ${maxHealth(preview())} 点`)
    case 'H3': {
      if (choosing && own(s, 'H1')) return conditional('选择替换装备后按新生命上限计算')
      const after = preview()
      return active(`减伤 20% · 生命上限 ${maxHealth(after)} 点 · 全体伤害 +${armorPercent(after)}%`)
    }
    case 'A3':
      return count ? active(`${colors} 系冷却缩短 0.4 秒，同系仍共享冷却`) : missing
    case 'G5':
      return count ? conditional(`${count} 枚元素各自计数，第 5 轮追加施放`) : missing
    case 'G6':
      if (!count) return missing
      return vacantThirds
        ? active(`空位 ${s.slots.length - count}/${s.slots.length} · 伤害 +${vacantThirds * 75}%，攻速 +${vacantThirds * 20}%`)
        : inactive('没有空出战位')
    default:
      return conditional('按装备说明触发')
  }
}

export function statusLine(status: GearStatus, action = '') {
  const label = { active: '已激活', inactive: '未激活', conditional: '条件触发' }[status.state]
  return `<p class="gear-status ${status.state}"><b>${action}${label}</b> ${status.detail}</p>`
}
