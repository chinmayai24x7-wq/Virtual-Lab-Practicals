import { describe, it, expect } from 'vitest'
import { solveArm, easeInOut, smoothDamp, len, type V3 } from '../../src/scene/handsRig'
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
describe('solveArm', () => {
  it('keeps bone lengths', () => {
    const s: V3 = [-2, 0.5, 1], t: V3 = [-0.5, 0.9, 0.2]; const { elbow, wrist } = solveArm(s, t, 0.9, 0.9)
    expect(len(sub(elbow, s))).toBeCloseTo(0.9, 6); expect(len(sub(wrist, elbow))).toBeCloseTo(0.9, 6)
    expect(len(sub(wrist, t))).toBeLessThan(1e-6)
  })
  it('clamps unreachable targets', () => {
    const s: V3 = [0, 0, 0]; const { elbow, wrist } = solveArm(s, [10, 0, 0], 1, 1)
    expect(len(sub(elbow, s))).toBeCloseTo(1, 6); expect(len(sub(wrist, elbow))).toBeCloseTo(1, 5)
  })
  it('does not NaN on target at shoulder', () => { const r = solveArm([0, 0, 0], [0, 0, 0], 1, 1); expect(Number.isFinite(r.wrist[0])).toBe(true) })
  it('elbow bends towards pole', () => { const { elbow } = solveArm([0, 1, 0], [1, 1, 0], 0.8, 0.8, [0, -1, 0]); expect(elbow[1]).toBeLessThan(1) })
  it('easing monotone', () => { let p = -1; for (let i = 0; i <= 10; i++) { const v = easeInOut(i / 10); expect(v).toBeGreaterThanOrEqual(p); p = v } })
})

describe('smoothDamp', () => {
  const run = (fps: number, secs: number) => { let x = 0, v = 0; for (let i = 0; i < Math.round(fps * secs); i++) [x, v] = smoothDamp(x, 1, v, 0.16, 1 / fps); return x }
  it('arrives before the shortest 700 ms hold ends', () => expect(run(60, 0.5)).toBeGreaterThan(0.95))
  it('moves at the same speed at 30 and 120 fps', () => expect(Math.abs(run(30, 0.2) - run(120, 0.2))).toBeLessThan(0.03))
  it('never overshoots', () => { for (let t = 0.05; t < 1.5; t += 0.05) expect(run(60, t)).toBeLessThanOrEqual(1.001) })
})
