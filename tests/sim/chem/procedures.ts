/**
 * Mapping from each v1 KSEAB test id (src/chem/salt/tests.ts) to a sequence of engine actions, and the
 * reading of the resulting sensory observation into the v1 positive/negative result. The engine never
 * sees the test id: it only receives reagents, heat, shaking, filtering and probes.
 */
import type { RGBA } from '../../../src/sim/types'
import { createChemWorld, type ChemWorld, type Observation } from '../../../src/sim/chem'
import type { TestId } from '../../../src/chem/salt/tests'

export type W = ChemWorld
export const R = {
  water: 'reagent:H2O(l)', dilHCl: 'reagent:HCl(aq,2M)', concHCl: 'reagent:HCl(aq,11.6M)', dilH2SO4: 'reagent:H2SO4(aq,1M)', concH2SO4: 'reagent:H2SO4(aq,18.4M)',
  dilHNO3: 'reagent:HNO3(aq,2M)', concHNO3: 'reagent:HNO3(aq,15.8M)', AcOH: 'reagent:CH3COOH(aq,2M)', NaOH: 'reagent:NaOH(aq,2M)', NH3: 'reagent:NH3(aq,2M)',
  NH4Cl_s: 'solid:NH4Cl', NH4CO3: 'reagent:(NH4)2CO3(aq,1M)', NH4SO4: 'reagent:(NH4)2SO4(aq,1M)', NH4Ox: 'reagent:(NH4)2C2O4(aq,0.25M)', BaCl2: 'reagent:BaCl2(aq,0.25M)',
  AgNO3: 'reagent:AgNO3(aq,0.1M)', K2CrO4: 'reagent:K2CrO4(aq,0.25M)', FeSO4: 'reagent:FeSO4(aq,0.5M)', H2S: 'reagent:H2S(aq,0.1M)', Na2HPO4: 'reagent:Na2HPO4(aq,0.5M)',
  Nessler: 'reagent:Nessler', Cu: 'solid:Cu', KMnO4: 'reagent:KMnO4(aq,0.02M)', FAS: 'reagent:(NH4)2Fe(SO4)2(aq,0.1M)', oxalic: 'reagent:H2C2O4(aq,0.1M)',
} as const

// ---------------------------------------------------------------- colour reading (what a student would say)
export const mean = (c: RGBA) => (c.r + c.g + c.b) / 3
export const isWhite = (c: RGBA) => Math.min(c.r, c.g, c.b) > 0.85
export const isYellow = (c: RGBA) => c.r > 0.85 && c.g > 0.65 && c.b < 0.55
export const isPaleYellow = (c: RGBA) => c.r > 0.85 && c.g > 0.8 && c.b < 0.8 && c.b < c.g - 0.1
export const isBrown = (c: RGBA) => c.a > 0.1 && c.r >= c.g && c.g >= c.b - 0.02 && c.r > c.b + 0.05 && c.r < 0.85 && mean(c) < 0.7
export const isReddishBrown = (c: RGBA) => c.r > c.g + 0.2 && c.g > c.b - 0.05 && mean(c) < 0.7
export const isFlesh = (c: RGBA) => c.r > 0.85 && c.g < c.r - 0.1 && c.g > 0.55
/** pink/purple: green is absorbed (permanganate, phenolphthalein), even over a pale yellow Fe3+ tint */
export const isPink = (c: RGBA) => c.g < 0.85 * c.r && c.r > 0.5
export const isDeepBlue = (c: RGBA) => c.b > c.r + 0.3 && c.r < 0.4
export const gasBrown = (o: Observation) => !!o.gas && o.gas.color.a > 0.1 && o.gas.color.b < o.gas.color.r - 0.05
export const ppt = (o: Observation) => !!o.precipitate

// ---------------------------------------------------------------- building blocks
export function tube(w: W, kind: Parameters<W['createVessel']>[0] = 'test-tube') { return w.createVessel(kind).id }

/** Original solution: 0.1 g salt in ~9 mL water; if it does not dissolve, minimum dilute HCl, then boil off CO2. */
export function originalSolution(w: W, salt: string): string {
  const t = tube(w, 'boiling-tube')
  w.add(t, salt, { g: 0.1 }); w.add(t, R.water, { mL: 9 }); w.shake(t); w.step(5)
  let acid = false
  for (let i = 0; i < 20 && ppt(w.observe(t)); i++) { w.add(t, R.dilHCl, { mL: 0.2 }); w.shake(t); w.step(5); acid = true }
  if (acid) {
    w.add(t, R.dilHCl, { mL: 0.2 })
    w.setHeat(t, 60); for (let i = 0; i < 200 && !w.observe(t).boiling; i++) w.step(1)
    w.step(30); w.setHeat(t, 0); w.step(600)
  }
  return t
}
export function portion(w: W, os: string, mL: number) { const t = tube(w); w.transfer(os, t, { mL }); return t }
function heatToBoil(w: W, t: string, watts = 40, extra = 3) { w.setHeat(t, watts); for (let i = 0; i < 120 && !w.observe(t).boiling; i++) w.step(1); w.step(extra) }

