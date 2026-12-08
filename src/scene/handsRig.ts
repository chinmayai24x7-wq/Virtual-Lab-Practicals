export type V3 = [number, number, number]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** Two-bone IK. Target is clamped to reachable range. `pole` says which way the elbow bends. */
export function solveArm(shoulder: V3, target: V3, upper: number, fore: number, pole: V3 = [0, -1, 0]): { elbow: V3; wrist: V3 } {
  let d = sub(target, shoulder); let dl = len(d)
  const maxR = (upper + fore) * 0.999, minR = Math.abs(upper - fore) * 1.001 + 1e-6
  if (dl > maxR) { d = mul(norm(d), maxR); dl = maxR } else if (dl < minR) { d = mul(norm(d.every(x => x === 0) ? [0, 0, -1] : d), minR); dl = minR }
  const wrist = add(shoulder, d); const axis = norm(d)
  const a = (upper * upper - fore * fore + dl * dl) / (2 * dl)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a))
  let perp = sub(pole, mul(axis, dot(pole, axis))); if (len(perp) < 1e-6) perp = [0, 0, 1]
  const elbow = add(add(shoulder, mul(axis, a)), mul(norm(perp), h))
  return { elbow, wrist }
}
export const easeInOut = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
/** Critically damped follow of one axis. Same speed at any frame rate, no overshoot, safe to retarget mid-move. */
export function smoothDamp(cur: number, goal: number, vel: number, smoothTime: number, dt: number): [number, number] {
  const omega = 2 / smoothTime, x = omega * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = cur - goal, temp = (vel + omega * change) * dt
  return [goal + (change + temp) * decay, (vel - omega * temp) * decay]
}
export function lerp3(a: V3, b: V3, t: number): V3 { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
