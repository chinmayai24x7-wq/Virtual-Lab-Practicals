import { describe, expect, it } from 'vitest'
import { createChemWorld } from '../../../src/sim/chem'
import { inspect } from '../../../src/sim/chem/debug'
import { solveEquilibrium } from '../../../src/sim/chem/solver'
import { NC, NSOL } from '../../../src/sim/chem/species'
import { R } from './procedures'

describe('performance', () => {
  it('a test-tube equilibrium (~15+ species, with solids) solves in < 2 ms on average, cold and warm', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, 'solid:MnSO4', { g: 0.1 }); w.add(t, R.water, { mL: 2 }); w.add(t, R.NH4Cl_s, { g: 0.3 }); w.add(t, R.NH3, { mL: 2 }); w.add(t, R.H2S, { mL: 2 }); w.add(t, 'reagent:Na2CO3(aq,1M)', { mL: 0.5 })
    const l = inspect(w).vessel(t).layers[0]; const V = l.vol / 1000
    const tot = l.tot.map(x => x / V), solid = new Float64Array(NSOL)
    const nSpecies = l.spc.filter(c => c > 0).length
    expect(nSpecies).toBeGreaterThanOrEqual(15)
    const cold = () => solveEquilibrium({ tot, solid, seeded: new Uint8Array(NSOL), TK: 298.15, boost: 0, guess: new Float64Array(NC).fill(NaN), siShift: 0 })
    for (let i = 0; i < 20; i++) cold()                          // JIT warm-up
    let t0 = performance.now(); for (let i = 0; i < 200; i++) expect(cold().ok).toBe(true)
    const coldMs = (performance.now() - t0) / 200
    const warmGuess = cold().lnFree
    t0 = performance.now(); for (let i = 0; i < 200; i++) solveEquilibrium({ tot: tot.map(x => x * (1 + 1e-3 * (i % 7))), solid, seeded: new Uint8Array(NSOL), TK: 298.15, boost: 0, guess: warmGuess, siShift: 0 })
    const warmMs = (performance.now() - t0) / 200
    console.log(`species ${nSpecies}, cold ${coldMs.toFixed(3)} ms, warm ${warmMs.toFixed(3)} ms`)
    expect(coldMs).toBeLessThan(2); expect(warmMs).toBeLessThan(2)
  })
  it('stepping a busy bench at 30 fps costs < 2 ms per frame', () => {
    const w = createChemWorld()
    const tubes = Array.from({ length: 6 }, () => w.createVessel('test-tube').id)
    tubes.forEach((t, i) => { w.add(t, 'solid:CaCO3', { g: 0.1 }); w.add(t, R.dilHCl, { mL: 3 }); if (i % 2) w.setHeat(t, 40) })
    for (let i = 0; i < 30; i++) w.step(1 / 30)
    const t0 = performance.now(); for (let i = 0; i < 300; i++) w.step(1 / 30)
    const ms = (performance.now() - t0) / 300
    console.log(`frame ${ms.toFixed(3)} ms for 6 active tubes`)
    expect(ms).toBeLessThan(2)
  })
})
