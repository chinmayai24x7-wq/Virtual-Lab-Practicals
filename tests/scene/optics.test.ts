import { describe, it, expect } from 'vitest'
import { traceRay } from '../../src/scene/enhanced/optics'
import { physicsById } from '../../src/physics/registry'

describe('the drawn prism ray matches the physics used for marking', () => {
  const e = physicsById('P11')!
  it.each(e.setting.values)('deviation at i = %i', i => {
    for (let seed = 1; seed < 60; seed++) {
      const t = e.simulate(seed); const r = traceRay(i, t.mu)
      const drawn = (Math.acos(r.inDir[0] * r.outDir![0] + r.inDir[1] * r.outDir![1]) * 180) / Math.PI
      expect(drawn).toBeCloseTo(e.measure(t, i, null).d, 0)
    }
  })
})
