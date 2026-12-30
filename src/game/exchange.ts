import { starCoin } from './coins.ts'
import { btn } from './icons.ts'
import { refund } from './prep.ts'
import { gears, seq, type Run } from './state.ts'
import { gearStatus } from './gear-status.ts'
import { inkGear } from './ink-gear.ts'

const gearCells: Record<string, number> = {
  F1: 0,
  F2: 9,
  F3: 6,
  F4: 7,
  F5: 3,
  F6: 32,
  T1: 21,
  T2: 20,
  T3: 14,
  B1: 24,
  B3: 16,
  B7: 35,
  G1: 8,
  G2: 34,
  G3: 25,
  G4: 30,
  G5: 23,
  G6: 22,
  P1: 31,
  P2: 17,
  C1: 2,
  C2: 18,
  C3: 1,
  H1: 13,
  H2: 11,
  H3: 33,
  B8: 26,
  B9: 28,
  A1: 15,
  A2: 10,
  A3: 29,
}
export function gearArt(id: string) {
  const n = gearCells[id]!
  return `<i data-gear="${id}" class="gear-art" style="background-position:${(n % 6) * 20}% ${Math.floor(n / 6) * 20}%" aria-hidden="true">${inkGear(id)}</i>`
}

export function equipmentRack(s: Run, selection: string | null, busy: boolean) {
  const cells = seq(6).map(i => {
    const item = s.owned[i]
    if (!item) return btn('✦', 'emptyGear', 'gear-cell', true, '装备位 ' + (i + 1))
    const id = item.id
    const inactive = gearStatus(s, id).state === 'inactive'
    const selected = selection === id
    const label = gears[id]!.name + (inactive ? '，未激活' : '')
    const action = selection === null ? '' : selected ? '，再次点击出售' : '，点击选中'
    const style = 'gear-cell' + (inactive ? ' dormant' : '') + (selected ? ' sale-selected' : '')
    return btn(gearArt(id), 'sell ' + id, style, busy, label + action)
  })
  return cells.join('') + saleControls(s, selection, busy)
}

// Normal play keeps the selection outside the save. The tutorial derives it from its cursor.
function saleControls(s: Run, selection: string | null, busy: boolean) {
  const active = selection !== null
  const item = s.owned.find(o => o.id === selection)
  const text = item
    ? `再点出售 · ${gears[item.id]!.name} <b>${starCoin}+${refund(item.paid, s)}</b>`
    : '选择要出售的装备'
  const hint = active ? `<div class="sale-hint" role="status">${text}</div>` : ''
  return hint + btn(active ? '取消' : '出售', 'toggleSale', 'sale-toggle', busy || !s.owned.length,
    active ? '取消出售' : '出售装备')
}

export function fullRack(app: HTMLElement) {
  const rack = app.querySelector<HTMLElement>('.pity')
  if (!rack) return
  rack.classList.remove('rack-full')
  void rack.offsetWidth
  rack.classList.add('rack-full')
}
