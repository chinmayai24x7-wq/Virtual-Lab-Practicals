/** Property tests: random free mixing of shelf reagents must stay physical (no NaN, charge and mass conserved). */
import { describe, expect, it } from 'vitest'
import { createChemWorld, type ChemWorld, type Observation } from '../../../src/sim/chem'
import { inspect } from '../../../src/sim/chem/debug'
import { COMP_IDS, COMP_Z, CI, type CompId } from '../../../src/sim/chem/species'
import { FORMULAS, findRecipe, formulaMass, solutionContents } from '../../../src/sim/chem/reagents'
import { R } from './procedures'

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
// elements with no redox chemistry in the engine (sulphate is reduced by hot conc. acid reactions, so it is not listed)
const CONSERVED: CompId[] = ['Na', 'K', 'Li', 'Ba', 'Sr', 'Ca', 'Mg', 'Zn', 'Al', 'Pb', 'Hg', 'PO4']

function deepFinite(x: unknown): boolean {
  if (typeof x === 'number') return Number.isFinite(x)
  if (x && typeof x === 'object') return Object.values(x).every(deepFinite)
  return true
}
function expected(rid: string, amt: { mL?: number; g?: number }): Partial<Record<CompId, number>> {
  const r = findRecipe(rid)!; const out: Partial<Record<CompId, number>> = {}
  if (r.kind === 'solid') { const info = FORMULAS[r.formula!]; const mol = amt.g! / formulaMass(r.formula!); for (const [k, n] of Object.entries(info.comp)) out[k as CompId] = (n as number) * mol }
  else { const c = solutionContents(r, amt.mL!); c.tot.forEach((n, j) => { if (n) out[COMP_IDS[j]] = n }) }
  return out
}

describe('random free mixing', () => {
  const shelf = createChemWorld().shelf().filter(s => s.kind !== 'unknown').map(s => s.id)
  for (const n of [2, 3]) it(`random ${n}-reagent mixtures stay physical`, () => {
    const rand = rng(1234 + n)
    const w = createChemWorld(); const I = inspect(w)
    const trials = n === 2 ? 120 : 80
    for (let k = 0; k < trials; k++) {
      const t = w.createVessel('boiling-tube').id
      const want: Partial<Record<CompId, number>> = {}
      for (let i = 0; i < n; i++) {
        const rid = shelf[Math.floor(rand() * shelf.length)]
        const solid = findRecipe(rid)!.kind === 'solid'
        const amt = solid ? { g: 0.05 + rand() * 0.15 } : { mL: 0.5 + rand() * 3 }
        w.add(t, rid, amt as never); w.shake(t)
        for (const [c, v] of Object.entries(expected(rid, amt))) want[c as CompId] = (want[c as CompId] ?? 0) + v!
        if (rand() < 0.3) { w.setHeat(t, 40); w.step(5); w.setHeat(t, 0) } else w.step(2)
      }
      const o = w.observe(t)
      expect(deepFinite(o), JSON.stringify(o)).toBe(true)
      const tot = I.totals(t)
      let q = 0, s = 0
      for (const [c, v] of Object.entries(tot)) { const z = COMP_Z[CI[c as CompId]]; q += z * v; s += Math.abs(z * v) }
      expect(Math.abs(q)).toBeLessThanOrEqual(1e-9 + 1e-8 * s)
      for (const c of CONSERVED) if (want[c]) expect(Math.abs((tot[c] ?? 0) - want[c]!), c).toBeLessThanOrEqual(1e-9 + 1e-6 * want[c]!)
      w.empty(t)
    }
    expect(I.stats.fail / I.stats.solves).toBeLessThan(0.01)
  }, 120000)
})

