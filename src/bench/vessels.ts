// Pure vessel geometry maths (no three.js): lathe profiles, volume<->level, tilted level, pour rate.
export type P2 = [number, number] // [radius_m, y_m]
export interface VesselShape {
  id: string; outer: P2[]; inner: P2[]; height: number; mouthR: number; capacity_mL: number; lipWidth: number
}
const PI = Math.PI
/** Arc of points from angle a0..a1 on a circle centre (cx,cy), radius r -> [radius,y]. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] {
  const o: P2[] = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) } return o
}
/** Round-bottomed tube (test tube / boiling tube). */
function tube(id: string, rOut: number, H: number, wall: number, capacity: number): VesselShape {
  const rin = rOut - wall
  const outer = [...arc(0, rOut, rOut, -PI / 2, 0, 10), [rOut, H], [rOut + 0.0012, H + 0.0008], [rOut + 0.0012, H + 0.0016]] as P2[]
  const inner = [...arc(0, rOut, rin, -PI / 2, 0, 10), [rin, H]] as P2[]
  outer[0] = [0, 0]; inner[0] = [0, wall]
  return { id, outer, inner, height: H, mouthR: rin, capacity_mL: capacity, lipWidth: rin * 0.9 }
}
function flatBottom(id: string, rBase: number, rTop: number, H: number, wall: number, capacity: number, flare = 0.002): VesselShape {
  const outer: P2[] = [[0, 0], [rBase - 0.003, 0], [rBase, 0.003], [rTop, H], [rTop + flare, H + 0.002]]
  const inner: P2[] = [[0, wall], [rBase - wall, wall], [rTop - wall, H]]
  return { id, outer, inner, height: H, mouthR: rTop - wall, capacity_mL: capacity, lipWidth: 0.012 }
}
function conical(): VesselShape {
  const outer: P2[] = [[0, 0], [0.04, 0], [0.0425, 0.004], [0.0415, 0.02], [0.016, 0.105], [0.0165, 0.13], [0.0165, 0.14], [0.0185, 0.145], [0.0185, 0.147]]
  const inner: P2[] = [[0, 0.003], [0.0385, 0.003], [0.0395, 0.006], [0.0385, 0.02], [0.0145, 0.105], [0.0145, 0.147]]
  return { id: 'conical-flask-250', outer, inner, height: 0.147, mouthR: 0.0145, capacity_mL: 250, lipWidth: 0.012 }
}
function cylinder(): VesselShape {
  const outer: P2[] = [[0, 0], [0.034, 0], [0.034, 0.008], [0.016, 0.014], [0.0155, 0.28], [0.0175, 0.282]]
  const inner: P2[] = [[0, 0.014], [0.0135, 0.014], [0.0135, 0.28]]
  return { id: 'measuring-cylinder-100', outer, inner, height: 0.28, mouthR: 0.0135, capacity_mL: 100, lipWidth: 0.012 }
}
function burette(): VesselShape {
  // 0 mL mark at y=0.595 .. 50 mL at y=0.07 (inner r = 5.5 mm -> 9.5e-5 m^2 -> 50 mL = 0.526 m)
  const outer: P2[] = [[0.0022, 0], [0.0022, 0.03], [0.0045, 0.062], [0.0085, 0.07], [0.0085, 0.66]]
  const inner: P2[] = [[0.0012, 0], [0.0012, 0.03], [0.0035, 0.062], [0.0055, 0.07], [0.0055, 0.66]]
  return { id: 'burette-50', outer, inner, height: 0.66, mouthR: 0.0055, capacity_mL: 50, lipWidth: 0.004 }
}
function bottle(id: string, r: number, H: number, cap: number): VesselShape {
  const neckR = r * 0.42
  const outer: P2[] = [[0, 0], [r - 0.004, 0], [r, 0.004], [r, H * 0.68], [r * 0.9, H * 0.78], [neckR + 0.002, H * 0.86], [neckR, H * 0.88], [neckR, H], [neckR + 0.002, H + 0.002]]
  const inner: P2[] = [[0, 0.003], [r - 0.006, 0.003], [r - 0.003, 0.006], [r - 0.003, H * 0.68], [r * 0.9 - 0.003, H * 0.78], [neckR - 0.0015, H * 0.86], [neckR - 0.0015, H]]
  return { id, outer, inner, height: H, mouthR: neckR - 0.0015, capacity_mL: cap, lipWidth: neckR }
}
function pipette(): VesselShape {
  // 25 mL transfer pipette, bulb in the middle. Chamber approximated as one lathe.
  const outer: P2[] = [[0.0006, 0], [0.0025, 0.02], [0.003, 0.15], [0.0055, 0.18], [0.0145, 0.2], [0.0145, 0.24], [0.0055, 0.26], [0.0032, 0.29], [0.0032, 0.36]]
  const inner: P2[] = [[0.0004, 0.002], [0.0018, 0.02], [0.002, 0.15], [0.0045, 0.18], [0.0133, 0.2], [0.0133, 0.24], [0.0045, 0.26], [0.002, 0.29], [0.002, 0.36]]
  return { id: 'pipette-25', outer, inner, height: 0.36, mouthR: 0.002, capacity_mL: 25, lipWidth: 0.002 }
}
function dish(): VesselShape {
  const outer: P2[] = [[0, 0], [0.025, 0], [0.04, 0.012], [0.045, 0.034], [0.047, 0.036]]
  const inner: P2[] = [[0, 0.003], [0.023, 0.003], [0.037, 0.014], [0.042, 0.033]]
  return { id: 'china-dish', outer, inner, height: 0.036, mouthR: 0.042, capacity_mL: 60, lipWidth: 0.012 }
}
function watchGlass(): VesselShape {
  const o: P2[] = [], i: P2[] = []; for (let k = 0; k <= 8; k++) { const t = k / 8, r = 0.035 * t, y = 0.008 * t * t; o.push([r, y]); i.push([r, y + 0.0012]) }
  return { id: 'watch-glass', outer: o, inner: i, height: 0.01, mouthR: 0.035, capacity_mL: 8, lipWidth: 0.03 }
}
export const SHAPES: Record<string, VesselShape> = {
  'test-tube': tube('test-tube', 0.008, 0.15, 0.001, 20),
  'boiling-tube': tube('boiling-tube', 0.0125, 0.15, 0.001, 50),
  'beaker-100': flatBottom('beaker-100', 0.026, 0.026, 0.07, 0.0018, 100),
  'beaker-250': flatBottom('beaker-250', 0.036, 0.036, 0.095, 0.002, 250),
  'conical-flask-250': conical(),
  'measuring-cylinder-100': cylinder(),
  'burette-50': burette(),
  'pipette-25': pipette(),
  'reagent-bottle': bottle('reagent-bottle', 0.03, 0.15, 250),
  'dropper-bottle': bottle('dropper-bottle', 0.022, 0.085, 30),
  'solid-jar': bottle('solid-jar', 0.027, 0.07, 100),
  'china-dish': dish(),
  'watch-glass': watchGlass(),
  'wash-bottle': bottle('wash-bottle', 0.038, 0.17, 500),
}
export const shapeOf = (catalogId: string) => SHAPES[catalogId]

