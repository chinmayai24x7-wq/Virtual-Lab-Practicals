/** Paths that are not plain aqueous mixing: dry solid + conc acid, metals, flames, layering, Nessler, heats. */
import { describe, expect, it } from 'vitest'
import { createChemWorld } from '../../../src/sim/chem'
import { R, gasBrown, isBrown, isReddishBrown, ppt } from './procedures'

const tt = (w: ReturnType<typeof createChemWorld>, k: Parameters<typeof w.createVessel>[0] = 'test-tube') => w.createVessel(k).id

describe('solid + concentrated H2SO4', () => {
  it('a chloride gives colourless fuming HCl (white fumes with an NH3 rod), a sulphate gives nothing', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w)
    w.add(a, 'solid:SrCl2', { g: 0.1 }); w.add(a, R.concH2SO4, { mL: 1 }); w.step(1)
    w.add(b, 'solid:MgSO4', { g: 0.1 }); w.add(b, R.concH2SO4, { mL: 1 }); w.step(1)
    expect(w.insert(a, 'glass-rod-NH3').fumes).toBe(true)
    expect(w.observe(a).gas!.color.a).toBeLessThan(0.05)
    expect(w.observe(b).gas).toBeUndefined()
    expect(w.insert(b, 'glass-rod-NH3').fumes).toBe(false)
  })
  it('the dry salt sits as a powder until liquid is added', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, 'solid:MnSO4', { g: 0.1 })
    const o = w.observe(a); expect(o.volume_mL).toBe(0); expect(o.precipitate!.amount).toBeCloseTo(100, 0)
  })
})

describe('copper with oxidising acids', () => {
  it('Cu + conc HNO3 gives reddish-brown gas and a blue-green solution', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, R.Cu, { g: 0.2 }); w.add(a, R.concHNO3, { mL: 2 }); w.step(2)
    const o = w.observe(a); expect(gasBrown(o)).toBe(true); expect(o.gas!.odour).toBeDefined()
    w.step(60); const o2 = w.observe(a); expect(o2.solution.color.r).toBeLessThan(o2.solution.color.b)
  })
  it('Cu + conc H2SO4: nothing cold, suffocating gas when strongly heated', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, R.Cu, { g: 0.2 }); w.add(a, R.concH2SO4, { mL: 2 }); w.step(10)
    expect(w.observe(a).gas).toBeUndefined()
    w.setHeat(a, 30); for (let i = 0; i < 300 && w.observe(a).temperatureC < 200; i++) w.step(1)
    expect(w.observe(a).gas?.odour).toMatch(/suffocating/)
  })
  it('Cu displaces silver from AgNO3 (grey deposit, blue solution)', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, R.AgNO3, { mL: 3 }); w.add(a, R.Cu, { g: 0.2 }); w.step(120)
    const o = w.observe(a); expect(ppt(o)).toBe(true); expect(o.precipitate!.color.r).toBeLessThan(0.7)
  })
})

describe('flame tests', () => {
  const flame = (salt: string, hcl = true) => { const w = createChemWorld(); const g = tt(w, 'watch-glass'); w.add(g, salt, { g: 0.05 }); if (hcl) w.add(g, R.concHCl, { drops: 1 }); return w.flameTest(g) }
  it('Na yellow, K lilac, Cu blue-green, Ba green, Sr/Li crimson, Ca brick red', () => {
    const na = flame('solid:NaCl'); expect(na.color.r).toBeGreaterThan(0.9); expect(na.color.g).toBeGreaterThan(0.6); expect(na.color.b).toBeLessThan(0.3)
    const k = flame('solid:KCl'); expect(k.color.b).toBeGreaterThan(k.color.g)
    const cu = flame('solid:CuSO4·5H2O'); expect(cu.color.g).toBeGreaterThan(cu.color.r)
    const ba = flame('solid:BaCl2'); expect(ba.color.g).toBeGreaterThan(ba.color.r)
    const sr = flame('solid:SrCl2'); expect(sr.color.r).toBeGreaterThan(0.8); expect(sr.color.g).toBeLessThan(0.2)
    const li = flame('solid:LiCl'); expect(li.color.r).toBeGreaterThan(0.8); expect(li.color.g).toBeLessThan(0.2)
    const ca = flame('solid:CaCO3'); expect(ca.color.r).toBeGreaterThan(0.85); expect(ca.color.g).toBeGreaterThan(0.25); expect(ca.color.g).toBeLessThan(0.6)
  })
  it('no emitting element: the flame stays pale; chloride paste helps volatility', () => {
    expect(flame('solid:ZnSO4').intensity).toBeLessThan(0.05)
    expect(flame('solid:CaCO3', false).persists_s).toBeLessThan(flame('solid:CaCO3', true).persists_s)
  })
  it('can flame-test a shelf reagent directly', () => { expect(createChemWorld().flameTest('solid:BaCl2').intensity).toBeGreaterThan(0.3) })
})

