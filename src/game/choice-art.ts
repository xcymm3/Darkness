// The card frame stretches with the label area. The printing blocks and
// round seals are separate so they keep their aspect ratio on short screens.
const points = '<path d="M16 95l2-11 2 11 6 3-6 2-2 12-2-12-6-2ZM19 42l5 9-5 10-5-10ZM31 32l13-4-4 5 9-1-14 6-8 7Z"/>'
const sprig = '<path d="M12 380Q23 421 64 440Q25 431 12 380M13 391Q8 369 21 358Q22 374 13 391M21 412Q14 396 25 382Q27 397 21 412M34 427Q23 411 34 399Q38 417 34 427M49 437Q41 415 53 413Q54 423 49 437M19 411L6 397 9 410ZM33 427 9 418 14 431ZM52 436 23 434 32 441Z"/>'
const reflect = (shape: string) => shape + `<g transform="translate(300 0) scale(-1 1)">${shape}</g>`
export const omenFrame = `<svg class="omen-frame" viewBox="0 0 300 460" preserveAspectRatio="none" aria-hidden="true" fill="currentColor">
  <path fill="var(--paper)" d="M3 37 26 12 92 12 112 6 126 12 150 1 174 12 188 6 208 12 274 12 297 37 295 427 270 453 170 453 150 459 130 453 30 453 5 428Z"/>
  <path fill="none" stroke="currentColor" stroke-width="2" d="M6 39 28 15 112 14 150 4 188 14 272 15 294 39 292 426 269 449 179 449 150 456 121 449 31 449 8 426Z"/>
  <path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 81 12 42 32 21 119 21M288 81 288 42 268 21 181 21M15 117 14 335M285 117 286 335M66 440H234" opacity=".51"/>
  ${reflect(points + sprig)}
  <path d="M150 9l4 11 16 3-16 3-4 9-4-9-16-3 16-3ZM120 23l5-2 4 2-4 2ZM180 23l-5-2-4 2 4 2ZM150 434l13 6-13 6-13-6Z"/>
</svg>`
export const constellation = `<svg class="constellation" viewBox="-100 -100 200 200" fill="currentColor" aria-hidden="true">
  <circle fill="none" stroke="currentColor" stroke-dasharray="1 5" r="88" stroke-width="4"/>
  <path d="M0-96 4-82 10-80 4-78 0-63-4-78-10-80-4-82ZM0 96 4 82 10 80 4 78 0 63-4 78-10 80-4 82Z"/>
  <path d="M-92-13Q-68-8-91 14L-76 6-64 0-76-6ZM92-13Q68-8 91 14L76 6 64 0 76-6Z"/>
  <path d="M-10-76Q-68-66-73-15Q-57-66-10-76M10-76Q68-66 73-15Q57-66 10-76M-10 76Q-68 66-73 15Q-57 66-10 76M10 76Q68 66 73 15Q57 66 10 76"/>
  <path d="M-64-64 0-46 64-64 46 0 64 64 0 46-64 64-46 0Z" stroke="currentColor" stroke-width="1.6" fill="none" opacity=".45"/>
</svg>`

const suit = {
  fate: '<path d="M0-18 4-5 13-10 8-1 18 4 5 5 0 17-4 5-16 6-8-2-13-11-4-5Z"/>',
  wealth: '<circle r="13" fill="none" stroke="currentColor" stroke-width="3"/><path d="M0-10 6 0 0 10-6 0Z"/>',
}

export function suitRibbon(fate: boolean) {
  return `<svg class="suit" aria-hidden="true" viewBox="-23 -24 46 62">
    <path d="M-22-23H22L21 36 0 24-21 36Z" fill="var(--thread)" stroke="var(--paper)" stroke-width="2"/>
    <g fill="#fff1ce">${suit[fate ? 'fate' : 'wealth']}</g>
  </svg>`
}

// Match the saved kind IDs. Families describe play styles, not rarity.
const traitLabels = [
  ['强攻', '攻击'], ['迅捷', '攻速'], ['精准', '暴击'], ['致命', '暴击'],
  ['附魔', '异常'], ['狂怒', '生命'], ['完美', '生命'], ['处决', '攻击'],
  ['共鸣', '阵容'], ['调和', '阵容'], ['重炮', '攻击'], ['宿命', '暴击'],
  ['狂风', '攻速'], ['饲料', '吞噬'], ['养料', '吞噬'], ['深化', '异常'],
  ['先驱', '攻击'], ['禁术', '生命'], ['吸血', '回复'], ['催化', '异常'],
  ['天灾', '异常'], ['回响', '施法'], ['元素君主', '阵容'],
] as const

export const traitNames = traitLabels.map(([name]) => name)
export const traitFamilies = traitLabels.map(([, family]) => family)

// A guaranteed proc leaves the old roll intact, but no longer uses its chance.
function overriddenBy(kind: number) {
  return kind === 2 ? 11 : kind === 4 || kind === 19 ? 20 : undefined
}

export function suppressedBy(kind: number, traits: { kind: number }[]) {
  const override = overriddenBy(kind)
  return override !== undefined && traits.some(a => a.kind === override) ? traitNames[override] : undefined
}

export function disables(kind: number, traits: { kind: number }[]) {
  const names = traits.filter(a => overriddenBy(a.kind) === kind).map(a => traitNames[a.kind])
  return names.length ? [...new Set(names)].join('、') + '失效' : ''
}

export function gild(text: string) {
  return text.replace(/[+×−]?\d+(?:\.\d+)?%?|减半|必定暴击|翻倍|免费|七折|万能符号|首抽|两次|每条线/g, '<b>$&</b>')
}