/** Is there anything a student would notice? Compare the mixture with each part observed on its own. */
function noticeable(w: ChemWorld, parts: [string, { mL: number } | { g: number }][], warm = false): boolean {
  const alone: Observation[] = parts.map(([rid, a]) => { const t = w.createVessel('test-tube').id; w.add(t, rid, a); w.step(1); return w.observe(t) })
  const t = w.createVessel('test-tube').id
  for (const [rid, a] of parts) w.add(t, rid, a)
  w.shake(t); if (warm) { w.setHeat(t, 40); w.step(20) } else w.step(2)
  const o = w.observe(t)
  const vol = alone.reduce((s, x) => s + Math.max(x.volume_mL, 0.01), 0)
  const mix = { r: 0, g: 0, b: 0 }
  // expected colour if nothing happened: Beer-Lambert of the diluted parts (absorbances add, scaled by dilution)
  for (const k of ['r', 'g', 'b'] as const) mix[k] = 10 ** -alone.reduce((s, x) => s + (-Math.log10(Math.max(x.solution.color[k], 1e-6))) * Math.max(x.volume_mL, 0.01) / vol, 0)
  const dc = Math.max(...(['r', 'g', 'b'] as const).map(k => Math.abs(o.solution.color[k] - mix[k])))
  const hadPpt = alone.some(x => x.precipitate && x.volume_mL > 0)
  const newPpt = !!o.precipitate && !hadPpt
  const lostPpt = !o.precipitate && hadPpt
  const gasNew = !!o.gas && !alone.some(x => x.gas) && (o.gas.bubbleRate > 0.2 || !!o.gas.odour || o.gas.color.a > 0.1)
  const dT = Math.abs(o.temperatureC - 25) > 4 && !warm
  return newPpt || lostPpt || gasNew || dc > 0.12 || dT
}

