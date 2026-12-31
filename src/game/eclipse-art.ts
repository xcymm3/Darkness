import { inkPaint } from './ink-paint.ts'
import { livingIcon } from './living-icons.ts'
// The whole machine uses a 650 × 800 drawing grid. Its eye, belt, drum and
// controls stay independent so they can move without stretching the carving.
const star = '<path d="M0-9 2-2 8 0 2 2 0 9-2 2-8 0-2-2Z"/>'
export { starCoin } from './coins.ts'
const arrowArt = `<svg viewBox="0 0 116 53" preserveAspectRatio="none" fill="currentColor" aria-hidden="true"><path fill="#04050a" d="M0 43 7 4 106 3 116 44 110 52 3 51Z"/><path fill="#385257" d="M0 40 8 6 107 3 115 43 108 49 5 48Z"/><path fill="#111821" stroke="currentColor" stroke-width="3" d="M2 41 7 8 13 4 48 4 51 3 102 4 108 8 114 42 76 41 73 42 4 42Z"/><path d="M2 47 6 37 5 46 35 45ZM9 4 17 1 74 3 21 5ZM69 39 109 39 105 29 115 44ZM38 13 57 22 75 12 57 32Z"/></svg>`

// Cards behind the chassis are exposed along the left bevel.
const fan = `<g transform="translate(-53,8)" fill="#1a3039" stroke="#080a11" stroke-width="10" stroke-linejoin="round">
${[[-35,110,311],[-27,95,234],[-17,101,151]].map(([angle,x,y])=>`<g transform="translate(${x},${y}) rotate(${angle})"><path d="M-55 5-48-2H42V153H-52Z"/><path d="M-55 5-48 0 42 1V149L-49 150-54 143Z" stroke="#efe1c9" stroke-width="5"/><path d="M-47 12-43 8H22V140H-44Z" fill="#0e1e29" stroke="#83948a" stroke-width="1.6"/><g fill="#efe4d1" stroke="none"><g transform="translate(-35,19) scale(.63)">${star}</g><g transform="translate(-33,99)">${star}</g><path d="M-13 31Q-32 59-7 64Q-39 71-35 47Q-32 33-13 31Z"/></g></g>`).join('')}</g>`

const horn = `<path fill="#100f18" stroke="#06070c" stroke-width="8" d="M92 139 74 86 80 90Q95-4 209-65Q109 27 197 67L258 50 236 139Z"/>
<path d="M78 84Q95-8 207-61L165-31 178-46Q136-20 122 6L143-13 111 38 117 19 99 39 105 35 87 71 100 65 116 93Q94 62 78 84ZM143 48Q111-17 211-64L189-47 193-54Q119 3 172 55L152 39 167 60ZM96 108Q132 84 111 43L114 70 110 62 111 98ZM142 30Q172 76 210 55L267 42 188 71 160 64 178 65Z"/>
<path opacity=".8" d="M86 75 103 29 118 18 90 65 98 57ZM129 9 134 45 129 31 141 61 123 33ZM114 97 126 93 112 123 110 112Z"/>
<path fill="#8b151f" stroke="#050708" stroke-width="4" d="M104 8 170 21 167 27 100 15ZM150-18 163 34 156 32 144-12ZM105 86 159 54 160 61 109 93Z"/>
<path fill="#f52934" d="M103 9 170 22 168 26 100 14ZM148-20 161 32 156 29 143-11ZM104 85 160 54 158 61 108 92ZM109 10 102 27 105 9Z"/>`
const pillar = `<path fill="#0b101b" d="M51 141 140 131 122 564 44 605 66 522 66 465 49 489 73 310Z"/>
<path fill="#26414b" d="M99 141 132 134 121 217 115 211 116 375 110 342 111 525 104 516 107 568 92 561 89 460 82 539 76 543 93 218 91 268Z"/>
<path fill="#557072" d="M116 162 128 146 119 267 118 227 110 253ZM105 332 108 313 100 489 99 421 91 493ZM97 183 90 361 84 313Z"/>
<path d="M49 146 88 128 73 188 79 167 82 248 88 235 61 418 74 387 64 452 95 395 76 417 94 251 85 278 91 192 87 197 110 144ZM62 412 52 487 71 463 74 448 73 499 79 482 68 552 35 591 74 564 72 569 84 512 81 527 87 402 67 449 72 424Z"/>
<path fill="#0a0912" d="M63 470 70 420 77 428 73 441 74 432ZM86 235 73 325 79 252 75 271ZM103 161 110 195 107 299 102 211ZM76 515 75 469 80 437ZM113 385 109 523 113 495 117 535Z"/>
<path fill="#315257" d="M19 629 91 553 125 560 121 592 89 601 75 671 55 683 39 742 16 755 43 651Z"/>
<path d="M19 624 34 592 110 564 117 569 83 595 101 590 54 618 71 592 63 599 79 584 35 600 31 621 76 618 35 631 34 649 27 632 9 631ZM23 731 40 646 38 694 63 628 50 686 56 675 39 736 38 718 35 735Z"/>`

