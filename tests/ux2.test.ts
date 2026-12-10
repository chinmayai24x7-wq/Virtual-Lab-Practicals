import { describe, it, expect } from 'vitest'
import { isKnownExam, parseRoute } from '../src/ui/router'
import { useBench } from '../src/bench/store'

describe('U13 exam id validation', () => {
  it.each(['C1', 'C2', 'C3', 'P1', 'P7', 'P13'])('%s is known', id => expect(isKnownExam(id)).toBe(true))
  it.each(['C9', 'C0', 'P99', 'X1', ''])('%s is unknown', id => expect(isKnownExam(id)).toBe(false))
  it('a typo still parses as an exam route so the app can show "No such experiment"', () => {
    const r = parseRoute('#/C9/exam'); expect(r).toEqual({ kind: 'exam', examId: 'C9' }); expect(isKnownExam('C9')).toBe(false)
  })
})
describe('U3 kit layout', () => {
  it('keeps every C3 kit item clear of the left edge', () => {
    useBench.getState().boot('exam', 1, 'C3')
    const items = useBench.getState().items
    expect(items.length).toBeGreaterThan(4)
    for (const it of items) expect(it.pos[0]).toBeGreaterThanOrEqual(-0.5)
  })
})
