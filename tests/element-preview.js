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
const kind = volt ? 2 : ice ? 1 : 0
const title = ['火', '冰', '电'][kind]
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
window.addEventListener('load', () => {
  const ticks = volt
    ? [6, 6, 6, 6, 15, 6, 6, 10, 11]
    : ice
      ? [6, 11, 9, 10, 10, 12, 12, 6, 10]
      : [20, 16, 15, 29, 30, 10, 21, 12, 23]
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
    const [center, zoom, horizon] = framing[kind][i]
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
      volt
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
