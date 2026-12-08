import { describe, it, expect } from 'vitest'
import { parseNumber } from '../src/core/units'
import { EventLog } from '../src/core/eventLog'
import { SALTS } from '../src/data/salts'
import { identifyBySystematicPath } from '../src/chem/salt/flow'
import { gradeSalt, type SaltRecord } from '../src/chem/salt/grader'
import { gradeTitration } from '../src/chem/titration/grader'
import { makeTitration, perfectRecord } from '../src/chem/titration/model'
import { PHYSICS, physicsById } from '../src/physics/registry'
import { gradePhysics, perfectPhysRecord } from '../src/physics/grade'

const salt = (id: string) => SALTS.find(s => s.id === id)!
const blank: SaltRecord = { prelim: [], anion: '', cation: '', anionGroup: '', cationGroup: '', anionConfirm: '', cationConfirm: '' }
const earned = (s: { rows: { id: string; earned: number }[] }, id: string) => s.rows.find(r => r.id === id)!.earned

describe('ion formulas', () => {
  const log = identifyBySystematicPath(salt('MgSO4')).log
  const radical = (anion: string, cation: string) => { const s = gradeSalt({ ...blank, anion, cation }, salt('MgSO4'), log); return [earned(s, 'anion.radical'), earned(s, 'cation.radical')] }
  it.each([['SO4^2-', 'Mg2+'], ['SO₄²⁻', 'Mg²⁺'], ['SO4--', 'Mg++'], ['so4 2-', 'Mg+2'], ['Sulphate ion', 'magnesium']])('accepts %s and %s', (a, c) => expect(radical(a, c)).toEqual([1, 1]))
  it('rejects a wrong charge', () => expect(radical('SO4+', 'Mg+')).toEqual([0, 0]))
  it('accepts NH4+', () => { const s = salt('NH4Cl'); const g = gradeSalt({ ...blank, anion: 'Cl-', cation: 'NH4+' }, s, identifyBySystematicPath(s).log); expect([earned(g, 'anion.radical'), earned(g, 'cation.radical')]).toEqual([1, 1]) })
})
describe('numbers', () => {
  it.each([['4,000', 4000], ['1,00,000', 100000], ['10,05', 10.05], ['0,105', 0.105], ['4.5 × 10^-7', 4.5e-7], ['4.5x10⁻⁷ Ω m', 4.5e-7], ['2.0*10^-5 A/div', 2e-5], ['10^-3', 1e-3]])('%s', (s, n) => expect(parseNumber(s)).toBeCloseTo(n, 12))
  it('still rejects nonsense', () => expect(parseNumber('1,2,3')).toBeNull())
})
describe('guessing without doing the experiment', () => {
  it('salt analysis scores nothing with no tests', () => {
    const g = gradeSalt({ ...blank, prelim: ['Crystalline', 'White'], anion: 'sulphate', cation: 'magnesium', anionGroup: 'III', cationGroup: 'VI' }, salt('MgSO4'), new EventLog())
    expect(g.total).toBe(0)
  })
  const t = makeTitration('FAS', 5)
  it('no titration, no table or accuracy marks', () => { const g = gradeTitration(perfectRecord(t), t, new EventLog()); expect([earned(g, 'table'), earned(g, 'accuracy')]).toEqual([0, 0]) })
  it('concordant value must come from the table', () => {
    const log = new EventLog(); log.push('titrate.add')
    const rec = { ...perfectRecord(t), readings: [{ initial: '0', final: '3' }, { initial: '0', final: '4' }] }
    expect(earned(gradeTitration(rec, t, log), 'accuracy')).toBe(0)
  })
  it.each(['mol', 'm', 'g/L'])('titration unit %s is wrong', u => { const log = new EventLog(); log.push('titrate.add'); expect(earned(gradeTitration({ ...perfectRecord(t), unit: u }, t, log), 'answer')).toBe(0) })
  it.each(['M', 'mol L⁻¹', 'mol/dm3', 'mol/L'])('titration unit %s is right', u => { const log = new EventLog(); log.push('titrate.add'); expect(earned(gradeTitration({ ...perfectRecord(t), unit: u }, t, log), 'answer')).toBe(1) })
  it.each(PHYSICS.map(e => [e.id, e] as const))('%s: no readings taken, no readings or accuracy marks', (_i, e) => {
    const truth = e.simulate(3); const rec = perfectPhysRecord(e, truth, new EventLog())
    const log = new EventLog(); for (const id of e.required) log.push('item.placed', { id })
    const g = gradePhysics(e, rec, truth, log)
    expect(earned(g, 'readings')).toBe(0); expect(earned(g, 'result')).toBeLessThan(2)
  })
  it('a list of keywords is not a principle', () => {
    const e = physicsById('P1')!; const truth = e.simulate(3); const log = new EventLog()
    const rec = { ...perfectPhysRecord(e, truth, log), principle: 'proportional voltage temperature ohm' }
    expect(earned(gradePhysics(e, rec, truth, log), 'principle')).toBe(1)
  })
  it.each([['P1', 'kilo ohm m'], ['P2', 'cm'], ['P4', 'kHz'], ['P9', 'metre']])('%s rejects unit %s', (id, u) => {
    const e = physicsById(id)!; const truth = e.simulate(3); const log = new EventLog()
    expect(earned(gradePhysics(e, { ...perfectPhysRecord(e, truth, log), resultUnit: u }, truth, log), 'result')).toBe(1)
  })
  it.each([['P1', 'ohm-metre'], ['P3', 'A div⁻¹'], ['P8', 'ohm per metre'], ['P10', 'ohms'], ['P11', 'degree']])('%s accepts unit %s', (id, u) => {
    const e = physicsById(id)!; const truth = e.simulate(3); const log = new EventLog()
    expect(earned(gradePhysics(e, { ...perfectPhysRecord(e, truth, log), resultUnit: u }, truth, log), 'result')).toBe(2)
  })
})
describe('apparatus is physically possible', () => {
  it('P12: the lens image falls beyond the mirror at every setting', () => {
    const e = physicsById('P12')!
    for (let seed = 1; seed < 400; seed++) { const t = e.simulate(seed); for (const u of e.setting.values) expect((u * t.lensF) / (u - t.lensF) - t.R).toBeGreaterThan(0.02) }
  })
  it.each([['P1', 'V', 10], ['P10', 'th', 50], ['P3', 'th', 40], ['P8', 'V', 5]] as const)('%s needle stays on the %s scale', (id, key, max) => {
    const e = physicsById(id)!
    for (let seed = 1; seed < 400; seed++) { const t = e.simulate(seed); for (const s of e.setting.values) expect(e.measure(t, s, null)[key]).toBeLessThanOrEqual(max) }
  })
})
