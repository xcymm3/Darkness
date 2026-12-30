import { center, viewH, viewW, worldH, worldW } from './arena.ts'
import { fill, glint, type Brush } from './ink.ts'

// The whole garden, including the windows and pendants, shares one origin.
// The actors and warnings are always drawn above it.
const grass = 'M-14 0Q-14-3-17-4Q-13-4-11 0ZM-8-1Q-10-6-13-7Q-8-6-6-1ZM-3 0Q-3-7-8-10Q-2-8-1-3ZM1-1Q1-9 7-12Q4-8 3-1ZM6 0Q7-6 13-7L10-5L10-4L8-1ZM11-1Q14-4 16-2L14 0Z'
const blades = 'M-19-1L-14-2L-15 0ZM-11-1Q-11-4-16-5Q-10-5-8-1ZM-6-1Q-7-7-12-8Q-6-8-3-2ZM-1 0Q-1-7 5-7Q2-5 1 0ZM4 0Q8-8 12-7Q6-4 6 0ZM9-1L15-3L13-1Z'
const tufts: [number, number, number][] = []
for (let j = 0; j * 107 < worldH; j++)
  for (let i = 0; i * 110 < worldW; i++) {
    const n = i * 107 + j * 73
    const x = i * 110 + 8 + (n * 13) % 88, y = j * 107 + 12 + (n * 17) % 80
    if (Math.hypot(x - center.x, y - center.y + 9) > 124 && (n % 4 || i % 2))
      tufts.push([x, y, (0.44 + (n % 37) / 80) * (n % 3 ? 1 : -1)])
  }
const crescent = 'M-2-8C12-7 12 8-2 8Q6 0-2-8Z'
const sealRing = 'M-94 3Q-93-53-46-80L-52-75Q-93-46-94 3ZM-38-86Q0-101 40-85Q0-99-38-86ZM90-31Q100-4 92 19L94 3 93-11ZM-82 45Q-66 77-38 84L-43 84Q-69 74-82 45ZM29 90Q66 76 84 40Q70 74 29 90ZM-83-10Q-78-50-47-68L-60-57Q-78-37-83-10ZM-12-82Q45-88 74-41Q39-91-12-82ZM81-15Q89 30 54 64Q88 24 81-15ZM-54 63Q-83 42-84 0Q-80 42-54 63ZM-53 65Q-39 76-26 78L-32 78Z'
export function ground(g: Brush, x: number, y: number, night = false) {
  const shade = night ? '#544252' : '#365a5d'
  for (const [a,b,s] of tufts) {
    if (a < x - 21 || a > x + 661 || b < y || b > y + 356) continue
    g.save()
    g.translate(a,b)
    g.scale(s,Math.abs(s))
    fill(g,a % 3 ? grass : blades,shade)
    g.restore()
  }
  g.save()
  g.translate(center.x,center.y - 11)
  g.scale(1.04,.875)
  const rim = night ? '#52233c' : '#243b40'
  fill(g,sealRing,rim)
  g.strokeStyle=rim
  g.lineWidth=.49
  g.beginPath()
  g.arc(0,0,94,0,Math.PI*2)
  g.moveTo(83,0)
  g.arc(0,0,83,0,Math.PI*2)
  g.stroke()
  for (const d of [-1,1]) {
    g.save()
    g.scale(d,1)
    glint(g,85,0,5,rim)
    glint(g,94,0,3.7,rim)
    g.translate(-26,78)
    fill(g,crescent,rim)
    g.restore()
  }
  for (const a of [.79,2.35,3.93,5.5]) {
    g.save()
    g.rotate(a)
    glint(g,88,0,5,rim)
    g.restore()
  }
  glint(g,0,-85,10,rim)
  glint(g,0,-97,4,rim)
  g.beginPath()
  g.arc(0,81,13,0,Math.PI*2)
  g.lineWidth=.85
  g.stroke()
  glint(g,0,82,6.6,rim)
  fill(g,'M0 82L1.3 92 0 106-1 92Z',rim)
  g.restore()
}

// Rasterize the glass at the stage pixel density, once per backing size.
// Only blit the visible rectangle, leaving the camera transform intact.
const panes = new WeakMap<HTMLImageElement, HTMLCanvasElement>()
function glazing(g: Brush, art: HTMLImageElement, x: number, y: number) {
  const width = Math.round(g.canvas.width * worldW / viewW)
  const height = Math.round(g.canvas.height * worldH / viewH)
  if (typeof document === 'undefined') return g.drawImage(art,0,0,worldW,worldH)
  const layer = panes.get(art) ?? document.createElement('canvas')
  if (width !== layer.width || height !== layer.height || !panes.has(art)) {
    layer.width = width
    layer.height = height
    const ctx = layer.getContext('2d')
    if (!ctx) return g.drawImage(art,0,0,worldW,worldH)
    ctx.drawImage(art,0,0,width,height)
    panes.set(art,layer)
  }
  g.drawImage(layer, x * width / worldW, y * height / worldH,
    viewW * width / worldW, viewH * height / worldH, x, y, viewW, viewH)
}

