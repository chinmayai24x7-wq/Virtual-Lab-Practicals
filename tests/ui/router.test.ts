import { describe, expect, it } from 'vitest'
import { parseRoute, routeToHash } from '../../src/ui/router'

describe('app routes', () => {
  it('opens home for an empty hash', () => {
    expect(parseRoute('#/')).toEqual({ kind: 'home' })
  })
  it('keeps v1 chemistry and physics deep links', () => {
    expect(parseRoute('#/C1')).toEqual({ kind: 'lab', examId: 'C1', mode: 'practice' })
    expect(parseRoute('#/P7/exam')).toEqual({ kind: 'exam', examId: 'P7' })
  })
  it('adds free chemistry and physics routes', () => {
    expect(parseRoute('#/free/chem')).toEqual({ kind: 'free', subject: 'chem' })
    expect(parseRoute('#/free/phys')).toEqual({ kind: 'free', subject: 'phys' })
  })
  it('serializes routes without dropping exam state', () => {
    expect(routeToHash({ kind: 'exam', examId: 'C3' })).toBe('#/C3/exam')
  })
})