const body = `<path fill="#08080f" d="M18 734 51 581 94 141 214 64 449 63 570 150 614 622 642 749Z"/>
<g fill="#f0e2cb">${pillar}<g transform="translate(640,0) scale(-1,1)">${pillar}</g></g>
<path fill="#020208" d="M107 152 530 144 515 581 108 582Z"/>
<path fill="#1b303d" d="M108 146 127 170 127 552 116 571 111 397 109 402ZM534 141 510 171 511 551 523 562 525 341 528 359Z"/>
<path fill="#07070e" d="M65 132 158 79 211 48 411 40 548 96 619 127 604 171 549 159 519 177 121 170 96 160 79 182Z"/>
<path fill="url(#ink-arch)" d="M57 147 124 104 186 71 263 59 382 51 482 72 588 126 598 157 543 129 554 143 514 136 472 120 363 124 393 117 220 126 255 118 130 144 151 130Z"/>
<path fill="#456169" d="M90 148 164 101 149 115 225 86 215 95 319 83 302 90 406 91 386 83 513 106 474 104 537 124 474 115 496 121 339 103 345 109 199 115 223 106 165 122 179 109Z"/>
<path fill="#10101b" d="M77 152 161 116 131 134 259 99 190 114 301 103 276 111 424 100 385 95 474 100 421 101 472 109 369 107 373 114 283 112 188 129 223 118ZM419 80 522 103 511 90 490 92ZM143 106 229 83 204 81 282 73Z"/>
<path fill="#82928c" d="M130 161 170 143 156 150 263 137 242 142 438 139 517 158 474 153 159 160Z"/>
<path fill="#2b343c" d="M144 160 272 147 183 152 325 142 476 151 463 146 514 161 459 155 436 159 292 153 250 159Z"/>
<path fill="#f6ead3" d="M46 138 99 113 91 113 146 88 124 93 178 61 226 57 163 75 150 92 183 77 115 111 143 104 100 125 75 127 63 166 78 150 54 186 52 158ZM113 124 79 159 91 133ZM410 43 519 70 514 63 549 90 526 85 593 115 578 101 615 121 618 137 603 172 590 146 561 134 587 139 540 116 576 126 523 95 524 103 482 83 507 88ZM541 110 603 140 608 127 577 124 601 132Z"/>
<path fill="#ed2633" d="M161 104 188 126 185 119 160 99ZM168 126 180 103 175 105 161 122ZM453 99 476 125 472 116 448 96ZM456 124 470 98 464 101 450 122Z"/>
<path fill="#2e4750" d="M38 620 110 597 145 600 93 610 186 608 344 602 290 611 500 602 558 610 597 626 573 620 527 627 542 618 478 625 121 626Z"/>
<path fill="#e8dbc7" d="M69 615 142 611 124 616 245 615 217 618 351 615 328 613 557 611 565 617 482 619 499 616 373 621 389 619 287 623 281 621 97 621Z"/>
<g transform="translate(0,3)"><path fill="#243e49" d="M0 766 23 725 124 733 202 727 194 735 337 730 301 737 604 723 644 766 519 748 549 756 389 753 432 766 292 757 302 752 114 764 136 752Z"/>
<path fill="#587478" d="M12 757 29 742 85 739 68 744 189 740 154 751 318 738 293 746 528 734 488 742 606 737 624 751 602 746 437 753 459 745 393 750 399 745 249 750 276 745 137 753 162 744Z"/>
<path fill="#f5e5c9" d="M0 768 20 732 74 724 42 736 78 734 29 741 10 767 11 758ZM512 734 612 724 645 762 624 741 627 754 606 735Z"/></g>`