const silk = 'M0 0Q8-6 16 0Q20 2 23 1L17 4Q9 9 0 0Z'
function leaf(g: Brush, x: number, y: number, a: number, w: number) {
  g.save()
  g.translate(x,y)
  g.rotate(a)
  g.scale(w,1)
  fill(g,silk,'#dd1327')
  fill(g,'M-3-2Q1 0 12 2L0 0Z','#4a0c1d')
  g.restore()
}
const cords = [[71,29,36],[600,50,32],[623,59,43]] as const
const petals = [[21,111,-.45,.79],[556,254,-.76,.76],[156,319,.4,.88],[504,44,.26,.39],[184,116,-.64,.44],[465,246,.69,.45]] as const
export function greenhouse(g: Brush, image: HTMLImageElement | undefined, x: number, y: number, seconds: number, quiet: boolean, night: boolean) {
  const t = quiet ? 0 : seconds
  g.save()
  if (image) {
    g.globalAlpha = night ? .45 : 1
    glazing(g,image,x,y)
    g.globalAlpha = 1
  }
  // Hanging stars and loose leaves use the glass artwork's 640 × 344 coordinates.
  g.scale(worldW / viewW, worldH / viewH)
  for (const [cx,cy,h] of cords) {
    g.save()
    g.translate(cx,cy)
    g.rotate(.052*Math.sin(t*1.55+cx))
    g.strokeStyle='#e6d5b7'
    g.lineWidth=.45
    g.beginPath()
    g.moveTo(0,0)
    g.lineTo(0,h)
    g.stroke()
    glint(g,0,h,4.5+.6*Math.cos(1.6*t+cx),'#f2e4c8')
    g.restore()
  }
  leaf(g,201,31,.8+.17*Math.sin(t*2),.7)
  for (const [a,b,k,s] of petals) {
    // Keep the small leaves on the playable floor distinct from hot enemy bolts.
    g.globalAlpha = s < .5 ? .62 : 1
    const u = t * .8 + k*9
    leaf(g, a + 14*Math.sin(u), b + 11*Math.sin(1.27*u), k + .4*Math.cos(1.5*u), s*(.87+.13*Math.cos(2*u)))
  }
  g.restore()
}

// Reuse a single cutout beneath each sprite. Its texture gives a contact
// point on the floor without a fuzzy blur around tiny feet.
let dots: Path2D | undefined
export function contactShade(g: Brush, x: number, y: number, r: number) {
  if (!dots) {
    dots = new Path2D()
    for (let j=-2;j<=2;j++)
      for (let i=-15;i<=15;i++) {
        const u=i+(j%2)*.5
        if (u*u/247 + j*j/5.6 > 1) continue
        dots.moveTo(u-.45,j)
        dots.lineTo(u,j-.55)
        dots.lineTo(u+.45,j)
        dots.lineTo(u,j+.55)
        dots.closePath()
      }
  }
  g.save()
  g.translate(x,y)
  g.scale(r/15,Math.min(1.9,r/14))
  g.fillStyle='#34565c'
  g.fill(dots)
  g.restore()
}

// Two cloth tips trail behind the same neck anchor as the atlas scarf.
// Offset the control points along the ribbon so its free ends lag the knot.
export function scarf(g: Brush, x: number, y: number, face: number, walking: boolean, t: number, lift = 0) {
  const drift = Math.sin(t * 4.5)
  const curl = Math.sin(t * 4.5 - 1.7)
  g.save()
  g.translate(x,y - 38)
  // Attach the moving tips beneath the hair, where the atlas ribbons end.
  g.scale(face === 1 ? -1 : 1, 1)
  g.translate(-8.2, 5.6)
  g.scale(0.25 * (walking ? 1 : 0.76), 0.42)
  if (lift) g.rotate(lift)
  g.beginPath()
  g.moveTo(1,0)
  g.bezierCurveTo(-19,3,-19,12+3*drift,-35,9+2*drift)
  g.quadraticCurveTo(-48,7+2*drift,-57,13+5*curl)
  g.quadraticCurveTo(-47,11+4*curl,-39,16+2*drift)
  g.bezierCurveTo(-20,21+3*drift,-12,5,0,4)
  g.fillStyle = '#b7091c'
  g.fill()
  g.beginPath()
  g.moveTo(0,1)
  g.bezierCurveTo(-15,6,-18,17+drift,-33,15+2*drift)
  g.quadraticCurveTo(-46,14+2*drift,-54,29+6*curl)
  g.quadraticCurveTo(-44,21+6*curl,-38,22+3*drift)
  g.lineTo(-41,25+4*drift)
  g.bezierCurveTo(-26,24+4*drift,-15,15,0,6)
  g.fillStyle='#e91528'
  g.fill()
  g.restore()
}
