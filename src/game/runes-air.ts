// A bolt breaks at an angle. A gust turns back in a tapering curve.
// Both use the same cut-outs, so the dark ground shows between the strokes.
const bone = '#ffeed2'
const ink = '#0b0911'
const path = (d: string, fill = 'currentColor') => `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>`
const place = (transform: string, mark: string) => `<g transform="${transform}">${mark}</g>`
const move = (name: string, mark: string) => `<g class="sig-${name}">${mark}</g>`
const mirror = (mark: string) => mark + place('scale(-1 1)', mark)
const wheel = (n: number, mark: string) =>
  Array.from({ length: n }, (_, i) => place(`rotate(${i * 360 / n})`, mark)).join('')
const star = (x: number, y: number, r: number, color = bone) =>
  place(`translate(${x} ${y}) scale(${r / 10})`, path('M0-12L2-2 9 0 2 2 0 12-2 2-9 0-2-2Z', color))
const spark = (r: number) => move('flash', star(0, 0, r))

const beam = path('M0-64L11-32 5-15 8-18 2 35 0 46-4-7-7-24-5-20-11-32Z') +
  path('M0-51L3-31 0-14-3-31Z', ink) +
  path('M0-43L1.6-31 0-24-1.6-31ZM-6-31L0 20-2 6Z', bone)

// Counter-rotated halves have a continuous black channel through the knot.
const link = path('M-1-14L19-34 42-34 64-5 57 12 33 37 8 26 1 15 22-8 17 6 29-3 18 13 32 23 54-3 39-22 24-21 0 4-10 8ZM37-29L51-15 41-28Z') +
  path('M-17 5L14-25 8-14 30-28 3-2 10-4-19 17-9 4ZM36 29L57 3 52 16Z', bone)

const bolt = path('M-1-47L19-42-2-10 17-16-13 48-5 6-23 11Z') +
  path('M9-39L-10-6-13-5ZM-8 0L9-8-5 20 1-3Z', ink) +
  path('M-1-47L-15-8-20 5ZM-7 23L13-12 3 12Z', bone)

export const voltRunes: string[] = [
  // 三重激光 · three rays fan from a single fulcrum.
  mirror(place('translate(0 41) rotate(33) scale(.88 .97) translate(0 -34)', beam)) +
    place('translate(0 -1)', beam) +
    path('M-31 19L0 45 31 19 0 60Z M-18 40L0 57 18 40 0 65Z', bone) +
    move('flash', star(0, 42, 12)),

  // 贯穿光束
  place('rotate(33)', wheel(2, path('M-13-44L-46-14-43-22-62 0-22 30-42 2-18-16-27-12Z') +
    path('M-46-1L-18 3-30 9ZM-33-21L-13-38-24-20Z', bone)) +
    path('M0-66L13-25 8-30 12-4 0 66-12 6-7-37-13-25Z') +
    path('M0-48L5-2 0 49-5 0Z', ink) +
    move('beat', path('M0-55L2-7 34 0 3 3 0 52-3 4-26 1-3-5Z', bone))),

  // 无限雷链
  place('rotate(-26)', wheel(2, link) + spark(11)),

  // 闪电脉冲
  move('back', wheel(2, path('M-43-11L-47-26-33-44-7-52 16-47 24-36-7-39-30-26ZM-22-50L-2-60 17-53 4-54Z'))) +
    path('M-67 0L-38-7-32 3-15-22-8 5 14-53 16-2 26-16 34-6 63 0 29 6 25 0 8 31 5 0-14 53-20 5-29 18-40 5Z', bone) +
    move('flash', path('M-54 0L-34-2-31 7-16-13-12 20 9-26-11 35-18-2-30 13-37 2Z')),

  // 雷云齐射
  mirror(path('M-56-24L-27-47-19-32-35-35ZM-41-42L-23-56-6-55-26-50Z', bone) +
    place('translate(-34 -4) scale(.7 .85)', bolt)) +
    place('translate(0 10) scale(1.04 1.14)', bolt) +
    move('flash', mirror(star(-29, 40, 7)) + star(0, -48, 10)),

  // 湮灭电柱
  mirror(path('M-40-45L-15-24-9 29-17 16-22 30-22-10ZM-53-21L-27-6-29 29-36 3ZM-57 9L-30 42-17 47-26 31-40 19-36 30Z')) +
    path('M0-66L9-46 5-51 12-29 6 11 14 0 0 66-13 17-6 23-10-40Z', bone) +
    path('M1-46L-6-6 1-13-2 41 6-21 0-15Z', ink) +
    move('flash', mirror(star(-43, 12, 7))),

  // 双重裁决
  wheel(2, place('translate(-21 0) rotate(24) scale(1.12)', bolt) +
    path('M-59 19L-44-22-48-4-38-13ZM-32 54L4 42 12 33 9 47Z', bone)) +
    path('M0-27L15 0 0 27-15 0Z', ink) + spark(18),

  // 天罚
  move('turn', wheel(6, path('M-3-16L-19-42-3-37 0-65 12-25-4-29 5-15Z') +
    path('M2-50L8-30-10-34 0-19-15-38 4-34Z', bone))) +
    path('M0-35L17 0 0 35-17 0Z M0-21L9 0 0 21-9 0Z', bone) + move('beat', star(0, 0, 11, 'currentColor')),
]