describe('brown ring at an interface', () => {
  it('nitrate + FeSO4 + conc H2SO4 down the side: brown ring; shaking destroys the layers', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, 'reagent:KNO3(aq,0.1M)', { mL: 2 }); w.add(a, R.FeSO4, { mL: 2 }); w.add(a, R.concH2SO4, { mL: 0.5 }, 'along-side'); w.step(20)
    const o = w.observe(a); expect(o.surfaceRing).toBeDefined(); expect(isBrown(o.surfaceRing!.color)).toBe(true)
    w.shake(a); expect(w.observe(a).surfaceRing).toBeUndefined()
  })
  it('poured (not layered) acid gives no ring', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, 'reagent:KNO3(aq,0.1M)', { mL: 2 }); w.add(a, R.FeSO4, { mL: 2 }); w.add(a, R.concH2SO4, { mL: 0.5 }); w.step(20)
    expect(w.observe(a).surfaceRing).toBeUndefined()
  })
})

describe("Nessler's reagent", () => {
  it('reddish-brown precipitate with ammonium, nothing with a sodium salt', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w)
    w.add(a, 'reagent:NH4Cl(aq,2M)', { drops: 4 }); w.add(a, R.water, { mL: 2 }); w.add(a, R.Nessler, { drops: 2 })
    w.add(b, 'reagent:NaCl(aq,1M)', { drops: 4 }); w.add(b, R.water, { mL: 2 }); w.add(b, R.Nessler, { drops: 2 })
    expect(isReddishBrown(w.observe(a).precipitate!.color)).toBe(true)
    expect(ppt(w.observe(b))).toBe(false)
  })
})

describe('heat effects', () => {
  it('conc H2SO4 into water gets hot; NH4Cl dissolving cools; neutralisation warms', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w), c = tt(w)
    w.add(a, R.water, { mL: 5 }); w.add(a, R.concH2SO4, { mL: 1 })
    expect(w.observe(a).temperatureC).toBeGreaterThan(55)
    w.add(b, R.water, { mL: 5 }); w.add(b, R.NH4Cl_s, { g: 1 })
    expect(w.observe(b).temperatureC).toBeLessThan(22)
    w.add(c, R.dilHCl, { mL: 3 }); w.add(c, R.NaOH, { mL: 3 })
    expect(w.observe(c).temperatureC).toBeGreaterThan(30)
  })
  it('water boils at ~100 C and the volume falls while boiling', () => {
    const w = createChemWorld(); const a = tt(w)
    w.add(a, R.water, { mL: 5 }); w.setHeat(a, 50)
    for (let i = 0; i < 200 && !w.observe(a).boiling; i++) w.step(1)
    const o = w.observe(a); expect(o.boiling).toBe(true); expect(o.temperatureC).toBeGreaterThan(99); expect(o.temperatureC).toBeLessThan(101)
    w.step(30); expect(w.observe(a).volume_mL).toBeLessThan(o.volume_mL - 0.3)
  })
})

describe('gas probes', () => {
  it('lime water: milky with CO2, clear otherwise', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w)
    w.add(a, 'solid:CaCO3', { g: 0.2 }); w.add(a, R.dilHCl, { mL: 3 })
    w.add(b, 'solid:NH4Cl', { g: 0.2 }); w.add(b, R.dilHCl, { mL: 3 })
    expect(w.insert(a, 'lime-water').milky).toBe(true); expect(w.insert(b, 'lime-water').milky).toBe(false)
  })
  it('lead acetate paper blackens over H2S water; starch-iodide blue-black over bromine', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w)
    w.add(a, R.H2S, { mL: 3 })
    w.add(b, 'solid:NH4Br', { g: 0.1 }); w.add(b, R.concH2SO4, { mL: 1 }); w.step(2)
    expect(w.insert(a, 'lead-acetate-paper').color!.r).toBeLessThan(0.3)
    expect(w.insert(b, 'moist-starch-iodide').color!.b).toBeGreaterThan(w.insert(b, 'moist-starch-iodide').color!.r)
    expect(w.observe(a).gas?.odour).toBe('rotten-egg')
  })
  it('litmus and pH paper', () => {
    const w = createChemWorld(); const a = tt(w), b = tt(w)
    w.add(a, R.dilHCl, { mL: 2 }); w.add(b, R.NaOH, { mL: 2 })
    expect(w.insert(a, 'litmus-blue').color!.r).toBeGreaterThan(0.7)
    expect(w.insert(b, 'litmus-red').color!.b).toBeGreaterThan(0.7)
    const pa = w.insert(a, 'pH-paper').color!, pb = w.insert(b, 'pH-paper').color!
    expect(pa.r).toBeGreaterThan(pa.b); expect(pb.b).toBeGreaterThan(pb.r)
  })
})
