import { describe, expect, it } from 'vitest'
import { NOT_MODELLED, createChemWorld } from '../../../src/sim/chem'
import { inspect } from '../../../src/sim/chem/debug'
import { R } from './procedures'

const NEEDED = ['reagent:HCl(aq,2M)', 'reagent:HCl(aq,11.6M)', 'reagent:H2SO4(aq,1M)', 'reagent:H2SO4(aq,18.4M)', 'reagent:HNO3(aq,2M)', 'reagent:NaOH(aq,2M)', 'reagent:NH3(aq,2M)',
  'solid:NH4Cl', 'reagent:(NH4)2CO3(aq,1M)', 'reagent:(NH4)2SO4(aq,1M)', 'reagent:(NH4)2C2O4(aq,0.25M)', 'reagent:Na2CO3(aq,1M)', 'reagent:BaCl2(aq,0.25M)', 'reagent:AgNO3(aq,0.1M)',
  'reagent:K2CrO4(aq,0.25M)', 'reagent:Pb(CH3COO)2(aq,0.25M)', 'reagent:KI(aq,0.5M)', 'reagent:FeSO4(aq,0.5M)', 'reagent:KMnO4(aq,0.02M)', 'reagent:(NH4)2Fe(SO4)2(aq,0.1M)',
  'reagent:H2C2O4(aq,0.1M)', 'reagent:Na2HPO4(aq,0.5M)', 'reagent:Nessler', 'reagent:Ca(OH)2(aq,0.02M)', 'solid:Cu', 'reagent:H2O(l)', 'indicator:phenolphthalein', 'indicator:methyl-orange', 'indicator:litmus']

describe('API', () => {
  it('shelf has the KSEAB reagents and the 13 salts with honest labels', () => {
    const ids = createChemWorld().shelf().map(s => s.id)
    for (const id of NEEDED) expect(ids).toContain(id)
    expect(ids.filter(i => i.startsWith('solid:')).length).toBeGreaterThanOrEqual(14)
  })
  it('exam unknowns have generic labels, hidden identity and a hidden molarity', () => {
    const w = createChemWorld(); w.setUnknown(42)
    const u = w.shelf().filter(s => s.kind === 'unknown')
    expect(u.map(s => s.label)).toContain('Salt A')
    for (const s of u) expect(s.label).not.toMatch(/sulphate|chloride|carbonate|nitrate|bromide|ammonium|barium|zinc/i)
    const t = w.createVessel('test-tube').id; w.add(t, 'unknown:salt-A', { g: 0.1 }); w.add(t, R.water, { mL: 5 })
    expect(Number.isFinite(w.observe(t).volume_mL)).toBe(true)
    const a = createChemWorld(); a.setUnknown(7); const b = createChemWorld(); b.setUnknown(7)
    expect(JSON.stringify(a.snapshot())).toBe(JSON.stringify(b.snapshot()))   // deterministic
  })
  it('observe() is sensory only: no formulas or names of substances', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, 'solid:NH4Cl', { g: 0.2 }); w.add(t, R.NaOH, { mL: 3 }); w.setHeat(t, 40); w.step(30)
    const s = JSON.stringify(w.observe(t))
    expect(s).not.toMatch(/NH3|ammon|Cl|chlor|Na|sodium|"[A-Z][a-z]?\d/)
  })
  it('explain() names what formed and why (for the debrief)', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, R.AgNO3, { mL: 1 }); w.add(t, 'reagent:NaCl(aq,1M)', { mL: 1 })
    const e = w.explain(t).join('\n'); expect(e).toMatch(/AgCl/); expect(e).toMatch(/solubility product/)
    const k = w.createVessel('conical-flask').id; w.add(k, R.FAS, { mL: 10 }); w.add(k, R.dilH2SO4, { mL: 5 }); w.add(k, R.KMnO4, { mL: 2 }); w.step(1)
    expect(w.explain(k).join('\n')).toMatch(/MnO4- \+ 5Fe2\+/)
  })
  it('snapshot / restore reproduces the state exactly', () => {
    const w = createChemWorld(); const t = w.createVessel('test-tube').id
    w.add(t, 'solid:MnSO4', { g: 0.1 }); w.add(t, R.water, { mL: 3 }); w.add(t, R.NaOH, { drops: 3 }); w.step(5)
    const snap = JSON.parse(JSON.stringify(w.snapshot()))
    w.step(30); const after = JSON.stringify(w.observe(t))
    const w2 = createChemWorld(); w2.restore(snap); w2.step(30)
    expect(JSON.stringify(w2.observe(t))).toBe(after)
  })
  it('NOT_MODELLED is an honest non-empty list', () => { expect(NOT_MODELLED.length).toBeGreaterThan(5); for (const s of NOT_MODELLED) expect(typeof s).toBe('string') })
  it('filter keeps the precipitate behind', () => {
    const w = createChemWorld(); const a = w.createVessel('test-tube').id, b = w.createVessel('test-tube').id
    w.add(a, R.BaCl2, { mL: 2 }); w.add(a, R.dilH2SO4, { mL: 2 }); w.filter(a, b)
    expect(w.observe(b).precipitate).toBeUndefined(); expect(w.observe(a).precipitate).toBeDefined()
    expect(inspect(w).solidsMol(a).BaSO4).toBeGreaterThan(4e-4)
  })
})
