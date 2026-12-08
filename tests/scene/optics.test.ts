import { describe, it, expect } from 'vitest'
import { thinImage, screenView, parallaxMm } from '../../src/bench/optics'
describe('thin image', () => {
  it('u=2f gives v=2f, m=-1', () => { const i = thinImage(0, 0.4, 0.2)!; expect(i.v).toBeCloseTo(0.4, 6); expect(i.m).toBeCloseTo(-1, 6) })
  it('concave lens is always virtual and erect', () => { const i = thinImage(0, 0.5, -0.2)!; expect(i.real).toBe(false); expect(i.erect).toBe(true) })
  it('concave mirror: object beyond C gives real inverted image in front', () => { const i = thinImage(0, 0.6, 0.15, true)!; expect(i.real).toBe(true); expect(i.erect).toBe(false); expect(i.x).toBeLessThan(0.6) })
  it('blur grows with distance from the image', () => { const a = screenView(0, 0.04, 0.3, 0.1, 0.45, 0.04)!, b = screenView(0, 0.04, 0.3, 0.1, 0.6, 0.04)!; expect(b.blur_mm).toBeGreaterThan(a.blur_mm); expect(a.blur_mm).toBeCloseTo(0, 6) })
  it('parallax vanishes when pin sits on the image', () => { expect(parallaxMm(30, 0.45, 0.45)).toBe(0); expect(Math.abs(parallaxMm(30, 0.5, 0.45))).toBeGreaterThan(0) })
})
