/** Path of a ray through a 60 degree glass prism, seen from above. Points are [x, z] on the drawing board. */
export type P2 = [number, number]
const SIDE = 0.24
const H = (SIDE * Math.sqrt(3)) / 2
/** apex (far side), base left, base right */
const CORNERS: [P2, P2, P2] = [[0, (-2 * H) / 3], [-SIDE / 2, H / 3], [SIDE / 2, H / 3]]

const norm = ([x, z]: P2): P2 => { const l = Math.hypot(x, z); return [x / l, z / l] }
const along = (p: P2, d: P2, t: number): P2 => [p[0] + d[0] * t, p[1] + d[1] * t]
/** Snell's law for direction d crossing a surface whose normal n points against d. ratio = n1/n2. null = total internal reflection. */
function refract(d: P2, n: P2, ratio: number): P2 | null {
  const cos = -(d[0] * n[0] + d[1] * n[1]); const k = 1 - ratio * ratio * (1 - cos * cos)
  if (k < 0) return null
  const f = ratio * cos - Math.sqrt(k)
  return [ratio * d[0] + f * n[0], ratio * d[1] + f * n[1]]
}

export function traceRay(incidenceDeg: number, mu: number) {
  const [apex, left, right] = CORNERS
  const enter: P2 = [(apex[0] + left[0]) / 2, (apex[1] + left[1]) / 2]
  const nLeft = norm([-H, -SIDE / 2]); const nRight = norm([H, -SIDE / 2])   // outward normals
  const i = (incidenceDeg * Math.PI) / 180
  const inward: P2 = [-nLeft[0], -nLeft[1]]
  // turn the inward normal towards the apex by i: light arrives from the base side
  const d: P2 = [inward[0] * Math.cos(i) + inward[1] * Math.sin(i), -inward[0] * Math.sin(i) + inward[1] * Math.cos(i)]
  const start = along(enter, d, -0.22), ahead = along(enter, d, 0.26)
  const inside = refract(d, nLeft, 1 / mu)!
  // meet the right face apex -> right
  const e: P2 = [right[0] - apex[0], right[1] - apex[1]]
  const t = ((apex[0] - enter[0]) * e[1] - (apex[1] - enter[1]) * e[0]) / (inside[0] * e[1] - inside[1] * e[0])
  const exit = along(enter, inside, t)
  const out = refract(inside, [-nRight[0], -nRight[1]], mu)
  return { corners: CORNERS, start, enter, ahead, inDir: d, outDir: out, exit: out ? exit : null, end: out ? along(exit, out, 0.22) : null }
}
