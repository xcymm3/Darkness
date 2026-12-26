import { cashback, price } from './prep.ts'
import { crownStacks, elements, familiarBonus, isBossWave, own, type Run } from './state.ts'

type GearStatus = { state: 'active' | 'inactive' | 'conditional'; detail: string }
const active = (detail: string): GearStatus => ({ state: 'active', detail })
const inactive = (detail: string): GearStatus => ({ state: 'inactive', detail })
const conditional = (detail: string): GearStatus => ({ state: 'conditional', detail })

// A shelf preview uses the net purchase cost. When swapping, the confirmed
// quote supplies the net balance including the sale credit. Never spend or roll RNG here.
export function gearStatus(s: Run, id: string, balance?: number): GearStatus {
  const team = s.slots.flatMap((g) => (g ? [g.t] : []))
  const colors = new Set(team)
  const count = team.length
  const bought = own(s, id) > 0
  const when = bought ? '当前' : '购入后'
  const boss = isBossWave(s.done + 1) || (!!s.guide && s.done === 2)
  if (id.startsWith('F')) {
    const school = Number(id.slice(1)) - 1
    const matching = team.filter((t) => t === school).length
    if (!matching) return inactive(`尚未上阵${elements[school]}系`)
    const applies = `${matching} 枚${elements[school]}系`
    switch (id) {
      case 'F1':
        return conditional(`${applies} · 燃烧每秒 25% → 50% 攻击伤害`)
      case 'F2':
        return conditional(`${applies} · 冻结标记 0.6 → 1.2 秒`)
      case 'F3':
        return conditional(`${applies} · 命中时需 110 范围内有第二个目标`)
      case 'F4':
        return conditional(`${applies} · 中毒 2 → 4 秒，死亡至多感染 4 个目标`)
      case 'F5':
        return active(`${applies}享受攻速加成`)
      case 'F6': {
        const { count, percent } = familiarBonus(s)
        return active(`上阵召唤物 ${count} 只 · ${when}伤害 +${percent}%`)
      }
    }
  }
  switch (id) {
    case 'T1':
      return colors.size === 3
        ? active('已上阵 3 系 · 全体伤害 +35%，攻速 +20%')
        : inactive(`已上阵 ${colors.size}/3 系`)
    case 'T2': {
      if (colors.size !== 2) return inactive(`已上阵 ${colors.size} 系，需恰好 2 系`)
      if (!s.slots[0]) return inactive('第一出战位为空，须指定主系')
      const main = s.slots[0].t,
        other = team.find((t) => t !== main)!
      return active(`主系${elements[main]} · 伤害 +60%<br>副系${elements[other]} · 伤害 −40%，攻速 +60%`)
    }
    case 'T3':
      return count
        ? conditional(
            `${colors.size} 系异常同时命中时易伤 +${colors.size * 20}%` +
              (colors.size === 3 ? '，可触发减速' : '，不足 3 种不减速'),
          )
        : inactive('尚未上阵元素')
    case 'B1':
      return boss
        ? inactive('下一波为首领战，无自然宝箱')
        : conditional('每 10 枚宝箱金币多得 3 金，零头跨箱累计')
    case 'B3':
    case 'B7': {
      if (id === 'B3' && boss) return inactive('下一波为首领战，无利息')
      const cost = price(s, id)
      if (!bought && balance === undefined) {
        if (s.owned.length >= 6) return conditional('选择替换装备后按新余额计算')
        if (s.gold < cost) return conditional('余额不足，需先付清售价')
      }
      const gold = balance ?? (bought ? s.gold : s.gold - cost + cashback(s, cost))
      if (id === 'B3') {
        const interest = Math.min(40, Math.floor(gold / 5))
        return conditional(`按 ${gold} 金出战，守住可得 ${interest} 金利息`)
      }
      const owned = bought ? s.owned : [...s.owned, { id, wave: s.done, paid: 0 }]
      const stacks = crownStacks({ ...s, owned, gold })
      const line = `${when}伤害 +${stacks * 2}%　暴伤 +${stacks * 10}%`
      return stacks ? active(line) : conditional(line + ' · 满 15 金起效')
    }
    case 'G1':
      return count ? active(`全体 ${count} 枚元素攻击力 +20%`) : inactive('尚未上阵元素')
    case 'G2':
      return active(`移速 +10% · ${count} 枚元素攻速 +15%`)
    case 'G3':
      return count ? active(`已覆盖 ${count} 枚元素 · 暴击率上限 100%`) : inactive('尚未上阵元素')
    case 'G4':
      return conditional('每波重新累计，生命低于 15 时回复 6 点')
    case 'G5':
      return count ? conditional(`${count} 枚元素各自计数，第 5 轮追加施放`) : inactive('尚未上阵元素')
    case 'G6': {
      const empty = s.slots.length - count
      if (!count) return inactive('尚未上阵元素')
      return empty
        ? active(`空位 ${empty} · 伤害 +${empty * 75}%，攻速 +${empty * 20}%`)
        : inactive('没有空出战位')
    }
    default:
      return conditional('按装备说明触发')
  }
}

export function statusLine(status: GearStatus, action = '') {
  const label = { active: '已激活', inactive: '未激活', conditional: '条件触发' }[status.state]
  return `<p class="gear-status ${status.state}"><b>${action}${label}</b> ${status.detail}</p>`
}
