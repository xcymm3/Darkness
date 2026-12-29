import { starCoin } from './coins.ts'
import { btn } from './icons.ts'
import { inkGear } from './ink-gear.ts'
import { check, refund } from './prep.ts'
import { gears, type Run } from './state.ts'

const orbit = `<svg class="sale-orbit" viewBox="0 0 150 138" aria-hidden="true">
  <path fill="#213239" d="M126 46Q113 15 76 12L85 8Q38 13 25 40L29 39Q4 83 46 117L39 108Q72 134 101 118L97 123Q134 107 134 71L124 94Q139 64 126 46Z"/>
  <path fill="#0b0a13" d="M121 65Q119 17 74 18Q25 23 24 66Q29 114 72 117Q120 116 121 65Z"/>
  <path fill="none" stroke="#789996" stroke-width="1.4" d="M12 75Q11 24 65 9M38 115Q7 94 18 50M79 9Q140 19 134 79M136 63Q136 119 79 129M86 119Q49 127 24 90"/>
  <path fill="#f7e9d4" d="M54 6Q63 15 79 12Q57 25 54 6M136 44L139 55L149 58L139 60L136 72L133 60L123 58L133 55ZM31 91L33 98L40 100L33 102L31 109L29 102L22 100L29 98Z"/>
  <path fill="#f33843" d="M14 39L17 51L29 54L17 57L14 68L11 57L0 54L11 51ZM110 100L114 114L127 118L114 121L110 135L107 121L94 118L107 114Z"/>
</svg>`

// Render a quote only. The existing confirmation command performs the sale.
export function saleBody(s: Run, slot: number) {
  const item = s.owned[slot]
  check(item)
  const { id, paid } = item
  const { name, desc } = gears[id]!
  const credit = refund(paid, s)
  return `<section class="sale">
    <div class="sale-item">
      <div class="sale-seal">${orbit}${inkGear(id)}</div>
      <div>
        <div class="sale-name"><strong>${name}</strong><span>实付 ${paid} 金</span></div>
        <p>${desc}</p>
      </div>
    </div>
    <dl class="sale-gold">
      <div><dt>当前金币</dt><dd>${starCoin}${s.gold}</dd></div>
      <div><dt>出售返还</dt><dd>+${credit}</dd></div>
      <div><dt>售后余额</dt><dd>${starCoin}${s.gold + credit}</dd></div>
    </dl>
  </section>
  ${btn('确认出售', 'sold ' + slot, 'sale-confirm', false, '确认出售' + name + '，返还 ' + credit + ' 金')}`
}
