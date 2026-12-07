import { describe, it, expect } from 'vitest'
import { SALTS } from '../../src/data/salts'
import { identifyBySystematicPath, performTest } from '../../src/chem/salt/flow'
import { gradeSalt, type SaltRecord } from '../../src/chem/salt/grader'
import { runTest } from '../../src/chem/salt/tests'
import { EventLog } from '../../src/core/eventLog'
import { ANION_NAMES, CATION_NAMES } from '../../src/data/salts'
import { ANION_GROUP, CATION_GROUP } from '../../src/chem/salt/flow'

const fullRecord = (s: (typeof SALTS)[number], log: EventLog): SaltRecord => {
  const a = runTest(s, s.anion === 'CO3' ? 'anion.limewater' : s.anion === 'NO3' ? 'anion.brownring' : s.anion === 'SO4' ? 'anion.bacl2' : 'anion.agno3')
  const cTest = s.cation === 'NH4' ? 'cation.nessler' : s.cation === 'Mg' ? 'cation.g6.phosphate' : s.cation === 'Al' || s.cation === 'Zn' || s.cation === 'Mn' ? 'cation.naoh.drops' : 'cation.flame'
  const c = runTest(s, cTest)
  return { prelim: [s.state, s.colour], anion: ANION_NAMES[s.anion], cation: CATION_NAMES[s.cation], anionGroup: String(ANION_GROUP[s.anion]), cationGroup: String(CATION_GROUP[s.cation]), anionConfirm: a.text, cationConfirm: c.text }
}

describe('salt engine', () => {
  it('has 13 salts', () => expect(SALTS.length).toBe(13))
  it.each(SALTS.map(s => [s.formula, s] as const))('%s identified via the manual path', (_n, s) => {
    const r = identifyBySystematicPath(s); expect(r.anion).toBe(s.anion); expect(r.cation).toBe(s.cation)
  })
  it.each(SALTS.map(s => [s.formula, s] as const))('%s full record scores 10/10', (_n, s) => {
    const { log } = identifyBySystematicPath(s); const sheet = gradeSalt(fullRecord(s, log), s, log)
    expect(sheet.rows.filter(r => r.earned < r.max).map(r => r.id + ':' + r.reason)).toEqual([]); expect(sheet.total).toBe(10)
  })
  it('NH4Cl: dil H2SO4 negative then conc H2SO4 white fumes', () => {
    const s = SALTS.find(x => x.id === 'NH4Cl')!
    expect(runTest(s, 'anion.dilH2SO4').text).toBe('No effervescence.'); expect(runTest(s, 'anion.concH2SO4').text).toMatch(/white fumes/)
  })
  it('Mn: NaOH white turns brown', () => expect(runTest(SALTS.find(x => x.id === 'MnSO4')!, 'cation.naoh.drops').text).toMatch(/turns brown/))
  it('wrong order withholds absence mark with reason', () => {
    const s = SALTS.find(x => x.id === 'MgSO4')!; const log = new EventLog()
    performTest(s, 'anion.bacl2', log); performTest(s, 'cation.g6.phosphate', log)
    const sheet = gradeSalt({ ...fullRecord(s, log) }, s, log); const r = sheet.rows.find(x => x.id === 'absence')!
    expect(r.earned).toBe(0); expect(r.reason).toMatch(/earlier groups/i)
  })
  it('repeating a test is fine', () => { const s = SALTS[0]; const log = new EventLog(); performTest(s, 'anion.dilH2SO4', log); performTest(s, 'anion.dilH2SO4', log); expect(log.count('test')).toBe(2) })
  it('empty record scores 0 with reasons', () => {
    const s = SALTS[0]; const sheet = gradeSalt({ prelim: [], anion: '', cation: '', anionGroup: '', cationGroup: '', anionConfirm: '', cationConfirm: '' }, s, new EventLog())
    expect(sheet.total).toBe(0); expect(sheet.rows.every(r => r.reason.length > 0)).toBe(true)
  })
})
