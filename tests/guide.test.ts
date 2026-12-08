import { describe, it, expect } from 'vitest'
import { EventLog } from '../src/core/eventLog'
import { SALTS } from '../src/data/salts'
import { performTest, identifyBySystematicPath } from '../src/chem/salt/flow'
import { TEST_IDS } from '../src/chem/salt/tests'
import { saltStep, physicsStep, titrationStep, type SaltTest, type TitrationState } from '../src/guide/coach'
import { VIVA } from '../src/guide/viva'
import { PHYSICS } from '../src/physics/registry'
import { gradePhysics, perfectPhysRecord } from '../src/physics/grade'
import { makeTitration, perfectRecord } from '../src/chem/titration/model'
import { EMPTY_TITRATION } from '../src/ui/RecordBook'

const tests: SaltTest[] = TEST_IDS.map(id => ({ id, label: id, needs: [] }))
const blank = { prelim: [], anion: '', cation: '', anionGroup: '', cationGroup: '', anionConfirm: '', cationConfirm: '' }

describe('guide', () => {
  it.each(SALTS.map(s => [s.id, s] as const))('salt %s: following it runs the systematic path and ends at the record', (_i, salt) => {
    const log = new EventLog()
    for (let n = 0; n < 40; n++) {
      const step = saltStep(salt, tests, [], log, blank)
      if (step.action === 'Record') break
      if (step.action === 'Look at the salt') log.push('prelim.look'); else performTest(salt, step.action as never, log)
    }
    expect(saltStep(salt, tests, [], log, blank).action).toBe('Record')
    for (const e of identifyBySystematicPath(salt).log.all()) expect(log.has('test', x => x.data?.id === e.data?.id)).toBe(true)
  })
  it.each(PHYSICS.map(e => [e.id, e] as const))('%s: a finished record ends at Check marks with no false warning', (_i, e) => {
    const truth = e.simulate(5); const log = new EventLog(); const rec = perfectPhysRecord(e, truth, log)
    const taken = new Set(e.setting.values.map((_, i) => i))
    expect(physicsStep(e, truth, { placed: e.required, idx: 0, taken, rec })).toMatchObject({ action: 'Check marks' })
    expect(gradePhysics(e, rec, truth, log).total).toBe(20)
    expect(VIVA[e.id].length).toBeGreaterThanOrEqual(3)
  })
  it('warns about a misread row without giving the value away', () => {
    const e = PHYSICS[0]; const truth = e.simulate(5); const rec = perfectPhysRecord(e, truth, new EventLog())
    const bad = { ...rec, rows: rec.rows.map((r, i) => (i === 1 ? { ...r, V: '99' } : r)) }
    const step = physicsStep(e, truth, { placed: e.required, idx: 0, taken: new Set([0, 1]), rec: bad })
    expect(step).toMatchObject({ warn: true }); expect(step.text).toContain('Row 2'); expect(step.text).not.toContain(rec.rows[1].V)
  })
  it('titration: warns on overshoot and finishes after two written trials', () => {
    const truth = makeTitration('FAS', 5)
    const st: TitrationState = { placed: ['burette-stand', 'funnel', 'kmno4', 'flask', 'tile', 'pipette', 'std', 'h2so4'], rinsedB: true, filled: true, funnelOn: false, airGap: false, pipRinsed: true, fas: true, acid: true, temp: 26, r0: 0, r: truth.trueTitreMl + 2, trial: 0 }
    expect(titrationStep(truth, st, EMPTY_TITRATION)).toMatchObject({ warn: true, action: 'Next trial' })
    expect(titrationStep(truth, { ...st, r: truth.trueTitreMl + 0.05 }, perfectRecord(truth))).toMatchObject({ action: 'Check marks' })
  })
})
