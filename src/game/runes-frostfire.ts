// Each carving lives inside a radius of 68. Negative spaces cut through the
// element pigment, leaving the same two inks as the surrounding engraving.
const ivory = '#ffeed2'
const field = '#0b0911'
const shape = (d: string, fill = 'currentColor') => `<path fill="${fill}" d="${d}"/>`
const light = (d: string) => shape(d, ivory)
const cut = (d: string) => shape(d, field)
const pair = (a: string) => a + `<g transform="scale(-1 1)">${a}</g>`
const circle = (r: number, fill = 'currentColor') => `<circle r="${r}" fill="${fill}"/>`
const move = (art: string, x: number, y: number, scale = 1, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`
const wheel = (n: number, art: string) => Array.from({ length: n }, (_, i) =>
  `<g transform="rotate(${i * 360 / n})">${art}</g>`).join('')
const motion = (name: string, art: string) => `<g class="sig-${name}">${art}</g>`
const spark = light('M0-15Q1-2 11 0Q1 2 0 15Q-1 2-11 0Q-1-2 0-15Z')
const compass = light('M0-52L6-11 19-19 11-6 49 0 11 6 19 19 6 11 0 52-6 11-19 19-11 6-49 0-11-6-19-19-6-11Z')

// Three lancets share a single root. The eye of the second seal stays still
// while its two trails circle it.
const tongue = shape('M0-65C-2-52-17-39-17-27L-12-34Q-20-21 0-4Q19-20 16-36L11-29Q13-41 0-65Z') +
  light('M0-55Q-1-40-10-26L-5-31Q-9-19 0-12Q9-20 7-33L4-28Z') +
  cut('M0-36L3-24 0-17-3-25Z')
const trident = pair(
  move(tongue, 7, 19, .9, 55) +
  shape('M5 48Q26 17 56 6L49 13 60 10Q49 23 36 24L41 19Q21 26 5 48ZM18 7Q32-15 29-41L22-24 23-30Z') +
  light('M11 52L20 36 34 32 23 39 26 38ZM16 48L32 42 27 48ZM48 31L43 39 40 34Z'),
) + motion('beat', tongue + shape('M0 56L-9 27 0-3 9 27Z') +
  light('M0 46L-3 29-20 19-3 22 0 6 3 22 20 19 3 29Z')) +
  motion('flash', pair(move(spark,34,-38,.58)) + move(spark,0,57,.58))
const eye = pair(light('M0-16Q19-16 41 0Q22 18 0 18V12Q14 12 30 1Q12-8 0-8Z')) +
  circle(19,field) + circle(15) + light('M0-14Q-13 1 0 14Q12-1 0-14Z') + cut('M0-9L3 0 0 8-3 0Z')
const comet = shape('M-63 24C-31 44 20 41 39 8Q34 25 13 36C42 28 61 0 49-30Q69-3 52 26L62 15Q54 42 20 48C4 52-16 45-30 41L-24 47Z') +
  light('M-46 35Q-2 53 32 30L26 36Q47 27 54 10Q43 40 12 42L20 39Q-2 47-46 35Z')
const pursuit = motion('turn', wheel(2,comet) + wheel(2,move(spark,50,33,.87))) +
  motion('beat',eye) + pair(shape('M16-22L30-34 24-23Z')) +
  light('M-1 20L0 33 2 20ZM-1-20L0-31 2-20Z')

const flare = wheel(7,shape('M0-59L8-27 16-34 8-7-10-9-7-21-14-32-5-27Z')) +
  motion('flash', compass + circle(12,field) + circle(6))
const linked = motion('beat',move(flare,20,-19,.73)) +
  move(flare,-28,22,.54) + light('M-53-5Q-58-46-14-50L-21-44Q-49-39-53-5ZM55 2Q52 48 8 49L15 41Q43 39 55 2Z')
const twin = motion('back',wheel(2,move(tongue,0,6,.92,32) + shape('M0-53Q-34-40-16-5L-28-16Q-25-1-4 16Q-37 3-42-19Q-44-46 0-53Z') +
  light('M-45-4L-39 8-54 6-40 13-38 27-35 14-23 15-34 9Z')))
const meteor = shape('M-11-58L13-16 6-24Q25-8 16 7L0 24-14 10Q-27-6-13-29L-14-12Q-5-29-11-58Z') +
  light('M-2-19L7 1 10-5Q15 7 0 17Q-12 9-9-9L-5-3Z')
const shower = move(motion('beat', meteor) + move(meteor,-29,8,.6) + move(meteor,29,-14,.64) +
  pair(light('M18-41L20-24 22-51ZM17 28L29 32 18 34 16 46 13 35 3 32 14 30Z')) +
  shape('M-34 40Q0 52 34 40Q4 66-34 40Z'),0,0,1,30)
const rain = motion('flash',move(spark,-34,-28,.81)+move(spark,29,26,.83)) +
  move(pair(shape('M21-52L29 18 21 36 15 18ZM40-24L47 6 41 18 36 9Z') + light('M21-15L23 18 21 27 19 17Z')) +
  light('M0-64L9 21 0 57-9 21Z') + shape('M0-24L4 20 0 38-4 20Z'),0,0,1,30)
const sun = wheel(12, shape('M0-55L6-34-5-34Z')) + circle(31) + circle(20,field) + spark
const binary = motion('turn',wheel(2, move(sun,0,-32,.65)) +
  pair(light('M48-42L39-19 46-23 38 11 56-16 48-15Z')))
const corona = motion('turn',wheel(12,shape('M-6-32L0-67 6-33 4-37 10-30Z') + light('M0-57L2-36-2-37Z'))) +
  circle(32,ivory) + circle(28) + circle(20,field) + motion('beat', move(spark,0,0,1.65))
export const fireRunes = [trident, pursuit, linked, twin, shower, rain, binary, corona]

const prism = shape('M0-24L14 2 0 22-14 2Z') + light('M0-24L0 22-10 1ZM4-9L11 1 5 8Z')
const shard = shape('M0-64L9-37 6-39 14-22 0-5-14-22-7-38-9-37Z') +
  light('M0-63L0-30-10-23ZM2-27L10-21 2-12Z')
const halo = motion('turn',wheel(6,move(prism,0,-44,.87) + light('M-10-47L-26-37-30-32-25-42Z'))) +
  motion('back', move(compass,0,0,.5))
const scythe = shape('M-58 22Q-57-47 6-54L-9-41Q20-45 39-24Q0-48-32-6L-28-22Q-47-10-58 22Z') +
  light('M-52 5Q-34-41-8-46L-17-38Q-35-30-52 5Z')
const boomerang = motion('turn',wheel(2,scythe)) + move(prism,0,0,.92,35)
const zero = motion('beat',wheel(6,shard) + move(wheel(6,light('M-2-25L0-45 3-27-1-16Z')),0,0,1,30)) +
  circle(14,field) + move(spark,0,0,.93)
const nova = motion('turn',wheel(2,move(wheel(6,shard)+move(spark,0,0,1),0,33,.52))) +
  move(wheel(2,light('M8-29L42-51 25-22 12-19Z')),0,0,1,30)
const arctic = motion('back',wheel(10,move(prism,0,-53,.56))) +
  motion('turn',move(wheel(6,shard),0,0,.57)) + move(spark,0,0,.7)
const storm = motion('turn',wheel(5,shape('M-8-12Q-50-34 0-64L-13-46 6-49Q-12-39-7-20L-19-29Z') +
  light('M-17-36L-5-56-10-43ZM1-10L9-39 12-24Z'))) + circle(9,ivory)
const night = pair(shape('M5 24L25-42 32-1 37-6 50-25 41 19 50 12 30 38Z') +
  light('M26-39L18 16 9 24ZM45-11L34 21 37 5Z')) +
  move(shard,0,4,1.08) + motion('flash',move(spark,0,6,1.24)) +
  light('M-49 31Q0 60 49 31L30 49 14 48 0 63-13 48-27 50Z')
const tide = wheel(2, shape('M-63-8Q-34-44 13-27L6-33Q24-29 36-9Q11-22-14-7L-11-13Q-35-11-55 9L-42-10Z') +
  light('M-43-16Q-13-34 11-23L-8-25-28-15ZM-29-34L-12-47 9-43 24-33 0-37Z')) + motion('beat',prism)
export const iceRunes = [halo, boomerang, zero, nova, arctic, storm, night, tide]