const blade = path('M-8 6Q-45-45 8-63Q-18-45-11-24L-9-31Q-10-18 3-6L0 1Z') +
  path('M-20-11Q-42-40-3-61Q-33-40-20-11ZM-9-18Q-3-8 13-7L7-1Z', bone)
const eddy = path('M-53-8C-46-49 1-65 24-47Q-4-51-21-33L-12-36C-37-19-28 11-6 6Q-17 6-18-5C-16-21 5-17 8-4C11 25-33 27-43 0L-43 10Q-52-13-29-34Q-46-24-53-8Z') +
  path('M-47-24Q-23-65 26-51Q-13-57-47-24ZM-34-3Q-24 25-2 12Q-21 31-34-3Z', bone)
const vane = path('M-56-14Q-36-45-8-25C8-13 31-9 56-29Q28 9-9-9L-2-3Q-31-19-39-15L-28-21Q-38-24-56-14Z') +
  path('M-54-8Q-35-18-8-4L-18-5Q-34-11-54-8ZM5-12Q39-10 53-23Q31 1 5-12Z', bone)

export const windRunes: string[] = [
  // 三重风刃
  move('turn', wheel(3, blade)) + spark(9),

  // 风暴轨迹
  place('rotate(-25)', path('M-62 3C-19-65 59-38 48-9Q45 5 16 11Q37 3 34-12C29-32-20-28-45-3L-28-10Q-48 0-62 16Z') +
    path('M61-6C45 45-55 46-42 4Q-38-10-12-12C-47 2-18 33 31 11L20 21Q37 17 61-6Z', bone) +
    path('M-59-11Q-38-48 20-45Q-36-40-59-11ZM-8 44Q31 42 51 21Q39 42-8 44Z') +
    move('beat', star(1, 1, 15, 'currentColor'))),

  // 双龙卷
  move('turn', wheel(2, place('translate(-7 0) scale(.95)', eddy) + star(-12, -5, 6, ink))),

  // 狂风
  place('rotate(-18)', place('translate(-5 -17) scale(.85 .75)', vane) +
    place('translate(2 9) scale(1.06 .78)', vane) + place('translate(-2 35) scale(.78 .75)', vane) +
    move('flash', star(39, 17, 9) + star(-35, -10, 6))),

  // 暴风护盾
  move('back', wheel(4, path('M-39-19Q-31-56 13-58L6-52Q20-53 41-39Q7-45-12-28L-4-38Q-23-36-39-19Z') +
    path('M-39-27Q-16-54 6-48Q-15-46-39-27Z', bone))) +
    path('M0-36Q3-6 27-12Q14 21 0 36Q-14 21-27-12Q-3-6 0-36ZM0-15L8 0 0 19-8 0Z', bone) + spark(6),

  // 重压风墙
  mirror(path('M-53-33Q-23-25-6-58L-5-33Q-18-12-36-14L-24-2Q-43-9-53-33ZM-62-15Q-35 8-11-13L-12 6Q-42 21-62-15ZM-55 11Q-25 31-10 14L-4 59Q-16 35-24 36L-16 45Q-42 32-55 11Z') +
    path('M-50-28Q-26-19-12-41Q-21-15-50-28ZM-40 23L-13 30-12 41Z', bone)) +
    move('beat', star(0, 0, 21)),

  // 无尽飓风
  move('turn', wheel(5, path('M-4-4Q-46-16-27-59Q-29-36-13-29L-17-37Q-11-24 9-23Q-10-18-15-22Z') +
    path('M-26-51Q-25-28 1-26Q-27-22-26-51Z', bone))) + spark(10),

  // 裂空
  place('rotate(27)', wheel(2, path('M-7-57C-26-30-23 3-12 27Q-48 15-49-17L-44-7Q-43-36-7-57ZM-51 4Q-41 25-12 35L-15 48Q-46 32-51 4Z') +
    path('M-17-43Q-41-20-25 12Q-49-11-17-43Z', bone)) +
    move('beat', path('M0-66Q4-5 28 0Q5 0 0 66Q-4 5-28 0Q-5 0 0-66Z', bone))),
]
