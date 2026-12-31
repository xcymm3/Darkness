// Older WebViews lighten solid SVG fills as if they were text. A one-stop
// paint server treats the paper as a background, just like its CSS equivalent.
// userSpaceOnUse also works on horizontal or vertical strokes with zero area.
export function inkPaint(name: string, color: string) {
  return `<linearGradient id="${name}" gradientUnits="userSpaceOnUse"><stop stop-color="${color}"/></linearGradient>`
}

// Shared by cards, their cut-outs and the seals drawn on top of them.
export const paperPaints =
  inkPaint('paper-night', '#0b0911') +
  inkPaint('paper-node', '#00090c') +
  inkPaint('ribbon-moon', '#14131e') +
  inkPaint('ribbon-edge', '#17111c') +
  inkPaint('paper-gear', '#0b0a13') +
  inkPaint('paper-ivory', '#101322') +
  inkPaint('paper-gold', '#faebcd')
