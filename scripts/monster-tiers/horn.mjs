import { draw } from '../../src/game/moonMobs.js'

const ink = '#090a0e'
const ivory = '#ffedcb'
const pine = '#103b3c'
const teal = '#28605a'
const ruby = '#f51c30'

function crest(ctx, tier) {
  function shape(d, color, outline, width = 3) {
    const path = new Path2D(d)
    if (color) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
    if (outline) {
      ctx.lineWidth = width
      ctx.strokeStyle = outline
      ctx.stroke(path)
    }
  }

  // Back blades join the original rump at (-86, -86). The face plate
  // ends at the snout so the red eye and both tusks stay in the idle pose.
  const contour =
    tier === 1
      ? 'M-86.5 -86Q-82 -110 -61 -123L-89 -139Q-64 -141 -42 -135L-64 -157Q-30 -153 -10 -143L-28 -172L13 -150L9 -168Q31 -156 51 -134L58 -151L79 -116L95 -105L113 -89L111 -80'
      : 'M-86.5 -86Q-82 -109 -66 -120Q-69 -144 -99 -154Q-66 -159 -39 -147Q-52 -162 -69 -171Q-24 -171 -5 -155L-14 -181Q11 -172 31 -151L30 -164Q62 -149 70 -116L86 -105L113 -89L111 -80'
  shape(contour + 'L77 -92L46 -95L29 -67L12 -53L-17 -60L-44 -69L-76 -79Z', ink)
  shape(contour, null, ivory, 3.5)
  if (tier === 1) {
    shape('M-79 -135Q-35 -140 14 -106Q-6 -129 -34 -144Q1 -134 32 -99Q-10 -109 -49 -108L-32 -117Z', pine)
    shape('M-70 -112Q-27 -137 26 -91Q-35 -120 -73 -107L-61 -113Z', teal)
    shape('M-71 -94Q-45 -108 -12 -86Q-41 -96 -71 -94', ivory)
    shape('M-13 -92L24 -73L-6 -85L19 -66L9 -45L15 -64L-8 -78Z', ivory)
    shape('M27 -118Q51 -104 63 -102Q127 -126 125 -166Q146 -118 85 -84L71 -97Z', ivory, ink, 2)
    shape('M27 -118Q58 -102 71 -106Q92 -112 115 -133Q90 -104 74 -97Q52 -98 27 -118', ruby)
  } else {
    shape('M-88 -151Q-43 -152 -24 -118L-43 -103Q-49 -139 -88 -151Z', pine)
    shape('M-61 -146Q-41 -138 -25 -118L-43 -103L-33 -118Z', teal)
    shape('M-59 -168Q-8 -162 13 -119L-5 -95Q-15 -145 -59 -168Z', pine)
    shape('M-25 -148Q-4 -137 13 -119L-5 -95L3 -118Z', teal)
    shape('M-11 -178Q36 -147 48 -118L30 -103Q21 -138 -11 -178Z', pine)
    shape('M-50 -126L-27 -104L-41 -110L-70 -99L-49 -114Z', ruby)
    shape('M-19 -137L9 -110L-6 -116L-7 -98Z', ruby)
    shape('M14 -143L42 -115L29 -121L26 -104Z', ruby)
    shape('M-19 -88L15 -68L5 -66L22 -58L11 -43L15 -60L-3 -62Z', ivory)
    shape('M-1 -107Q17 -94 34 -95L36 -105L52 -71Q12 -86 -1 -107Z', ivory)
    shape('M72 -91L101 -114L112 -110L84 -91Z', ink)
    shape(
      'M54 -104Q78 -111 66 -130Q83 -125 87 -111Q99 -127 90 -150Q115 -138 115 -118L145 -142L90 -82L74 -90L101 -110L70 -96Z',
      ivory,
      ink,
      2,
    )
  }
}

// All tiers share the very same idle rig, scale, foot registration and face.
// Only the upper silhouette is replaced; no bitmap or resampling is involved.
export function drawHorn(ctx, tier) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.save()
  if (tier) {
    // Overlap the neck under both contour layers, keeping the seam opaque
    // on a transparent surface at any export resolution.
    ctx.fillStyle = ink
    ctx.fill(
      new Path2D(
        'M-78 -80L-45 -72L-6 -58L19 -52L42 -64L81 -69L107 -74L107 -89L91 -98L44 -102L-48 -104L-78 -94Z',
      ),
    )
    ctx.clip(
      new Path2D(
        'M-170 -200H-86V-94L-73 -86L-42 -79L-28 -68L-9 -63L17 -66L42 -84L47 -97H81L91 -84H170V40H-170Z',
      ),
    )
  }
  ctx.translate(-202, -235)
  draw(ctx, 'horn', 'idle', 0, 44, true)
  ctx.restore()
  if (tier) crest(ctx, tier)
  ctx.restore()
}
