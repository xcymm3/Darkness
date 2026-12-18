import '/src/game/game.css'
import './element-preview.css'
import { Client } from '/src/game/client.ts'
import { Battle } from '/src/game/battle.ts'
import { artNames, paint } from '/src/game/paint.ts'
import { start, empty, skill, make, seq } from '/src/game/state.ts'
import { symbols, gem } from '/src/game/icons.ts'
import { spin } from '/src/game/prep.ts'
import { collect } from '/src/game/inventory.ts'
const element = document.body.dataset.element
const ice = element === 'ice',
  volt = element === 'volt'
const kind = ['fire', 'ice', 'volt', 'poison', 'wind', 'shadow'].indexOf(element)
const title = '火冰电毒风暗'[kind]
const params = new URLSearchParams(location.search)
const root = document.querySelector('#test')
const art = Object.fromEntries(
  artNames.map((key) => {
    const img = new Image()
    img.src = '/moon/' + key + '.webp'
    return [key, img]
  }),
)
// Camera center, zoom and vertical offset for each card in the contact sheet.
const framing = [
  [
    [390, 2, 6],
    [357, 1.65, 0],
    [320, 1.28, 0],
    [398, 1.66, -5],
    [410, 1.42, -8],
    [421, 1.36, 4],
    [425, 1.3, 8],
    [391, 1.49, 0],
    [320, 1.02, -10],
  ],
  [
    [320, 1.63, 0],
    [320, 1.57, 0],
    [320, 1.17, 0],
    [320, 1.39, 0],
    [320, 1.39, 0],
    [320, 1.05, 0],
    [320, 1.05, 0],
    [396, 1.56, 0],
    [396, 1.35, 0],
  ],
  [
    [383, 1.95, -12],
    [380, 1.58, 0],
    [320, 1.28, 4],
    [430, 1.53, -12],
    [418, 1.21, 0],
    [320, 1.29, 5],
    [320, 1.28, 3],
    [320, 1.24, 2],
    [320, 1.29, 0],
  ],
]
function voltTargets(b, i, enemy) {
  // Keep sturdy targets on screen for the full volley. The sweep kills its nearest
  // target each pulse, and the seventh link requires a kill on the first six.
  const lineups = [
    [[131, -37]],
    [
      [102, -62],
      [137, 0],
      [113, 64],
    ],
    [
      [-135, -28],
      [-56, -79],
      [48, -78],
      [137, -29],
      [106, 78],
      [0, 82],
      [-109, 74],
    ],
    [
      [80, -16],
      [141, -25],
      [204, -41],
    ],
    [
      [80, -48, 0],
      [105, -29, 0],
      [119, 0, 0],
      [135, 35, 0],
      [145, 74],
      [190, -51],
      [208, 56],
    ],
    [
      [75, 18],
      [132, -50],
      [66, -74],
      [-37, -78],
      [-113, -44],
      [-108, 57],
    ],
    [
      [75, 18, 0],
      [132, -50],
      [66, -74],
      [-37, -78],
      [-113, -44],
      [-108, 57],
      [-24, 76],
    ],
    [
      [-132, 47],
      [-62, 75],
      [76, 66],
      [135, 17],
      [-103, 0],
    ],
    [
      [-131, 48],
      [111, 41],
      [-62, 79],
      [81, 80],
    ],
  ]
  for (const [x, y, k = 2] of lineups[i]) {
    enemy(x, y, k)
    const mob = b.mobs.at(-1)
    if (k === 2) mob.hp = mob.max = i === 8 ? (x === 111 ? 550 : 250) : 300
  }
  if (i < 7)
    for (const [x, y, k] of [
      [-246, 98, 1],
      [219, -102, 4],
      [267, 148, 3],
      [-244, -95, 0],
    ])
      enemy(x, y, k)
}
// Fixed encounters. Warm-ups exercise the actual five-hit detonation, familiars and movement charge.
const showcase = {
  poison: {
    ticks: [14, 18, 34, 34, 86, 25, 26, 44, 26],
    view: [
      [391, 1.94, -2],
      [388, 1.5, 5],
      [320, 1.24, 7],
      [396, 1.64, 5],
      [397, 1.32, 0],
      [394, 1.56, 3],
      [394, 1.56, 3],
      [396, 1.85, 0],
      [396, 1.55, 0],
    ],
  },
  wind: {
    ticks: [11, 13, 12, 20, 20, 9, 10, 30, 11],
    view: [
      [411, 1.77, 0],
      [392, 1.49, 1],
      [320, 1.19, 0],
      [395, 1.57, 3],
      [395, 1.55, 3],
      [320, 1.16, 1],
      [320, 1.16, 1],
      [290, 1.48, 0],
      [320, 1.28, 0],
    ],
  },
  shadow: {
    ticks: [15, 14, 11, 17, 17, 16, 17, 26, 26],
    view: [
      [405, 1.81, 3],
      [350, 1.48, 3],
      [320, 1.24, 0],
      [404, 1.86, 0],
      [404, 1.69, 3],
      [395, 1.57, 5],
      [397, 1.45, 8],
      [388, 1.66, 0],
      [388, 1.64, 0],
    ],
  },
}
function showTrio(b, i, frame) {
  b.schedule = []
  b.mobs = []
  const place = (x, y, k = 2, hp = 2000) => {
    const m = b.spawn(k, { x: b.player.x + x, y: b.player.y + y })
    m.wait = 6
    m.hp = m.max = hp
  }
  const run = (n, dx = 0) => {
    for (let j = 0; j < n; j++) b.advance(dx, 0)
  }
  const fan = () => {
    for (const a of [-0.49, 0.04, 0.49]) place(159 * Math.cos(a), 145 * Math.sin(a))
  }
  const circle = (r = 158) => {
    for (let j = 0; j < 7; j++) {
      const a = (j * 2 * Math.PI) / 7
      place(Math.cos(a) * r, Math.sin(a) * r * 0.56, j % 2 ? 2 : 3)
    }
  }
  if (element === 'poison') {
    if (i === 1) fan()
    else if (i === 2) circle(144)
    else if (i === 5 || i === 6) {
      place(125, 0, 0, 4)
      for (const y of [-49, 49]) place(156, y, 3)
      place(181, 0, 2)
    } else {
      place(144, -5)
      if (i === 3 || i === 4 || i === 8) {
        place(176, 39, 3)
        place(186, -48, 4)
      }
      if (i === 8) run(120)
    }
  } else if (element === 'wind') {
    if (i === 0) place(205, -30)
    else if (i === 1) fan()
    else if (i === 2) circle(168)
    else if (i === 3 || i === 4) {
      place(158, -6)
      place(174, 38, 3)
      place(193, -40, 4)
    } else if (i <= 6) {
      place(-91, 34, 4)
      place(87, -26)
      place(90, 49, 3)
      // A bat flies in after the first knockback so the barrier can pulse again.
      b.later(0.18, () => {
        place(-125, -42, 1)
        b.mobs.at(-1).wait = 0
      })
      if (i === 6)
        b.shots.push({
          x: b.player.x - 166,
          y: b.player.y - 40,
          theta: 0,
          speed: 420,
          until: 2,
          t: 6,
          target: null,
          apply: () => {},
        })
    } else {
      if (i === 8) run(34, 1)
      circle(145)
      place(72, 8)
    }
  } else {
    if (i < 3) {
      run(23)
      if (i === 0) place(176, -24)
      else if (i === 1) fan()
      else circle()
    } else {
      place(141, 0, 2, 4000)
      if (i === 4) place(174, 36, 3)
      if (i === 5 || i === 6) {
        place(173, -24, 3)
        if (i === 6) {
          place(189, 61, 3)
          place(201, -63, 4)
          place(-116, 102, 1)
        }
      }
      if (i >= 7) place(145, 45, 4)
    }
  }
  if (i !== 2 && !(element === 'wind' && i >= 5)) {
    place(-213, 48, 3)
    place(-230, -80, 1)
    place(286, 130, 4)
  }
  run(frame, element === 'wind' && i >= 7 ? 1 : 0)
}
window.addEventListener('load', () => {
  const ticks =
    showcase[element]?.ticks ??
    (volt
      ? [6, 6, 6, 6, 15, 6, 6, 10, 11]
      : ice
        ? [6, 11, 9, 10, 10, 12, 12, 6, 10]
        : [20, 16, 15, 29, 30, 10, 21, 12, 23])
  function spell(s, i) {
    const g = make(s, kind, { route: Math.floor((i - 1) / 2) })
    g.l = i > 0 && i % 2 === 0 ? 4 : 1
    return g
  }
  function scene(i) {
    const s = start(834)
    s.phase = 'fight'
    s.done = 5
    s.gold = 86
    s.slots[0] = spell(s, i)
    return s
  }
  // Set up a fixed encounter. Projectiles, combat events and rendering run on the game clock.
  function encounter(b, i, frame) {
    if (kind >= 3) return showTrio(b, i, frame)
    targets(b, i)
    for (let j = 0; j < frame; j++) b.advance(0, 0)
  }
  function targets(b, i) {
    b.schedule = []
    b.mobs = []
    function enemy(x, y, k = 0) {
      const mob = b.spawn(k, { x: 640 + x, y: 344 + y })
      mob.wait = 3
    }
    if (volt) return voltTargets(b, i, enemy)
    for (const [x, y, k] of [
      [-231, -103, 2],
      [-245, 54, 1],
      [-179, 116, 3],
      [236, 88, 4],
      [280, -58, 0],
      [-156, -62, 0],
      [142, 129, 2],
      [-111, -122, 5],
    ])
      enemy(x, y, k)
    if (ice) {
      if (i <= 2) {
        enemy(146, -31, 2)
        enemy(-121, 78, 4)
        if (i === 0) enemy(-30, -72, 2)
      } else if (i <= 6) {
        for (const [x, y, k] of [
          [-102, 21, 2],
          [78, 39, 2],
          [47, -103, 0],
          [-42, 106, 4],
          [137, -51, 3],
        ])
          enemy(x, y, k)
      } else {
        for (const [x, y, k] of [
          [150, -15, 2],
          [129, -113, 4],
          [141, 65, 3],
          [93, 128, 2],
          [-136, 96, 4],
        ])
          enemy(x, y, k)
      }
    } else if (i === 2 || i === 1) {
      const angles = i === 1 ? [-0.55, 0.04, 0.62] : [-2.75, -1.79, -0.85, -0.14, 0.65, 1.52, 2.6]
      for (const a of angles) enemy(116 * Math.cos(a), 101 * Math.sin(a), 1)
    } else if (i === 0) {
      enemy(152, -22, 2)
      enemy(179, 15, 1)
    } else if (i === 7 || i === 8) {
      for (const [x, y, k] of [
        [122, -16, 2],
        [139, 46, 3],
        [174, -58, 1],
        [165, 4, 4],
        [-149, -17, 2],
        [-132, 39, 1],
      ])
        enemy(x, y, k)
    } else {
      for (const [x, y, k] of [
        [135, 0, 0],
        [164, -37, 1],
        [176, 31, 2],
        [193, -3, 0],
        [128, 48, 4],
        [208, 53, 1],
        [214, -54, 3],
      ])
        enemy(x, y, k)
    }
  }
  function card(i, frame) {
    const s = scene(i),
      b = new Battle(s)
    encounter(b, i, frame)
    const cell = document.createElement('article')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 688
    paint(canvas.getContext('2d'), b, art)
    const [center, zoom, horizon] = (showcase[element]?.view ?? framing[kind])[i]
    canvas.style.width = 640 * zoom + 'px'
    canvas.style.height = 344 * zoom + 'px'
    canvas.style.left = `calc(50% - ${zoom * center}px)`
    canvas.style.top = 202 - zoom * (172 - horizon) + 'px'
    cell.innerHTML = `<div class="caption">${gem(s.slots[0])}${skill(s.slots[0])}<small>${i === 0 ? '基础' : i % 2 ? '金色' : '四级进阶'}</small></div>`
    cell.prepend(canvas)
    return cell
  }
  if (params.has('form')) {
    const i = Number(params.get('form'))
    const c = new Client(root, art)
    c.profile = empty()
    // Keep static contact sheets visible even when the adjacent frame takes focus.
    if (window !== window.top) c.pause = () => {}
    c.profile.active = scene(i)
    c.show('battle')
    encounter(c.world, i, Number(params.get('tick') ?? ticks[i]))
    paint(c.canvas.getContext('2d'), c.world, art)
    c.renderHUD()
  } else if (params.has('prep')) {
    const c = new Client(root, art)
    c.profile = empty()
    const s = (c.profile.active = start(834))
    s.gold = 145
    s.done = 3
    s.stock = ['F' + (kind + 1), 'G1', 'T1']
    spin(
      s,
      kind >= 3
        ? [kind, kind, kind, 1, 2, 0, 0, 3, 1]
        : volt
          ? [2, 2, 2, 1, 4, 5, 0, 3, 1]
          : ice
            ? [1, 1, 1, 0, 4, 5, 2, 3, 0]
            : [0, 0, 0, 1, 4, 5, 2, 3, 1],
    )
    c.show('prep', true)
    const line = root.querySelector('.win-lines')
    for (const a of line.getAnimations({ subtree: true })) a.finish()
    collect(s, s.tray[0].id)
    c.show('prep')
    if (
      root.querySelector('.win-lines') !== line ||
      line.getAnimations({ subtree: true }).some((a) => a.playState === 'running')
    )
      throw Error('Recreated the win line on collection')
    s.bag = seq(36).map((i) => (i < 9 ? spell(s, i) : null))
    s.slots = [0, 3, 6].map((i) => spell(s, i))
    c.show('prep')
  } else {
    root.innerHTML = `<div id="symbols">${symbols}</div><div id="banner">月影庭园　/　${title}<span>${title}系术式　✦　九种形态</span></div><div id="sheet"></div>`
    const sheet = root.querySelector('#sheet')
    for (let i = 0; i < 9; i++) sheet.append(card(i, Number(params.get('tick') ?? ticks[i])))
  }
})
