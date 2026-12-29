// Vials are distilled into drops, pools into ripples, familiars into eyes
// and cuts. Each glyph shares the same origin as its outer seal.
const ivory = '#ffeed2'
const ground = '#0b0911'
const path = (d: string, fill = 'currentColor') => `<path d="${d}" fill="${fill}"/>`
const bone = (d: string) => path(d, ivory)
const cut = (d: string) => path(d, ground)
const at = (transform: string, glyph: string) => `<g transform="${transform}">${glyph}</g>`
const mirror = (glyph: string) => glyph + at('scale(-1 1)', glyph)
const repeat = (n: number, glyph: string) =>
  Array.from({ length: n }, (_, i) => at(`rotate(${i * 360 / n})`, glyph)).join('')
const pulse = (className: string, glyph: string) => `<g class="sig-${className}">${glyph}</g>`
const pearl = (x: number, y: number, r: number, fill = ivory) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const light = (size: number) => pulse('flash', at(`scale(${size})`, bone('M0-20Q1-2 14 0Q2 1 0 20Q-1 2-14 0Q-2-1 0-20Z')))
const drop = path('M0-34C0-16-21-5-21 10C-21 37 21 36 21 10C21-5 5-15 0-34Z') +
  cut('M-3-13C-11 3-5 9 0 21Q-11 18-13 10Q-15 1-3-13Z') +
  bone('M4-12Q21 6 12 16Q14 7 7 2L10 3Z') + pearl(-11, 8, 2.3)
const spore = pearl(0, 0, 8, 'currentColor') + pearl(0, 0, 4, ground) + pearl(1, -2, 1.6)
const rift = bone('M0-62L3-38 11-43 5-29 0-23-5-29-11-43-3-38Z')

export const poisonRunes: string[] = [
  // 多重毒瓶
  mirror(at('translate(34 11) rotate(13) scale(.86)', drop) +
    bone('M8 35Q23 50 46 41L27 52 29 49 10 52Z')) +
    pulse('beat', at('translate(0 -26)', drop)) +
    path('M0 9L10 22 0 64-10 22Z') + cut('M0 15L4 23 0 39-4 23Z') +
    mirror(pearl(26,-28,3) + pearl(34,-35,2,'currentColor')),

  // 致命毒素
  path('M0-66C8-28 40-21 40 10C40 33 23 50 0 53C-41 45-53 12-26-18Q-5-40 0-66Z') +
    cut('M0-41C4-21 30-9 29 13Q28 37 0 46Q-30 35-29 11Q-29-3-10-23Z') +
    mirror(bone('M7 36L18 14 14 16 30-15 29-2 50-30 40-2 61-9 29 16 31 11Z')) +
    pulse('beat', path('M0-30L10-4 6 15 0 31-7 10-10-5Z')) + light(.74) +
    bone('M-11 48L0 54 11 48 0 66Z'),

  // 腐化大地
  at('translate(0 -28) scale(.92)', drop) +
    path('M-62 8Q-53-4-21-7Q-68 8-14 11L-33 13Q-4 19 31 12Q69 5 21-7Q94 5 39 20L23 21 35 24 4 25 1 35-2 25-37 21-29 19Q-59 18-62 8Z') +
    bone('M-34 4Q-15-4-12-3Q-34 5 0 5Q30 4 12-3L35 2Q16 12-6 10L-3 9Z') +
    mirror(path('M5 29L23 27 31 37 48 34 34 44 43 48 29 46 18 35 13 38 8 51Z') +
      pearl(32,-21,4) + pearl(48,-16,2.4,'currentColor')) +
    bone('M0 34L5 46 0 65-5 46Z'),

  // 双生毒池
  pulse('back', repeat(2,
    path('M3-53C67-60 81 31 11 50Q50 24 37-9Q43 10 33 16Q35-16 17-19C-1-23 11 4-15 6Q-44 6-30-28Q-16-46 3-53Z') +
    cut('M29-43Q-21-45-22-12Q-19 5-7-9C-1-21-4-35 29-43Z') +
    pearl(-14,-13,5) + bone('M-43-25Q-32-60 7-61Q-28-51-43-25Z'))) + light(.49),

  // 疫潮
  pulse('turn', repeat(3, path('M3-13C26-30-3-42 14-61Q-25-53-20-34L-38-39Q-34-13-8-17Q-19-24-14-33L-10-27Q-8-42 3-47Q-8-27 3-13Z') +
    at('translate(26 -42)', spore) + pearl(-26,-46,2.5))) +
    pearl(0,0,18,ground) + at('scale(1.9)', spore) + light(.36),

  // 毒性爆发
  pulse('beat', repeat(8, rift + path('M9-22L19-53 19-35 28-39 19-20Z'))) +
    path('M0-30C8-12 24-11 24 5Q24 25 0 28Q-26 23-24 4Q-22-9-8-17Z') +
    cut('M0-16Q32 13 0 20Q-28 11 0-16Z') + light(.96),

  // 群疫
  pulse('turn', repeat(6, at('translate(0 -35) scale(.73)', drop) +
    at('rotate(30) translate(0 -49) scale(.73)', spore) +
    bone('M-17-31L-20-36-14-18-5-13Z'))) +
    pearl(0,0,14,ground) + pearl(0,0,9,'currentColor') + light(.88),

  // 枯萎
  mirror(path('M0-14L12-34 33-47 23-24 29-26 16-13 25-10 45-22 59-17 36 3 32-1 25 12 12 8 16 22 34 23 44 33 17 34 8 24 8 43 0 67Z') +
    bone('M4 7L19-2 52-7 38 4 33 15 29 12 18 17 12 13 24 8 31 1 13 4 8 13Z') +
    cut('M4 16L22 30 10 24 3 22ZM7-18L21-33 9-12Z') + pearl(25,45,3,'currentColor')) +
    pulse('beat', bone('M0-66L9-47 0-20-9-47Z')) +
    cut('M0-14L7 0 0 44-7 0Z') + light(.54),
]

