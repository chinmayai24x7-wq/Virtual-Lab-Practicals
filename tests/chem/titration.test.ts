import { describe, it, expect } from 'vitest'
import { makeTitration, accuracyMarks, molarityFromTitre, titrationEndState, perfectRecord } from '../../src/chem/titration/model'
import { gradeTitration, type TitrationRecord } from '../../src/chem/titration/grader'
import { EventLog } from '../../src/core/eventLog'

const goodLog = (kind: 'FAS' | 'OXALIC' = 'FAS') => {
  const l = new EventLog(); l.push('titrate.add')
  for (const k of ['burette.rinse', 'pipette.rinse', 'burette.airgap.removed', 'flask.acid.added']) l.push(k)
  if (kind === 'OXALIC') l.push('flask.heated', { tempC: 55 })
  return l
}

describe('titration model', () => {
  it('true titre FAS at 0.02 M is 10 mL', () => {
    const t = makeTitration('FAS', 1); expect(t.molarityTrue).toBeGreaterThanOrEqual(0.018); expect(t.molarityTrue).toBeLessThanOrEqual(0.022)
    expect(t.trueTitreMl).toBeCloseTo((1 * 0.1 * 10) / (5 * t.molarityTrue), 9)
  })
  it('accuracy thresholds', () => {
    expect([0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 1.2].map(accuracyMarks)).toEqual([3, 2, 2, 1, 1, 0, 0])
  })
  it('end states incl. overshoot', () => {
    const t = { ...makeTitration('FAS', 2), trueTitreMl: 10 }
    expect(titrationEndState(t, 5)).toBe('none'); expect(titrationEndState(t, 10.1)).toBe('permanent'); expect(titrationEndState(t, 12)).toBe('deep')
  })
  it('molarity from titre', () => { expect(molarityFromTitre('FAS', 10)).toBeCloseTo(0.02, 9); expect(molarityFromTitre('OXALIC', 10)).toBeCloseTo(0.04, 9) })
})

describe('grade titration', () => {
  it('perfect record scores full 10', () => {
    const t = makeTitration('FAS', 5); const rec = perfectRecord(t)
    const s = gradeTitration(rec, t, goodLog()); expect(s.total).toBe(10); expect(s.max).toBe(10)
  })
  it('garbage numbers give reasons not NaN', () => {
    const t = makeTitration('FAS', 5)
    const rec: TitrationRecord = { readings: [{ initial: 'x', final: '' }], concordant: '??', formula: '', substitution: '', molarity: 'abc', unit: '' }
    const s = gradeTitration(rec, t, new EventLog()); expect(Number.isFinite(s.total)).toBe(true); expect(s.rows.every(r => r.reason.length > 0)).toBe(true)
  })
  it('overshoot gives accuracy 0', () => {
    const t = makeTitration('FAS', 5); const rec = { ...perfectRecord(t), concordant: String(t.trueTitreMl + 3) }
    expect(gradeTitration(rec, t, goodLog()).rows.find(r => r.id === 'accuracy')!.earned).toBe(0)
  })
  it('oxalic without heat loses performing mark', () => {
    const t = makeTitration('OXALIC', 5); const rec = perfectRecord(t)
    const withHeat = gradeTitration(rec, t, goodLog('OXALIC')).rows.find(r => r.id === 'performing')!.earned
    const noHeat = gradeTitration(rec, t, goodLog('FAS')).rows.find(r => r.id === 'performing')!.earned
    expect(withHeat).toBe(3); expect(noHeat).toBeLessThan(3)
  })
})
