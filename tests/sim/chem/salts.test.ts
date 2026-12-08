/** Every salt in src/data/salts.ts through every KSEAB test in src/chem/salt/tests.ts: engine vs v1 expectation. */
import { describe, expect, it } from 'vitest'
import { SALTS } from '../../../src/data/salts'
import { TEST_IDS, runTest } from '../../../src/chem/salt/tests'
import { SALT_REAGENTS } from '../../../src/sim/chem/reagents'
import { isFlesh, isPaleYellow, isWhite, perform } from './procedures'

describe('v1 salt-analysis results from the free engine', () => {
  for (const salt of SALTS) {
    it(`${salt.formula}: all ${TEST_IDS.length} tests agree with v1`, () => {
      const wrong: string[] = []
      for (const id of TEST_IDS) {
        const got = perform(id, SALT_REAGENTS[salt.id])
        const exp = runTest(salt, id).positive
        if (got.positive !== exp) wrong.push(`${id}: expected ${exp}, engine ${got.positive}`)
      }
      expect(wrong).toEqual([])
    }, 60000)
  }
})

describe('characteristic observations (cues) match the manual', () => {
  it('chloride: conc H2SO4 gives a colourless gas fuming with an NH3 rod; AgNO3 gives curdy white ppt soluble in NH4OH', () => {
    const g = perform('anion.concH2SO4', 'solid:NH4Cl')
    expect(g.extra!.rodFumes).toBe(true); expect(g.extra!.brown).toBe(false)
    const a = perform('anion.agno3', 'solid:BaCl2')
    expect(a.extra!.white).toBe(true); expect(a.extra!.texture).toBe('curdy'); expect(a.extra!.dissolved).toBe(true)
  })
  it('bromide: conc H2SO4 gives reddish-brown gas / brown solution; AgNO3 pale yellow, only sparingly soluble', () => {
    expect(perform('anion.concH2SO4', 'solid:NH4Br').extra!.brown).toBe(true)
    const a = perform('anion.agno3', 'solid:NH4Br')
    expect(a.extra!.paleYellow).toBe(true); expect(a.extra!.dissolved).toBe(false)
  })
  it('ammonium: pungent smell on boiling with NaOH', () => { expect(perform('cation.naoh.boil', 'solid:NH4Cl').extra!.odour).toBe('pungent') })
  it('group IV: Zn gives white, Mn flesh-coloured sulphide', () => {
    expect(isWhite(perform('cation.g4.h2s', 'solid:ZnSO4').obs.precipitate!.color)).toBe(true)
    expect(isFlesh(perform('cation.g4.h2s', 'solid:MnSO4').obs.precipitate!.color)).toBe(true)
  })
  it('aluminium hydroxide is gelatinous', () => { expect(perform('cation.g3.nh4oh', 'solid:Al2(SO4)3').obs.precipitate!.texture).toBe('gelatinous') })
  it('Mn(OH)2 browns in air', () => { expect(perform('cation.naoh.drops', 'solid:MnSO4').extra!.browned).toBe(true) })
  it('flame colours: Ba apple green, Sr crimson, Ca brick red, others none', () => {
    expect(perform('cation.flame', 'solid:BaCl2').note).toBe('apple green')
    expect(perform('cation.flame', 'solid:Sr(NO3)2').note).toBe('crimson red')
    expect(perform('cation.flame', 'solid:CaCO3').note).toBe('brick red')
    expect(perform('cation.flame', 'solid:MgSO4').note).toBe('none')
  })
  it('AgBr colour differs from AgCl', () => { expect(isPaleYellow(perform('anion.agno3', 'solid:NH4Br').extra!.colour as never)).toBe(true) })
})