/** Group-separation chain on a fresh O.S. portion: returns the tube after `upTo` group reagent (filtering each earlier group's precipitate). */
export function groupChain(w: W, salt: string, upTo: 3 | 4 | 5 | 6): { tube: string; residue?: string } {
  const os = originalSolution(w, salt)
  let t = portion(w, os, 2)
  w.add(t, R.NH4Cl_s, { g: 0.5 }); w.add(t, R.NH3, { mL: 3 }); w.shake(t); w.step(2)
  if (upTo === 3) return { tube: t }
  let n = tube(w, 'boiling-tube'); w.filter(t, n); t = n
  w.add(t, R.H2S, { mL: 6 }); w.shake(t); w.step(2)
  if (upTo === 4) return { tube: t }
  n = tube(w, 'boiling-tube'); w.filter(t, n); t = n
  w.add(t, R.NH4CO3, { mL: 2 }); w.shake(t); w.setHeat(t, 20); w.step(10); w.setHeat(t, 0); w.step(5)
  if (upTo === 5) return { tube: t }
  const residue = t
  n = tube(w, 'boiling-tube'); w.filter(t, n); t = n
  w.add(t, R.Na2HPO4, { mL: 1 }); w.shake(t); w.scratch(t); w.step(30)
  return { tube: t, residue }
}
/** Group V precipitate dissolved in dilute acetic acid (the solution used for Ba/Sr/Ca confirmation). */
export function groupVSolution(w: W, salt: string): string {
  const { tube: t } = groupChain(w, salt, 5)
  const waste = tube(w, 'boiling-tube'); w.filter(t, waste)
  w.add(t, R.AcOH, { mL: 2 }); w.add(t, R.water, { mL: 2 }); w.shake(t); w.step(15)
  return t
}

export interface Result { positive: boolean; obs: Observation; note: string; extra?: Record<string, unknown> }