// Broken strokes on the bevel catch moonlight without a metallic trim.
const scoring = `<g fill="#8eadac"><path d="M94 194 99 175 93 257ZM118 189 121 177 117 219ZM114 258 109 327 115 291 111 365ZM93 363 98 344 95 416ZM111 483 112 429 113 472ZM89 541 93 478 89 519 96 485 90 557ZM123 112 153 100 140 107 199 88 180 97 193 95 160 104ZM170 125 185 119 181 122 204 120 187 124ZM165 145 179 140 236 137ZM206 111 270 99 249 106 295 102 257 108ZM335 122 373 117 360 121 410 117 382 122ZM438 91 486 101 507 110ZM519 149 493 145 475 138ZM535 149 555 170 551 168 562 233 552 213 550 264ZM528 267 533 290 533 347 528 338 530 395ZM540 431 546 527 540 514ZM280 617 331 612 284 613 310 610 283 609 239 616ZM424 618 481 615 452 619 484 620 528 614 433 611ZM111 741 171 737 145 740 222 736 174 742Z"/></g>
<path fill="#030612" d="M74 446 75 435 55 484 71 462 61 476ZM78 499 84 461 78 536 75 543ZM79 194 79 162 86 186 83 172 83 224ZM53 141 52 130 91 112 65 127ZM71 119 142 93 87 116 97 110ZM131 37 151-5 146 10ZM101 56 132 7 120 29ZM124 59 126 44 141 64ZM525 28 507 5 538 39 527 33 535 47ZM564 76 548 56 537 26 549 48ZM499 76 531 95 530 90 556 107 536 98ZM598 116 608 121 577 108ZM588 135 612 134 606 137 607 144 612 140 609 146ZM558 432 556 408 574 452 566 430 577 470 565 445ZM582 460 578 429 567 426ZM88 582 71 591 95 586 54 600ZM81 607 29 616 68 605 62 609ZM557 582 602 594 578 589 585 599Z"/>`