describe('known reactions are visible, inert mixtures are not', () => {
  const pairs: [string, [string, { mL: number } | { g: number }][], boolean?][] = [
    ['AgNO3 + NaCl', [[R.AgNO3, { mL: 1 }], ['reagent:NaCl(aq,1M)', { mL: 1 }]]],
    ['AgNO3 + KI', [[R.AgNO3, { mL: 1 }], ['reagent:KI(aq,0.5M)', { mL: 1 }]]],
    ['AgNO3 + K2CrO4', [[R.AgNO3, { mL: 1 }], [R.K2CrO4, { mL: 1 }]]],
    ['AgNO3 + Na2HPO4', [[R.AgNO3, { mL: 1 }], [R.Na2HPO4, { mL: 1 }]]],
    ['AgNO3 + NaOH', [[R.AgNO3, { mL: 1 }], [R.NaOH, { mL: 1 }]]],
    ['BaCl2 + dil H2SO4', [[R.BaCl2, { mL: 1 }], [R.dilH2SO4, { mL: 1 }]]],
    ['BaCl2 + K2CrO4', [[R.BaCl2, { mL: 1 }], [R.K2CrO4, { mL: 1 }]]],
    ['BaCl2 + Na2CO3', [[R.BaCl2, { mL: 1 }], ['reagent:Na2CO3(aq,1M)', { mL: 1 }]]],
    ['BaCl2 + (NH4)2SO4', [[R.BaCl2, { mL: 1 }], [R.NH4SO4, { mL: 1 }]]],
    ['lead acetate + KI', [['reagent:Pb(CH3COO)2(aq,0.25M)', { mL: 1 }], ['reagent:KI(aq,0.5M)', { mL: 1 }]]],
    ['lead acetate + H2S', [['reagent:Pb(CH3COO)2(aq,0.25M)', { mL: 1 }], [R.H2S, { mL: 1 }]]],
    ['lead acetate + K2CrO4', [['reagent:Pb(CH3COO)2(aq,0.25M)', { mL: 1 }], [R.K2CrO4, { mL: 1 }]]],
    ['CuSO4 + NaOH', [['reagent:CuSO4(aq,0.5M)', { mL: 1 }], [R.NaOH, { mL: 1 }]]],
    ['CuSO4 + conc NH3', [['reagent:CuSO4(aq,0.5M)', { mL: 0.5 }], ['reagent:NH3(aq,14.8M)', { mL: 2 }]]],
    ['CuSO4 + H2S', [['reagent:CuSO4(aq,0.5M)', { mL: 1 }], [R.H2S, { mL: 1 }]]],
    ['KMnO4 + acidified FeSO4', [[R.KMnO4, { mL: 1 }], [R.FeSO4, { mL: 1 }]]],
    ['Na2CO3 + dil HCl', [['reagent:Na2CO3(aq,1M)', { mL: 1 }], [R.dilHCl, { mL: 2 }]]],
    ['phenolphthalein + NaOH', [['indicator:phenolphthalein', { mL: 0.1 }], [R.NaOH, { mL: 2 }]]],
    ['methyl orange + HCl', [['indicator:methyl-orange', { mL: 0.1 }], [R.dilHCl, { mL: 2 }]]],
    ['lime water + Na2CO3', [['reagent:Ca(OH)2(aq,0.02M)', { mL: 2 }], ['reagent:Na2CO3(aq,1M)', { mL: 1 }]]],
    ['lime water + ammonium oxalate', [['reagent:Ca(OH)2(aq,0.02M)', { mL: 2 }], [R.NH4Ox, { mL: 1 }]]],
    ['NH4Cl + NaOH (smell)', [['reagent:NH4Cl(aq,2M)', { mL: 1 }], [R.NaOH, { mL: 2 }]], true],
    ["Nessler + NH4Cl", [[R.Nessler, { mL: 0.1 }], ['reagent:NH4Cl(aq,2M)', { mL: 1 }]]],
    ['FeSO4 + NaOH', [[R.FeSO4, { mL: 1 }], [R.NaOH, { mL: 2 }]]],
    ['conc H2SO4 + water (heat)', [[R.water, { mL: 3 }], [R.concH2SO4, { mL: 1 }]]],
    ['Cu + conc HNO3', [[R.Cu, { g: 0.2 }], [R.concHNO3, { mL: 1 }]]],
    ['KI + KMnO4 + H2SO4', [['reagent:KI(aq,0.5M)', { mL: 1 }], [R.dilH2SO4, { mL: 1 }], [R.KMnO4, { mL: 0.5 }]]],
    ['CaCO3 + HCl', [['solid:CaCO3', { g: 0.1 }], [R.dilHCl, { mL: 2 }]]],
    ['MgSO4 + NH3 + Na2HPO4', [['solid:MgSO4', { g: 0.1 }], ['reagent:NH3(aq,2M)', { mL: 2 }], [R.Na2HPO4, { mL: 1 }]]],
  ]
  for (const [name, parts, warm] of pairs) it(`${name}: visible change`, () => { expect(noticeable(createChemWorld(), parts, warm)).toBe(true) })
  const inert: [string, [string, { mL: number } | { g: number }][]][] = [
    ['NaCl + water', [['reagent:NaCl(aq,1M)', { mL: 1 }], [R.water, { mL: 1 }]]],
    ['NaCl + KNO3', [['reagent:NaCl(aq,1M)', { mL: 1 }], ['reagent:KNO3(aq,0.5M)', { mL: 1 }]]],
    ['BaCl2 + NaCl', [[R.BaCl2, { mL: 1 }], ['reagent:NaCl(aq,1M)', { mL: 1 }]]],
    ['KI + NaCl', [['reagent:KI(aq,0.5M)', { mL: 1 }], ['reagent:NaCl(aq,1M)', { mL: 1 }]]],
    ['MgSO4 + dil HCl', [['solid:MgSO4', { g: 0.1 }], [R.dilHCl, { mL: 2 }]]],
    ['ZnSO4 + NH4Cl solution', [['reagent:ZnSO4(aq,0.1M)', { mL: 1 }], ['reagent:NH4Cl(aq,2M)', { mL: 1 }]]],
  ]
  for (const [name, parts] of inert) it(`${name}: no visible change`, () => { expect(noticeable(createChemWorld(), parts)).toBe(false) })
})