/** Run v1 test `id` on `salt` (an engine reagent id). */
export function perform(id: TestId, salt: string, seed = 1): Result {
  const w = createChemWorld(seed)
  const res = (positive: boolean, obs: Observation, note = '', extra?: Record<string, unknown>): Result => ({ positive, obs, note, extra })
  switch (id) {
    case 'prelim.solubility': case 'cation.os.water': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.water, { mL: 5 }); w.shake(t); w.step(5)
      const o = w.observe(t); return res(!ppt(o), o)
    }
    case 'cation.os.dilHCl': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.dilHCl, { mL: 5 }); w.shake(t); w.step(15)
      const o = w.observe(t); return res(!ppt(o), o)
    }
    case 'anion.dilH2SO4': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.dilH2SO4, { mL: 2 }); w.step(0.25)
      const o = w.observe(t); return res((o.gas?.bubbleRate ?? 0) > 1, o)
    }
    case 'anion.limewater': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.dilH2SO4, { mL: 2 }); w.step(0.25)
      const p = w.insert(t, 'lime-water'); return res(!!p.milky, w.observe(t))
    }
    case 'anion.concH2SO4': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.concH2SO4, { mL: 1 }); w.setHeat(t, 10); w.step(5)
      const o = w.observe(t)
      const rod = w.insert(t, 'glass-rod-NH3')
      const evolved = !!o.gas && (o.gas.bubbleRate > 0.5 || !!o.gas.fumes || !!o.gas.odour || o.gas.color.a > 0.1)
      return res(evolved, o, '', { rodFumes: rod.fumes, brown: gasBrown(o) || isBrown(o.solution.color) })
    }
    case 'anion.cu': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.concH2SO4, { mL: 1 }); w.setHeat(t, 15)
      // heat until the acid alone gives no more coloured fumes (drives off HCl / Br2 / CO2), as a careful student would
      for (let i = 0; i < 300 && (i < 60 || (w.observe(t).gas?.color.a ?? 0) > 0.03); i++) w.step(1)
      const before = w.observe(t).gas?.color.a ?? 0
      w.add(t, R.Cu, { g: 0.3 }); w.step(3)
      const o = w.observe(t)
      // positive = copper makes reddish-brown gas appear (not just bromine fumes already coming off)
      return res(gasBrown(o) && o.gas!.color.a > before + 0.1, o, '', { before })
    }
    case 'anion.bacl2': {
      const os = originalSolution(w, salt); const t = portion(w, os, 2)
      w.add(t, R.BaCl2, { drops: 3 }); w.shake(t); w.step(1)
      const first = ppt(w.observe(t))
      w.add(t, R.dilHCl, { mL: 1 }); w.shake(t); w.step(3)
      const o = w.observe(t); return res(first && ppt(o) && isWhite(o.precipitate!.color), o)
    }
    case 'anion.agno3': {
      const t = tube(w); w.add(t, salt, { g: 0.05 }); w.add(t, R.water, { mL: 1 }); w.add(t, R.dilHNO3, { mL: 1 }); w.shake(t); w.step(10)
      w.add(t, R.AgNO3, { drops: 2 }); w.shake(t); w.step(1)
      const o = w.observe(t)
      if (!ppt(o)) return res(false, o)
      const colour = o.precipitate!.color, mg = o.precipitate!.amount
      w.add(t, R.NH3, { mL: 4 }); w.shake(t); w.step(2)
      const after = w.observe(t)
      return res(true, o, '', { colour, white: isWhite(colour), paleYellow: isPaleYellow(colour), texture: o.precipitate!.texture, dissolved: !ppt(after), left: (after.precipitate?.amount ?? 0) / mg })
    }
    case 'anion.brownring': {
      const os = originalSolution(w, salt); const t = portion(w, os, 1)
      w.add(t, R.FeSO4, { mL: 1 }); w.add(t, R.concH2SO4, { drops: 5 }, 'along-side'); w.step(20)
      const o = w.observe(t); return res(!!o.surfaceRing && isBrown(o.surfaceRing.color), o)
    }
    case 'cation.naoh.boil': {
      const t = tube(w); w.add(t, salt, { g: 0.1 }); w.add(t, R.NaOH, { mL: 3 }); heatToBoil(w, t)
      const rod = w.insert(t, 'glass-rod-HCl'); const o = w.observe(t)
      return res(!!rod.fumes, o, '', { odour: o.gas?.odour })
    }
    case 'cation.nessler': {
      const os = originalSolution(w, salt); const t = portion(w, os, 1)
      w.add(t, R.Nessler, { drops: 1 }); w.shake(t); w.step(2)
      const o = w.observe(t); return res(ppt(o) && isReddishBrown(o.precipitate!.color), o)
    }
    case 'cation.g1.hcl': {
      const os = originalSolution(w, salt); const t = portion(w, os, 2); w.add(t, R.dilHCl, { mL: 1 }); w.shake(t); w.step(2)
      const o = w.observe(t); return res(ppt(o), o)
    }
    case 'cation.g2.h2s': {
      const os = originalSolution(w, salt); const t = portion(w, os, 2); w.add(t, R.dilHCl, { mL: 1 }); w.add(t, R.H2S, { mL: 2 }); w.shake(t); w.step(2)
      const o = w.observe(t); return res(ppt(o), o)
    }
    case 'cation.g3.nh4oh': case 'cation.g4.h2s': case 'cation.g5.carbonate': case 'cation.g6.phosphate': {
      const g = ({ 'cation.g3.nh4oh': 3, 'cation.g4.h2s': 4, 'cation.g5.carbonate': 5, 'cation.g6.phosphate': 6 } as const)[id]
      const { tube: t } = groupChain(w, salt, g)
      const o = w.observe(t); return res(ppt(o), o)
    }
    case 'cation.naoh.drops': case 'cation.naoh.excess': case 'cation.nh4cl.reppt': {
      const os = originalSolution(w, salt); const t = portion(w, os, 2)
      w.add(t, R.NaOH, { drops: 3 }); w.shake(t); w.step(1)
      const o1 = w.observe(t); const p1 = ppt(o1)
      const c1 = o1.precipitate?.color
      w.shake(t); w.step(60)                           // exposed to air
      const oAir = w.observe(t)
      const browned = p1 && ppt(oAir) && mean(oAir.precipitate!.color) < mean(c1!) - 0.15
      w.add(t, R.NaOH, { mL: 3 }); w.shake(t); w.step(2)
      const o2 = w.observe(t); const dissolved = p1 && !ppt(o2)
      if (id === 'cation.naoh.drops') return res(p1 && (dissolved || browned), o1, '', { browned, dissolved, colour: c1 })
      if (id === 'cation.naoh.excess') return res(dissolved, o2)
      w.add(t, R.NH4Cl_s, { g: 0.5 }); w.shake(t); heatToBoil(w, t, 40, 5); w.setHeat(t, 0); w.step(300)
      const o3 = w.observe(t); return res(dissolved && ppt(o3), o3)
    }
    case 'cation.chromate': case 'cation.nh4so4': case 'cation.oxalate': {
      const t = groupVSolution(w, salt)
      const reagent = id === 'cation.chromate' ? R.K2CrO4 : id === 'cation.nh4so4' ? R.NH4SO4 : R.NH4Ox
      w.add(t, reagent, { mL: 1 }); w.shake(t); w.step(5)
      const o = w.observe(t)
      const okColour = id === 'cation.chromate' ? (c: RGBA) => isYellow(c) : isWhite
      return res(ppt(o) && okColour(o.precipitate!.color), o)
    }
    case 'cation.flame': {
      const t = tube(w, 'watch-glass'); w.add(t, salt, { g: 0.05 }); w.add(t, R.concHCl, { drops: 1 })
      const f = w.flameTest(t); const c = f.color
      const kind = f.intensity < 0.3 ? 'none' : c.g > c.r && c.g > c.b ? 'apple green' : c.r > 0.8 && c.g < 0.25 ? 'crimson red' : c.r > 0.8 && c.g < 0.6 ? 'brick red' : 'other'
      return { positive: kind !== 'none' && kind !== 'other', obs: w.observe(t), note: kind, extra: { flame: f } }
    }
  }
}
