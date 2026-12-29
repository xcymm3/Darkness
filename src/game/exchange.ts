import { gears, GOLD_REWARD_COST, type Run } from './state.ts'
import { gearStatus, projectedGear, statusLine } from './gear-status.ts'
import { exchangePreview, type ExchangeOffer } from './prep.ts'
import { gearArt } from './station.ts'
import { btn } from './icons.ts'

function equipment(id: string, action: string, amount: string, s?: Run, balance?: number, sold?: string) {
  const item = gears[id]!
  const status = s
    ? statusLine(gearStatus(s, id, balance, sold), action === '出售' ? '将失去 · ' : '将获得 · ')
    : ''
  return `<div class="exchange-gear">
    ${gearArt(id, balance, sold)}
    <div><strong><span>${action} · ${item.family}</span>${item.name}</strong><b>${amount}</b></div>
    <p>${item.desc}</p>
    ${status}
  </div>`
}

function choose(offer: ExchangeOffer, incoming: string) {
  const options = offer.items.map(({ id, credit }, slot) => {
    const { short } = exchangePreview(offer, slot)
    const { name, desc } = gears[id]!
    const label = short ? '还差 ' + short + ' 金' : '选中后查看差额'
    return btn(
      gearArt(id) +
        `<span><strong>${name}</strong><b>售出 +${credit} 金</b></span>` +
        (short ? `<small>差 ${short} 金</small>` : '') +
        `<span class="exchange-effect">${desc}</span>`,
      'exchangePick ' + slot,
      'exchange-option',
      false,
      `${name}，${desc}售出返还 ${credit} 金，${label}`,
    )
  })
  return `${incoming}
    <div class="exchange-hint">
      <span>选一件出售，确认后原位换装</span>
      <b>持有 ${offer.gold} 金${offer.rebate ? ' · 首购返 ' + offer.rebate + ' 金' : ''}</b>
    </div>
    <div class="exchange-options">${options.join('')}</div>`
}

function confirm(offer: ExchangeOffer, incoming: string, slot: number, s?: Run) {
  const { item, required, short, net, balance } = exchangePreview(offer, slot)
  const outgoing = equipment(item.id, '出售', `实付 ${item.paid} 金 · 售出 +${item.credit} 金`, s)
  const projected = s && !short ? projectedGear(s, offer.id, balance, item.id) : undefined
  const retained =
    s && projected
      ? s.owned
          .flatMap(({ id }) => {
            if (id === item.id) return []
            const after = gearStatus(projected, id)
            if (gearStatus(s, id).detail === after.detail) return []
            return [`<span>${gears[id]!.name} · ${after.detail.replace('当前', '换后')}</span>`]
          })
          .join('')
      : ''
  const bonus = !short && offer.progress !== null && offer.progress + net >= GOLD_REWARD_COST
  const amount = (label: string, value: number | null) =>
    `<div><dt>${label}</dt><dd>${value === null ? '—' : value + ' 金'}</dd></div>`
  const note = offer.rebate ? '先支付 ' + offer.cost + ' 金，成交后返还' : ''
  return `<div class="exchange-pair">${outgoing}${incoming}</div>
    <dl>
      ${amount('持有', offer.gold)}
      ${amount('需自付', required)}
      ${amount('首购返还', offer.rebate)}
      ${amount(net < 0 ? '净收入' : '净支出', Math.abs(net))}
      ${amount('换后余额', short ? null : balance)}
    </dl>
    <div class="exchange-actions">
      ${btn('重选装备', 'exchangeBack')}
      <small>${note}${bonus ? '<span>黄金法则赠送稀有以上元素 ×1</span>' : ''}${retained}</small>
      ${btn(short ? '还差 ' + short + ' 金' : '确认替换', 'exchangeConfirm', 'gold', !!short)}
    </div>`
}

// The client dialog supplies the title, Escape handling and an always-visible cancel button.
export function exchangeBody(offer: ExchangeOffer, slot?: number, s?: Run) {
  const original = gears[offer.id]!.price
  const quote = slot === undefined ? undefined : exchangePreview(offer, slot)
  const incoming = equipment(
    offer.id,
    '买入',
    '原价 ' + original + ' 金' + (offer.cost < original ? ' · 折后 ' + offer.cost + ' 金' : ''),
    quote && !quote.short ? s : undefined,
    quote && !quote.short ? quote.balance : undefined,
    quote?.item.id,
  )
  return `<section class="exchange">${slot === undefined ? choose(offer, incoming) : confirm(offer, incoming, slot, s)}</section>`
}