const watch = `<g class="watch">
<path fill="#f6ead3" d="M289 38A83 83 0 0 1 413-59A92 92 0 0 0 310 51Z"/>
<path fill="#0a0a13" d="M283 27 280-11 281 15 285 9ZM306-48 336-68 324-63Z"/>
<path fill="#f6ead3" d="M245 40 212 31 257 32 235 4 269 24 260-12 285 16 286-7 300 12 311-55 317 12 330 14 352-21 345 17 382-5 361 24 416 8 382 39 429 51 377 48 391 73 358 57 366 86 343 62 347 92 330 69 316 129 309 71 285 99 289 68 262 93 278 61 244 77 263 50 205 60Z"/>
<g class="living-eye">
<path fill="#070810" stroke="#f6ead3" stroke-width="6" d="M240 41Q313-39 386 40Q321 100 240 41Z"/>
<path fill="#c71823" d="M259 39Q316-20 370 41L355 49 359 50Q313 80 266 42L280 47Z"/>
<path fill="#fe2934" d="M268 36Q309-9 365 40L349 41 358 43Q323 67 284 49L291 48ZM272 42 260 39 281 48Z"/>
<path class="pupil" fill="#080811" d="M315 10Q333 29 315 61Q298 44 315 10Z"/>
<path fill="#100d14" d="M274 34 288 23 279 32ZM276 39 296 50 282 45ZM353 39 339 53 344 44Z"/></g></g>`
const sigils = [
  `<path fill="#f52d37" d="M49 1Q78 10 68 46Q80 41 79 26Q103 57 79 77L81 70 59 86 49 99 39 86Q5 80 10 55Q12 41 30 26Q21 51 36 51C31 25 67 25 49 1Z"/><path fill="#c40d21" d="M30 72 44 80 50 95 55 75 69 63 61 77 52 83 49 94Z"/>`,
  `<g stroke="#f6ead3" fill="none" stroke-width="5">${Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60} 50 50)" d="M50 51 50 3 M39 11 50 21 61 11M36 23 50 34 64 23"/>`).join('')}</g>`,
  '<path fill="#f6ead3" d="M87 1 55 43 86 37 11 99 44 50 12 58 46 18Z"/>',
  '<path fill="#f6ead3" fill-rule="evenodd" d="M10 41Q17 4 52 8Q89 10 90 46L83 60 81 68 69 70 62 93 57 70 50 98 45 71 39 92 33 69 22 65 17 55 12 58ZM23 39Q34 26 46 41Q41 62 25 51ZM57 42Q69 25 79 41Q74 64 59 50ZM50 51 44 62H55Z"/>',
  `<g fill="#79b2b0">${[0,20,40].map(y=>`<path transform="translate(0 ${y})" d="M5 25Q24 41 47 22C67 6 89 8 94 33Q83 15 58 31Q17 54 5 25Z"/>`).join('')}</g>`,
  '<path fill="#77a9a6" fill-rule="evenodd" d="M12 19 37 36 60 36 84 12 85 50 99 55 85 59 98 70 79 66 88 76 67 72 51 87 32 74 15 78 22 67 1 71 16 61 0 55 14 52ZM22 51Q38 50 45 65Q29 66 22 51ZM56 65Q61 53 78 49Q72 63 56 65Z"/>',
]
export const marks = sigils.map((shape, i) => `<symbol id="gem${i}-ink" viewBox="0 0 100 100">${shape}</symbol>`).join('')
const chassisArt = `<svg class="chassis" aria-hidden="true" viewBox="0 0 650 800" preserveAspectRatio="none"><defs>${marks}<symbol id="eclipse-back" viewBox="0 0 90 100"><path fill="none" stroke="currentColor" stroke-width="2" d="M45 5 81 50 45 95 9 50Z M6 14 84 86 M84 14 6 86"/><path fill="#09111d" stroke="currentColor" stroke-width="3" d="M6 50Q45 7 84 50Q45 94 6 50Z"/><circle fill="#ed2636" cx="45" cy="50" r="14"/><path d="M45 36Q34 49 45 64Q56 50 45 36Z"/></symbol><linearGradient id="ink-arch" x2="0" y2="1"><stop stop-color="#273d47"/><stop offset="1" stop-color="#141d28"/></linearGradient></defs>${fan}<g fill="#f6ead3">${horn}<g transform="translate(646,0) scale(-1,1)">${horn}</g></g>${body}${scoring}${watch}</svg>`


// At rest the ring rests against the right side of the box. Only the ribbon
// stretches during a pull. The carved ring travels as a rigid piece.
const pullArt = `<span class="ribbon-tail"><svg viewBox="0 0 64 200" preserveAspectRatio="none"><path fill="#170b15" d="M0 1 52 5 59 190 26 200 20 99Z"/><path fill="#ae1423" d="M5 1 13 8 15 0 26 7 37 1 38 19 45 5 51 66 46 92 54 188 46 197 39 156 39 193 27 198 23 144 17 106Z"/><path fill="#f22937" d="M8 0 12 3 22 59 19 22 26 88 24 10 32 43 33 5 39 14 44 69 39 62 45 117 44 87 49 133 46 123 54 195 46 193 39 117 38 165 32 98 36 190 28 197 29 126 24 143 22 97Z"/></svg></span><span class="grip"><svg viewBox="0 0 140 148"><path fill="#000009" d="M0 79Q2 4 68 6Q138 3 138 82Q132 145 71 145Q-2 141 0 79Z"/>
<path fill="currentColor" fill-rule="evenodd" d="M63 5 77 3Q137 13 137 72L132 89 135 85Q126 129 78 137L59 136 62 138Q9 129 3 80L5 75 2 63Q9 11 63 5ZM24 72Q26 118 70 115Q115 114 115 68Q112 22 67 25Q26 25 24 72Z"/>
<path fill="#3a3131" d="M9 67Q8 37 34 22L25 33 35 25 19 44 23 34ZM17 51Q12 90 31 104Q12 94 17 51ZM130 53 127 39 117 24ZM133 77Q129 113 92 124L106 115 98 118Q126 105 133 77ZM80 133Q41 135 25 105Q46 128 80 133ZM108 61Q112 92 88 106Q111 91 108 61Z"/>
<path fill="currentColor" d="M48 59 69 72 94 56 70 87ZM57 122 100 101Q87 126 57 122Z"/>
<path fill="#19181c" d="M29 107Q11 75 31 47Q8 75 29 107ZM14 40 22 36 17 39 24 28ZM107 113 114 107 112 110 122 90ZM15 94 24 107 20 100 35 112ZM41 128 68 134 82 132 58 133ZM80 16Q103 19 113 39L100 27 107 36 94 24ZM132 72 125 93 130 72 126 59ZM9 81 6 71 6 83Z"/><path fill="#ee2635" d="M47 0 75 1 78 35 71 29 68 41 62 18 59 39 50 41Z"/><path fill="#5e1019" d="M57 4 63 39 55 26 58 28ZM73 8 77 39 73 29Z"/></svg></span>`
export const back = `<span class="card-back" aria-hidden="true"><svg viewBox="0 0 90 100"><use href="#eclipse-back"/></svg></span>`
const crestArt = `<svg class="imp" aria-hidden="true" viewBox="0 0 80 117"><path fill="#ea202f" d="M73 110Q32 106 11 81Q-2 65 14 36Q7 61 25 51Q38 44 37 25Q41 4 72 4Q51 9 59 18Q65 30 46 47Q64 42 75 29Q65 44 72 57Q86 78 49 95ZM9 92 33 104 41 114ZM60 95 79 95 70 91Z"/><path fill="#0a0913" d="M22 73Q23 54 40 56Q67 51 63 77Q58 98 37 89Q21 87 22 73Z"/><g fill="#f6ead3"><ellipse cx="38" cy="74" rx="3" ry="4"/><ellipse cx="53" cy="73" rx="3" ry="4"/></g></svg>`

// Only ink and red need background paint. Bone highlights, currentColor
// and the animated eye keep their normal foreground/DOM behaviour.
function printCabinet() {
  const inks = new Set<string>()
  const print = (art: string) => art.replace(/(fill|stroke)="#([0-9a-f]{6})"/gi, (attribute, prop, hex) => {
    const rgb = parseInt(hex, 16)
    const luminance = .299 * (rgb >> 16) + .587 * ((rgb >> 8) & 255) + .114 * (rgb & 255)
    if (luminance >= 150) return attribute
    inks.add(hex)
    return `${prop}="url(#cabinet-${hex}) #${hex}"`
  })
  const pull = print(pullArt), downArrow = print(arrowArt), crest = print(crestArt)
  const cabinet = print(chassisArt)
  const paints = [...inks].map(hex => inkPaint('cabinet-' + hex, '#' + hex)).join('')
  return { pull, downArrow, crest, marquee: cabinet.replace('<defs>', '<defs>' + paints) }
}

export const { pull, downArrow, crest, marquee } = printCabinet()

export function cardMark(t: number) {
  return sigils[t] ? `<svg class="card-mark" aria-hidden="true" viewBox="0 0 100 100">${livingIcon(t, 'gem' + t + '-ink', 100)}</svg>` : ''
}
