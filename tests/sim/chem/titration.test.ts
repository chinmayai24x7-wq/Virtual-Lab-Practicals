import { describe, expect, it } from 'vitest'
import { createChemWorld, type ChemWorld } from '../../../src/sim/chem'
import { R, isPink } from './procedures'

/** Titrate: fast addition to `fastTo` mL, then drop by drop with swirling until a pink colour lasts 30 s. */
function titrate(w: ChemWorld, flask: string, burette: string, fastTo: number, opts: { wait?: number; keepHot?: number } = {}): number {
  let added = 0
  const keep = () => { if (opts.keepHot) w.setHeat(flask, w.observe(flask).temperatureC < opts.keepHot ? 15 : 0) }
  while (added < fastTo) { w.transfer(burette, flask, { mL: 1 }); added += 1; w.shake(flask); keep(); w.step(opts.wait ?? 5) }
  for (let i = 0; i < 200; i++) {
    w.transfer(burette, flask, { drops: 1 }); added += 0.05; w.shake(flask); keep(); w.step(3)
    if (isPink(w.observe(flask).solution.color)) {
      w.setHeat(flask, 0); w.step(30)
      if (isPink(w.observe(flask).solution.color)) return added
    }
  }
  return NaN
}
function setup(w: ChemWorld, standard: string, molarity = 0.02) {
  const flask = w.createVessel('conical-flask').id, burette = w.createVessel('burette').id
  w.add(flask, standard, { mL: 10 }); w.add(flask, R.dilH2SO4, { mL: 10 })
  w.add(burette, `reagent:KMnO4(aq,${molarity}M)`, { mL: 50 })
  return { flask, burette }
}

describe('KMnO4 titrations', () => {
  it('vs 10 mL 0.1 M FAS: permanent pink within 0.1 mL of the stoichiometric volume', () => {
    for (const M of [0.02, 0.0185, 0.0213]) {
      const w = createChemWorld(); const { flask, burette } = setup(w, R.FAS, M)
      const v = titrate(w, flask, burette, 9)
      const vEq = (10 * 0.1) / (5 * M)
      expect(Math.abs(v - vEq)).toBeLessThanOrEqual(0.1 + 1e-9)
    }
  }, 60000)
  it('vs oxalic acid: cold the first permanganate lingers, hot (55 C) it is decolourised quickly', () => {
    const cold = createChemWorld(); const c = setup(cold, R.oxalic)
    cold.transfer(c.burette, c.flask, { mL: 1 }); cold.shake(c.flask); cold.step(20)
    expect(isPink(cold.observe(c.flask).solution.color)).toBe(true)
    const hot = createChemWorld(); const h = setup(hot, R.oxalic)
    hot.setHeat(h.flask, 40); while (hot.observe(h.flask).temperatureC < 55) hot.step(1)
    hot.setHeat(h.flask, 0)
    hot.transfer(h.burette, h.flask, { mL: 1 }); hot.shake(h.flask); hot.step(15)
    expect(isPink(hot.observe(h.flask).solution.color)).toBe(false)
  }, 60000)
  it('vs oxalic acid hot: sharp end point at the stoichiometric volume', () => {
    const w = createChemWorld(); const { flask, burette } = setup(w, R.oxalic)
    w.setHeat(flask, 40); while (w.observe(flask).temperatureC < 55) w.step(1)
    w.setHeat(flask, 0)
    const v = titrate(w, flask, burette, 19, { wait: 8, keepHot: 55 })
    expect(Math.abs(v - 20)).toBeLessThanOrEqual(0.15 + 1e-9)
  }, 60000)
})

describe('acid-base titration with indicators', () => {
  it('0.1 M HCl vs 0.1 M NaOH with phenolphthalein: pink at 10.0 mL', () => {
    const w = createChemWorld()
    const flask = w.createVessel('conical-flask').id, burette = w.createVessel('burette').id
    w.add(flask, 'reagent:HCl(aq,0.1M)', { mL: 10 }); w.add(flask, 'indicator:phenolphthalein', { drops: 2 })
    w.add(burette, 'reagent:NaOH(aq,0.1M)', { mL: 50 })
    let added = 0
    for (; added < 9; added++) { w.transfer(burette, flask, { mL: 1 }) }
    for (let i = 0; i < 60; i++) { w.transfer(burette, flask, { drops: 1 }); added += 0.05; w.shake(flask); if (isPink(w.observe(flask).solution.color)) break }
    expect(Math.abs(added - 10)).toBeLessThanOrEqual(0.1 + 1e-9)
  })
  it('methyl orange is red in acid and yellow in alkali', () => {
    const w = createChemWorld(); const a = w.createVessel('test-tube').id, b = w.createVessel('test-tube').id
    w.add(a, R.dilHCl, { mL: 3 }); w.add(a, 'indicator:methyl-orange', { drops: 1 })
    w.add(b, R.NaOH, { mL: 3 }); w.add(b, 'indicator:methyl-orange', { drops: 1 })
    const ca = w.observe(a).solution.color, cb = w.observe(b).solution.color
    expect(ca.r - ca.g).toBeGreaterThan(0.3)
    expect(cb.r).toBeGreaterThan(0.8); expect(cb.b).toBeLessThan(cb.g - 0.2)
  })
})