const eye = path('M-55 0Q-21-8 0-28Q23-9 55 0Q22 7 0 28Q-21 8-55 0Z') +
  cut('M-40 0Q0-30 40 0Q0 31-40 0Z') + pearl(0,0,14) +
  cut('M0-14Q12 1 0 14Q-11 1 0-14Z')
const moon = bone('M-4-57C-45-29-16 23 39 7Q17 44-24 26Q-72-1-33-46Q-26-54-4-57Z')
const quill = path('M0-8Q21-46-1-65Q-1-53-18-43L-13-42-27-25-13-31-22-19-8-21-19-11Z') +
  bone('M-20 1Q-11-18 0-48Q1-31-7-17L1-18Z')

export const shadowRunes: string[] = [
  // 幽影猫群
  mirror(at('translate(30 -21) rotate(-20) scale(.57)', eye) +
    path('M11 39Q35 32 43 10L45 22 55 10Q41 43 11 39Z')) +
    pulse('beat', at('translate(0 13) scale(.74)', eye)) +
    bone('M0 37L8 43 0 61-8 43ZM0-59L4-35 0-21-4-35Z'),

  // 夜猎黑猫
  mirror(bone('M0-30L9-46 15-27 47-43 39-27 64-20 35-16 40-9Z') +
    path('M12 31L52 9 26 37 29 29 14 41Z')) +
    at('scale(1.18)', eye) + pulse('flash', bone('M0 37L6 42 0 66-6 42Z')),

  // 芬里尔 · a single ivory mane and three shockwave crests
  pulse('back', repeat(3, path('M0-65Q48-65 56-25Q38-52 8-47L17-54 0-55Z'))) +
    bone('M-43 25L-36 10-43 12-32-6-42-4-25-19-32-39-6-29 8-43 13-23Q21-20 24-10L43-3 39 7 22 10 27 16 17 21 8 20-13 38-12 24Z') +
    cut('M-35 18L-12-14-13-20-22-31 3-21 13-12-6-13 6-3-2-3-11 10-9 1ZM-4 21L11 2 33 5 19 6 14 15 11 10Z') +
    pulse('flash', path('M-5-13L18-9 8-4Z', '#ff385d')),

  // 狼牙连击 · opposing profiles close around a shared target
  mirror(path('M-63 4L-51-14-57-14-41-23-42-47-26-30-17-36-16-17-6-7-9 3-26 4-14 8-29 15-40 31-42 18-51 29-47 3Z') +
    cut('M-51-8L-31-21-36-34-20-16-30 1-41 16-40 1Z') +
    bone('M-27-17L-14-9-23-8ZM-11 2L-14 10-18 3ZM-42 25L-17 14-22 26-15 24-12 44-30 30-21 30Z')) +
    pulse('beat', path('M0-56L8-32 0-11-8-32ZM0 10L7 24 0 62-7 24Z', '#ff385d') + light(.67)),

  // 死亡鸦群
  pulse('back', repeat(3, at('rotate(29) translate(21 -4) scale(.9)', quill) +
    bone('M7-27Q-20-59-52-34Q-27-44-23-29L-23-38Z'))) +
    pearl(0,0,17,ground) + at('scale(.43)', eye),

  // 急袭渡鸦
  mirror(path('M0 9L29-33 28-23 50-40 41-17 64-21 29 11 32 0 8 28 2 56Z') +
    bone('M5 10L19-6 14 7 46-13 25 7 28 0 13 17 4 37Z') +
    path('M49 5L31 27 12 35 20 25Z')) +
    bone('M0-65L9-34 0 4-9-34ZM0 14L6 26 0 67-6 26Z') + light(.85),

  // 深渊君王
  path('M-60-22L-27-4-32-36-14-18 0-51 14-18 32-36 27-4 60-22 35 26 0 45-35 26Z') +
    mirror(bone('M0 45L37 30 20 46 16 43 0 62ZM17-23L30-50 31-29 22-18ZM38-4L55-10 37 14Z')) +
    cut('M-32 7L-9-2 0-34 9-2 32 7 0 36Z') +
    at('translate(0 11) scale(.53)', eye) + at('translate(0 -49)', light(.8)),

  // 影刃连斩
  at('rotate(-31)', moon) +
    path('M-59-18Q-23 39 55-27Q23 27-15 25L-7 29Q-51 23-59-18Z') +
    bone('M-39 39Q39 31 56-15Q52 14 35 26L41 26Q18 50-39 39Z') +
    pulse('beat', path('M16 40L5 44 0 65-4 46-16 41ZM0-50L5-29 22-24 6-20 0 1-6-20-22-24-5-29Z')) +
    at('translate(0 -24)', light(.54)),
]
