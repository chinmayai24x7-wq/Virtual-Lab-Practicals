import { describe, it, expect } from 'vitest'
import { makeRng } from '../../src/core/rng'
import { makeSheet, row } from '../../src/core/scheme'
import { parseNumber } from '../../src/core/units'
import { EventLog } from '../../src/core/eventLog'
import { remainingMs, formatClock } from '../../src/core/clock'

describe('rng', () => {
  it('same seed equal', () => { const a = makeRng(7), b = makeRng(7); expect([a.next(), a.next()]).toEqual([b.next(), b.next()]) })
  it('normal mean', () => { const r = makeRng(3); let s = 0; for (let i = 0; i < 5000; i++) s += r.normal(10, 1); expect(Math.abs(s / 5000 - 10)).toBeLessThan(0.05) })
  it('range & pick', () => { const r = makeRng(1); const v = r.range(2, 3); expect(v).toBeGreaterThanOrEqual(2); expect(v).toBeLessThan(3); expect(['a', 'b']).toContain(r.pick(['a', 'b'])) })
})
describe('scheme', () => {
  it('sheet totals', () => { const s = makeSheet([row('a', 'A', 3, 2, 'x'), row('b', 'B', 2, 2, 'y')]); expect(s.total).toBe(4); expect(s.max).toBe(5) })
  it('row clamps', () => { expect(row('a', 'A', 3, 9, '').earned).toBe(3); expect(row('a', 'A', 3, -1, '').earned).toBe(0) })
})
describe('parseNumber', () => {
  it('comma', () => expect(parseNumber('12,3')).toBe(12.3))
  it('unit', () => expect(parseNumber('12.3 mL')).toBe(12.3))
  it('empty', () => expect(parseNumber('')).toBeNull())
  it('junk', () => expect(parseNumber('abc')).toBeNull())
  it('sci', () => expect(parseNumber('0.15e-3 m')).toBeCloseTo(0.00015))
})
describe('eventLog', () => {
  it('push/has/firstIndex', () => { const l = new EventLog(); l.push('a', { x: 1 }); l.push('b'); expect(l.has('a', e => e.data?.x === 1)).toBe(true); expect(l.firstIndex('b')).toBe(1); expect(l.firstIndex('z')).toBe(-1) })
})
describe('clock', () => {
  it('remaining', () => expect(remainingMs(0, 1000, 5000)).toBe(4000))
  it('clamps', () => expect(formatClock(-5)).toBe('00:00:00'))
  it('format', () => expect(formatClock(7200000)).toBe('02:00:00'))
})
