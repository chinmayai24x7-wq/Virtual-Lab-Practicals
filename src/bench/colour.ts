import type { RGBA } from '../sim/types'
/** Coarse, honest colour word for a sensory description. */
export function colourName(c: RGBA): string {
  const { r, g, b } = c; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (mx < 0.12) return 'black'
  if (d < 0.08) return l > 0.82 ? 'white' : l > 0.5 ? 'grey' : 'dark grey'
  let h = 0
  if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4
  h *= 60
  const pale = l > 0.75 ? 'pale ' : l < 0.3 ? 'dark ' : ''
  const name = h < 15 || h >= 345 ? 'red' : h < 35 ? (l < 0.45 ? 'brown' : 'orange') : h < 70 ? (l < 0.4 ? 'brown' : 'yellow') : h < 160 ? 'green' : h < 200 ? 'cyan' : h < 255 ? 'blue' : h < 290 ? 'violet' : h < 330 ? 'purple' : 'pink'
  return pale + name
}
export const cssOf = (c: RGBA) => `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`
