import type { Gem } from './state.ts'

// The two vignettes share a horizon. All strokes live in this local space,
// so there are no SVG IDs to collide between the two choices.
const bone = '#ffefd1', black = '#0b0911', pine = '#345960', red = '#f21a25'
const ice = '#a2e1e5', volt = '#d0b9ff', venom = '#add869', wind = '#6fdccb', shade = '#bc97df'
const path = (d: string, c = bone, edge = '') =>
  `<path d="${d}" fill="${c}"${edge ? ` stroke="${edge}" stroke-width="2"` : ''}/>`
const at = (art: string, x: number, y: number, size = 1, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${art}</g>`
const motion = (art: string, name: string, phase = 0) =>
  `<g class="ri-${name}"${phase ? ` style="animation-delay:-${phase}ms"` : ''}>${art}</g>`
const light = (d: string, color = bone) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.1" class="ri-light" pathLength="100" stroke-dasharray="14 86"/>`
const many = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const spark = (x: number, y: number, s: number, c = bone) =>
  at(motion(path('M0-14L2-2 11 0 2 2 0 14-2 2-11 0-2-2Z', c), 'glint', x * 7), x, y, s)
const disc = (r: number, fill: string, edge = 'none') =>
  `<circle r="${r}" fill="${fill}" stroke="${edge}" stroke-width="2"/>`
const wheel = (art: string, count: number) => many(count, i => at(art, 0, 0, 1, 360 * i / count))
const arch = path('M15 124L14 80 17 76 15 49 12 46 29 41 29 33 38 31Q49 13 66 16L83 21 90 21 91 26 87 27 90 77 85 90 84 81 81 86 80 48 78 47 79 30Q54 19 49 43L53 45 50 51 46 52 46 77 42 79 46 79 46 107 40 109 41 118 30 114 31 102 32 54 21 54 23 113ZM13 40L8 30 14 35 15 26 19 35Q23 25 28 23L27 19 33 21 39 14 38 8 42 12 48 6 47 2 51 4 55 1 55 7 59 6 65 1 64 8 72 8 68 11 77 16 61 14 64 11 54 11 48 16 32 22 21 41ZM5 134L10 107 14 109 22 96 23 103 38 96 35 102 51 101 46 106 55 108 34 110 27 115 22 115 18 125 18 118 11 121Z', pine) +
  path('M30 53L36 55H46L34 57ZM31 69H45L42 71ZM35 83H46L40 85ZM31 40L43 38 49 39ZM77 51H90V53ZM75 26L86 24 82 27ZM59 17L63 22 60 21ZM17 90L24 89 25 92ZM39 70L35 73 38 77Z', black)
const stone = path('M112 172L123 151 131 146 147 122 154 119 150 116 187 110 207 130 215 165 205 169 201 134 193 138 176 161 170 163 164 172 146 175 154 161 142 173 134 172 138 166 127 171 129 161Z', pine) +
  path('M123 171L147 145 145 134 150 139 162 130 173 129 159 135 149 146 151 151 146 151 132 170ZM181 114L192 128 186 124ZM196 132L184 140 190 133ZM159 142L151 159 164 145ZM150 123L162 120 155 123ZM167 128L182 119 178 124 170 124ZM132 151L141 146 134 153ZM175 146L185 138 180 144ZM202 134L206 144 200 143ZM166 161L148 173 151 170Z', black) +
  path('M152 119L176 114 157 120Z', '#6c8983')
const twig = path('M2 120L5 96 16 83 11 79 23 79 28 72 27 60 18 54 24 54 22 48 29 51 34 42 35 53 49 37 63 34 77 24 73 31 67 31 70 38 63 35 48 39 48 42 36 54 31 71 51 61 56 53 58 59 72 57 91 43 90 38 96 42 102 37 97 45 114 43 107 46 115 50 96 47 80 57 95 63 73 61 63 68 65 65 47 71 41 78 40 74 22 88 17 101 16 93 8 105Z M248 132L245 113 230 105 239 104 234 98 245 103 245 89 231 75 238 76 244 82 245 76 249 82 266 68 261 81 254 83 250 101 259 93 270 95 261 98 259 103 250 110 256 116 250 114Z', pine)
const grass = path('M0 176L11 178 2 165 12 171 6 158 13 166 9 150 18 167 20 156 25 133 24 158 21 167 30 153 28 160 42 151 35 161 31 171 48 160 39 170 58 163 41 175 62 171 57 174 80 169 71 176 90 173 85 176 106 173 99 177 117 176 110 178 145 179 123 182 107 180 94 183 86 180 73 182 68 179 40 182 33 185 19 181 8 183 13 181ZM159 181L177 176 174 179 190 175 184 178 200 177 216 171 212 176 224 173 234 165 232 172 238 169 257 150 248 169 265 162 260 167 282 160 265 172 284 170 267 178 277 180 266 182 259 186 251 181 239 182 232 179 212 181 218 178 198 182 184 181Z', pine)
const creeper = path('M5 98L9 112 12 108 18 124 11 121 9 129 5 119 2 121 3 114 0 110ZM12 63L8 70 12 68 6 85 13 73 15 59 22 50 23 58 30 43 13 54ZM87 69L87 78 92 71 91 76 87 85 83 87ZM30 104L15 118 15 123 28 113 25 123 32 117 34 104ZM33 23L27 30 34 29 39 20 53 19 37 16Z', pine)
const reeds = path('M62 158L84 155 74 146 89 151 84 140 92 148 103 136 98 149 116 141 106 150 130 145 111 153 99 154 102 162 90 158 83 161 82 158ZM245 171L237 153 244 161 245 144 251 161 274 140 266 155 260 167 279 155 267 171ZM236 108L241 105 243 115 249 107 244 101 247 89 253 82 245 85 239 79 245 93 243 101 232 101 229 113ZM32 66L28 48 22 47 18 42 19 53 25 58 27 66 15 70 14 74 6 78 5 91 14 82 12 93 19 86 19 88 25 78 24 86 33 77 43 74 47 78 56 68 57 72 66 65 71 64 68 57 58 59 59 52 42 61 42 57Z', pine)
const batWing = path('M-4-3Q-12-7-12-14Q-27-13-36 0Q-21-4-17 4Q-11 1-8 8L-3 6', black, bone)
const batBody = path('M-10-5L-5-3-6-7-1-4 2-4 6-7 5-3 10-5M-9 8L-5 6 0 15 5 6 9 8', black, bone) +
  path('M-7-4L-3-2 0-4 4-2 6-5 6 4 0 12-6 4Z', black) +
  path('M-4-1L-1 0-2 2-4 1ZM4-1L1 0 2 2 4 1Z', red)
const bat = (x: number, y: number, s = 1, a = 12) => at(motion(
  motion(batWing + `<g transform="scale(-1 1)">${batWing}</g>`, 'flap', x * 5) +
  batBody,
  'hover', y * 11), x, y, s, a)
const flock = bat(208, 27, .97) + bat(247, 68, .78) + bat(252, 115, .69)
const quarry = bat(231, 38, 1.24, 17)
const flame = path('M-91 3L-58-3-66-5-38-9-53-12-24-13-31-16Q3-24 19-9L13-16Q24-11 22 5L20 1Q18 16 0 18L6 15Q-11 20-40 13L-27 11-57 10-45 7ZM-66-11L-40-16-53-16ZM-64 9L-85 8-69 7Z', red) +
  path('M-47 2L-20-4-28-6-6-8-16-11Q4-14 14-6Q20 2 11 7L16 1Q7 12-12 10L-8 8-26 6-16 4Z') +
  path('M-10-7Q8-12 14-3L3-7ZM3 8L16-1 12 5ZM-11 6L-31 3-22 5ZM-11-3L-28-2-17-5ZM-73-12L-64-15-57-15ZM-82 5L-66 8-79 7Z', red) +
  path('M-8-19Q4-21 12-14L0-18ZM18-10Q26-4 19 7L21-5ZM-45-10L-27-13-35-10ZM-17 14L-6 12-13 14-33 16ZM-73 5L-45 2-54 4Z', black)
const streak = (x: number, y: number, i: number) => {
  const distance = Math.round(Math.hypot(x - 27, y - 168))
  const angle = Math.atan2(y - 168, x - 27) * 180 / Math.PI
  return at(motion(
    path(`M0 0Q88 -16 ${distance} -4V4Q92-13 0 0M47-8L87-12 60-8ZM66-4L102-6 85-3Z`, red) +
    light(`M14-2Q84-13 ${distance} 0`) + at(flame, distance, 0, .94, 4), 'shoot', i * 245), 27, 168, 1, angle)
}
const homing = path('M154 177C-5 178-1 119 161 73L135 77 170 63 130 72C-10 110-34 182 154 177ZM35 158Q8 129 72 104Q41 120 36 134ZM78 166L56 160 68 168Z', red) +
  path('M41 153Q25 136 69 112Q28 133 52 155Z') +
  light('M139 176C-24 166 24 111 158 70') + at(motion(flame, 'hunt'), 178, 69, 1.27, -17)
const starburst = (x: number, y: number, c: string, s = 1) =>
  at(motion(wheel(path('M-6-16L0-68 4-18 9-31 9-17Z', c), 10) + wheel(path('M-4-9L1-38 4-11Z'), 6) + disc(13, bone), 'glint'), x, y, s)
const circle = (x: number, y: number, w: number, h: number, c: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="none" stroke="${c}" stroke-width="2"/>`
function fire(q: number, right: boolean) {
  if (!q) return right ? quarry + homing : flock + streak(150, 57, 0) + streak(191, 96, 1) + streak(209, 146, 2)
  if (q === 1) return right
    ? quarry + at(motion(flame, 'hunt'), 162, 64, 1.34, -18) + at(motion(flame, 'hunt', 440), 180, 121, 1.34, -18)
    : bat(230, 60) + starburst(191, 104, red, .94) + starburst(234, 48, red, .6) + streak(133, 117, 0)
  if (q === 2) return many(right ? 5 : 9, i => at(motion(flame, 'rain', i * 127), 42 + i * (right ? 41 : 24),
    61 + ((i * 71) % 89), right ? .63 : .46, 125)) + (right ? '' : circle(146, 154, 106, 17, red) + spark(189, 148, 1.2))
  const sun = wheel(path('M-4-26Q-1-41 8-50L3-35 4-24Z', red), 12) + disc(29, black, red) + disc(24, red, bone)
  return right
    ? many(3, i => circle(143, 138, 62 + i * 27, 11 + i * 9, red)) + at(motion(sun, 'glint'), 143, 85, 1.39) + spark(143, 85, 1.6)
    : at(motion(sun, 'rain'), 91, 94, 1.23) + at(motion(sun, 'rain', 810), 202, 67, .97)
}

const crystal = path('M-17-9L-5-18 11-14 18 0 10 15-5 18-17 9Z', '#497581', ice) +
  path('M-5-18L3-3 11-14 6 0 17-1 5 4 10 15 1 5-5 17-4 4-17 9-5 0-16-9-2-4Z')
const sickle = path('M-54-24Q36-55 56-11Q50 14-30 33L12 2 34-10Q-7-25-54-24Z', ice) +
  path('M-48-24Q34-54 56-11Q33-39-48-24ZM-30 33L24-1 3 19Z')
const flake = wheel(path('M0-54L5-23 19-32 4-10 0 0-5-11-18-35-4-25Z', ice) +
  path('M0-51L0-1-3-14-12-26-2-20Z'), 6) + disc(9, bone)
function frost(q: number, right: boolean) {
  if (!q) return right
    ? quarry + path('M72 130C26 69 227 42 214 106Q208 149 61 158Q235 155 219 88C204 26 4 78 72 130Z', ice) +
    at(motion(sickle, 'hunt'), 140, 90, 1.23, -7)
    : at(motion(disc(64, 'none', ice) + wheel(at(crystal, 0, -64, .89), 6), 'wheel'), 143, 91) + spark(143, 91, 1.25)
  if (q === 1) return right
    ? at(motion(flake, 'glint'), 102, 85, 1.05) + at(motion(flake, 'glint', 640), 187, 110, .97)
    : at(motion(disc(58, 'none', ice) + flake, 'wheel'), 143, 91, 1.29) + spark(215, 136, .9)
  if (q === 2) return (right ? '' : circle(143, 129, 111, 31, ice)) +
    many(right ? 7 : 11, i => at(motion(right ? sickle : flake, 'rain', i * 293), 46 + i * (right ? 30 : 19),
      44 + (i * 67) % 95, right ? .47 : .33, right ? -49 : 4 * i))
  const spires = many(5, i => at(path('M-22 0L-12-50 0-85 16-64 22-8 4 0Z', '#477381', ice) +
    path('M0-85L0-37-21-8-13-45ZM1-29L15-60 14-20Z'), 80 + i * 32, 148, 1.48 - .34 * Math.abs(i - 2), (i - 2) * 16))
  return circle(143, 148, 113, 22, ice) + (right
    ? many(2, i => at(motion(path('M-74 28C-3 25 19-65 65-16Q32-18 45 8L70 1Q46 36-74 28Z', ice) +
      path('M-40 28C-4 25 24-60 65-16Q33-36 9 5Z'), 'hunt', i * 704), 101 + i * 85, 88 + i * 26, 1.23))
    : spires + spark(146, 53, 1.2))
}
const bolt = path('M13-72L-28 10-4 6-17 75 26-16 2-9Z', volt) + path('M13-72L-19 5 1 1-17 75 16-9-1-2Z')
const beam = path('M0 0L56-4 44-7 96-4 181 0 85 5 94 2Z', volt) + light('M0 0H180')
const chain = path('M43 117L85 65 91 82 136 41 146 67 173 75 171 95 242 61 169 111 162 84 138 77 133 55 88 95 83 79Z', volt) + light('M43 117L85 73 90 87 135 48 143 72 167 80 169 102 242 61')
function lightning(q: number, right: boolean) {
  if (!q) return right
    ? bat(91, 121, .84) + bat(178, 71) + at(motion(beam, 'glint'), 20, 162, 1.56, -29)
    : flock + many(3, i => at(motion(beam, 'glint', i * 331), 23, 163, 1.17, -35 + 12 * i))
  if (q === 1) return bat(53, 109, .79) + bat(133, 50, .85) + bat(233, 65, .94) + motion(chain, 'flash') +
    (right ? at(motion(bolt, 'glint'), 177, 109, .78) : motion(path('M46 124L93 145 101 128 159 148 165 132 210 121 242 64 213 131 168 141 165 159 105 139 94 154Z', volt), 'flash', 378))
  if (q === 2 && right) return many(5, i => at(motion(beam, 'flash', 123 * i), 45 + i * 37, 170, .93, -64)) +
    starburst(173, 107, volt, .7)
  const n = q === 3 ? (right ? 1 : 2) : 10
  return many(n, i => at(motion(bolt, 'flash', i * 241), 143 + (i - (n - 1) * .5) * (n === 2 ? 91 : 21), 91 + (n === 10 ? (i % 2 ? 19 : -19) : 0), n === 1 ? 1.15 : n === 2 ? .99 : .64)) +
    circle(143, 148, 89, 19, volt) + spark(127, 142, 1.57)
}
const bottle = path('M-10-41H10V-32H8V-18C47 8 14 40-13 27Q-41 12-8-18V-32H-10Z', black, bone) +
  path('M-15-4Q0 7 14-5C38 31-35 36-15-4Z', venom) + path('M-6-48H6V-42H-6ZM-4-28H-2V-15L-13-7Z')
const skull = path('M-15 24L-17 8C-55-39 51-43 19 6L14 24 9 25 7 15 3 24-4 25-7 13-9 24Z', venom) +
  path('M-20-8L-4-3Q-7 10-20-8ZM20-8L4-3Q7 10 20-8ZM0 4L-4 12 5 12Z', black)
const pool = path('M-88 3L-54-13-61-20-11-11Q14-24 74-18L57-13Q131 0 72 11L79 17 25 12-7 23-39 12Q-93 10-88 3Z', '#658345', venom) +
  path('M-77 5Q0 12 58 2L19 9-4 15-32 9ZM48-15Q59-24 61-38L66-26Z', venom)
function poison(q: number, right: boolean) {
  if (!q) return right
    ? at(motion(bottle, 'hover'), 119, 91, 1.59, -17) + at(motion(skull, 'glint'), 185, 97, 1.39)
    : many(3, i => at(motion(bottle, 'hover', i * 531), 75 + i * 66, 99 - (i % 2) * 28, .98, (i - 1) * 31))
  if (q === 1) return many(right ? 2 : 1, i => at(motion(pool, 'glint', i * 411), right ? 87 + i * 98 : 143, right ? 110 + i * 27 : 126, right ? .85 : 1.43)) +
    many(9, i => at(motion(disc(4 + i % 4, black, venom), 'hover', i * 103), 47 + i * 24, 53 + (i * 29) % 59))
  if (q === 2) return right
    ? starburst(143, 91, venom, 1.15) + at(skull, 143, 89, 1.41)
    : many(3, i => at(motion(skull, 'hover', i * 411), 82 + i * 64, 86 + 27 * (i % 2), 1.11)) + circle(143, 134, 96, 18, venom)
  return at(pool, 143, 149, 1.2) + (right
    ? at(motion(skull, 'hover'), 143, 89, 2.02) + spark(191, 63, 1.11)
    : many(2, i => at(motion(skull, 'hover', i * 711), 104 + i * 84, 86 + 27 * i, 1.32)))
}

const funnel = path('M-51-60Q-13-47 52-66Q43-30-20-26Q22-21 37-39Q32-4-9-6Q7 3 21-5L-10 62 0 19Q-18 9-28-19L-14-17Q-49-30-51-60Z', wind) +
  path('M-51-60L-41-43 25-56Q-26-51-51-60ZM-20-25L-8-14 13-19ZM-4 2L6 8-6 42Z')
const crescent = (color = wind) => path('M-43-52Q39-11-37 56Q80-17-43-52ZM-11 43L11 7 8 21Z', color) + path('M-43-52Q60-17-37 56Q73-20-43-52Z')
function gale(q: number, right: boolean) {
  if (!q) return right ? at(motion(wheel(at(crescent(), 48, 0, .46), 6), 'wheel'), 143, 93) + spark(143, 93, 1.62)
    : flock + many(3, i => at(motion(crescent(), 'hunt', i * 267), 139 + i * 19, 49 + i * 42, .58, -27))
  if (q === 1) return right ? at(motion(funnel, 'hover'), 143, 96, 1.19, 14) + light('M52 79Q178 87 212 36')
    : at(motion(funnel, 'hover'), 94, 97, .82, -8) + at(motion(funnel, 'hover', 721), 188, 94, .99, 16)
  if (q === 2) return right ? many(3, i => at(motion(crescent(), 'hover', 324 * i), 85 + 47 * i, 92, 1.37))
    : at(motion(path('M0-67Q36-42 56-47Q56 36 0 67Q-56 36-56-47Q-36-42 0-67Z', black, wind) +
      path('M0-58L39-30 17-27 0 51-21-30-39-30Z', wind) + path('M0-54L12-25 0 40Z'), 'glint'), 143, 94)
  return many(3, i => at(motion(funnel, 'hover', i * 338), 82 + i * 62, i === 1 ? 71 : 106, i === 1 ? .92 : .7, (i - 1) * (right ? 21 : 8))) +
    (right ? at(motion(crescent(), 'hunt'), 143, 95, 1.6, 48) : circle(143, 131, 97, 25, wind))
}
const cat = path('M-22 17Q-41 6-27-32L-11-15Q0-21 8-17L25-30 21 3 12 12 16 28-12 29-9 19Z', black, shade) +
  path('M-14-6L-2-1-9 3ZM17-6L5-1 12 2Z', red) + path('M-10 15Q-19 25-33 16Q-53 2-40-9Q-46 8-26 13ZM-11 26L-21 30-3 28ZM-19-27L-12-19-19-16ZM14-15L22-22 17-11Z', shade)
const wolf = path('M-45-39L-16-25-4-48 6-24 21-28 21-12 53 2 37 21 4 20-11 44-14 36-37 46-25 22-51 29-32 0Z', black, shade) +
  path('M-39-28L-13-17-23-12ZM-25 26L-8 14 0 17-5 24-24 37ZM26 12L40 9 33 15Z', shade) + path('M0-11L19-6 6-1Z', red)
const raven = path('M-56 28L-34 4-60-16-30-7-45-32-18-17Q-6-44 19-19L47-11 19-8Q19 27-22 17Z', black, shade) +
  path('M-7-24L5-18-3-16Z', red) + path('M-16-6L-35-13-15 7ZM-12-16L-26-25-22-17ZM-5 15L-21 24-9 14ZM-29 12L-52 19-41 13Z', shade)
const helmet = path('M-43-27L0-52 43-27 32 28 0 53-32 28Z', black, shade) +
  path('M0-49L6-6 0 38-6-6ZM-43-26L-16-9-36 21ZM43-26L16-9 36 21Z', shade) +
  path('M-29-12L-6-4-10 5-26-3ZM29-12L6-4 10 5 26-3Z', red)
function familiar(q: number, right: boolean) {
  if (!q) return right ? at(motion(cat, 'hover'), 110, 97, 1.85) + at(motion(disc(15, shade, bone), 'hunt'), 211, 76) + spark(211, 76, .86)
    : many(3, i => at(motion(cat, 'hover', i * 511), 85 + i * 61, i === 1 ? 70 : 114, .95))
  if (q === 1) return right
    ? many(2, i => at(motion(wolf, 'hunt', i * 651), 96 + i * 90, 106 - i * 42, .98))
    : circle(143, 131, 104, 26, shade) + at(motion(wolf, 'hover'), 143, 96, 1.41)
  if (q === 2) return right
    ? at(motion(raven, 'hunt'), 143, 96, 1.61, -12) + light('M66 125L157 101')
    : many(5, i => at(motion(raven, 'hover', i * 201), 60 + i * 43, i % 2 ? 61 : 115, .58, -14))
  return right
    ? at(motion(helmet, 'hover'), 112, 91, 1.13) + many(2, i => at(motion(crescent(shade), 'hunt', i * 241), 161 + 35 * i, 94, 1.21))
    : at(motion(helmet, 'hover'), 143, 112, 1.14) + path('M111 19L130 32 143 13 157 32 175 19 166 45H119Z') + spark(143, 32, .67, red)
}
const scenes = [fire, frost, lightning, poison, gale, familiar]
export function routeInk(g: Gem, side: 0 | 1): string {
  const landscape = side === 1 ? twig + stone + reeds : arch + creeper
  return `<svg class="route-ink" viewBox="0 0 286 190" aria-hidden="true">
    ${landscape}${scenes[g.t]!(g.quality, side === 1)}${grass}
  </svg>`
}
