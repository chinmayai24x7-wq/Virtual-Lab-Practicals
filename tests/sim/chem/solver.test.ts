import { describe, expect, it } from 'vitest'
import { solveEquilibrium } from '../../../src/sim/chem/solver'
import { CI, NC, NSOL, SOL, SPECIES, type CompId } from '../../../src/sim/chem/species'
import { createChemWorld } from '../../../src/sim/chem'
import { inspect } from '../../../src/sim/chem/debug'
import { R, isDeepBlue, isWhite, ppt } from './procedures'

function solve(t: Partial<Record<CompId, number>>, TK = 298.15) {
  const tot = new Float64Array(NC); for (const [k, v] of Object.entries(t)) tot[CI[k as CompId]] = v!
  return solveEquilibrium({ tot, solid: new Float64Array(NSOL), seeded: new Uint8Array(NSOL), TK, boost: 0, guess: new Float64Array(NC).fill(NaN), siShift: 0 })
}

describe('equilibrium solver', () => {
  it('pH of 0.1 M HCl is ~1', () => { const r = solve({ H: 0.1, Cl: 0.1 }); expect(r.ok).toBe(true); expect(-r.logaH).toBeCloseTo(1.1, 1) })
  it('pH of 0.1 M acetic acid is ~2.9', () => { const r = solve({ H: 0.1, Ac: 0.1 }); expect(-r.logaH).toBeGreaterThan(2.8); expect(-r.logaH).toBeLessThan(2.95) })
  it('pH of an acetate buffer is near pKa (4.76, minus the activity shift)', () => { const r = solve({ H: 0.1, Ac: 0.2, Na: 0.1 }); expect(-r.logaH).toBeGreaterThan(4.55); expect(-r.logaH).toBeLessThan(4.8) })
  it('pH of 0.1 M NH3 is ~11.1', () => { const r = solve({ NH3: 0.1 }); expect(-r.logaH).toBeGreaterThan(11.0); expect(-r.logaH).toBeLessThan(11.2) })
  it('Kw shifts with temperature (neutral water pH ~6.1-6.3 at 100 C)', () => { const r = solve({ Na: 1e-9, Cl: 1e-9 }, 373.15); expect(-r.logaH).toBeGreaterThan(5.9); expect(-r.logaH).toBeLessThan(6.4) })
  it('AgCl precipitates and redissolves in excess NH3', () => {
    const a = solve({ Ag: 0.002, NO3: 0.002, Na: 0.01, Cl: 0.01 })
    expect(a.solid[SOL.AgCl]).toBeGreaterThan(0.0019)
    const b = solve({ Ag: 0.002, NO3: 0.002, Na: 0.01, Cl: 0.01, NH3: 0.8 })
    expect(b.solid[SOL.AgCl]).toBe(0)
  })
  it('AgBr is only sparingly soluble in the same NH3', () => {
    const b = solve({ Ag: 0.002, NO3: 0.002, Na: 0.1, Br: 0.1, NH3: 0.8 })
    expect(b.solid[SOL.AgBr]).toBeGreaterThan(0.0015)
  })
  it('Al(OH)3 and Zn(OH)2 are amphoteric: precipitate, then dissolve in excess NaOH', () => {
    expect(solve({ Al: 0.02, SO4: 0.03, Na: 0.05, H: -0.05 }).solid[SOL['Al(OH)3']]).toBeGreaterThan(0.01)
    expect(solve({ Al: 0.02, SO4: 0.03, Na: 1, H: -1 }).solid[SOL['Al(OH)3']]).toBe(0)
    expect(solve({ Zn: 0.02, SO4: 0.02, Na: 0.035, H: -0.035 }).solid[SOL['Zn(OH)2']]).toBeGreaterThan(0.01)
    expect(solve({ Zn: 0.02, SO4: 0.02, Na: 1, H: -1 }).solid[SOL['Zn(OH)2']]).toBe(0)
  })
  it('Mg(OH)2 does not dissolve in excess NaOH', () => {
    expect(solve({ Mg: 0.02, SO4: 0.02, Na: 1, H: -1 }).solid[SOL['Mg(OH)2']]).toBeGreaterThan(0.019)
  })
  it('charge balance holds at the solution (proton condition is equivalent)', () => {
    const r = solve({ Cu: 0.02, SO4: 0.02, NH3: 1 })
    let q = 0, s = 0
    for (let i = 0; i < r.spc.length; i++) { const { z } = SPECIES[i]; q += z * r.spc[i]; s += Math.abs(z) * r.spc[i] }
    expect(Math.abs(q) / s).toBeLessThan(1e-8)
  })
  it('never returns NaN for extreme inputs', () => {
    for (const t of [{ H: 36.8, SO4: 18.4 }, { Na: 5, H: -5 }, { Al: 1e-12, Cl: 3e-12 }, { Hg: 0.004, I: 0.05, K: 0.05, NH3: 0.1, H: -0.1 }, { Fe3: 0.1, Cl: 0.3, SCN: 0.2, K: 0.2 }]) {
      const r = solve(t as never)
      expect(r.ok).toBe(true)
      for (const c of r.spc) expect(Number.isFinite(c)).toBe(true)
    }
  })
})

describe('solver through the world (sensory results)', () => {
  it('Cu2+ with a little NH3 gives a pale blue precipitate, with excess a deep blue solution', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, 'reagent:CuSO4(aq,0.5M)', { mL: 0.5 }); w.add(t, R.water, { mL: 2 }); w.add(t, R.NH3, { drops: 3 }); w.shake(t)
    const o1 = w.observe(t); expect(ppt(o1)).toBe(true); expect(o1.precipitate!.color.b).toBeGreaterThan(o1.precipitate!.color.r)
    w.add(t, R.NH3, { mL: 3 }); w.shake(t)
    const o2 = w.observe(t); expect(ppt(o2)).toBe(false); expect(isDeepBlue(o2.solution.color)).toBe(true)
  })
  it('AgCl: curdy white, dissolves in excess ammonium hydroxide', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, 'reagent:NaCl(aq,1M)', { mL: 1 }); w.add(t, R.water, { mL: 2 }); w.add(t, R.AgNO3, { drops: 3 })
    const o = w.observe(t); expect(o.precipitate?.texture).toBe('curdy'); expect(isWhite(o.precipitate!.color)).toBe(true)
    w.add(t, R.NH3, { mL: 4 }); w.shake(t); expect(ppt(w.observe(t))).toBe(false)
    expect(inspect(w).stats.fail).toBe(0)
  })
})
