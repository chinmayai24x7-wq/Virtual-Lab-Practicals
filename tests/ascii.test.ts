import { describe, it, expect } from 'vitest'
import { PHYSICS } from '../src/physics/registry'
import { gradePhysics, perfectPhysRecord } from '../src/physics/grade'
import { EventLog } from '../src/core/eventLog'
import { SALTS } from '../src/data/salts'
import { identifyBySystematicPath } from '../src/chem/salt/flow'
import { gradeSalt } from '../src/chem/salt/grader'
import { gradeTitration } from '../src/chem/titration/grader'
import { makeTitration, perfectRecord } from '../src/chem/titration/model'

const ascii = (s: string) => s.replace(/−/g, '-').replace(/×/g, '*').replace(/π/g, 'pi ').replace(/√/g, 'sqrt').replace(/μ/g, 'mu').replace(/θ/g, 'theta').replace(/′/g, "'").replace(/²/g, '^2')
describe('keyboard ASCII formulas earn full formula marks', () => {
  it.each(PHYSICS.map(e => [e.id, e] as const))('%s', (_id, e) => {
    const t = e.simulate(5); const log = new EventLog(); const rec = perfectPhysRecord(e, t, log)
    rec.formula = ascii(rec.formula)
    expect(gradePhysics(e, rec, t, log).rows.find(r => r.id === 'formula')!.earned).toBe(2)
  })
  it('titration formula in plain text', () => {
    const t = makeTitration('FAS', 3); const rec = { ...perfectRecord(t), formula: 'a1 M1 V1 = a2 M2 V2' }
    const log = new EventLog(); for (const k of ['burette.rinse', 'pipette.rinse', 'burette.airgap.removed', 'flask.acid.added', 'titrate.add']) log.push(k)
    expect(gradeTitration(rec, t, log).total).toBe(10)
  })
})
describe('salt confirmatory text from any listed test', () => {
  it('Ba: "yellow precipitate" alone earns both confirmatory marks', () => {
    const s = SALTS.find(x => x.id === 'BaCl2')!; const { log } = identifyBySystematicPath(s)
    const sheet = gradeSalt({ prelim: ['White', 'Soluble'], anion: 'chloride', cation: 'barium', anionGroup: 'II', cationGroup: 'V', anionConfirm: 'curdy white precipitate', cationConfirm: 'yellow precipitate' }, s, log)
    expect(sheet.rows.find(r => r.id === 'cation.confirm')!.earned).toBe(2); expect(sheet.total).toBe(10)
  })
})
