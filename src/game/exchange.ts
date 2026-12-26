import { gears, GOLD_REWARD_COST } from './state.ts'
import { exchangePreview, type ExchangeOffer } from './prep.ts'
import { gearArt } from './station.ts'
import { btn } from './icons.ts'

function equipment(id: string, action: string, amount: string) {
  const item = gears[id]!
  return `<div class="exchange-gear">
    ${gearArt(id)}
    <div><strong><span>${action}</span>${item.name}</strong><b>${amount}</b></div>
    <p>${item.desc}</p>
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

function confirm(offer: ExchangeOffer, incoming: string, slot: number) {
  const { item, required, short, net, balance } = exchangePreview(offer, slot)
  const outgoing = equipment(item.id, '出售', `实付 ${item.paid} 金 · 售出 +${item.credit} 金`)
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
      <small>${note}${bonus ? '<span>黄金法则赠送稀有以上元素 ×1</span>' : ''}</small>
      ${btn(short ? '还差 ' + short + ' 金' : '确认替换', 'exchangeConfirm', 'gold', !!short)}
    </div>`
}

// The client dialog supplies the title, Escape handling and an always-visible cancel button.
export function exchangeBody(offer: ExchangeOffer, slot?: number) {
  const original = gears[offer.id]!.price
  const incoming = equipment(
    offer.id,
    '买入',
    '原价 ' + original + ' 金' + (offer.cost < original ? ' · 折后 ' + offer.cost + ' 金' : ''),
  )
  return `<section class="exchange">${slot === undefined ? choose(offer, incoming) : confirm(offer, incoming, slot)}</section>`
}
