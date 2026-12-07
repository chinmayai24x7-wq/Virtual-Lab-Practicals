import type { AnionId, CationId, Salt } from '../../data/salts'
import { EventLog } from '../../core/eventLog'
import { runTest, type Observation, type TestId } from './tests'

export const ANION_GROUP: Record<AnionId, number> = { CO3: 1, Cl: 2, Br: 2, NO3: 2, SO4: 3 }
export const CATION_GROUP: Record<CationId, number> = { NH4: 0, Al: 3, Zn: 4, Mn: 4, Ba: 5, Sr: 5, Ca: 5, Mg: 6 }
/** Group-detecting tests in the manual's order. */
export const ANION_GROUP_TESTS: Record<number, TestId[]> = { 1: ['anion.dilH2SO4'], 2: ['anion.concH2SO4', 'anion.cu'], 3: ['anion.bacl2'] }
export const CATION_GROUP_TESTS: Record<number, TestId[]> = { 0: ['cation.naoh.boil'], 1: ['cation.g1.hcl'], 2: ['cation.g2.h2s'], 3: ['cation.g3.nh4oh'], 4: ['cation.g4.h2s'], 5: ['cation.g5.carbonate'], 6: ['cation.g6.phosphate'] }
export const ANION_CONFIRM: Record<AnionId, TestId[]> = { CO3: ['anion.limewater'], Cl: ['anion.agno3'], Br: ['anion.agno3'], NO3: ['anion.brownring'], SO4: ['anion.bacl2'] }
export const CATION_CONFIRM: Record<CationId, TestId[]> = { NH4: ['cation.nessler'], Al: ['cation.naoh.drops', 'cation.nh4cl.reppt'], Zn: ['cation.naoh.drops'], Mn: ['cation.naoh.drops'], Ba: ['cation.chromate', 'cation.flame'], Sr: ['cation.nh4so4', 'cation.flame'], Ca: ['cation.oxalate', 'cation.flame'], Mg: ['cation.g6.phosphate'] }

/** Run a test and record it in the log (this is what UI actions call). */
export function performTest(salt: Salt, id: TestId, log: EventLog): Observation {
  const o = runTest(salt, id); log.push('test', { id, positive: o.positive }); return o
}

/** Follow the manual's systematic path; returns what the path concludes. Used by tests and the practice hint engine. */
export function identifyBySystematicPath(salt: Salt, log = new EventLog()): { anion: AnionId | null; cation: CationId | null; log: EventLog } {
  const p = (id: TestId) => performTest(salt, id, log).positive
  let anion: AnionId | null = null
  if (p('anion.dilH2SO4')) { p('anion.limewater'); anion = 'CO3' }
  else {
    const gas = performTest(salt, 'anion.concH2SO4', log)
    if (gas.cue.gas === 'colourless') { if (p('anion.agno3')) anion = 'Cl' }
    else if (gas.cue.gas === 'reddish-brown') { if (p('anion.agno3')) anion = 'Br' }
    else if (p('anion.cu')) { p('anion.brownring'); anion = 'NO3' }
    else if (p('anion.bacl2')) anion = 'SO4'
  }
  let cation: CationId | null = null
  if (p('cation.naoh.boil')) { p('cation.nessler'); cation = 'NH4' }
  else {
    p(salt.soluble ? 'cation.os.water' : 'cation.os.dilHCl')
    if (!p('cation.g1.hcl') && !p('cation.g2.h2s')) {
      if (p('cation.g3.nh4oh')) { p('cation.naoh.drops'); p('cation.naoh.excess'); p('cation.nh4cl.reppt'); cation = 'Al' }
      else if (p('cation.g4.h2s')) { const o = performTest(salt, 'cation.naoh.drops', log); cation = o.cue.ppt === 'brown' ? 'Mn' : 'Zn' }
      else if (p('cation.g5.carbonate')) {
        if (p('cation.chromate')) { p('cation.flame'); cation = 'Ba' }
        else if (p('cation.nh4so4')) { p('cation.flame'); cation = 'Sr' }
        else if (p('cation.oxalate')) { p('cation.flame'); cation = 'Ca' }
      } else if (p('cation.g6.phosphate')) cation = 'Mg'
    }
  }
  return { anion, cation, log }
}
