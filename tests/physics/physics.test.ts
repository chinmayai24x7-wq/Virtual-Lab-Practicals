import { describe, it, expect } from 'vitest'
import { PHYSICS } from '../../src/physics/registry'
import { gradePhysics, perfectPhysRecord } from '../../src/physics/grade'
import { EventLog } from '../../src/core/eventLog'
import { makeRng } from '../../src/core/rng'
import { linearFit, crossing } from '../../src/physics/graph/fit'

describe('physics framework', () => {
  it('has 13 experiments with unique ids', () => { expect(PHYSICS.length).toBe(13); expect(new Set(PHYSICS.map(e => e.id)).size).toBe(13) })
  it('linearFit exact line', () => { const f = linearFit([1, 2, 3], [3, 5, 7]); expect(f.slope).toBeCloseTo(2); expect(f.intercept).toBeCloseTo(1) })
  it('crossing', () => expect(crossing([1, 2, 3], [3, 2.5, 0])).toBeCloseTo(2.1428, 3))
  it('rubric maxima sum to 20', () => {
    const e = PHYSICS[0]; const t = e.simulate(1)
    const s = gradePhysics(e, { principle: '', formula: '', diagramLabels: [], tableHeaders: [], rows: [], calculation: '', resultValue: '', resultUnit: '' }, t, new EventLog())
    expect(s.max).toBe(20); expect(s.rows.map(r => r.max)).toEqual([2, 2, 2, 2, 3, 4, 3, 2]); expect(s.total).toBe(0); expect(s.rows.every(r => r.reason.length > 0)).toBe(true)
  })
  it('garbage rows do not crash or NaN', () => {
    const e = PHYSICS[0]; const t = e.simulate(1)
    const s = gradePhysics(e, { principle: 'x', formula: 'y', diagramLabels: ['q'], tableHeaders: [], rows: [{ I: 'abc', V: '' }], calculation: '', resultValue: '1,2,3', resultUnit: '' }, t, new EventLog())
    expect(Number.isFinite(s.total)).toBe(true)
  })
})

describe.each(PHYSICS.map(e => [e.id, e] as const))('%s', (_id, e) => {
  for (const seed of [1, 2, 3, 42, 777]) {
    it(`perfect record scores 20 (seed ${seed})`, () => {
      const t = e.simulate(seed); const log = new EventLog(); const rec = perfectPhysRecord(e, t, log)
      const s = gradePhysics(e, rec, t, log)
      expect(s.rows.filter(r => r.earned < r.max).map(r => `${r.id}: ${r.reason}`)).toEqual([])
      expect(s.total).toBe(20)
    })
    it(`noisy student readings give a result near truth (seed ${seed})`, () => {
      const t = e.simulate(seed); const rng = makeRng(seed + 100)
      const rows = e.setting.values.map(sv => { const m = e.measure(t, sv, rng); return Object.fromEntries(e.columns.map(c => [c.key, c.measured ? m[c.key] : sv])) as Record<string, number> })
      const ref = e.reference(rows, t); expect(ref).not.toBeNull()
      expect(Math.abs((ref as number) - e.answer(t))).toBeLessThanOrEqual(Math.abs(e.answer(t)) * e.answerTolerance * 1.25)
    })
  }
})
