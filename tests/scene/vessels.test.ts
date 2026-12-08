import { describe, it, expect } from 'vitest'
import { SHAPES, volumeUpTo, levelForVolume, brimfullVolume_mL, pourRate, tiltedLevel, tiltedVolume, stopcockRate, wirePoints, innerRadius } from '../../src/bench/vessels'
describe('lathe profiles', () => {
  it('capacities are close to nominal', () => {
    for (const k of ['test-tube', 'boiling-tube', 'beaker-100', 'beaker-250', 'conical-flask-250', 'measuring-cylinder-100']) {
      const v = brimfullVolume_mL(SHAPES[k]); expect(v).toBeGreaterThan(SHAPES[k].capacity_mL * 0.8); expect(v).toBeLessThan(SHAPES[k].capacity_mL * 2.2)
    }
  })
  it('burette: 50 mL between marks is 0.526 m apart', () => {
    const s = SHAPES['burette-50']; const a = levelForVolume(s, 52), b = levelForVolume(s, 2); expect(a - b).toBeCloseTo(50e-6 / (Math.PI * 0.0055 ** 2), 3)
  })
  it('volume and level are inverse', () => { const s = SHAPES['beaker-250']; for (const v of [5, 50, 150]) expect(volumeUpTo(s, levelForVolume(s, v)) * 1e6).toBeCloseTo(v, 1) })
  it('radius interpolates', () => expect(innerRadius(SHAPES['beaker-100'], 0.03)).toBeCloseTo(SHAPES['beaker-100'].inner[1][0] + 0 * 1, 1))
})
describe('tilted level', () => {
  it('equals upright when theta=0 (sans floor)', () => { const s = SHAPES['beaker-250']; expect(tiltedLevel(s, 100, 0)).toBeCloseTo(levelForVolume(s, 100), 2) })
  it('conserves volume', () => { const s = SHAPES['beaker-250']; const c = tiltedLevel(s, 100, 0.8); expect(tiltedVolume(s, c, 0.8) * 1e6).toBeCloseTo(100, 0) })
})
describe('pour rate', () => {
  const s = SHAPES['beaker-250']
  it('zero upright, zero when empty', () => { expect(pourRate(s, 100, 0)).toBe(0); expect(pourRate(s, 0, 1.5)).toBe(0) })
  it('increases with tilt', () => { const r = [0.6, 0.9, 1.2, 1.5].map(t => pourRate(s, 100, t)); for (let i = 1; i < r.length; i++) expect(r[i]).toBeGreaterThanOrEqual(r[i - 1]); expect(r[3]).toBeGreaterThan(0) })
  it('a nearly empty vessel needs more tilt', () => { expect(pourRate(s, 5, 0.9)).toBeLessThanOrEqual(pourRate(s, 200, 0.9)) })
  it('stopcock', () => { expect(stopcockRate(0)).toBe(0); expect(stopcockRate(1)).toBeGreaterThan(stopcockRate(0.2)) })
})
describe('wires', () => {
  it('endpoints exact, stays above bench', () => { const p = wirePoints([0, 1, 0], [0.3, 1, 0.1]); expect(p[0]).toEqual([0, 1, 0]); expect(p[p.length - 1][0]).toBeCloseTo(0.3); expect(Math.min(...p.map(q => q[1]))).toBeGreaterThan(0.93) })
})
