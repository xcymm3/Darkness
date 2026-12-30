import { price } from './prep.ts'
import {
  interestGold, build, crownStacks, elements, familiarBonus, formation, isBossWave,
  lowBalanceReward, maxHealth, own, type Run,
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

// Read-only projection of a purchase after a free slot becomes available.
function projectedGear(s: Run, id: string): Run {
  const paid = price(s, id)
  return {
    ...s,
    gold: Math.max(0, s.gold - paid),
    owned: [...s.owned, { id, wave: s.done, paid }],
  }
}

export function gearStatus(s: Run, id: string): GearStatus {
  const { team, colors, vacancies } = formation(s)
  const count = team.length
  const bought = own(s, id) > 0
  const when = bought ? '当前' : '购入后'
  const boss = isBossWave(s.done + 1) || (!!s.guide && s.done === 2)
  const missing = inactive('尚未上阵元素')
  if (!bought && s.owned.length >= 6) return conditional('装备栏已满，先出售一件装备')
  const preview = () => bought ? s : projectedGear(s, id)
  if (id.startsWith('F')) {
    const school = Number(id.slice(1)) - 1
    const matching = team.filter((g) => g.t === school).length
    if (!matching) return inactive(`尚未上阵${elements[school]}系`)
    const applies = `${matching} 枚${elements[school]}系`
    switch (id) {
      case 'F1':
        return conditional(`${applies} · 固定伤害、生命比例与燃烧上限均翻倍`)
      case 'F2':
        return conditional(`${applies} · 寒冷 2 → 4 秒`)
      case 'F3':
        return conditional(`${applies} · 命中时需 110 范围内有第二个目标`)
      case 'F4':
        return conditional(`${applies} · 中毒 5 → 10 秒，死亡至多感染 4 个目标`)
      case 'F5':
        return active(`${applies}享受攻速加成`)
      case 'F6': {
        const { count, percent } = familiarBonus(s)
        return active(`上阵使魔 ${count} 只 · ${when}伤害 +${percent}%`)
      }
    }
  }
  switch (id) {
    case 'P1': {
      if (!count) return missing
      const groups = [...new Set(team.map(g=>g.t))]
      return active(groups.map(t=>elements[t] + '系攻速 +' + team.filter(g=>g.t===t).length * 10 + '%').join(' · '))
    }
    case 'P2':
      return count ? active(`已上阵 ${colors} 系 · 全体伤害 +${colors*20}%`) : missing
    case 'T1':
      return colors === 3
        ? active('已上阵 3 系 · 全体伤害 +40%，攻速 +20%')
        : inactive(`已上阵 ${colors} 系，需恰好 3 系`)
    case 'T2':
      return s.slots[0] ? active(`主系${elements[s.slots[0].t]} · 伤害 +60%，攻速 −60%`)
        : inactive('第一出战位为空，须指定主系')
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
      if (!bought && s.gold < price(s, id)) return conditional('余额不足，需先付清售价')
      const after = preview()
      const gold = after.gold
      if (id === 'B3') {
        const interest = interestGold(gold)
        return conditional(`按 ${gold} 金出战，守住可得 ${interest} 金利息`)
      }
      if (id === 'B9') {
        const reward = lowBalanceReward(gold)
        return reward ? conditional(`按 ${gold} 金出战，守住可得 ${reward} 金`)
          : inactive(`余额 ${gold} 金，出战时需低于 100 金`)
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
      const after = preview()
      const stats = team.map(g => build(after, g))
      if (id === 'C2') return active(`${when}暴击伤害 ${range(stats.map(b => b.mult * 100))}`)
      if (id === 'H2') return active(`${when}命中回复 ${maxHealth(after) / 100} 点 · 全队共享冷却`)
      if (id === 'C3') return active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))} · 超载率 ${range(stats.map(b => b.crit * 25))}（每次直击）`)
      if (id === 'G3') return active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))} · 暴伤 ${range(stats.map(b => b.mult * 100))}`)
      const without = { ...after, owned: after.owned.filter(item => item.id !== id) }
      const before = team.map(g => build(without, g))
      if (id === 'C1') return before.every(b => b.crit === 1) ? inactive('全体暴击率已满')
        : active(`${when}暴击率 ${range(stats.map(b => b.crit * 100))}`)
      if (id === 'A1') return before.every(b => b.statusChance === 1) ? inactive('全体异常触发率已满')
        : active(`${when}异常触发率 ${range(stats.map(b => b.statusChance * 100))}`)
      const affected = stats.filter(({ status }, i) =>
        status.strength > before[i]!.status.strength || status.attackRatio > before[i]!.status.attackRatio,
      ).length
      return affected ? active(`${affected} 枚元素的异常效果增强`) : inactive('全体异常效果已达上限')
    }
    case 'G4':
      return conditional("生命低于一半时持续生效 · 恢复至一半时结束")
    case 'H1':
      return active(`${when}生命上限 ${maxHealth(preview())} 点`)
    case 'H3': {
      const after = preview()
      return active(`减伤 20% · 生命上限 ${maxHealth(after)} 点`)
    }
    case 'A3':
      return count ? active(`${colors} 系异常冷却缩短 40%，同系仍共享冷却`) : missing
    case 'G5':
      return count ? conditional(`${count} 枚元素各自计数，第 5 轮追加施放`) : missing
    case 'G6':
      if (!count) return missing
      return vacancies
        ? active(`空位 ${s.slots.length - count}/${s.slots.length} · 伤害 +${vacancies * 55}%`)
        : inactive('没有空出战位')
    default:
      return conditional('按装备说明触发')
  }
}

export function statusLine(status: GearStatus, action = '') {
  const label = { active: '已激活', inactive: '未激活', conditional: '条件触发' }[status.state]
  return `<p class="gear-status ${status.state}"><b>${action}${label}</b> ${status.detail}</p>`
}