/** Radius of the inner wall at height y (linear interpolation). */
export function innerRadius(s: VesselShape, y: number): number {
  const p = s.inner
  if (y <= p[0][1]) return p[0][0]
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][1]) { const [r0, y0] = p[i - 1], [r1, y1] = p[i]; const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0); return r0 + (r1 - r0) * t }
  }
  return p[p.length - 1][0]
}
const topY = (s: VesselShape) => s.inner[s.inner.length - 1][1]
/** Volume in m^3 up to height h (upright), numeric slices. */
export function volumeUpTo(s: VesselShape, h: number, n = 64): number {
  const y0 = s.inner[0][1], hh = Math.min(h, topY(s)); if (hh <= y0) return 0
  const dy = (hh - y0) / n; let v = 0
  for (let i = 0; i < n; i++) { const r = innerRadius(s, y0 + (i + 0.5) * dy); v += PI * r * r * dy }
  return v
}
export const brimfullVolume_mL = (s: VesselShape) => volumeUpTo(s, topY(s), 128) * 1e6
/** Height of the liquid surface (upright) for a given volume in mL. */
export function levelForVolume(s: VesselShape, mL: number): number {
  const v = mL * 1e-6; let lo = s.inner[0][1], hi = topY(s)
  if (v <= 0) return lo
  if (v >= volumeUpTo(s, hi)) return hi
  for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (volumeUpTo(s, m) < v) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** Area of the part of disc (radius r) with x >= d. */
export function segmentArea(r: number, d: number): number {
  if (r <= 0 || d >= r) return 0; if (d <= -r) return PI * r * r
  return r * r * Math.acos(d / r) - d * Math.sqrt(Math.max(0, r * r - d * d))
}
/** Volume (m^3) below world-height c above the vessel origin when tilted by theta (rad). */
export function tiltedVolume(s: VesselShape, c: number, theta: number, n = 96): number {
  const y0 = s.inner[0][1], y1 = topY(s), ds = (y1 - y0) / n, ct = Math.cos(theta), st = Math.sin(theta); let v = 0
  for (let i = 0; i < n; i++) {
    const sl = y0 + (i + 0.5) * ds, r = innerRadius(s, sl)
    if (st < 1e-4) { if (sl * ct <= c) v += PI * r * r * ds; continue }
    v += segmentArea(r, (sl * ct - c) / st) * ds
  }
  return v
}
/** World height (above vessel origin) of the liquid surface for volume mL at tilt theta. */
export function tiltedLevel(s: VesselShape, mL: number, theta: number): number {
  const v = mL * 1e-6; let lo = -s.height * 2, hi = s.height * 2
  if (v <= 0) return lo
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (tiltedVolume(s, m, theta) < v) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** Pour rate in mL/s: weir flow over the low lip. Zero when the surface is below the lip. */
export function pourRate(s: VesselShape, mL: number, theta: number): number {
  if (mL <= 0 || theta <= 0.02) return 0
  const c = tiltedLevel(s, mL, theta)
  const lip = s.height * Math.cos(theta) - s.mouthR * Math.sin(theta)
  const head = c - lip; if (head <= 0) return 0
  const Q = 0.62 * (2 / 3) * Math.sqrt(2 * 9.81) * s.lipWidth * Math.pow(head, 1.5) // m^3/s
  return Math.min(Q * 1e6, mL * 4)
}
/** Burette flow in mL/s from stopcock angle (0 closed .. 1 fully open). Drip at the low end. */
export function stopcockRate(open: number, head_m = 0.3): number {
  if (open <= 0.03) return 0
  return Math.min(1.6, 0.04 + 1.2 * open * open) * Math.sqrt(Math.max(0.05, head_m) / 0.3)
}
/** Test-tube-in-rack style wire catenary: points of a sagging wire between a and b. */
export function wirePoints(a: [number, number, number], b: [number, number, number], n = 16, benchY = 0.93): [number, number, number][] {
  const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const sag = Math.min(0.12, 0.12 * L + 0.01) // m
  const out: [number, number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, bump = Math.sin(Math.PI * t)
    const lift = 0.035 * bump // arch up out of the terminal, then sag towards the bench
    out.push([a[0] + (b[0] - a[0]) * t, Math.max(benchY + 0.004, a[1] + (b[1] - a[1]) * t + lift - sag * bump * bump * 0.5), a[2] + (b[2] - a[2]) * t])
  }
  return out
}
